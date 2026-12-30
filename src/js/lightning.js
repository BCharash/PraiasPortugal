const LIGHTNING_RADIUS_OPTIONS = [10, 20, 30, 50, 100];
const LIGHTNING_WINDOW_OPTIONS = [15, 30, 60];
const LIGHTNING_EARTH_RADIUS_KM = 6371;
const LIGHTNING_MINUTE_MS = 60000;
const LIGHTNING_LOCAL_MAX_AGE_MS = 6 * LIGHTNING_MINUTE_MS;
const LIGHTNING_CURRENT_MS = 8 * LIGHTNING_MINUTE_MS;
const LIGHTNING_DELAYED_MS = 12 * LIGHTNING_MINUTE_MS;
const LUSO_LIGHTNING_URL = "https://lusometeo.com/wp-json/luso-meteo/v1/descargas";
// Set to the public Worker /lightning URL after browser acceptance.
const CLOUDFLARE_LIGHTNING_URL = "";
let lightningSampleEvents = null;
let lightningExpiryTimer;
let lightningLocalEnabled = false;
let lightningPollInterval = LIGHTNING_MINUTE_MS;
let lightningPollTimer;
let lightningRequest = null;
let lightningSnapshot = null;
let lightningLastAttempt = -Infinity;
let lightningRetryAt = -Infinity;
let lightningFailures = 0;
let lightningError = null;
let lightningMapData;
let lightningMap;
let lightningMapLayers;
let lightningMapBoundsKey;

function updateLightningMap(data) {
    lightningMapData = data;
    if (!lightningMap || !document.getElementById("lightningMapDialog").open) return;
    lightningMapLayers.clearLayers();
    document.getElementById("lightningMapStatus").textContent = data?.source ?? "";
    if (!data) return;

    const leaflet = window.L;
    const center = [data.latitude, data.longitude];
    const key = center.concat(data.radius).join(",");
    if (key !== lightningMapBoundsKey) {
        const bounds = leaflet.latLng(center).toBounds(data.radius * 2000);
        lightningMap.fitBounds(bounds, {padding:[16,16], animate:false});
        lightningMapBoundsKey = key;
    }
    leaflet.circle(center, {
        radius:data.radius * 1000, color:"#1d6dd1", fill:false, interactive:false
    }).addTo(lightningMapLayers);
    leaflet.circleMarker(center, {
        radius:4, color:"#1d6dd1", fillColor:"#fff", fillOpacity:1, interactive:false
    }).addTo(lightningMapLayers);

    const clock = new Intl.DateTimeFormat(data.language, {
        timeZone:data.timeZone, hour:"2-digit", minute:"2-digit", second:"2-digit"
    });
    const distance = new Intl.NumberFormat(data.language, {maximumFractionDigits:1});
    const bolt = leaflet.divIcon({
        className:"lightning-map-strike",
        html:'<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2 4.5 13h6l-1 9 10-12h-6l1-8Z" fill="#ffdf65" stroke="#222737" stroke-width="1.75" stroke-linejoin="round"/></svg>',
        iconSize:[22,22],
        iconAnchor:[11,11],
        popupAnchor:[0,-11]
    });
    for (const event of data.events) {
        const label = clock.format(event.instantMs) + " / " + distance.format(event.distanceKm) + " km";
        const marker = leaflet.marker([event.latitude,event.longitude], {icon:bolt,title:label}).addTo(lightningMapLayers);
        const info = document.createElement("span");
        info.textContent = label;
        marker.bindPopup(info);
    }
}

function initializeLightningMap() {
    const dialog = document.getElementById("lightningMapDialog");
    const container = document.getElementById("lightningMap");
    const status = document.getElementById("lightningMapStatus");
    const tileError = document.getElementById("lightningMapTileError");

    document.getElementById("lightningShowMap").addEventListener("click", async () => {
        updateDashboardLightning(currentDashboardData?.beach);
        if (!lightningMapData?.events.length || dialog.open) return;
        status.textContent = translate("lightningMapLoading");
        container.hidden = tileError.hidden = true;
        dialog.showModal();
        try {
            await loadBeachMapLibrary();
            if (!dialog.open || lightningMap) return;
            const leaflet = window.L;
            container.hidden = false;
            lightningMap = leaflet.map(container);
            lightningMapLayers = leaflet.layerGroup().addTo(lightningMap);
            updateLightningMap(lightningMapData);
            const tiles = leaflet.tileLayer(BEACH_MAP_TILES, {
                maxZoom:19,
                attribution:'&copy; <a href="https://osmfoundation.org/wiki/Licence">OpenStreetMap</a> contributors'
            });
            let tileFailed = false;
            tiles.on("loading", () => { tileFailed = false; });
            tiles.on("tileerror", () => { tileFailed = true; });
            tiles.on("load", () => { tileError.hidden = !tileFailed; });
            tiles.addTo(lightningMap);
        } catch (error) {
            if (!dialog.open) return;
            if (new URLSearchParams(location.search).has("dev")) console.warn("Lightning map initialization failed",error);
            clearLightningMap();
            container.hidden = true;
            status.textContent = translate("lightningMapUnavailable");
        }
    });
    dialog.addEventListener("close", () => {
        if (!dialog.open) clearLightningMap();
    });
}

