const LIGHTNING_RADIUS_OPTIONS = [10, 20, 30, 50, 100];
const LIGHTNING_WINDOW_OPTIONS = [15, 30, 60];
const LIGHTNING_EARTH_RADIUS_KM = 6371;
const LIGHTNING_MINUTE_MS = 60000;
const LIGHTNING_LOCAL_MAX_AGE_MS = 6 * LIGHTNING_MINUTE_MS;
const LIGHTNING_CURRENT_MS = 8 * LIGHTNING_MINUTE_MS;
const LIGHTNING_DELAYED_MS = 12 * LIGHTNING_MINUTE_MS;
const LUSO_LIGHTNING_URL = "https://lusometeo.com/wp-json/luso-meteo/v1/descargas";
const CLOUDFLARE_LIGHTNING_URL = "https://praias-lightning.devbillec.workers.dev/lightning";
const LIGHTNING_BODY_LIMIT = 2_000_000;
const lightningFeeds = {
    cloudflare: {name:"IPMA via Cloudflare", currentMs:180000, freshMs:300000},
    luso: {name:"Luso Meteo", currentMs:LIGHTNING_CURRENT_MS, freshMs:LIGHTNING_DELAYED_MS},
    local: {name:"IPMA (localhost)", currentMs:LIGHTNING_LOCAL_MAX_AGE_MS, freshMs:LIGHTNING_LOCAL_MAX_AGE_MS}
};
let lightningSampleEvents = null;
let lightningExpiryTimer;
let lightningLocalEnabled = false;
let lightningPollTimer;
let lightningRequest = null;
let lightningMapData;
let lightningMap;
let lightningMapLayers;
let lightningMapBoundsKey;
let lightningMapRenderKey;

function updateLightningMap(data) {
    lightningMapData = data;
    if (!lightningMap || !document.getElementById("lightningMapDialog").open) return;
    const renderKey = data && JSON.stringify([data.latitude, data.longitude, data.radius,
        data.source, data.language, data.timeZone,
        data.events.map(event => [event.instantMs, event.latitude, event.longitude])]);
    if (renderKey === lightningMapRenderKey) return;
    lightningMapRenderKey = renderKey;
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
        updateDashboardLightning();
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
    lightningMapRenderKey = undefined;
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
        // The public IPMA feed supplies no event ID. Match exact normalized time and coordinates.
        const id = local ? [event.instantMs, event.latitude, event.longitude].join("/") : point.id;
        if (seen.has(id)) continue;
        seen.add(id);
        events.push({...event, id});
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
    throw new Error("Invalid IPMA snapshot envelope.");
}

function preferredLightningFeed() {
    return lightningLocalEnabled ? "local" : appState.settings.lightningFeed === "luso-only" ? "luso" : "cloudflare";
}

function lightningSourceTime(snapshot) {
    return snapshot.feed === "local" ? Math.min(snapshot.updated, snapshot.checked) : snapshot.updated;
}

function lightningFreshness(snapshot, now) {
    if (!snapshot) return "unavailable";
    const age = now - lightningSourceTime(snapshot);
    const feed = lightningFeeds[snapshot.feed];
    return age <= feed.currentMs ? "current" : age <= feed.freshMs ? "delayed" : "stale";
}

function activeLightningSnapshot(now = Date.now()) {
    const preferred = lightningFeeds[preferredLightningFeed()];
    const primary = preferred.snapshot;
    if (preferred !== lightningFeeds.cloudflare ||
        (!preferred.error && lightningFreshness(primary, now) === "current")) return primary;
    const fallback = lightningFeeds.luso.snapshot;
    if (["current", "delayed"].includes(lightningFreshness(fallback, now))) return fallback;
    if (!primary || (fallback && fallback.updated > primary.updated)) return fallback;
    return primary;
}

function lightningFeedName(snapshot = activeLightningSnapshot()) {
    return lightningFeeds[snapshot?.feed ?? preferredLightningFeed()].name;
}

function lightningRetryAfter(value, now) {
    if (!value) return -Infinity;
    if (/^\d+$/.test(value)) return now + Number(value) * 1000;
    const date = Date.parse(value);
    return Number.isFinite(date) ? date : -Infinity;
}

