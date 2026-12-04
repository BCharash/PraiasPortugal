const LIGHTNING_RADIUS_OPTIONS = [10, 20, 30, 50, 100];
const LIGHTNING_WINDOW_OPTIONS = [15, 30, 60];
const LIGHTNING_EARTH_RADIUS_KM = 6371;
const LIGHTNING_MINUTE_MS = 60000;
const LIGHTNING_LOCAL_MAX_AGE_MS = 6 * LIGHTNING_MINUTE_MS;
let lightningSampleEvents = null;
let lightningExpiryTimer;
let lightningLocalEnabled = false;
let lightningLocalPending = false;
let lightningLocalSnapshot = null;

async function refreshLocalLightning() {
    if (!lightningLocalEnabled || lightningLocalPending || document.hidden) return;
    lightningLocalPending = true;
    try {
        const response = await fetch("./labs/lightning-local-current.json", {
            cache:"no-store", signal:AbortSignal.timeout(5000)
        });
        if (response.status === 404) {
            lightningLocalSnapshot = null;
        } else {
            if (!response.ok) throw new Error("Local snapshot could not be read.");
            const snapshot = await response.json();
            if (snapshot.status !== "snapshot" || !Array.isArray(snapshot.events)) {
                throw new Error("Local collector did not receive a snapshot.");
            }
            const updated = Date.parse(snapshot.sourceUpdatedAtUtc);
            const checked = Date.parse(snapshot.checkedAtUtc);
            if (!Number.isFinite(updated) || !Number.isFinite(checked))
                throw new Error("Local snapshot timestamps are missing.");
            const events = snapshot.events.filter(event => Number.isFinite(event?.latitude) &&
                Number.isFinite(event.longitude) && Number.isFinite(event.instantMs) &&
                Math.abs(event.latitude) <= 90 && Math.abs(event.longitude) <= 180);
            lightningLocalSnapshot = {updated, checked, events};
        }
    } catch {
        lightningLocalSnapshot = {error:true};
    } finally {
        lightningLocalPending = false;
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
    let count = 0;
    let nearest = null;
    let latest = null;
    let nextExpiry = Infinity;
    for (const event of events) {
        const expiry = event.instantMs + windowMs;
        if (event.instantMs > now || expiry <= now) continue;
        const distanceKm = getLightningDistanceKm(beach, event);
        if (distanceKm > radiusKm + 1e-8) continue;
        const observation = {...event, distanceKm};
        count++;
        if (!nearest || distanceKm < nearest.distanceKm) nearest = observation;
        if (!latest || event.instantMs > latest.instantMs) latest = observation;
        nextExpiry = Math.min(nextExpiry, expiry);
    }
    return {count, nearest, latest, nextExpiry};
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
    if (!new URLSearchParams(location.search).has("dev")) return;
    lightningLocalEnabled = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
        ["http:", "https:"].includes(location.protocol);
    if (lightningLocalEnabled) {
        void refreshLocalLightning();
        setInterval(refreshLocalLightning, 30000);
        document.addEventListener("visibilitychange", refreshLocalLightning);
    }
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
    const snapshot = lightningLocalSnapshot;
    const freshUntil = snapshot?.events && Math.min(snapshot.updated, snapshot.checked) + LIGHTNING_LOCAL_MAX_AGE_MS;
    const liveEvents = lightningLocalEnabled && freshUntil > now ? snapshot.events : null;
    let status = translate("lightningUnavailable");
    if (lightningLocalEnabled && !snapshot) status = translate("lightningLocalWaiting");
    if (lightningLocalEnabled && snapshot?.events) {
        const time = new Intl.DateTimeFormat(language, {
            timeZone:"Europe/Lisbon", hour:"2-digit", minute:"2-digit", second:"2-digit"
        }).format(snapshot.updated);
        status = translate(liveEvents ? "lightningLocalUpdated" : "lightningLocalStale").replace("{time}", time);
    }
    document.getElementById("lightningRefreshStatus").textContent = status;
    const events = lightningSampleEvents ?? liveEvents;
    document.getElementById("lightningSampleLabel").hidden = !lightningSampleEvents;
    document.getElementById("lightningSource").hidden = Boolean(lightningSampleEvents) || !liveEvents;
    const summary = beach && events && getLightningSummary(events, beach, radius, minutes, now);
    panel.hidden = !summary?.count;
    if (panel.hidden) {
        panel.open = false;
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
    const sourceExpiry = lightningSampleEvents ? Infinity : freshUntil;
    lightningExpiryTimer = setTimeout(() => updateDashboardLightning(currentDashboardData?.beach),
        Math.max(0, Math.min(summary.nextExpiry, nextMinute, sourceExpiry) - Date.now()));
}