function clearLightningMap() {
    lightningMap?.remove();
    lightningMap = null;
    lightningMapLayers = null;
    lightningMapBoundsKey = null;
}

function lusoLightningUrl(origin, now) {
    const url = new URL(LUSO_LIGHTNING_URL);
    url.searchParams.set("client", origin);
    url.searchParams.set("slot", String(Math.floor(now / LIGHTNING_MINUTE_MS)));
    return url.href;
}

function parseLightningSnapshot(raw, local, received) {
    if (!Array.isArray(raw?.events) || (local ? raw.status !== "snapshot" :
        raw.schema !== "lm-descargas-ipma-v1" || raw.source !== "IPMA" || raw.collector?.ok !== true)) {
        throw new Error("Lightning source did not return a usable snapshot.");
    }
    const updated = Date.parse(local ? raw.sourceUpdatedAtUtc : raw.source_updated_utc);
    const checked = Date.parse(local ? raw.checkedAtUtc : raw.fetched_utc);
    if (![updated, checked].every(time => Number.isFinite(time) && time <= received + LIGHTNING_MINUTE_MS))
        throw new Error("Lightning snapshot timestamps are missing.");
    const events = [];
    const seen = new Set();
    for (const point of raw.events) {
        const event = local ? point : {
            latitude:point?.lat, longitude:point?.lon, instantMs:point?.t * 1000
        };
        if (!event || !Number.isFinite(event.latitude) || !Number.isFinite(event.longitude) ||
            !Number.isFinite(event.instantMs) || event.instantMs <= 0 || event.instantMs > received + LIGHTNING_MINUTE_MS ||
            Math.abs(event.latitude) > 90 || Math.abs(event.longitude) > 180 ||
            (!local && (typeof point.id !== "string" || !point.id || !Number.isFinite(point.t)))) {
            throw new Error("Invalid lightning detection.");
        }
        if (!local && seen.has(point.id)) continue;
        if (!local) seen.add(point.id);
        events.push(event);
    }
    const latest = events.reduce((max, event) => Math.max(max, event.instantMs), -Infinity);
    return {updated, checked, received, latest, events};
}

function parseCloudflareLightning(raw, received) {
    if (raw?.success===true && raw.mode==="live") {
        const snapshot=raw.snapshot;
        if (snapshot?.schema!=="praias-ipma-public-experimental-v1" || snapshot.provider!=="IPMA" ||
            snapshot.coverage!=="unknown" || !Array.isArray(snapshot.events) ||
            snapshot.event_count!==snapshot.events.length) throw new Error("IPMA snapshot unavailable.");
        const instantMs=value=>typeof value==="string" &&
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)?
            Date.parse(value):NaN;
        const events=snapshot.events.map(point=>({latitude:point?.latitude,longitude:point?.longitude,
            instantMs:instantMs(point?.time)}));
        return {...parseLightningSnapshot({status:"snapshot",sourceUpdatedAtUtc:snapshot.source_updated_utc,
            checkedAtUtc:snapshot.retrieved_utc,events},true,received),coverage:"unknown"};
    }
    // Public snapshots use UTC epoch milliseconds in events[].instantMs.
    if (raw?.schema !== "praias-ipma-lightning-v1" || raw.provider !== "IPMA" ||
        raw.simulated !== false) throw new Error("Invalid IPMA snapshot.");
    return parseLightningSnapshot({
        status:"snapshot", sourceUpdatedAtUtc:raw.source_updated_utc,
        checkedAtUtc:raw.retrieved_utc, events:raw.events
    }, true, received);
}