function lightningDue(feed) {
    const interval = feed === "local" ? 30000 : LIGHTNING_MINUTE_MS;
    const state = lightningFeeds[feed];
    return Math.max((state.attempt ?? -Infinity) + interval, state.retryAt ?? -Infinity);
}

function needsLightningFallback(now) {
    const primary = lightningFeeds.cloudflare;
    return Boolean(primary.error) || lightningFreshness(primary.snapshot, now) !== "current";
}

function scheduleLightningRefresh() {
    clearTimeout(lightningPollTimer);
    if (document.hidden || lightningRequest) return;
    const preferred = preferredLightningFeed();
    let due = lightningDue(preferred);
    if (preferred === "cloudflare") {
        const primary = lightningFeeds.cloudflare.snapshot;
        const fallbackDue = needsLightningFallback(Date.now()) ? lightningDue("luso") :
            Math.max(lightningDue("luso"), lightningSourceTime(primary) + lightningFeeds.cloudflare.currentMs + 1);
        due = Math.min(due, fallbackDue);
    }
    lightningPollTimer = setTimeout(() => void refreshLightning(),
        Math.min(2147483647, Math.max(0, due - Date.now())));
}

async function readLightningJson(response) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    let json = "";
    try {
        while (true) {
            const {done, value} = await reader.read();
            if (done) return JSON.parse(json + decoder.decode());
            size += value.byteLength;
            if (size > LIGHTNING_BODY_LIMIT) {
                await reader.cancel();
                throw new Error("Lightning snapshot too large.");
            }
            json += decoder.decode(value, {stream:true});
        }
    } finally {
        reader.releaseLock();
    }
}

async function checkLightningFeed(feed) {
    const state = lightningFeeds[feed];
    const now = Date.now();
    if (document.hidden || now < lightningDue(feed)) return;
    state.attempt = now;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    let retryAfter = -Infinity;
    let error = {key:"lightningFetchFailed"};
    try {
        const url = feed === "local" ? "./labs/lightning-local-current.json" :
            feed === "cloudflare" ? CLOUDFLARE_LIGHTNING_URL : lusoLightningUrl(window.location.origin, now);
        const response = await fetch(url, {cache:"no-store", credentials:"omit", signal:controller.signal});
        if (feed === "local" && response.status === 404 && !state.snapshot) return;
        if (!response.ok) {
            retryAfter = lightningRetryAfter(response.headers.get("Retry-After"), Date.now());
            error = {key:"lightningHttpFailed", status:response.status};
            throw new Error("Lightning snapshot could not be read.");
        }
        error = {key:"lightningInvalidData"};
        const raw = await readLightningJson(response);
        const received = Date.now();
        if (feed === "cloudflare" && raw?.success === true && raw.mode === "live" &&
            Number.isFinite(raw.refresh_in_seconds) && raw.refresh_in_seconds > 0) {
            retryAfter = received + Math.min(raw.refresh_in_seconds, 1800) * 1000;
        }
        const snapshot = feed === "cloudflare" ? parseCloudflareLightning(raw, received) :
            parseLightningSnapshot(raw, feed === "local", received);
        if (state.snapshot && snapshot.updated < state.snapshot.updated)
            throw new Error("Older lightning source snapshot.");
        state.snapshot = {...snapshot, feed, coverage:feed === "local" ? undefined : "unknown"};
        state.error = null;
        state.failures = 0;
        // A current scheduled snapshot is usable even while the next acquisition is pending.
        // On delayed/stale results, wait for the Worker's advertised acquisition window.
        state.retryAt = feed === "cloudflare" && lightningFreshness(state.snapshot, received) !== "current" ?
            retryAfter : -Infinity;
    } catch (failure) {
        state.error = controller.signal.aborted ? {key:"lightningTimeout"} : error;
        state.failures = (state.failures ?? 0) + 1;
        const maxExponent = feed === "cloudflare" ? 5 : 3;
        const backoff = (feed === "local" ? 30000 : LIGHTNING_MINUTE_MS) *
            2 ** Math.min(state.failures, maxExponent);
        state.retryAt = Math.max(Date.now() + backoff, retryAfter);
    } finally {
        clearTimeout(timeout);
    }
}

