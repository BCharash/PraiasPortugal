// The starting point is session-only and used locally for distance ranking.
let nearbyOrigin = null;
let nearbyOriginRequest = 0;
const MIN_NEARBY_RADIUS_KM = 0.1;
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

function findNearbyBeaches(origin, radiusKm) {
    return beaches.filter(matchesBeachAttributeFilters)
        .map(beach => ({beach, distance: straightLineDistanceKm(origin, beach)}))
        .filter(({distance}) => distance <= radiusKm)
        .sort((first, second) => first.distance - second.distance ||
            first.beach.name.localeCompare(second.beach.name, "pt"));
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
    if (!nearbyOrigin) {
        results.hidden = true;
        results.replaceChildren();
        setNearbyMessage("nearbyResultStatus", null);
        return;
    }
    const radius = document.getElementById("nearbyRadius").valueAsNumber;
    const validRadius = Number.isFinite(radius) && radius >= MIN_NEARBY_RADIUS_KM;
    const matches = validRadius ? findNearbyBeaches(nearbyOrigin, radius) : [];
    setNearbyMessage("nearbyResultStatus",
        !validRadius ? "nearbyInvalidRadius" : matches.length ? null : "nearbyNoResults");
    const locale = document.documentElement.lang === "pt" ? "pt-PT" : "en-GB";
    const distanceFormat = new Intl.NumberFormat(locale, {maximumFractionDigits: 1});
    results.hidden = !matches.length;
    results.replaceChildren(...matches.map(({beach, distance}) =>
        createBeachResult(beach, undefined, `${distanceFormat.format(distance)} km · ${beach.areaName}`,
            beachFilterUnknownText(beach))));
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
    renderNearbyResults();
}

function initializeNearbyFinder() {
    updateNearbySelectedBeachOption();
    document.getElementById("nearbyRadius").addEventListener("input", renderNearbyResults);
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