function lightningFeedName() {
    if (lightningLocalEnabled) return "IPMA (localhost)";
    return appState.settings.lightningFeed === "cloudflare" ? "IPMA via Cloudflare" : "Luso Meteo";
}

function lightningRetryAfter(value, now) {
    if (!value) return -Infinity;
    if (/^\d+$/.test(value)) return now + Number(value) * 1000;
    const date = Date.parse(value);
    return Number.isFinite(date) ? date : -Infinity;
}

function scheduleLightningRefresh() {
    clearTimeout(lightningPollTimer);
    if (document.hidden || lightningRequest) return;
    const due = Math.max(lightningLastAttempt + lightningPollInterval, lightningRetryAt);
    lightningPollTimer = setTimeout(() => void refreshLightning(),
        Math.min(2147483647, Math.max(0, due - Date.now())));
}

async function refreshLightning() {
    if (document.hidden || lightningRequest) return;
    const now = Date.now();
    if (now < Math.max(lightningLastAttempt + lightningPollInterval, lightningRetryAt)) {
        scheduleLightningRefresh();
        return;
    }
    clearTimeout(lightningPollTimer);
    const request = new AbortController();
    lightningRequest = request;
    lightningLastAttempt = now;
    let retryAfter = -Infinity;
    let error = {key:"lightningFetchFailed"};
    try {
        updateDashboardLightning(currentDashboardData?.beach);
        const cloudflare = !lightningLocalEnabled && appState.settings.lightningFeed === "cloudflare";
        const url = lightningLocalEnabled ? "./labs/lightning-local-current.json" :
            cloudflare ? CLOUDFLARE_LIGHTNING_URL : lusoLightningUrl(window.location.origin, Date.now());
        const response = await fetch(url, {
            cache:"no-store", credentials:"omit",
            signal:AbortSignal.any([request.signal, AbortSignal.timeout(5000)])
        });
        if (!(lightningLocalEnabled && response.status === 404 && !lightningSnapshot)) {
            if (!response.ok) {
                retryAfter = lightningRetryAfter(response.headers.get("Retry-After"), Date.now());
                error = {key:"lightningHttpFailed", status:response.status};
                throw new Error("Lightning snapshot could not be read.");
            }
            error = {key:"lightningInvalidData"};
            const raw = await response.json();
            if (request.signal.aborted) return;
            const snapshot = cloudflare ? parseCloudflareLightning(raw, Date.now()) :
                parseLightningSnapshot(raw, lightningLocalEnabled, Date.now());
            if (lightningSnapshot && snapshot.updated < lightningSnapshot.updated)
                throw new Error("Older lightning source snapshot.");
            lightningSnapshot = snapshot;
        }
        lightningError = null;
        lightningFailures = 0;
        lightningRetryAt = -Infinity;
    } catch (failure) {
        if (request.signal.aborted) return;
        const timedOut = failure.name === "TimeoutError" || failure.name === "AbortError";
        lightningError = {...(timedOut ? {key:"lightningTimeout"} : error), attempt:now};
        const backoff = lightningPollInterval * 2 ** Math.min(++lightningFailures, 3);
        lightningRetryAt = Math.max(Date.now() + backoff, retryAfter);
    } finally {
        if (lightningRequest === request) lightningRequest = null;
        scheduleLightningRefresh();
        updateDashboardLightning(currentDashboardData?.beach);
    }
}

function getLightningDistanceKm(beach, event) {
    const radians = Math.PI / 180;
    const latitudeDelta = (event.latitude - beach.latitude) * radians;
    const longitudeDelta = (event.longitude - beach.longitude) * radians;
    const chord = Math.sin(latitudeDelta / 2) ** 2 + Math.cos(beach.latitude * radians) *
        Math.cos(event.latitude * radians) * Math.sin(longitudeDelta / 2) ** 2;
    return 2 * LIGHTNING_EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, chord)));
}

function getLightningSummary(events, beach, radiusKm, minutes, now) {
    const windowMs = minutes * LIGHTNING_MINUTE_MS;
    const observations = [];
    let nearest = null;
    let latest = null;
    let nextExpiry = Infinity;
    for (const event of events) {
        const expiry = event.instantMs + windowMs;
        if (event.instantMs > now || expiry <= now) continue;
        const distanceKm = getLightningDistanceKm(beach, event);
        if (distanceKm > radiusKm + 1e-8) continue;
        const observation = {...event, distanceKm};
        observations.push(observation);
        if (!nearest || distanceKm < nearest.distanceKm) nearest = observation;
        if (!latest || event.instantMs > latest.instantMs) latest = observation;
        nextExpiry = Math.min(nextExpiry, expiry);
    }
    return {count:observations.length, observations, nearest, latest, nextExpiry};
}