async function refreshLightning() {
    if (document.hidden || lightningRequest) return;
    const preferred = preferredLightningFeed();
    const now = Date.now();
    if (now < lightningDue(preferred) && !(preferred === "cloudflare" &&
        needsLightningFallback(now) && now >= lightningDue("luso"))) {
        scheduleLightningRefresh();
        return;
    }
    clearTimeout(lightningPollTimer);
    lightningRequest = true;
    try {
        updateDashboardLightning();
        await checkLightningFeed(preferred);
        if (preferredLightningFeed() === "cloudflare" && needsLightningFallback(Date.now()))
            await checkLightningFeed("luso");
    } finally {
        lightningRequest = null;
        scheduleLightningRefresh();
        updateDashboardLightning();
    }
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
        const {distanceKm,bearing}=directionalSky.horizontal(beach,event);
        if (distanceKm > radiusKm + 1e-8) continue;
        const observation = {...event, distanceKm,bearing};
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
            updateDashboardLightning();
        });
    }
    const params = new URLSearchParams(location.search);
    const dev = params.has("dev");
    lightningLocalEnabled = dev && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
        ["http:", "https:"].includes(location.protocol);
    const feed = document.getElementById("lightningFeed");
    feed.disabled = lightningLocalEnabled;
    // Existing "luso" settings came from the old default. "luso-only" is an explicit override.
    if (appState.settings.lightningFeed !== "luso-only") appState.settings.lightningFeed = "cloudflare";
    feed.value = appState.settings.lightningFeed;
    feed.addEventListener("change", () => {
        appState.settings.lightningFeed = feed.value;
        saveSettings();
        updateDashboardLightning();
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
        const beach = getDashboardLocation();
        if (!beach) return;
        const now = Date.now();
        // Place the same sample events on the map throughout beach changes.
        lightningSampleEvents = [[8, 12], [16, 3], [24, 22], [45, 35]].map(([distanceKm, ageMinutes]) => ({
            latitude:beach.latitude + (distanceKm / LIGHTNING_EARTH_RADIUS_KM) * 180 / Math.PI,
            longitude:beach.longitude,
            instantMs:now - ageMinutes * LIGHTNING_MINUTE_MS
        }));
        updateDashboardLightning();
    });
    document.getElementById("lightningClearSample").addEventListener("click", () => {
        lightningSampleEvents = null;
        updateDashboardLightning();
    });
    updateDashboardLightning();
}

