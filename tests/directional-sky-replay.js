// Loaded by the browser runner only when the original Mini LiveSky fixture is supplied.
async function checkDirectionalSkyReplay(fixture) {
    const assert = (condition, detail) => { if (!condition) throw new Error(detail); };
    const observer = {id:"santa-rita-sul-replay", latitude:39.171180, longitude:-9.358590};
    const latitudes = fixture.y.slice().reverse();
    const longitudes = fixture.x;
    const inputFor = frame => {
        const validTimeMs = Date.parse(frame.time);
        const maskBytes = atob(frame.mask), heightBytes = atob(frame.height);
        const mask = new Uint8Array(maskBytes.length), topMetres = new Uint16Array(maskBytes.length);
        for (let y = 0; y < latitudes.length; y++) {
            for (let x = 0; x < longitudes.length; x++) {
                const index = y * longitudes.length + x;
                const original = (latitudes.length - y - 1) * longitudes.length + x;
                mask[index] = maskBytes.charCodeAt(original);
                topMetres[index] = heightBytes.charCodeAt(2 * original) + 256 * heightBytes.charCodeAt(2 * original + 1);
            }
        }
        return {schemaVersion:1, mode:"replay", kind:"satellite", provider:"KNMI", product:"MTG-CPP",
            observedAtMs:validTimeMs, validTimeMs, grid:{longitudes, latitudes, mask, topMetres}};
    };
    const clockAt = instant => environmentContext.clock(instant, "Europe/Lisbon");
    const solarAt = instant => directionalSky.solarBearings(observer, clockAt(instant));
    const inputs = fixture.frames.map(inputFor);
    const plans = inputs.map(input => directionalSky.derive(observer, input, {
        replay:true, instantMs:input.validTimeMs, solar:solarAt(input.validTimeMs)
    }));
    assert(plans.length === 8 && plans.every(plan => plan.samples.length && plan.diagnostics.belowHorizon > 0),
        "All eight dated scans must produce visible and curvature-occluded evidence");
    assert(plans.at(-1).knownAt(-1200, 0) === "unknown", "Outside the crop is unknown");
    assert(!directionalSky.derive(observer, inputs[0], {instantMs:inputs[0].validTimeMs}),
        "A replay cannot enter a current production publication");
    const validTimeMs = Date.parse("2026-12-19T16:00:00Z");
    const points = fixture.model.map(site => {
        const hour = site.hourly.time.indexOf("2026-12-19T16:00");
        return {latitude:site.latitude, longitude:site.longitude, supportKm:8,
            cover:Object.fromEntries(["low","mid","high"].map(layer => [layer, site.hourly[`cloud_cover_${layer}`][hour]]))};
    });
    const model = directionalSky.derive(observer, {mode:"replay", kind:"model", schemaVersion:1,
        provider:"Open-Meteo", product:"ICON Global", issuedAtMs:Date.parse("2026-12-19T06:00:00Z"),
        validTimeMs, points}, {replay:true, instantMs:validTimeMs, solar:solarAt(validTimeMs)});
    assert(points.length === 16 && model.samples.length && model.kind === "model" &&
        model.knownAt(0, -20) === "unknown", "Sparse ICON points must not label unsampled directions clear");
    const summer = solarAt(Date.parse("2026-06-21T12:00:00Z"));
    const winter = plans[0].solar;
    assert(summer.sunrise < 90 && summer.sunset > 270 && winter.sunrise > 90 && winter.sunset < 270,
        "Solar priorities must follow seasonal astronomy");
    assert(directionalSky.elevation(150, 1) < 0 && directionalSky.elevation(150, 4) > 0,
        "Earth curvature must hide the low layer while leaving high cloud visible");
    const representatives = directionalSky.representatives(plans.at(-1));
    assert(representatives.length === 30 && representatives.some(sample => sample.bearing < 180) &&
        representatives.some(sample => Math.abs(sample.bearing - winter.sunset) < 12),
        "The sprite budget must cover eastern evidence as well as the sunset sector");

    const root = document.querySelector("#liveSkyScene .preview-sky");
    const requestCounts = () => JSON.stringify([serviceProbe.weatherRequests, serviceProbe.marineRequests]);
    const before = requestCounts();
    const adapter = createEnhancedSkyClouds(root);
    const render = plan => {
        const clock = clockAt(plan.validTimeMs);
        const sun = calculateSolarPosition(environmentContext.parseCivil(clock.civilTime),
            observer.latitude, observer.longitude, clock.utcOffsetSeconds);
        adapter.update(observer, null, sun, {speed:0, directional:plan, preview:true});
    };
    const waitForPixels = async () => {
        for (let i = 0; i < 120; i++) {
            if (root.hasAttribute("data-enhanced-clouds")) return;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw new Error("Directional scene did not become visible");
    };
    try {
        render(plans[0]);
        await waitForPixels();
        const canvas = root.querySelector(".preview-sky-enhanced-clouds");
        const pixels = () => canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
        const first = pixels();
        assert(first.some((value, i) => i % 4 === 3 && value > 0), "Satellite evidence must draw cloud pixels");
        for (const plan of plans.slice(1)) render(plan);
        await new Promise(resolve => setTimeout(resolve, 1000));
        assert(root.dataset.directionalValidTime === fixture.frames.at(-1).time.replace("Z", ".000Z"), "New scan time");
        assert(pixels().some((value, i) => value !== first[i]), "Spatial scene must change across scans");
        render(plans[0]);
        assert(root.dataset.directionalValidTime === fixture.frames.at(-1).time.replace("Z", ".000Z"), "Reject old scans");
        render(model);
        assert(root.dataset.directionalClouds === "replay-model", "Model evidence has distinct provenance");
        assert(requestCounts() === before, "Replay must not trigger weather or marine requests");
    } finally {
        adapter.destroy();
    }
    return {scans:plans.length, modelSites:points.length, modelSamples:model.samples.length,
        samples:plans.map(plan => plan.samples.length), lastScan:plans.at(-1).diagnostics, summer, winter};
}
