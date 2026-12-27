// Shared regional bundle adapter. No network, polling or renderer dependencies.
const regionalAtmosphere = (() => {
    const hour = 3600000;
    const layers = ["low", "mid", "high"];
    const finite = Number.isFinite;
    const mainlandBounds = Object.freeze({south:36.8,north:42.2,west:-14.2,east:-7});
    const sharedModelUrl = "https://raw.githubusercontent.com/BCharash/PraiasPortugal/livesky-data/mainland-portugal-v1.json";

    function supportsMainland(beach) {
        return finite(beach?.latitude) && finite(beach?.longitude) &&
            beach.latitude >= mainlandBounds.south && beach.latitude <= mainlandBounds.north &&
            beach.longitude >= mainlandBounds.west && beach.longitude <= mainlandBounds.east;
    }

    async function readSharedModel(signal) {
        const response = await fetch(sharedModelUrl, {signal, credentials:"omit"});
        if (!response.ok) throw new Error(`Regional model HTTP ${response.status}`);
        const limit = 1_000_000;
        const reader = response.body?.getReader();
        if (!reader) throw new Error("Regional response has no readable body");
        const decoder = new TextDecoder("utf-8",{fatal:true});
        let body = "", length = 0;
        try {
            for (;;) {
                const {done,value} = await reader.read();
                if (done) break;
                length += value.byteLength;
                if (length > limit) throw new Error("Regional response exceeds size limit");
                body += decoder.decode(value,{stream:true});
            }
            const bundle = JSON.parse(body + decoder.decode());
            if (bundle?.region !== "mainland-portugal-v1" || !bundle.model || bundle.satellite) {
                throw new Error("Unexpected regional model product");
            }
            return bundle;
        } finally {
            await reader.cancel().catch(() => {});
        }
    }
    function freeze(value) {
        if (value && typeof value === "object") {
            Object.values(value).forEach(freeze);
            Object.freeze(value);
        }
        return value;
    }

    function accept(value, asOfMs) {
        const {bounds, model, satellite} = value ?? {};
        if (value?.schemaVersion !== 1 || value.mode !== "live" ||
            typeof value.region !== "string" || !value.region ||
            !finite(value.receivedAtMs) || value.receivedAtMs > asOfMs ||
            ![bounds?.south, bounds?.north, bounds?.west, bounds?.east].every(finite) ||
            bounds.south < -90 || bounds.north > 90 || bounds.west < -180 || bounds.east > 180 ||
            bounds.south >= bounds.north || bounds.west >= bounds.east || (!model && !satellite)) return null;
        if (model) {
            const columns = (list, isWind) => Array.isArray(list) && list.length <= 64 &&
                list.every(column => finite(column?.latitude) && Math.abs(column.latitude) <= 90 &&
                    finite(column.longitude) && Math.abs(column.longitude) <= 180 &&
                    column.supportKm > 0 && column.supportKm <= (isWind ? 200 : 25) &&
                    Array.isArray(column.frames) && column.frames.length <= 96 &&
                    column.frames.every((frame, i) => finite(frame?.validTimeMs) &&
                        frame.validTimeMs >= model.initializedAtMs &&
                        (!i || frame.validTimeMs > column.frames[i-1].validTimeMs) &&
                        (isWind ? Array.isArray(frame.levels) && frame.levels.length <= 30 :
                            !!frame.cover && typeof frame.cover === "object")));
            if (!finite(model.initializedAtMs) || model.initializedAtMs > value.receivedAtMs ||
                !(model.expiresAtMs > asOfMs) || !finite(model.expiresAtMs) ||
                typeof model.provider !== "string" || typeof model.product !== "string" ||
                !["m/s", "km/h"].includes(model.speedUnit) ||
                !columns(model.cloudColumns,false) || !columns(model.windColumns,true)) return null;
        }
        if (satellite) {
            const {grid} = satellite;
            if (satellite.schemaVersion !== 1 || satellite.mode !== "live" || satellite.kind !== "satellite" ||
                typeof satellite.provider !== "string" || typeof satellite.product !== "string" ||
                !finite(satellite.observedAtMs) || !finite(satellite.validTimeMs) ||
                satellite.observedAtMs > satellite.validTimeMs || satellite.validTimeMs > value.receivedAtMs ||
                !finite(satellite.expiresAtMs) || !(satellite.expiresAtMs > asOfMs) ||
                !Array.isArray(grid?.latitudes) || !Array.isArray(grid?.longitudes) ||
                !Array.isArray(grid.mask) || !Array.isArray(grid.topMetres) ||
                grid.mask.length !== grid.latitudes.length * grid.longitudes.length ||
                grid.mask.length !== grid.topMetres.length || grid.mask.length > 200000) return null;
        }
        return freeze(structuredClone(value));
    }

    function forLocation(bundle, beach, asOfMs, validTimeMs = asOfMs) {
        const bounds = bundle?.bounds;
        if (!bounds || !beach || beach.latitude < bounds.south || beach.latitude > bounds.north ||
            beach.longitude < bounds.west || beach.longitude > bounds.east) return null;
        const {model, satellite, receivedAtMs} = bundle;
        const valid = Math.floor(validTimeMs / 300000) * 300000;
        let directionalModel = null, windProfile = null;
        if (model && model.expiresAtMs > asOfMs && model.initializedAtMs <= asOfMs) {
            const shared = {schemaVersion:1, mode:"live", provider:model.provider,
                initializedAtMs:model.initializedAtMs, issuedAtMs:null,
                receivedAtMs:model.receivedAtMs ?? receivedAtMs, expiresAtMs:model.expiresAtMs};
            const points = model.cloudColumns.flatMap(column => {
                const index = column.frames.findIndex(frame => frame.validTimeMs >= valid);
                if (index < 0) return [];
                const right = column.frames[index];
                const left = valid === right.validTimeMs ? right : column.frames[index-1];
                if (!left || right.validTimeMs - left.validTimeMs > 3*hour) return [];
                const weight = left === right ? 0 : (valid-left.validTimeMs)/(right.validTimeMs-left.validTimeMs);
                const cover = Object.fromEntries(layers.map(layer => {
                    const a = left.cover[layer], b = right.cover[layer];
                    return [layer, finite(a) && finite(b) && a >= 0 && b >= 0 && a <= 100 && b <= 100 ?
                        a+(b-a)*weight : null];
                }));
                return [{latitude:column.latitude, longitude:column.longitude, supportKm:column.supportKm, cover,
                    lowerValidTimeMs:left.validTimeMs,upperValidTimeMs:right.validTimeMs}];
            });
            if (points.some(point => Object.values(point.cover).some(finite))) {
                directionalModel = freeze({...shared, product:model.product, kind:"model", validTimeMs:valid, points});
            }
            if (model.windColumns.length) {
                windProfile = Object.freeze({...shared, model:model.product, speedUnit:model.speedUnit, columns:model.windColumns});
            }
        }
        return {directionalModel, windProfile, satellite:validTimeMs === asOfMs &&
            satellite?.expiresAtMs > asOfMs ? satellite : null};
    }
    return Object.freeze({accept, forLocation, supportsMainland, readSharedModel});
})();
