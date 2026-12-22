// Loaded by the browser runner only when the original Mini LiveSky fixture is supplied.
async function checkDirectionalSkyReplay(fixture, archivedWind, bankReview = false) {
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

    let windReport = null;
    let windAt = () => null;
    if (archivedWind) {
        const pressures = [1000,925,850,700,500,300];
        const windInput = {schemaVersion:1, mode:"replay", provider:"Open-Meteo", model:"ICON Global",
            issuedAtMs:Date.parse("2026-12-19T06:00:00Z"), speedUnit:"m/s",
            columns:archivedWind.map(column => {
                assert(column.utc_offset_seconds === 0 && pressures.every(pressure =>
                    column.hourly_units[`wind_speed_${pressure}hPa`] === "m/s" &&
                    column.hourly_units[`wind_direction_${pressure}hPa`] === "°" &&
                    column.hourly_units[`geopotential_height_${pressure}hPa`] === "m"), "ICON source units");
                return {latitude:column.latitude, longitude:column.longitude, supportKm:125,
                    surfaceHeightMetres:column.elevation,
                    frames:column.hourly.time.map((time,i) => ({validTimeMs:Date.parse(time+"Z"),
                        levels:pressures.map(pressure => ({
                            heightMetres:column.hourly[`geopotential_height_${pressure}hPa`][i],
                            speed:column.hourly[`wind_speed_${pressure}hPa`][i],
                            fromDegrees:column.hourly[`wind_direction_${pressure}hPa`][i]
                        }))}))};
            })};
        windAt = instant => cloudWind.prepare(windInput, instant, "replay");
        const field = windAt(plans[1].validTimeMs);
        const low = field.at(observer.latitude,observer.longitude,1.2);
        const high = field.at(observer.latitude,observer.longitude,8.5);
        const offshore = field.at(39.1,-13.5,1.2);
        const magnitude = v => Math.hypot(v.e,v.n)*3600;
        assert(low.source === "regional-profile" && high.source === "regional-profile" &&
            Math.abs(magnitude(low)-magnitude(high)) > 2 && Math.abs(magnitude(low)-magnitude(offshore)) > 2,
            "Archived winds must vary with altitude and geographic position");
        assert(field.at(50,-30,1.2).source === "unavailable" &&
            field.at(observer.latitude,observer.longitude,30).source === "unavailable" &&
            !cloudWind.prepare(windInput,plans[1].validTimeMs) &&
            !windAt(Date.parse("2026-12-22T00:00:00Z")), "Missing coverage, altitude and time must fail closed");
        const angularMovement = distance => {
            const cloud = {e:distance,n:-distance,h:1.2,size:4};
            const before = CloudMotion.project(cloud);
            const after = CloudMotion.project({...cloud,e:cloud.e+1});
            return {distance:Math.abs(after.x-before.x), width:before.width};
        };
        assert(angularMovement(5).distance > angularMovement(50).distance &&
            angularMovement(5).width > angularMovement(50).width, "Perspective scales angular motion and size");

        const anchor = {e:40,n:-15,h:1.2,size:4,layer:2,kind:"cumulus",name:"cumulus-0",opacity:1,aspect:1};
        const normal = new CloudMotion.Scene(), plain = new CloudMotion.Scene({variationEnabled:false});
        for (const scene of [normal,plain]) {
            scene.setWind(c => {
                const point = directionalSky.destination(observer,c.e,c.n);
                return field.at(point.latitude,point.longitude,c.h);
            });
            scene.satellite([anchor],plans[1].validTimeMs,()=> "cloud",true);
            for (let i=0;i<120;i++) scene.step(.25,1);
        }
        const visual = normal.clouds[0], physical = plain.clouds[0];
        assert(Math.abs(visual.e-physical.e) > .001 && visual.refE === physical.refE &&
            visual.refN === physical.refN && visual.shapePhase > 0, "Visual variation must not change the physical reference");
        const oldId = visual.id;
        normal.satellite([anchor],plans[2].validTimeMs,()=> "cloud");
        assert(normal.clouds.some(cloud => cloud.id === oldId && !cloud.retire), "Successive scans retain matched identity");
        windReport = {columns:archivedWind.length, lowKmh:magnitude(low), highKmh:magnitude(high),
            offshoreLowKmh:magnitude(offshore), continuity:normal.counts};
    }

    const root = document.querySelector("#liveSkyScene .preview-sky");
    const requestCounts = () => JSON.stringify([
        serviceProbe.weatherRequests, serviceProbe.marineRequests, serviceProbe.regionalRequests]);
    const before = requestCounts();
    let painted = [], frozen;
    const makeRenderer = CloudRender.makeRenderer;
    CloudRender.makeRenderer = (...args) => {
        const renderer = makeRenderer(...args);
        return {...renderer,draw(canvas,items,...options) {
            renderer.draw(canvas,items,...options);
            painted = items.filter(item => item.directional);
            frozen = {renderer,canvas,items:painted.slice(),options};
        }};
    };
    let adapter;
    try { adapter = createEnhancedSkyClouds(root); }
    finally { CloudRender.makeRenderer = makeRenderer; }
    const render = (plan, animate = !!archivedWind) => {
        const clock = clockAt(plan.validTimeMs);
        const sun = calculateSolarPosition(environmentContext.parseCivil(clock.civilTime),
            observer.latitude, observer.longitude, clock.utcOffsetSeconds);
        adapter.update(observer, null, sun, {animate, playbackRate:8,
            directional:plan, wind:windAt(plan.validTimeMs), preview:true});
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
        if (archivedWind) assert(root.dataset.cloudMotionRate === "8" &&
            root.dataset.cloudWind === "regional-profile-with-fallback", "Offline simulator retains acceleration");
        const canvas = root.querySelector(".preview-sky-enhanced-clouds");
        const pixels = () => canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
        const first = pixels();
        assert(first.some((value, i) => i % 4 === 3 && value > 0), "Satellite evidence must draw cloud pixels");
        const style = getComputedStyle(root);
        const inset = parseFloat(style.getPropertyValue("--sky-horizon-inset")) || 70;
        const extra = parseFloat(style.getPropertyValue("--sky-extra-height")) || 0;
        const graphic = document.getElementById("celestialGraphic");
        const scale = getSkyPixelsPerDegree(observer.latitude,graphic.clientHeight-inset-extra)/(root.clientHeight-inset);
        const low = painted.filter(item => item.topElevation <= 5);
        assert(low.length && low.every(item => {
            const centreFromHorizon = 1-item.y;
            const expected = Math.max(0,item.baseElevation)*scale + item.heightFraction/2;
            return Math.abs(centreFromHorizon-expected)<1e-8 && centreFromHorizon<.12;
        }), "Low archived clouds must be drawn near the horizon: " + JSON.stringify({
            scale, samples:painted.slice(0,6).map(({topElevation,baseElevation,y,heightFraction}) =>
                ({topElevation,baseElevation,y,heightFraction})), low:low.length
        }));
        const sliver = projectEnhancedHorizonCloud({baseElevation:-1,topElevation:.1},scale,1/canvas.height);
        assert(Math.abs(sliver.y+sliver.heightFraction/2-1)<1e-8,
            "The visible part of a cloud cut by the horizon must stay anchored to it");
        for (const plan of plans.slice(1)) render(plan);
        await new Promise(resolve => setTimeout(resolve, 1000));
        assert(root.dataset.directionalValidTime === fixture.frames.at(-1).time.replace("Z", ".000Z"), "New scan time");
        assert(pixels().some((value, i) => value !== first[i]), "Spatial scene must change across scans");
        render(plans[0]);
        assert(root.dataset.directionalValidTime === fixture.frames.at(-1).time.replace("Z", ".000Z"), "Reject old scans");
        render(model);
        assert(root.dataset.directionalClouds === "replay-model", "Model evidence has distinct provenance");
        assert(requestCounts() === before, "Replay must not trigger weather or marine requests");
        if (bankReview) {
            render(plans.at(-1),false);
            await new Promise(resolve => setTimeout(resolve,150));
            await waitForPixels();
            const samples = directionalSky.representatives(plans.at(-1));
            const {renderer,canvas,items,options} = frozen;
            const overlay = document.createElement("canvas");
            overlay.width = canvas.width;
            overlay.height = canvas.height;
            overlay.className = canvas.className;
            const ctx = overlay.getContext("2d");
            const texture = () => ctx.getImageData(0,0,overlay.width,overlay.height).data;
            const alpha = data => {
                let area=0, sum=0, opaque=0;
                for (let i=3;i<data.length;i+=4) {
                    if (data[i]) area++;
                    if (data[i]>=250) opaque++;
                    sum+=data[i]/255;
                }
                return {area,sum,opaque};
            };
            const geometries = items.map(({x,y,width,heightFraction,opacity,name,depth,heightKm}) =>
                ({x,y,width,heightFraction,opacity,name,depth,heightKm}));
            ctx.fillStyle = "#fff";
            for (const {x,y,width,heightFraction} of geometries) {
                ctx.fillRect((x-width/2)*overlay.width, (y-heightFraction/2)*overlay.height,
                    width*overlay.width,heightFraction*overlay.height);
            }
            const footprint = alpha(texture());
            const footprintImage = overlay.toDataURL();
            renderer.draw(overlay, items.map(item=>({...item,opacity:1})),...options);
            const textured = alpha(texture());
            const textureImage = overlay.toDataURL();
            renderer.draw(overlay,items,...options);
            const baseline = alpha(texture());
            const layer = canvas.parentElement;
            const originalClock = getApplicationEnvironment().clock;
            const rect = () => overlay.getBoundingClientRect();
            const score = () => {
                const disk = graphic.querySelector(".sun-position");
                if (!disk) return null;
                const b=disk.getBoundingClientRect(), c=rect();
                return {x:b.x+b.width/2,y:b.y+b.height/2,diameter:b.width,
                    px:Math.floor((b.x+b.width/2-c.x)*overlay.width/c.width),
                    py:Math.floor((b.y+b.height/2-c.y)*overlay.height/c.height)};
            };
            layer.append(overlay);
            // Deliberately hold the 16:30 geometry while moving the existing
            // celestial clock. This is a compositing control, not a forecast.
            const latest = plans.at(-1).validTimeMs;
            const field = texture();
            let best;
            for (let minutes=0; minutes<=52; minutes++) {
                const clock=clockAt(latest+minutes*60000);
                const celestial=renderConditionsCelestial(currentDashboardData,clock);
                const position=score();
                if (!position || !celestial?.sun?.isVisible || position.py<0 || position.py>=overlay.height ||
                    position.px<0 || position.px>=overlay.width) continue;
                const opacity=field[(position.py*overlay.width+position.px)*4+3]/255;
                if (!best || opacity>best.opacity) best={clock,opacity,position};
            }
            const naturalMaxAlpha = best?.opacity ?? 0;
            let aligned = false;
            if (!best || !best.opacity) {
                best = {clock:clockAt(latest+30*60000),opacity:0};
                for (let py=Math.floor(overlay.height*.55);py<overlay.height-2;py++) {
                    for (let px=Math.floor(overlay.width*.50);px<overlay.width-2;px++) {
                        const opacity=field[(py*overlay.width+px)*4+3]/255;
                        if (opacity>best.opacity) Object.assign(best,{opacity,px,py});
                    }
                }
                assert(best.opacity>0,"The frozen southwest bank must provide an overlap control: "+
                    JSON.stringify({items:items.length,baseline,geometries:geometries.slice(0,8)}));
                aligned = true;
            }
            renderConditionsCelestial(currentDashboardData,best.clock);
            if (aligned) {
                // Shift the actual SVG disk over the densest frozen bank
                // pixel for the compositing control only.
                const disk=graphic.querySelector(".sun-position");
                const original=score(), bounds=rect();
                const targetX=bounds.x+(best.px+.5)*bounds.width/overlay.width;
                const targetY=bounds.y+(best.py+.5)*bounds.height/overlay.height;
                const matrix=disk.getScreenCTM();
                disk.setAttribute("cx", Number(disk.getAttribute("cx"))+(targetX-original.x)/matrix.a);
                disk.setAttribute("cy", Number(disk.getAttribute("cy"))+(targetY-original.y)/matrix.d);
            }
            const sun=calculateSolarPosition(environmentContext.parseCivil(best.clock.civilTime),
                observer.latitude,observer.longitude,best.clock.utcOffsetSeconds);
            renderer.draw(overlay,items,sun,...options.slice(1));
            const enhanced = texture();
            const enhancedImage = overlay.toDataURL();
            renderer.draw(overlay,items,{...sun,cloudAod:.12},...options.slice(1));
            const atmospheric = texture();
            assert(enhanced.every((value,i)=>i%4!==3 || atmospheric[i]===value),
                "Enhanced and Atmospheric must use the same cloud coverage and texture alpha");
            const report = {scan:plans.at(-1).validTimeMs,time:best.clock.instantMs,
                sun, disk:score(), bankAlphaAtDisk:best.opacity,naturalMaxAlpha,diagnosticDiskAlignment:aligned,
                footprint,textured,baseline,geometries,
                source:samples.map(({bearing,distanceKm,topKm,baseKm,cover})=>({bearing,distanceKm,topKm,baseKm,cover})),
                assets:{footprint:footprintImage,texture:textureImage,enhanced:enhancedImage,
                    atmospheric:overlay.toDataURL()}};
            const atmosphericImage = ctx.getImageData(0,0,overlay.width,overlay.height);
            // The one-minute live solar timer can otherwise redraw the SVG
            // between screenshots, undoing the controlled alignment.
            clearTimeout(celestialAutoUpdateTimer);
            celestialAutoUpdateTimer = null;
            window.frozenBankReview = {
                show(mode) {
                    overlay.hidden=mode==="hidden";
                    if(mode==="enhanced") renderer.draw(overlay,items,sun,...options.slice(1));
                    if(mode==="atmospheric") ctx.putImageData(atmosphericImage,0,0);
                },
                restore() {
                    overlay.remove();
                    renderConditionsCelestial(currentDashboardData,originalClock);
                    delete window.frozenBankReview;
                }
            };
            return {scans:plans.length, modelSites:points.length, modelSamples:model.samples.length,
                samples:plans.map(plan=>plan.samples.length),lastScan:plans.at(-1).diagnostics,
                summer,winter,windReport,bank:report};
        }
    } finally {
        adapter.destroy();
    }
    return {scans:plans.length, modelSites:points.length, modelSamples:model.samples.length,
        samples:plans.map(plan => plan.samples.length), lastScan:plans.at(-1).diagnostics, summer, winter, windReport};
}