function initializeLightning() {
    for (const [id, key, values, fallback, unit] of [
        ["lightningRadius", "lightningRadiusKm", LIGHTNING_RADIUS_OPTIONS, 20, "km"],
        ["lightningWindow", "lightningWindowMinutes", LIGHTNING_WINDOW_OPTIONS, 30, "min"]
    ]) {
        const control = document.getElementById(id);
        const saved = appState.settings[key];
        appState.settings[key] = values.includes(saved) ? saved : fallback;
        for (const value of values) {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = `${value} ${unit}`;
            control.append(option);
        }
        control.value = appState.settings[key];
        control.addEventListener("change", () => {
            appState.settings[key] = Number(control.value);
            saveSettings();
            updateDashboardLightning(currentDashboardData?.beach);
        });
    }
    const params = new URLSearchParams(location.search);
    const dev = params.has("dev");
    lightningLocalEnabled = dev && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
        ["http:", "https:"].includes(location.protocol);
    if (lightningLocalEnabled) lightningPollInterval = 30000;
    const feed = document.getElementById("lightningFeed");
    feed.disabled = lightningLocalEnabled;
    feed.options[1].disabled = !CLOUDFLARE_LIGHTNING_URL;
    if (!CLOUDFLARE_LIGHTNING_URL) {
        feed.options[1].dataset.i18n = "lightningCloudflareUnavailable";
        feed.options[1].textContent = translate("lightningCloudflareUnavailable");
    }
    if (appState.settings.lightningFeed !== "cloudflare" || !CLOUDFLARE_LIGHTNING_URL)
        appState.settings.lightningFeed = "luso";
    feed.value = appState.settings.lightningFeed;
    feed.addEventListener("change", () => {
        appState.settings.lightningFeed = feed.value;
        saveSettings();
        lightningRequest?.abort();
        lightningSnapshot = lightningError = null;
        lightningLastAttempt = lightningRetryAt = -Infinity;
        lightningFailures = 0;
        updateDashboardLightning(currentDashboardData?.beach);
        void refreshLightning();
    });
    initializeLightningMap();
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) clearTimeout(lightningPollTimer);
        else void refreshLightning();
    });
    void refreshLightning();
    if (!dev) return;
    document.getElementById("lightningSampleControls").hidden = false;
    document.getElementById("lightningLoadSample").addEventListener("click", () => {
        const beach = currentDashboardData?.beach;
        if (!beach) return;
        const now = Date.now();
        // Place the same sample events on the map throughout beach changes.
        lightningSampleEvents = [[8, 12], [16, 3], [24, 22], [45, 35]].map(([distanceKm, ageMinutes]) => ({
            latitude:beach.latitude + (distanceKm / LIGHTNING_EARTH_RADIUS_KM) * 180 / Math.PI,
            longitude:beach.longitude,
            instantMs:now - ageMinutes * LIGHTNING_MINUTE_MS
        }));
        updateDashboardLightning(beach);
    });
    document.getElementById("lightningClearSample").addEventListener("click", () => {
        lightningSampleEvents = null;
        updateDashboardLightning(currentDashboardData?.beach);
    });
    updateDashboardLightning(currentDashboardData?.beach);
}

