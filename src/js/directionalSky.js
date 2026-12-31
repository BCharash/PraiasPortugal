/* Geographic cloud evidence for sky rendering and future atmospheric consumers. */
const directionalSky = (() => {
    const radiusKm = 6371;
    const radians = Math.PI / 180;
    const range = 125;
    const wrap = degrees => (degrees + 360) % 360;
    const gap = (left, right) => Math.abs(wrap(left - right + 180) - 180);
    const validCoordinate = (latitude, longitude) => Number.isFinite(latitude) &&
        Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180;

    function horizontal(observer, centre) {
        const latitude = observer.latitude * radians, other = centre.latitude * radians;
        const longitude = (centre.longitude - observer.longitude) * radians;
        const east = Math.cos(other) * Math.sin(longitude);
        const north = Math.cos(latitude) * Math.sin(other) - Math.sin(latitude) * Math.cos(other) * Math.cos(longitude);
        const up = Math.sin(latitude) * Math.sin(other) + Math.cos(latitude) * Math.cos(other) * Math.cos(longitude);
        return {bearing:wrap(Math.atan2(east, north) / radians),
            distanceKm:radiusKm * Math.atan2(Math.hypot(east, north), up)};
    }

    function elevation(distanceKm, heightKm, eyeHeightKm = 0) {
        const arc = distanceKm / radiusKm;
        const up = (radiusKm + heightKm) * Math.cos(arc) - radiusKm - eyeHeightKm;
        return Math.atan2(up, (radiusKm + heightKm) * Math.sin(arc)) / radians;
    }

    function destination(observer, east, north) {
        const arc = Math.hypot(east, north) / radiusKm, azimuth = Math.atan2(east, north);
        const latitude = observer.latitude * radians;
        const target = Math.asin(Math.sin(latitude) * Math.cos(arc) +
            Math.cos(latitude) * Math.sin(arc) * Math.cos(azimuth));
        const longitude = observer.longitude + Math.atan2(Math.sin(azimuth) * Math.sin(arc) * Math.cos(latitude),
            Math.cos(arc) - Math.sin(latitude) * Math.sin(target)) / radians;
        return {latitude:target / radians, longitude:wrap(longitude + 180) - 180};
    }

    function solarBearings(beach, clock) {
        const date = environmentContext.parseCivil(clock.civilTime);
        const {latitude, longitude} = beach;
        const offset = clock.utcOffsetSeconds;
        const times = getSolarHorizonTimes(date, latitude, longitude, offset);
        const bearing = time => time ? calculateSolarPosition(time, latitude, longitude, offset).azimuth : null;
        return {sunrise:bearing(times?.sunrise), sunset:bearing(times?.sunset)};
    }

    // Reserve room for the rest of the panorama before filling the solar sectors.
    // Round-robin across bearings keeps a single nearby bank from taking every slot.
    function representatives(plan, limit = 30) {
        const azimuths = [plan.solar.sunrise, plan.solar.sunset].filter(Number.isFinite);
        const prioritized = sample => azimuths.some(azimuth => gap(sample.bearing, azimuth) <= 12);
        const select = (samples, maximum, sectorWidth) => {
            const sectors = new Map(), selected = [];
            for (const sample of samples) {
                const key = Math.floor(sample.bearing / sectorWidth);
                if (!sectors.has(key)) sectors.set(key, []);
                sectors.get(key).push(sample);
            }
            for (let rank = 0; selected.length < maximum; rank++) {
                const before = selected.length;
                for (const sector of sectors.values()) {
                    if (sector[rank]) selected.push(sector[rank]);
                    if (selected.length >= maximum) break;
                }
                if (before === selected.length) break;
            }
            return selected;
        };
        const selectWithHorizon = (samples, maximum, sectorWidth) => {
            // Nearby, higher clouds must not take all the slots when the model
            // also supports a low apparent skyline in the same panorama.
            const low = select(samples.filter(sample => sample.topElevation <= 5),
                Math.ceil(maximum * .4), sectorWidth);
            const selected = new Set(low);
            return [...low,...select(samples.filter(sample => !selected.has(sample)),maximum-low.length,sectorWidth)];
        };
        const general = selectWithHorizon(plan.samples.filter(sample => !prioritized(sample)), Math.ceil(limit * .6), 12);
        const solar = selectWithHorizon(plan.samples.filter(prioritized), limit - general.length, 2.5);
        const chosen = new Set([...general, ...solar]);
        const remaining = limit - chosen.size;
        if (remaining > 0) {
            for (const sample of select(plan.samples.filter(sample => !chosen.has(sample)), remaining, 12)) chosen.add(sample);
        }
        return [...chosen];
    }

    function regularAxis(values) {
        if (!Array.isArray(values) || values.length < 2) return false;
        const step = values[1] - values[0];
        return step > 0 && values.every((value, i) =>
            Number.isFinite(value) && Math.abs(value - values[0] - i * step) < step * .001);
    }

    // Schema v1. Satellite axes ascend, rows are latitude-major. Mask 0/1 is
    // clear/cloud, all other codes are unknown. Tops are metres above sea level.
    // Model points describe local support only. Their intervening sectors are unknown.
    function derive(observer, input, {instantMs, asOfMs = instantMs, solar, replay = false} = {}) {
        if (!observer || !validCoordinate(observer.latitude, observer.longitude) ||
            input?.schemaVersion !== 1 || typeof input.provider !== "string" ||
            typeof input.product !== "string" || !Number.isFinite(instantMs) ||
            !Number.isFinite(input.validTimeMs) ||
            (replay ? input.mode !== "replay" || input.validTimeMs !== instantMs :
                input.mode !== "live" || input.validTimeMs > instantMs ||
                (!input.indexedGrid && (!Number.isFinite(input.expiresAtMs) || input.expiresAtMs <= asOfMs)))) return null;
        const satellite = input.kind === "satellite";
        const model = input.kind === "model";
        const grid = input.grid;
        const indexed = satellite ? input.indexedGrid : null;
        if (satellite && !indexed && (!regularAxis(grid?.longitudes) || !regularAxis(grid?.latitudes) ||
            grid.mask?.length !== grid.longitudes.length * grid.latitudes.length ||
            grid.topMetres?.length !== grid.mask.length ||
            !Number.isFinite(input.observedAtMs) || input.observedAtMs > input.validTimeMs)) return null;
        const initializedAtMs = input.initializedAtMs ?? input.issuedAtMs;
        if (model && (!Array.isArray(input.points) || !Number.isFinite(initializedAtMs) ||
            initializedAtMs > Math.min(input.validTimeMs, asOfMs))) return null;
        if (!satellite && !model) return null;

        const bins = new Map(), sun = [solar?.sunrise, solar?.sunset].filter(Number.isFinite);
        const halfRange = typeof CELESTIAL_AZIMUTH_HALF_RANGE === "number" ? CELESTIAL_AZIMUTH_HALF_RANGE : range;
        const widthAt = bearing => sun.some(azimuth => gap(bearing, azimuth) <= 12) ? 2.5 : 5;
        const diagnostics = {cloud:0, clear:0, unknown:0, belowHorizon:0};
        const window = {start:Math.min(180 - halfRange, ...sun), end:Math.max(180 + halfRange, ...sun)};
        function add(point, profile, topKm, baseKm, cover, footprintKm, windHeightKm) {
            const {bearing, distanceKm} = profile;
            if (distanceKm < 12 || distanceKm > 450 || bearing < window.start || bearing > window.end) return;
            const topElevation = elevation(distanceKm, topKm);
            if (topElevation <= 0) { diagnostics.belowHorizon++; return; }
            const baseElevation = Math.max(0, elevation(distanceKm, baseKm));
            const apparentElevation = (topElevation + baseElevation) / 2;
            if (apparentElevation > 25) return;
            const angularWidth = widthAt(bearing);
            const bin = [angularWidth, Math.floor(bearing / angularWidth), Math.floor(apparentElevation / 2.5)].join("/");
            const sample = {latitude:point.latitude, longitude:point.longitude, bearing, distanceKm, topKm, baseKm,
                topElevation, baseElevation, apparentElevation, cover, angularWidth, footprintKm,windHeightKm};
            const previous = bins.get(bin);
            if (!previous || distanceKm < previous.distanceKm) bins.set(bin, sample);
        }

        let knownAt = () => "unknown";
        if (indexed) {
            const mask=indexed.field("cloudMask"), height=indexed.field("cloudTop");
            if (mask?.definition.units!=="1" || height?.definition.units!=="m") return null;
            const validTop=index=>height.validity[index]===1 &&
                height.values[index]>0 && height.values[index]<=20000;
            const state=index=>index<0 || mask.validity[index]!==1 ? "unknown" :
                mask.values[index]===0 ? "clear" :
                mask.values[index]===1 && validTop(index) ? "cloud" : "unknown";
            knownAt=(east,north)=>state(indexed.cellAt(destination(observer,east,north)));
            const {height:rows,extent}=indexed.definition;
            const footprintKm=(extent.north-extent.south)/(rows-1)*radiusKm*radians;
            for(let index=0;index<mask.values.length;index++) {
                const status=state(index);
                diagnostics[status]++;
                if (status!=="cloud") continue;
                const point=indexed.position(index), top=height.values[index]/1000;
                // B5C15.7 sampled forecast wind 500 m below retrieved top.
                // The wind interpolator still requires vertical support.
                add(point,horizontal(observer,point),top,Math.max(0,top-1),1,footprintKm,Math.max(0,top-.5));
            }
        } else if (satellite) {
            const {longitudes:x, latitudes:y, mask, topMetres} = grid;
            const validTop = top => Number.isFinite(top) && top > 0 && top <= 20000;
            const state = index => mask[index] === 0 ? "clear" :
                mask[index] === 1 && validTop(topMetres[index]) ? "cloud" : "unknown";
            knownAt = (east, north) => {
                const point = destination(observer, east, north);
                const i = Math.round((point.longitude - x[0]) / (x[1] - x[0]));
                const j = Math.round((point.latitude - y[0]) / (y[1] - y[0]));
                return i >= 0 && i < x.length && j >= 0 && j < y.length ? state(j * x.length + i) : "unknown";
            };
            const footprintKm = (y[1] - y[0]) * radiusKm * radians;
            for (let j = 0; j < y.length; j++) {
                for (let i = 0; i < x.length; i++) {
                    const index = j * x.length + i, status = state(index);
                    diagnostics[status]++;
                    if (status !== "cloud") continue;
                    const point = {latitude:y[j], longitude:x[i]}, top = topMetres[index] / 1000;
                    add(point, horizontal(observer, point), top, Math.max(0, top - 1), 1, footprintKm);
                }
            }
        } else {
            const layers = [["low", 1.8, .4], ["mid", 5.5, 2.8], ["high", 10, 7]];
            for (const point of input.points) {
                if (!validCoordinate(point.latitude, point.longitude) ||
                    !Number.isFinite(point.supportKm) || point.supportKm <= 0 || point.supportKm > 25) continue;
                const position = horizontal(observer, point);
                for (const [layer, top, base] of layers) {
                    const cover = point.cover?.[layer];
                    if (!Number.isFinite(cover) || cover < 0 || cover > 100) diagnostics.unknown++;
                    else if (!cover) diagnostics.clear++;
                    else {
                        diagnostics.cloud++;
                        add(point, position, top, base, cover / 100, point.supportKm);
                    }
                }
            }
        }
        const priority = sample => sun.some(azimuth => gap(sample.bearing, azimuth) <= 12) ? 0 : 1;
        const samples = [...bins.values()].sort((a, b) => priority(a) - priority(b) ||
            a.distanceKm - b.distanceKm);
        return Object.freeze({schemaVersion:1, mode:input.mode, kind:input.kind,
            provider:input.provider, product:input.product, validTimeMs:input.validTimeMs,
            observedAtMs:input.observedAtMs ?? null, issuedAtMs:input.issuedAtMs ?? null,
            initializedAtMs:initializedAtMs ?? null,
            receivedAtMs:input.receivedAtMs ?? null, solar:Object.freeze({...solar}), window:Object.freeze(window),
            geometry:satellite ? "retrieved top, assumed 1 km depth" : "model cover, assumed layer heights",
            diagnostics:Object.freeze(diagnostics), knownAt, samples:Object.freeze(samples.map(Object.freeze))});
    }

    function mergeSatellite(observed, forecast) {
        if (!observed?.samples.length) return null;
        const satellite=representatives(observed,forecast?.samples.length?22:30);
        const untouched=forecast?.samples.filter(sample=>{
            const {bearing,distanceKm,topKm,baseKm}=sample;
            // Compare only observed anchors in the same angular footprint. In
            // particular, a retrieved top never clears lower forecast layers.
            return !satellite.some(top=>gap(bearing,top.bearing)<=Math.min(sample.angularWidth,top.angularWidth)/2 &&
                Math.abs(distanceKm-top.distanceKm)<=sample.footprintKm &&
                topKm>=top.topKm && baseKm<=top.topKm);
        }) ?? [];
        const background=untouched.length?representatives({...forecast,samples:untouched},8):[];
        return {...observed,kind:"satellite-hybrid",samples:[...satellite,...background],
            diagnostics:{...observed.diagnostics,satelliteAnchors:satellite.length,forecastAnchors:background.length,
                overlappingForecastCandidates:(forecast?.samples.length ?? 0)-untouched.length}};
    }

    return Object.freeze({derive, destination, elevation, horizontal, representatives, solarBearings,mergeSatellite});
})();
