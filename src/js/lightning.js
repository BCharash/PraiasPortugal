const LIGHTNING_RADIUS_OPTIONS = [10, 20, 30, 50, 100];
const LIGHTNING_WINDOW_OPTIONS = [15, 30, 60];
const LIGHTNING_EARTH_RADIUS_KM = 6371;
const LIGHTNING_MINUTE_MS = 60000;
const LIGHTNING_MAX_AGE_MS = 6 * LIGHTNING_MINUTE_MS;
const LUSO_LIGHTNING_URL = "https://lusometeo.com/wp-json/luso-meteo/v1/descargas";
let lightningSampleEvents = null;
let lightningExpiryTimer;
let lightningLocalEnabled = false;
let lightningPollInterval = 2 * LIGHTNING_MINUTE_MS;
let lightningPending = false;
let lightningSnapshot = null;
let lightningLastAttempt = -Infinity;

function parseLightningSnapshot(raw, local) {
    if (!Array.isArray(raw?.events) || (local ? raw.status !== "snapshot" :
        raw.schema !== "lm-descargas-ipma-v1" || raw.source !== "IPMA" || raw.collector?.ok !== true)) {
        throw new Error("Lightning source did not return a usable snapshot.");
    }
    const updated = Date.parse(local ? raw.sourceUpdatedAtUtc : raw.source_updated_utc);
    const checked = Date.parse(local ? raw.checkedAtUtc : raw.fetched_utc);
    if (!Number.isFinite(updated) || !Number.isFinite(checked))
        throw new Error("Lightning snapshot timestamps are missing.");
    const events = [];
    const seen = new Set();
    for (const point of raw.events) {
        const event = local ? point : {
            latitude:point?.lat, longitude:point?.lon, instantMs:point?.t * 1000
        };
        if (!event || !Number.isFinite(event.latitude) || !Number.isFinite(event.longitude) ||
            !Number.isFinite(event.instantMs) || Math.abs(event.latitude) > 90 || Math.abs(event.longitude) > 180 ||
            (!local && (typeof point.id !== "string" || !point.id || !Number.isFinite(point.t)))) {
            throw new Error("Invalid lightning detection.");
        }
        if (!local && seen.has(point.id)) continue;
        if (!local) seen.add(point.id);
        events.push(event);
    }
    return {updated, checked, events};
}

async function refreshLightning(force = false) {
    if (lightningPending || document.hidden || appState.currentPage !== "dashboard" ||
        (!force && Date.now() - lightningLastAttempt < lightningPollInterval - 250)) return;
    lightningPending = true;
    lightningLastAttempt = Date.now();
    try {
        const url = lightningLocalEnabled ? "./labs/lightning-local-current.json" : LUSO_LIGHTNING_URL;
        const response = await fetch(url, {
            cache:lightningLocalEnabled ? "no-store" : "default",
            credentials:"omit", signal:AbortSignal.timeout(5000)
        });
        if (lightningLocalEnabled && response.status === 404) {
            lightningSnapshot = null;
        } else {
            if (!response.ok) throw new Error("Lightning snapshot could not be read.");
            lightningSnapshot = parseLightningSnapshot(await response.json(), lightningLocalEnabled);
        }
    } catch {
        lightningSnapshot = {error:true};
    } finally {
        lightningPending = false;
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
    const dev = new URLSearchParams(location.search).has("dev");
    lightningLocalEnabled = dev && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
        ["http:", "https:"].includes(location.protocol);
    if (lightningLocalEnabled) lightningPollInterval = 30000;
    setInterval(() => void refreshLightning(), lightningPollInterval);
    document.addEventListener("visibilitychange", () => void refreshLightning());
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
    const freshUntil = snapshot?.events && Math.min(snapshot.updated, snapshot.checked) + LIGHTNING_MAX_AGE_MS;
    const liveEvents = freshUntil > now ? snapshot.events : null;
    let status = translate("lightningUnavailable");
    if (lightningLocalEnabled && !snapshot) status = translate("lightningLocalWaiting");
    if (snapshot?.events) {
        const time = new Intl.DateTimeFormat(language, {
            timeZone:environmentContext.timeZone(), hour:"2-digit", minute:"2-digit", second:"2-digit"
        }).format(snapshot.updated);
        status = translate(liveEvents ? "lightningLocalUpdated" : "lightningLocalStale").replace("{time}", time);
    }
    if (!lightningLocalEnabled) status += " · Luso Meteo";
    document.getElementById("lightningRefreshStatus").textContent = status;
    const events = lightningSampleEvents ?? liveEvents;
    document.getElementById("lightningSampleLabel").hidden = !lightningSampleEvents;
    document.getElementById("lightningSource").hidden = Boolean(lightningSampleEvents) || !liveEvents;
    document.getElementById("lightningLusoCredit").hidden = lightningLocalEnabled;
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
