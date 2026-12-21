// Regional model wind in east/north components, in km/s. No visual perturbation.
const cloudWind = (() => {
    const hourMs = 3600000;
    const radians = Math.PI / 180;
    const missing = Object.freeze({e:0, n:0, source:"unavailable"});
    const mix = (a, b, t) => ({e:a.e+(b.e-a.e)*t, n:a.n+(b.n-a.n)*t});

    // Pressure levels carry geopotential height in metres and meteorological
    // from-direction in degrees. Speed units are mandatory for each payload.
    function prepare(input, instantMs, mode = "live", asOfMs = instantMs) {
        const initializedAtMs = input?.initializedAtMs ?? input?.issuedAtMs;
        if (input?.schemaVersion !== 1 || input.mode !== mode ||
            typeof input.provider !== "string" || typeof input.model !== "string" ||
            !Number.isFinite(instantMs) || !Number.isFinite(initializedAtMs) ||
            !Number.isFinite(asOfMs) || initializedAtMs > Math.min(instantMs, asOfMs) ||
            (mode === "live" && !(input.expiresAtMs > asOfMs)) ||
            !["m/s", "km/h"].includes(input.speedUnit) || !Array.isArray(input.columns)) return null;
        const factor = input.speedUnit === "m/s" ? .001 : 1/3600;
        const columns = [];
        for (const column of input.columns) {
            if (!Number.isFinite(column.latitude) || Math.abs(column.latitude)>90 ||
                !Number.isFinite(column.longitude) || Math.abs(column.longitude)>180 ||
                !(column.supportKm > 0 && column.supportKm <= 200) || !Array.isArray(column.frames)) continue;
            const frames = column.frames.filter(frame => Number.isFinite(frame.validTimeMs) &&
                frame.validTimeMs >= initializedAtMs && Array.isArray(frame.levels))
                .sort((a,b) => a.validTimeMs-b.validTimeMs);
            const next = frames.findIndex(frame => frame.validTimeMs >= instantMs);
            if (next < 0) continue;
            const right = frames[next], left = right.validTimeMs === instantMs ? right : frames[next-1];
            if (!left || right.validTimeMs - left.validTimeMs > 3*hourMs) continue;
            const decode = frame => frame.levels.filter(level => Number.isFinite(level?.heightMetres) &&
                (!Number.isFinite(column.surfaceHeightMetres) || level.heightMetres >= column.surfaceHeightMetres) &&
                Number.isFinite(level.speed) && level.speed >= 0 &&
                Number.isFinite(level.fromDegrees) && level.fromDegrees >= 0 && level.fromDegrees <= 360)
                .map(level => ({h:level.heightMetres/1000, e:-level.speed*factor*Math.sin(level.fromDegrees*radians),
                    n:-level.speed*factor*Math.cos(level.fromDegrees*radians)}))
                .sort((a,b) => a.h-b.h);
            const low = decode(left), high = left === right ? low : decode(right);
            if (!low.length || !high.length) continue;
            columns.push({latitude:column.latitude, longitude:column.longitude, supportKm:column.supportKm,
                low, high, timeWeight:left === right ? 0 : (instantMs-left.validTimeMs)/(right.validTimeMs-left.validTimeMs)});
        }
        if (!columns.length) return null;
        const vertical = (profile, heightKm) => {
            const index = profile.findIndex(level => level.h >= heightKm);
            if (index < 0) return null;
            const right = profile[index];
            if (right.h === heightKm) return right;
            if (index === 0) return null;
            const left = profile[index-1];
            return mix(left,right,(heightKm-left.h)/(right.h-left.h));
        };
        return Object.freeze({
            mode, provider:input.provider, model:input.model, initializedAtMs,
            issuedAtMs:input.issuedAtMs ?? null, validTimeMs:instantMs,
            at(latitude, longitude, heightKm) {
                if (![latitude, longitude, heightKm].every(Number.isFinite)) return missing;
                let e = 0, n = 0, total = 0;
                for (const column of columns) {
                    const dLat = (column.latitude-latitude)*radians;
                    const dLon = (column.longitude-longitude)*radians;
                    const a = Math.sin(dLat/2)**2 + Math.cos(latitude*radians) *
                        Math.cos(column.latitude*radians)*Math.sin(dLon/2)**2;
                    const distance = 12742*Math.asin(Math.sqrt(Math.max(0, Math.min(1, a))));
                    if (distance > column.supportKm) continue;
                    const low = vertical(column.low,heightKm), high = vertical(column.high,heightKm);
                    if (!low || !high) continue;
                    const vector = mix(low,high,column.timeWeight);
                    if (distance < .001) return {...vector, source:"regional-profile"};
                    const weight = 1/Math.max(1,distance)**2;
                    e += vector.e*weight;
                    n += vector.n*weight;
                    total += weight;
                }
                return total ? {e:e/total, n:n/total, source:"regional-profile"} : missing;
            }
        });
    }

    return Object.freeze({prepare});
})();
