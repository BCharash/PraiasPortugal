/* Dashboard origin is persisted independently of the selected catalogue beach. */
let dashboardGpsLocation = null;
let dashboardLocationGeneration = 0;
const dashboardPlaceCache = new Map();
let dashboardPlaceNextRequest = 0;
// Marine data is eligible at or within 5 km of the mapped shoreline.
const DASHBOARD_GPS_COAST_RADIUS_METRES = 5000;
const DASHBOARD_GPS_MIN_CHANGE_KM = .1;
// Inspect getDashboardCoastCheck() in the browser console without page messages.
let dashboardCoastCheck = null;
function getDashboardCoastCheck() {
    return dashboardCoastCheck ? structuredClone(dashboardCoastCheck) : null;
}

function getDashboardLocation() {
    return dashboardGpsLocation ?? findBeach(appState.selectedBeachId);
}

function isDashboardObserver(point) {
    const active=getDashboardLocation();
    return Boolean(active && point && active.id===point.id && active.latitude===point.latitude &&
        active.longitude===point.longitude);
}

function dashboardOriginStorageKey() {
    const key = "praiasDePortugalDashboardOrigin";
    return typeof nationalPreviewStorageKey === "function" ? nationalPreviewStorageKey(key) : key;
}

function validDashboardCoordinates(point) {
    return Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90 &&
        Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;
}

function saveDashboardOrigin(point) {
    if (!point) return;
    const origin = point.isGps ? {version:1, type:"gps", latitude:point.latitude, longitude:point.longitude,
        placeName:point.placeName ?? null, timeZone:point.timeZone, capturedAt:point.capturedAt}
        : {version:1, type:"beach", beachId:point.id};
    try { localStorage.setItem(dashboardOriginStorageKey(), JSON.stringify(origin)); }
    catch { /* Dashboard remains usable when browser storage is unavailable. */ }
}

function readDashboardOrigin() {
    try {
        const origin = JSON.parse(localStorage.getItem(dashboardOriginStorageKey()));
        if (origin?.version !== 1) return null;
        if (origin.type === "beach") return typeof origin.beachId === "string" && origin.beachId ? origin : null;
        if (origin.type !== "gps" || !validDashboardCoordinates(origin) ||
            !Number.isFinite(origin.capturedAt) || origin.capturedAt <= 0 || typeof origin.timeZone !== "string") return null;
        new Intl.DateTimeFormat("en", {timeZone:origin.timeZone});
        origin.placeName = typeof origin.placeName === "string" && origin.placeName.trim() ? origin.placeName.trim() : null;
        return origin;
    } catch { return null; }
}

