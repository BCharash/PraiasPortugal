/* Developer-only integration for processed observations and supplied rendering algorithms. */
const experimentalCloudApplication = (() => {
    const finite = Number.isFinite;
    const validFraction = value => finite(value) && value>=0 && value<=1;
    const bands = ["low","mid","high"];

    function satelliteFeed(onChange, {request=fetch, now=Date.now} = {}) {
        let config, entry;
        function clear() {
            entry?.controller.abort();
            entry = null;
        }
        function configure(value) {
            let next = null;
            if (value) {
                const url = new URL(value.url,location.href);
                const loopback = ["localhost","127.0.0.1","[::1]"].includes(url.hostname);
                if (!(url.protocol==="https:" || url.protocol==="http:" && loopback) ||
                    url.username || url.password || !finite(value.maxAgeMs) || value.maxAgeMs<=0 ||
                    !finite(value.refreshMs) || value.refreshMs<=0 ||
                    !["raw","corrected"].includes(value.placement ?? "raw")) {
                    throw new TypeError("Invalid experimental satellite endpoint policy");
                }
                next = {url,maxAgeMs:value.maxAgeMs,refreshMs:value.refreshMs,placement:value.placement ?? "raw"};
            }
            clear();
            config = next;
            onChange();
        }
        function read(position) {
            if (!config) return {status:"endpoint-unconfigured"};
            const {latitude,longitude} = position;
            const key = latitude+"/"+longitude;
            if (entry?.key!==key) clear();
            if (entry && (entry.status==="loading" || now()-entry.requestedAtMs<config.refreshMs)) return entry.result;
            const previous = entry?.result.satellitePixels;
            const controller = new AbortController();
            const run = {key,controller,requestedAtMs:now(),status:"loading",
                result:{status:"endpoint-loading",satellitePixels:previous,satellitePolicy:config}};
            entry = run;
            const url = new URL(config.url);
            url.searchParams.set("lat",latitude);
            url.searchParams.set("lon",longitude);
            const timeout = setTimeout(()=>controller.abort(),10000);
            Promise.resolve().then(()=>request(url,{credentials:"omit",redirect:"error",signal:controller.signal}))
                .then(async response=>{
                    if (!response.ok) throw new Error("endpoint-unavailable");
                    const body = await response.text();
                    if (body.length>262144) throw new Error("endpoint-invalid-payload");
                    let payload;
                    try { payload = JSON.parse(body); } catch { throw new Error("endpoint-invalid-payload"); }
                    if (payload?.schemaVersion!==1 || payload.location?.latitude!==latitude ||
                        payload.location?.longitude!==longitude || !Array.isArray(payload.observations) ||
                        payload.observations.length>256) throw new Error("endpoint-invalid-payload");
                    const receivedAtMs = now();
                    return payload.observations.filter(pixel=>pixel && typeof pixel==="object")
                        .map(pixel=>({...pixel,receivedAtMs}));
                }).then(satellitePixels=>{
                    run.result = {status:"endpoint-ready",satellitePixels,satellitePolicy:config};
                }).catch(error=>{
                    run.result = {status:controller.signal.aborted?"endpoint-timeout":
                        error.message==="endpoint-invalid-payload"?error.message:"endpoint-unavailable",
                        satellitePolicy:config};
                }).finally(()=>{
                    clearTimeout(timeout);
                    if (entry!==run) return;
                    run.status = run.result.status;
                    run.requestedAtMs = now();
                    onChange();
                });
            return run.result;
        }
        return {configure,read,clear};
    }

    function satelliteReconstruction() {
        let cached, previousForecast, merged, revision=0;
        function reconstruct({evidence,baseline,clock}) {
            const grid=evidence.satelliteGrid, origin=evidence.origin;
            if (!grid?.usable || grid.fieldStatus.cloudTop?.reason || !origin) return null;
            const replay=evidence.satelliteReplayAtMs!==undefined;
            const instantMs=replay ? evidence.satelliteReplayAtMs : clock.instantMs;
            const key=[origin.latitude,origin.longitude,replay,
                Math.floor(instantMs/86400000)].join("/");
            if (cached?.identity!==grid.identity || cached.key!==key) {
                const solar=directionalSky.solarBearings(origin,replay ? environmentContext.clock(instantMs) : clock);
                cached={identity:grid.identity,key,plan:directionalSky.derive(origin,{
                    schemaVersion:1,kind:"satellite",mode:replay?"replay":"live",
                    provider:grid.provenance?.provider??"Satellite",product:grid.provenance?.product??grid.definition.id,
                    validTimeMs:replay?instantMs:grid.observedAtMs,observedAtMs:grid.observedAtMs,
                    receivedAtMs:grid.receivedAtMs,indexedGrid:grid
                },{instantMs,asOfMs:evidence.asOfMs,solar,replay})};
                previousForecast=undefined;
                merged=undefined;
            }
            if (previousForecast!==baseline.directional || merged===undefined) {
                previousForecast=baseline.directional;
                merged=directionalSky.mergeSatellite(cached.plan,previousForecast);
                if (merged) merged.geometryRevision=++revision;
            }
            return merged ? {directional:merged} : null;
        }
        reconstruct.inspect = ()=>({observed:cached?.plan,forecast:previousForecast,hybrid:merged});
        return reconstruct;
    }

    function rendering(algorithm, context) {
        if (!algorithm) return {status:"algorithm-unconfigured"};
        try {
            const result = algorithm(context);
            if (!result || typeof result!=="object" || typeof result.then==="function") {
                return {status:"algorithm-unavailable"};
            }
            const {directional,wind,solarTransmission} = result;
            const sampleValid = sample=>["bearing","distanceKm","topElevation","baseElevation","topKm","baseKm","cover","footprintKm","angularWidth"]
                .every(key=>finite(sample?.[key])) && validFraction(sample.cover) && sample.distanceKm>0 && sample.footprintKm>0 &&
                sample.angularWidth>0 && sample.angularWidth<180 && sample.topKm>=sample.baseKm &&
                sample.bearing>=0 && sample.bearing<360;
            const plan = Array.isArray(directional?.samples) && directional.samples.length<=256 &&
                directional.samples.every(sampleValid) && directional.solar && finite(directional.validTimeMs) &&
                typeof directional.knownAt==="function" && ["live","replay"].includes(directional.mode) ? {...directional,knownAt(...args) {
                    try {
                        const state = directional.knownAt(...args);
                        if (state==="clear" || state==="cloud") return state;
                    } catch {}
                    return "unknown";
                }} : undefined;
            const profile = typeof wind?.at==="function" ? {mode:wind.mode,at(...args) {
                try {
                    const value = wind.at(...args);
                    if (finite(value?.e) && finite(value?.n) && value.source!=="unavailable") {
                        return {e:value.e,n:value.n,source:value.source ?? "experimental"};
                    }
                } catch {}
                return context.baseline.wind?.at(...args) ?? {e:0,n:0,source:"unavailable"};
            }} : undefined;
            const opacity = {}, illumination = {};
            for (const layer of bands) {
                if (validFraction(result.opacityScale?.[layer])) opacity[layer] = result.opacityScale[layer];
                const value = result.illumination?.[layer];
                if (validFraction(value?.directScale) || validFraction(value?.diffuseScale)) {
                    illumination[layer] = {directScale:validFraction(value.directScale)?value.directScale:1,
                        diffuseScale:validFraction(value.diffuseScale)?value.diffuseScale:1};
                }
            }
            const transmission = validFraction(solarTransmission)?solarTransmission:undefined;
            const applied = [plan && "placement",profile && "motion",Object.keys(opacity).length && "transparency",
                transmission!==undefined && "solar-disk",Object.keys(illumination).length && "illumination"].filter(Boolean);
            return {status:applied.length?"algorithm-active":"algorithm-unavailable",applied,
                directional:plan,wind:profile,opacity,illumination,solarTransmission:transmission};
        } catch {
            return {status:"algorithm-failed"};
        }
    }

    return Object.freeze({satelliteFeed,rendering,satelliteReconstruction});
})();