function updateDashboardLightning() {
    const beach=getDashboardLocation();
    clearTimeout(lightningExpiryTimer);
    const panel = document.getElementById("dashboardLightning");
    document.getElementById("lightningLoadSample").disabled = !beach;
    document.getElementById("lightningClearSample").hidden = !lightningSampleEvents;
    const now = Date.now();
    const {lightningRadiusKm:radius, lightningWindowMinutes:minutes, language} = appState.settings;
    const snapshot = activeLightningSnapshot(now);
    const freshness = lightningFreshness(snapshot, now);
    const current = freshness === "current";
    const liveEvents = current || freshness === "delayed" ? snapshot.events : null;
    const source = snapshot && lightningFeeds[snapshot.feed];
    const format = new Intl.DateTimeFormat(language, {
        timeZone:beach?.timeZone || environmentContext.timeZone(), month:"short", day:"numeric",
        hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"
    });
    const preferred = preferredLightningFeed();
    const lines = {
        Provider: snapshot ? translate(snapshot.feed === preferred ? "lightningSelectedProvider" : "lightningFallbackProvider")
            .replace("{provider}", source.name) : "",
        Status: snapshot ? translate(current ? "lightningCurrent" : liveEvents ? "lightningDelayed" : "lightningStale") :
            translate(lightningLocalEnabled && !lightningFeeds.local.error ? "lightningLocalWaiting" : "lightningUnavailable"),
        Detections: Number.isFinite(snapshot?.latest) ?
            translate("lightningLatestInSnapshot").replace("{time}", format.format(snapshot.latest)) :
            snapshot ? translate("lightningEmptySnapshot") : "",
        Coverage: snapshot ? translate("lightningCoverageUnknown") : "",
        Timestamps: snapshot ? translate("lightningTimestamps")
            .replace("{source}", format.format(snapshot.updated))
            .replace("{provider}", format.format(snapshot.checked)) : "",
        Check: lightningRequest ? translate("lightningChecking") : ""
    };
    for (const [field, value] of Object.entries(lines)) {
        const node = document.getElementById("lightningRefresh" + field);
        if (node.textContent !== value) node.textContent = value;
    }

    const secondary = [];
    const diagnostics = preferred === "cloudflare" && needsLightningFallback(now) ? ["cloudflare", "luso"] : [preferred];
    for (const feed of diagnostics) {
        const state = lightningFeeds[feed];
        const provider = translate(feed === preferred ? "lightningSelectedProvider" : "lightningFallbackProvider")
            .replace("{provider}", state.name);
        if (state.error) secondary.push(provider + " · " + translate("lightningLastFailure")
            .replace("{time}", format.format(state.attempt))
            .replace("{error}", translate(state.error.key).replace("{status}", state.error.status)));
        else if (feed === preferred && snapshot?.feed !== feed && state.snapshot) {
            const health = lightningFreshness(state.snapshot, now);
            secondary.push(provider + " · " + translate(health === "delayed" ? "lightningDelayed" : "lightningStale"));
        }
    }
    updateRefreshDiagnosticLines(document.getElementById("lightningRefreshDiagnostics"), secondary);
    const nextFreshness = liveEvents ? lightningSourceTime(snapshot) + (current ? source.currentMs : source.freshMs) + 1 : Infinity;
    const events = lightningSampleEvents ?? liveEvents;
    document.getElementById("lightningSampleLabel").hidden = !lightningSampleEvents;
    document.getElementById("lightningSource").hidden = Boolean(lightningSampleEvents) || !liveEvents;
    document.getElementById("lightningLusoCredit").hidden = snapshot?.feed !== "luso";
    document.getElementById("lightningCloudflareCredit").hidden = snapshot?.feed !== "cloudflare";
    const summary = beach && events && getLightningSummary(events, beach, radius, minutes, now);
    updateLightningMap(beach && {
        latitude:beach.latitude, longitude:beach.longitude, radius,
        source:lightningSampleEvents ? translate("lightningSample") : lightningFeedName(snapshot),
        events:summary?.observations ?? [],
        language, timeZone:beach.timeZone || environmentContext.timeZone()
    });
    panel.hidden = !summary?.count;
    if (panel.hidden) {
        panel.open = false;
        if (Number.isFinite(nextFreshness)) lightningExpiryTimer = setTimeout(
            () => updateDashboardLightning(), Math.max(0, nextFreshness - Date.now()));
        return;
    }
    const count = summary.count === 1 ? translate("lightningOneDetection")
        : translate("lightningDetections").replace("{count}", summary.count);
    document.getElementById("lightningSummary").textContent = translate("lightningSummary")
        .replace("{count}", count).replace("{radius}", radius).replace("{minutes}", minutes);
    const relative = new Intl.RelativeTimeFormat(language, {style:"short", numeric:"always"});
    const number = new Intl.NumberFormat(language, {maximumFractionDigits:1});
    const directions=language==="pt"?["N","NE","E","SE","S","SO","O","NO"]:
        ["N","NE","E","SE","S","SW","W","NW"];
    for (const [id, event] of [["lightningNearest", summary.nearest], ["lightningLatest", summary.latest]]) {
        const age = Math.floor((now - event.instantMs) / LIGHTNING_MINUTE_MS);
        const direction=event.distanceKm>1e-8 ? " "+directions[Math.round(event.bearing/45)%8] : "";
        document.getElementById(id).textContent =
            `${translate(id)} · ${number.format(event.distanceKm)} km${direction} · ${relative.format(-age, "minute")}`;
    }
    const nextMinute = now + LIGHTNING_MINUTE_MS - (now - summary.latest.instantMs) % LIGHTNING_MINUTE_MS;
    lightningExpiryTimer = setTimeout(() => updateDashboardLightning(),
        Math.max(0, Math.min(summary.nextExpiry, nextMinute, nextFreshness) - Date.now()));
}
