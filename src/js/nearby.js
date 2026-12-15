// The starting point and routing results are session-only.
let nearbyOrigin = null;
let nearbyOriginRequest = 0;
let nearbyRouting = null;
let nearbyRoutes = null;
let nextRoutingRequestAt = 0;
const MAX_ROAD_SNAP_METRES = 500;
const ROUTING_BATCH_SIZE = 50;
const KM_PER_MILE = 1.609344;
const nearbySavedLimits = {time: "30", distance: "25"};
let nearbyLimitUnit = "km";
const NEARBY_ORIGIN_BUTTONS = ["nearbyUseLocation", "nearbyUseBeach", "nearbyPickPoint"];

function straightLineDistanceKm(first, second) {
    const radians = Math.PI / 180;
    const latitudeDelta = (second.latitude - first.latitude) * radians;
    const longitudeDelta = (second.longitude - first.longitude) * radians;
    const haversine = Math.sin(latitudeDelta / 2) ** 2 +
        Math.cos(first.latitude * radians) * Math.cos(second.latitude * radians) *
        Math.sin(longitudeDelta / 2) ** 2;
    return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

function nearbyMeasure() {
    return document.getElementById("nearbyMeasure").value === "distance" ? "distance" : "time";
}

function getDistanceUnit() {
    return appState.settings.distanceUnit === "mi" ? "mi" : "km";
}

function kilometresPerUnit(unit) {
    return unit === "mi" ? KM_PER_MILE : 1;
}

function syncNearbyUnits(measure) {
    const unit = getDistanceUnit();
    const input = document.getElementById("nearbyRadius");
    const factor = kilometresPerUnit(unit);
    if (unit !== nearbyLimitUnit) {
        const convert = value => value === "" ? "" :
            String(Number((Number(value) * kilometresPerUnit(nearbyLimitUnit) / factor).toFixed(6)));
        nearbySavedLimits.distance = convert(nearbySavedLimits.distance);
        if (measure === "distance") input.value = convert(input.value);
        nearbyLimitUnit = unit;
    }
    const label = document.getElementById("nearbyLimitLabel");
    const labelKey = measure === "distance" ? "nearbyDistanceLimit" : "nearbyTimeLimit";
    label.textContent = translate(labelKey).replace("{unit}", unit);
    document.getElementById("nearbyDistanceOption").textContent = unit;
    input.min = measure === "distance" ? String(Number((.1 / factor).toFixed(6))) : "0.1";
}

function nearbyLimit(measure) {
    const input = document.getElementById("nearbyRadius");
    return input.valueAsNumber >= Number(input.min)
        ? input.valueAsNumber * (measure === "distance" ? kilometresPerUnit(getDistanceUnit()) : 1)
        : NaN;
}

function nearbyCandidates(origin, measure, limit) {
    // Allow for the road access points at either end of the route.
    const directLimit = (measure === "distance" ? limit : limit * 160 / 60) + 2 * MAX_ROAD_SNAP_METRES / 1000;
    return beaches.filter(beach => straightLineDistanceKm(origin, beach) <= directLimit);
}

async function loadNearbyRouteBatch(origin, candidates, request) {
    const wait = nextRoutingRequestAt - Date.now();
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    if (request.stale) return [];
    nextRoutingRequestAt = Date.now() + 1100;
    const coordinates = [origin, ...candidates]
        .map(point => [point.longitude, point.latitude].map(value => value.toFixed(6)).join(",")).join(";");
    const destinations = candidates.map((_beach, index) => index + 1).join(";");
    const url = `https://routing.openstreetmap.de/routed-car/table/v1/driving/${coordinates}?sources=0&destinations=${destinations}&annotations=distance,duration`;
    const response = await fetch(url, {signal: AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error("Routing request failed");
    const data = await response.json();
    const distances = data.distances?.[0];
    const durations = data.durations?.[0];
    if (data.code !== "Ok" || distances?.length !== candidates.length ||
        durations?.length !== candidates.length || data.destinations?.length !== candidates.length ||
        !Number.isFinite(data.sources?.[0]?.distance)) throw new Error("Invalid routing response");
    if (data.sources[0].distance > MAX_ROAD_SNAP_METRES) return candidates.map(beach => ({beach}));
    return candidates.map((beach, index) => {
        const distance = distances[index];
        const duration = durations[index];
        if (!Number.isFinite(distance) || !Number.isFinite(duration) ||
            !(data.destinations[index]?.distance <= MAX_ROAD_SNAP_METRES)) return {beach};
        return {beach, distance: distance / 1000, time: duration / 60};
    });
}

function findNearbyBeaches(routes, measure, limit) {
    return routes.filter(route => route[measure] <= limit && matchesBeachCatalogueScope(route.beach) && matchesBeachAttributeFilters(route.beach))
        .sort((first, second) => first[measure] - second[measure] ||
            first.beach.name.localeCompare(second.beach.name, "pt"));
}

function nearbyRouteSources() {
    if (!nearbyRoutes?.routes?.some(route => route.time !== undefined)) return [];
    return [
        {url: "https://routing.openstreetmap.de/about.html", label: translate("nearbyRoutingCredit")},
        {url: "https://www.openstreetmap.org/copyright", label: "© OpenStreetMap contributors"},
        {url: "https://www.openstreetmap.org/fixthemap", label: translate("nearbyReportMapIssue")}
    ];
}

function setNearbyMessage(id, key) {
    const message = document.getElementById(id);
    if (key) message.dataset.i18n = key;
    else delete message.dataset.i18n;
    message.textContent = key ? translate(key) : "";
    message.hidden = !key;
}

function updateNearbySelectedBeachOption() {
    document.getElementById("nearbyUseBeach").disabled = !findBeach(appState.selectedBeachId);
}

function renderNearbyResults() {
    const results = document.getElementById("nearbyResults");
    const measure = nearbyMeasure();
    syncNearbyUnits(measure);
    const limit = nearbyLimit(measure);
    const valid = Number.isFinite(limit);
    document.getElementById("nearbySearch").disabled = !nearbyOrigin || !!nearbyRouting || !valid;
    const matches = valid && nearbyRoutes?.routes ? findNearbyBeaches(nearbyRoutes.routes, measure, limit) : [];
    let status = null;
    if (nearbyOrigin && !valid) status = "nearbyInvalidLimit";
    else if (nearbyRouting && !nearbyRouting.stale) status = "nearbyRouting";
    else if (nearbyRoutes?.failed) status = "nearbyRoutingUnavailable";
    else if (nearbyRoutes?.routes) {
        const eligible = nearbyRoutes.routes.filter(({beach}) => matchesBeachCatalogueScope(beach) && matchesBeachAttributeFilters(beach));
        if (eligible.length && eligible.every(route => route.time === undefined)) status = "nearbyNoRoutes";
        else if (!matches.length) status = "nearbyNoResults";
        else if (eligible.some(route => route.time === undefined)) status = "nearbySomeRoutesMissing";
    }
    setNearbyMessage("nearbyResultStatus", status);
    const locale = interfaceLocale(document.documentElement.lang);
    const distanceFormat = new Intl.NumberFormat(locale, {maximumFractionDigits: 1});
    results.hidden = !matches.length;
    results.replaceChildren(...matches.map(({beach, distance, time}) => {
        const unit = getDistanceUnit();
        const length = `${distanceFormat.format(distance / kilometresPerUnit(unit))}\u00a0${unit}`;
        const minutes = `${distanceFormat.format(time)}\u00a0min`;
        const values = measure === "distance" ? [length, minutes] : [minutes, length];
        const item = createBeachResult(beach, undefined, [...values, beach.areaName].join(" · "));
        const link = document.createElement("a");
        link.href = beachMapUrl(beach);
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = translate("nearbyOpenInMaps");
        link.setAttribute("aria-label", `${link.textContent} · ${beach.name}`);
        item.appendChild(link);
        const filterNote = beachFilterUnknownText(beach);
        if (filterNote) {
            const note = document.createElement("div");
            note.className = "nearby-filter-note";
            note.textContent = filterNote;
            item.appendChild(note);
        }
        return item;
    }));
}

function resetNearbySearch() {
    nearbyRoutes = null;
    if (nearbyRouting) nearbyRouting.stale = true;
    renderNearbyResults();
    refreshNearbyBeachSources();
}

function refreshNearbyBeachSources() {
    renderSelectedBeachSources(findBeach(appState.selectedBeachId));
}

async function searchNearbyRoutes() {
    const origin = nearbyOrigin;
    const measure = nearbyMeasure();
    const limit = nearbyLimit(measure);
    if (!origin || nearbyRouting || !Number.isFinite(limit)) return;
    const request = {stale: false};
    nearbyRouting = request;
    nearbyRoutes = null;
    renderNearbyResults();
    refreshNearbyBeachSources();
    try {
        const candidates = nearbyCandidates(origin, measure, limit);
        const routes = [];
        for (let index = 0; index < candidates.length && !request.stale; index += ROUTING_BATCH_SIZE) {
            routes.push(...await loadNearbyRouteBatch(origin, candidates.slice(index, index + ROUTING_BATCH_SIZE), request));
        }
        if (!request.stale) nearbyRoutes = {routes};
    } catch {
        if (!request.stale) nearbyRoutes = {failed: true};
    } finally {
        nearbyRouting = null;
        renderNearbyResults();
        refreshNearbyBeachSources();
    }
}

function setNearbyOrigin(point, originButton) {
    nearbyOrigin = point ? {latitude: point.latitude, longitude: point.longitude} : null;
    for (const id of NEARBY_ORIGIN_BUTTONS) {
        document.getElementById(id).setAttribute("aria-pressed", String(id === originButton));
    }
    setNearbyMessage("nearbyOriginStatus", null);
    const source = {
        nearbyUseLocation: "nearbyDeviceLocation",
        nearbyPickPoint: "nearbyMapLocation"
    }[originButton];
    setNearbyMessage("nearbyOriginSource", source);
    document.getElementById("nearbyOriginCoordinates").hidden = !source;
    document.getElementById("nearbyCoordinatePair").textContent = source
        ? `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}` : "";
    resetNearbySearch();
}

function initializeNearbyFinder() {
    updateNearbySelectedBeachOption();
    const limit = document.getElementById("nearbyRadius");
    let measure = nearbyMeasure();
    syncNearbyUnits(measure);
    document.getElementById("nearbyMeasure").addEventListener("change", () => {
        nearbySavedLimits[measure] = limit.value;
        measure = nearbyMeasure();
        limit.value = nearbySavedLimits[measure];
        resetNearbySearch();
    });
    limit.addEventListener("input", resetNearbySearch);
    document.getElementById("nearbySearch").addEventListener("click", searchNearbyRoutes);
    document.getElementById("nearbyUseBeach").addEventListener("click", () => {
        const beach = findBeach(appState.selectedBeachId);
        if (!beach) return;
        ++nearbyOriginRequest;
        cancelBeachMapPointPick();
        setNearbyOrigin(beach, "nearbyUseBeach");
    });
    document.getElementById("nearbyPickPoint").addEventListener("click", () => {
        ++nearbyOriginRequest;
        setNearbyMessage("nearbyOriginStatus", null);
        beginBeachMapPointPick(point => {
            setNearbyOrigin(point, "nearbyPickPoint");
            document.getElementById("nearbyFinder").scrollIntoView({block: "start"});
        });
    });
    document.getElementById("nearbyUseLocation").addEventListener("click", () => {
        const request = ++nearbyOriginRequest;
        cancelBeachMapPointPick();
        setNearbyOrigin(null, null);
        if (!navigator.geolocation) {
            setNearbyMessage("nearbyOriginStatus", "nearbyLocationUnavailable");
            return;
        }
        setNearbyMessage("nearbyOriginStatus", "nearbyLocating");
        navigator.geolocation.getCurrentPosition(
            ({coords}) => {
                if (request === nearbyOriginRequest) {
                    setNearbyOrigin(coords, "nearbyUseLocation");
                }
            },
            error => {
                if (request === nearbyOriginRequest) {
                    const message = {
                        1: "nearbyLocationDenied",
                        3: "nearbyLocationTimedOut"
                    }[error.code] ?? "nearbyLocationUnavailable";
                    setNearbyMessage("nearbyOriginStatus", message);
                }
            },
            {enableHighAccuracy: true, maximumAge: 0, timeout: 20000}
        );
    });
}