function updateDashboardLightning(beach) {
    clearTimeout(lightningExpiryTimer);
    const panel = document.getElementById("dashboardLightning");
    document.getElementById("lightningLoadSample").disabled = !beach;
    document.getElementById("lightningClearSample").hidden = !lightningSampleEvents;
    const now = Date.now();
    const {lightningRadiusKm:radius, lightningWindowMinutes:minutes, language} = appState.settings;
    const snapshot = lightningSnapshot;
    const published = snapshot && (lightningLocalEnabled ? Math.min(snapshot.updated, snapshot.checked) : snapshot.updated);
    const cloudflare = !lightningLocalEnabled && appState.settings.lightningFeed === "cloudflare";
    const currentAge = lightningLocalEnabled ? LIGHTNING_LOCAL_MAX_AGE_MS : cloudflare ? 180000 : LIGHTNING_CURRENT_MS;
    const freshAge = lightningLocalEnabled ? LIGHTNING_LOCAL_MAX_AGE_MS : cloudflare ? 300000 : LIGHTNING_DELAYED_MS;
    const currentUntil = snapshot ? published + currentAge : Infinity;
    const freshUntil = snapshot ? published + freshAge : Infinity;
    const current = Boolean(snapshot) && now <= currentUntil;
    const liveEvents = snapshot && now <= freshUntil ? snapshot.events : null;
    const format = new Intl.DateTimeFormat(language, {
        timeZone:environmentContext.timeZone(), month:"short", day:"numeric",
        hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"
    });
    const status = [lightningFeedName()];
    if (!snapshot) status.push(translate(lightningLocalEnabled && !lightningError ? "lightningLocalWaiting" : "lightningUnavailable"));
    else if (lightningLocalEnabled) status.push(translate(current ? "lightningLocalUpdated" : "lightningLocalStale")
        .replace("{time}", format.format(snapshot.updated)));
    else {
        status.push(translate(current ? "lightningCurrent" : liveEvents ? "lightningDelayed" : "lightningStale"));
        status.push(translate("lightningTimestamps")
            .replace("{source}", format.format(snapshot.updated))
            .replace("{provider}", format.format(snapshot.checked))
            .replace("{app}", format.format(snapshot.received)));
        if (Number.isFinite(snapshot.latest)) status.push(translate("lightningLatestInSnapshot").replace("{time}", format.format(snapshot.latest)));
        else if (liveEvents) status.push(translate("lightningEmptySnapshot"));
        if (liveEvents && snapshot.coverage==="unknown") status.push(translate("lightningCoverageUnknown"));
    }
    if (lightningError) status.push(translate("lightningLastFailure")
        .replace("{time}", format.format(lightningError.attempt))
        .replace("{error}", translate(lightningError.key).replace("{status}", lightningError.status)));
    if (lightningRequest) status.push(translate("lightningChecking"));
    document.getElementById("lightningRefreshStatus").textContent = status.join(" · ");
    const nextFreshness = current ? currentUntil + 1 : liveEvents ? freshUntil + 1 : Infinity;
    const events = lightningSampleEvents ?? liveEvents;
    document.getElementById("lightningSampleLabel").hidden = !lightningSampleEvents;
    document.getElementById("lightningSource").hidden = Boolean(lightningSampleEvents) || !liveEvents;
    document.getElementById("lightningLusoCredit").hidden = lightningLocalEnabled || cloudflare;
    const summary = beach && events && getLightningSummary(events, beach, radius, minutes, now);
    updateLightningMap(beach && {
        latitude:beach.latitude, longitude:beach.longitude, radius,
        source:lightningSampleEvents ? translate("lightningSample") : lightningFeedName(),
        events:summary?.observations ?? [],
        language, timeZone:environmentContext.timeZone()
    });
    panel.hidden = !summary?.count;
    if (panel.hidden) {
        panel.open = false;
        if (Number.isFinite(nextFreshness)) lightningExpiryTimer = setTimeout(
            () => updateDashboardLightning(currentDashboardData?.beach), Math.max(0, nextFreshness - Date.now()));
        return;
    }
    const count = summary.count === 1 ? translate("lightningOneDetection")
        : translate("lightningDetections").replace("{count}", summary.count);
    document.getElementById("lightningSummary").textContent = translate("lightningSummary")
        .replace("{count}", count).replace("{radius}", radius).replace("{minutes}", minutes);
    const relative = new Intl.RelativeTimeFormat(language, {style:"short", numeric:"always"});
    const number = new Intl.NumberFormat(language, {maximumFractionDigits:1});
    for (const [id, event] of [["lightningNearest", summary.nearest], ["lightningLatest", summary.latest]]) {
        const age = Math.floor((now - event.instantMs) / LIGHTNING_MINUTE_MS);
        document.getElementById(id).textContent =
            `${translate(id)} · ${number.format(event.distanceKm)} km · ${relative.format(-age, "minute")}`;
    }
    const nextMinute = now + LIGHTNING_MINUTE_MS - (now - summary.latest.instantMs) % LIGHTNING_MINUTE_MS;
    lightningExpiryTimer = setTimeout(() => updateDashboardLightning(currentDashboardData?.beach),
        Math.max(0, Math.min(summary.nextExpiry, nextMinute, nextFreshness) - Date.now()));
}