function dashboardGpsPoint(origin) {
    const {latitude, longitude} = origin;
    return {...origin, id:`gps:${latitude},${longitude}`, isGps:true, marineEligible:false,
        name:origin.placeName || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`};
}

// Restores coordinates without requesting device permission or a new GPS fix.
function restoreDashboardGps(origin) {
    const generation = ++dashboardLocationGeneration;
    return activateDashboardGps(dashboardGpsPoint(origin), generation);
}

function clearDashboardGps() {
    ++dashboardLocationGeneration;
    dashboardGpsLocation = null;
    dashboardCoastCheck = null;
    const button = document.getElementById("dashboardUseLocation");
    if (button) { button.disabled = false; button.setAttribute("aria-pressed", "false"); }
    const status = document.getElementById("dashboardLocationStatus");
    if (status) status.textContent = "";
}

async function lookupDashboardPlace(point) {
    const key = `${point.latitude.toFixed(4)},${point.longitude.toFixed(4)}`;
    if (dashboardPlaceCache.has(key)) return dashboardPlaceCache.get(key);
    const wait = Math.max(0, dashboardPlaceNextRequest - Date.now());
    dashboardPlaceNextRequest = Date.now() + wait + 1100;
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.search = new URLSearchParams({format:"jsonv2", lat:point.latitude, lon:point.longitude,
        zoom:14, addressdetails:1, "accept-language":"pt"});
    const response = await fetch(url.href, {signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error("Place lookup failed");
    const payload = await response.json();
    const address = payload.address;
    const name = ["neighbourhood", "quarter", "suburb", "city_district", "hamlet", "village", "town", "city", "municipality", "county", "state", "country"]
        .map(key => address?.[key]).find(value => typeof value === "string" && value.trim())?.trim();
    if (typeof name !== "string" || !name.trim()) throw new Error("No settlement returned");
    dashboardPlaceCache.set(key, name);
    return name;
}

async function lookupDashboardCoast(point, generation = dashboardLocationGeneration) {
    const check = {status:"checking", radiusKm:DASHBOARD_GPS_COAST_RADIUS_METRES / 1000,
        source:"local-portugal-coastline", distanceKm:null};
    if (generation === dashboardLocationGeneration) dashboardCoastCheck = check;
    try {
        const result = await portugalCoastline.lookup(point);
        if (generation !== dashboardLocationGeneration) return false;
        Object.assign(check, result);
        if (result.distanceKm === null) {
            check.status = "outside-coverage";
            return false;
        }
        const matched = result.distanceKm <= check.radiusKm;
        check.status = matched ? "coast-within-radius" : "no-coast-within-radius";
        return matched;
    } catch (error) {
        check.status = "lookup-failed";
        check.error = error.message;
        throw error;
    }
}

async function useDashboardGps() {
    const generation = ++dashboardLocationGeneration;
    const button = document.getElementById("dashboardUseLocation");
    const status = document.getElementById("dashboardLocationStatus");
    button.disabled = true;
    status.textContent = translate("gpsLocating");
    try {
        if (!navigator.geolocation) throw new Error("unsupported");
        const position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject,
            {enableHighAccuracy:true, timeout:15000, maximumAge:0}));
        if (generation !== dashboardLocationGeneration) return;
        const {latitude, longitude} = position.coords;
        if (!validDashboardCoordinates({latitude, longitude})) throw new Error("Invalid GPS coordinates");
        if (dashboardGpsLocation && straightLineDistanceKm(dashboardGpsLocation,{latitude,longitude})<
            DASHBOARD_GPS_MIN_CHANGE_KM) {
            status.textContent = translate("gpsUnchanged");
            if (dashboardCoastCheck?.status==="lookup-failed") {
                const point=dashboardGpsLocation;
                const eligible=await lookupDashboardCoast(point,generation).catch(()=>false);
                if (eligible && generation===dashboardLocationGeneration) {
                    point.marineEligible=true;
                    await displayBeach(point.id);
                }
            }
            return;
        }
        await activateDashboardGps(dashboardGpsPoint({latitude, longitude, capturedAt:Date.now(),
            timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}), generation);
    } catch (error) {
        if (generation === dashboardLocationGeneration) {
            const message=translate(error.code === 1 ? "gpsDenied" : "gpsUnavailable");
            status.textContent = dashboardGpsLocation ? message+" "+translate("gpsLastFix") : message;
        }
    } finally {
        if (generation === dashboardLocationGeneration) button.disabled = false;
    }
}

async function activateDashboardGps(point, generation) {
    dashboardGpsLocation = point;
    dashboardCoastCheck = null;
    document.getElementById("dashboardUseLocation")?.setAttribute("aria-pressed", "true");
    const status = document.getElementById("dashboardLocationStatus");
    if (status) status.textContent = "";
    saveDashboardOrigin(point);
    // Weather starts immediately; place names and coastline resolve independently.
    const weather = displayBeach(point.id);
    const place = point.placeName ? Promise.resolve() : lookupDashboardPlace(point).then(name => {
        if (generation !== dashboardLocationGeneration) return;
        point.name = point.placeName = name;
        saveDashboardOrigin(point);
        if (currentDashboardData?.beach.id === point.id) currentDashboardData.beach.name = name;
        renderCurrentDashboard();
    }).catch(() => {});
    const coast = lookupDashboardCoast(point, generation).then(async marineEligible => {
        if (generation !== dashboardLocationGeneration || !marineEligible) return;
        point.marineEligible = true;
        await displayBeach(point.id);
    }).catch(() => {});
    await Promise.allSettled([weather, place, coast]);
}
