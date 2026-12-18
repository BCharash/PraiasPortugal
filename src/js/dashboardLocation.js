/* GPS is a temporary dashboard origin; beach selection and storage remain independent. */
let dashboardGpsLocation = null;
let dashboardLocationGeneration = 0;
const dashboardPlaceCache = new Map();
let dashboardPlaceNextRequest = 0;
// Marine data is eligible at or within 5 km of the mapped shoreline.
const DASHBOARD_GPS_COAST_RADIUS_METRES = 5000;
// Inspect getDashboardCoastCheck() in the browser console without page messages.
let dashboardCoastCheck = null;
function getDashboardCoastCheck() {
    return dashboardCoastCheck ? structuredClone(dashboardCoastCheck) : null;
}

function getDashboardLocation() {
    return dashboardGpsLocation ?? findBeach(appState.selectedBeachId);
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
    const name = address?.city || address?.town || address?.village || address?.hamlet || address?.municipality;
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
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw new Error("Invalid GPS coordinates");
        const point = {id:`gps:${latitude},${longitude}`, latitude, longitude, isGps:true,
            name:`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, marineEligible:false,
            timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone};
        dashboardGpsLocation = point;
        button.setAttribute("aria-pressed", "true");
        status.textContent = "";
        // Weather and sky start immediately while coast/name lookup runs separately.
        const weather = displayBeach(point.id);
        const place = lookupDashboardPlace(point).then(name => {
            if (generation !== dashboardLocationGeneration) return;
            point.name = name;
            if (currentDashboardData?.beach.id === point.id) currentDashboardData.beach.name = name;
            renderCurrentDashboard();
        }).catch(() => {});
        const coast = lookupDashboardCoast(point, generation).then(async marineEligible => {
            if (generation !== dashboardLocationGeneration) return;
            if (!marineEligible) return;
            point.marineEligible = true;
            await displayBeach(point.id);
        }).catch(() => {});
        await Promise.allSettled([weather, place, coast]);
    } catch (error) {
        if (generation === dashboardLocationGeneration)
            status.textContent = translate(error.code === 1 ? "gpsDenied" : "gpsUnavailable");
    } finally {
        if (generation === dashboardLocationGeneration) button.disabled = false;
    }
}
