// Experimental model-only scores. No renderer state, network calls or public grade.
const sunsetDiagnostics = (() => {
    const minute = 60000, step = 5*minute, rad = Math.PI/180;
    const clamp = value => Math.max(0,Math.min(1,value));
    const average = values => values.length ? values.reduce((sum,value) => sum+value,0)/values.length : null;
    const bearingGap = (a,b) => Math.abs((a-b+540)%360-180);
    const heightLayers = [["low",.4,1.8],["mid",2.8,5.5],["high",7,10]];

    function diskPath(beach, points, sun, trace) {
        let support = 0, transmission = 1;
        const samples = new Set();
        for (let distance = 15; distance <= 300; distance += 15) {
            const target = directionalSky.destination(beach,distance*Math.sin(sun.azimuth*rad),
                distance*Math.cos(sun.azimuth*rad));
            const point = points.find(sample => directionalSky.horizontal(target,sample).distanceKm <= sample.supportKm);
            if (!point) continue;
            const {distanceKm,bearing} = directionalSky.horizontal(beach,point);
            if (bearingGap(bearing,sun.azimuth) > Math.atan2(point.supportKm,distanceKm)/rad) continue;
            const elevation = Math.max(0,sun.altitude);
            const layer = heightLayers.find(([,base,top]) => elevation >= directionalSky.elevation(distanceKm,base) &&
                elevation <= directionalSky.elevation(distanceKm,top));
            if (!layer) continue;
            const cover = point.cover[layer[0]];
            if (!Number.isFinite(cover)) continue;
            support++;
            const key = points.indexOf(point)+"/"+layer[0];
            trace?.push({distance,target,columnIndex:points.indexOf(point),bearing,distanceKm,layer:layer[0],
                cover,transmissionApplied:!samples.has(key)});
            if (!samples.has(key)) transmission *= 1-.75*clamp(cover/100);
            samples.add(key);
        }
        return {coverage:support/20, transmission:support ? transmission : null};
    }

    function bestWindow(samples, field) {
        let best = null;
        for (let i=1;i<samples.length;i++) {
            const left = samples[i-1], right = samples[i];
            if (right.instantMs-left.instantMs !== step || ![left[field],right[field]].every(Number.isFinite)) continue;
            const score = (left[field]+right[field])/2;
            if (!best || score > best.score) best = {startMs:left.instantMs,endMs:right.instantMs,score};
        }
        return best;
    }

    function evaluate(beach, asOfMs, targetMs, inputsAt, onTrace) {
        if (!beach || !Number.isFinite(asOfMs) || !Number.isFinite(targetMs)) return null;
        const zone = beach.timeZone || "Europe/Lisbon";
        const clock = environmentContext.clock(targetMs,zone);
        const date = environmentContext.parseCivil(clock.civilTime);
        const noon = environmentContext.civilDate(date.getTime());
        noon.setHours(12,0,0,0);
        const offset = environmentContext.clock(noon.getTime(),zone).utcOffsetSeconds;
        const horizon = getSolarHorizonTimes(date,beach.latitude,beach.longitude,offset);
        if (!horizon?.sunset) return null;
        const sunsetMs = horizon.sunset.getTime()-offset*1000;
        const solarAt = (time, point = beach) => {
            const local = environmentContext.clock(time,zone);
            return calculateSolarPosition(environmentContext.parseCivil(local.civilTime),
                point.latitude,point.longitude,local.utcOffsetSeconds);
        };
        const bearings = directionalSky.solarBearings(beach,clock);
        const samples = [];
        for (let instantMs=sunsetMs-45*minute;instantMs<=sunsetMs+100*minute;instantMs+=step) {
            const sun = solarAt(instantMs);
            if (sun.altitude < -12) break;
            const {directionalModel:model, visibility} = inputsAt(instantMs) ?? {};
            const plan = model && directionalSky.derive(beach,model,{instantMs,asOfMs,solar:bearings,
                replay:model.mode==="replay"});
            if (!plan) continue;
            const diskSamplesTrace = onTrace ? [] : null;
            const disk = diskPath(beach,model.points,sun,diskSamplesTrace);
            // Sea-level apparent disk proxy. Clouds use geometric illumination below.
            const geometry = clamp((sun.altitude+.83)/.53);
            const transparency = Number.isFinite(visibility) ? clamp(visibility/25000) : null;
            const diskScore = sun.altitude >= -.83 && disk.transmission !== null && transparency !== null ?
                100*geometry*disk.transmission*transparency : null;
            const visible = plan.samples.filter(sample => bearingGap(sample.bearing,sun.azimuth)<=35);
            const cells = onTrace ? [] : null;
            let canvas = 0, area = 0;
            for (const cell of visible) {
                const angularWidth = Math.min(cell.angularWidth,2*Math.atan2(cell.footprintKm,cell.distanceKm)/rad);
                const weight = angularWidth * Math.max(0,cell.topElevation-cell.baseElevation);
                const height = (cell.topKm+cell.baseKm)/2;
                const cloudSun = solarAt(instantMs,cell);
                const dip = Math.acos(6371/(6371+height))/rad;
                const direct = clamp((cloudSun.altitude+dip)/.5);
                const competingCloud = visible.some(other => other.distanceKm < cell.distanceKm*.9 &&
                    bearingGap(other.bearing,cell.bearing)<angularWidth/2 &&
                    other.baseElevation<=cell.apparentElevation && other.topElevation>=cell.apparentElevation);
                const view = (competingCloud?.45:1)*Math.exp(-cell.distanceKm/350);
                const quality = cell.cover*(height>6?.9:height>2?.6:.3);
                cells?.push({cell,angularWidth,weight,height,cloudSun,dip,direct,competingCloud,view,quality,
                    contribution:weight*quality*direct*view*.7});
                canvas += weight*quality*direct*view*.7;
                area += weight;
            }
            const skyCoverage = clamp(area/(70*12));
            const warm = clamp(1-Math.abs(sun.altitude+1)/7);
            const clearWarmth = disk.transmission === null ? null : warm*disk.transmission;
            const colour = clearWarmth !== null || visible.length ?
                100*clamp(.3*(clearWarmth??0)+.7*canvas/(70*12)) : null;
            const glow = sun.altitude < -.83 && colour !== null ?
                clamp(.7*canvas/(70*12)+.3*clamp(1-(Math.abs(sun.altitude)-.83)/8)*(disk.transmission??0)) : null;
            samples.push({instantMs,sunAltitude:sun.altitude,disk:diskScore,colour,glow,
                diskPathCoverage:disk.coverage,skyCoverage,transparencyAvailable:transparency!==null,
                initializedAtMs:model.initializedAtMs??null});
            onTrace?.({instantMs,sun,disk,geometry,visibility:visibility??null,transparency,diskSamples:diskSamplesTrace,
                cells,canvas,area,skyCoverage,warm,clearWarmth,colour,glow,diskScore});
        }
        const diskSamples = samples.filter(sample => sample.instantMs>=sunsetMs-15*minute &&
            sample.instantMs<=sunsetMs && Number.isFinite(sample.disk));
        const disk = diskSamples.length>=2 ? average(diskSamples.map(sample=>sample.disk)) : null;
        const colourWindow = bestWindow(samples.filter(sample=>sample.sunAltitude<=5&&sample.sunAltitude>=-3),"colour");
        const civil = samples.filter(sample=>sample.sunAltitude>=-6&&Number.isFinite(sample.glow));
        const glowWindow = bestWindow(civil,"glow");
        const afterglow = glowWindow ? 100*clamp(.6*glowWindow.score+.4*average(civil.map(sample=>sample.glow))) : null;
        const colour = colourWindow?.score ?? null;
        const overall = [disk,colour,afterglow].every(Number.isFinite) ? .25*disk+.5*colour+.25*afterglow : null;
        const coverage = average(samples.map(sample=>.6*sample.diskPathCoverage+.4*sample.skyCoverage));
        return {experimental:true, sunsetMs, resolvedWeatherMinutes:60, disk, colour, afterglow, overall,
            confidence:coverage===null ? null : Math.min(.35,coverage),
            confidenceMethod:"Sparse model coverage only. No observation calibration.",
            assumptions:["Sea-level horizon","Representative cloud heights","Illustrative cloud and air transmission"],
            viewingWindows:{disk:bestWindow(diskSamples,"disk"),colour:colourWindow,afterglow:glowWindow},samples};
    }
    // Archive rows do not carry the renderer's live-freshness contract. Replay
    // uses only captured columns and temperatures/visibility from the same time.
    function replay(beach,prediction) {
        const {event,timeline,directionalColumns}=prediction;
        const rows=new Map(timeline.map(row=>[row.instantMs,row]));
        return evaluate({...beach,timeZone:event.zone},prediction.asOfMs,event.sunsetMs,time=>{
            const row=rows.get(time), source=row?.directional;
            if (!source) return null;
            const points=source.cells.flatMap(cell=>{
                const column=directionalColumns[cell.id];
                return column?[{...column,cover:cell.cover}]:[];
            });
            return {visibility:row.visibilityMetres,directionalModel:{...source,schemaVersion:1,
                mode:"replay",kind:"model",validTimeMs:time,points}};
        });
    }

    return Object.freeze({version:"experimental-1.0.0", evaluate,replay,diskPath});
})();
