// Developer candidate. All samples use geographic astronomy and unexposed model data.
const sunsetPrediction = (() => {
    const version = "physical-candidate-1.0.0";
    const minute = 60000, step = 5*minute, rad = Math.PI/180;
    const gap = (a,b) => Math.abs((a-b+540)%360-180);
    const y = ([r,g,b]) => .2126*r+.7152*g+.0722*b;

    function eventAt(beach,instantMs) {
        if (!beach || !Number.isFinite(instantMs)) return null;
        const zone = beach.timeZone || "Europe/Lisbon";
        const clock = environmentContext.clock(instantMs,zone);
        const civil = environmentContext.parseCivil(clock.civilTime);
        const contacts = day => {
            const offset = environmentContext.clock(day.getTime(),zone).utcOffsetSeconds;
            const times = getSolarHorizonTimes(day,beach.latitude,beach.longitude,offset);
            return {sunriseMs:times?.sunrise ? times.sunrise.getTime()-offset*1000 : null,
                sunsetMs:times?.sunset ? times.sunset.getTime()-offset*1000 : null};
        };
        civil.setUTCHours(12,0,0,0);
        let times = contacts(civil);
        if (times.sunriseMs === null) return null;
        if (instantMs < times.sunriseMs) {
            civil.setUTCDate(civil.getUTCDate()-1);
            times = contacts(civil);
        }
        if (times.sunsetMs === null) return null;
        const date = civil.toISOString().slice(0,10);
        return {...times,date,zone,id:[beach.id,beach.latitude,beach.longitude,date,version].join("/")};
    }

    function sunAt(beach,time,zone) {
        const clock = environmentContext.clock(time,zone);
        return calculateSolarPosition(environmentContext.parseCivil(clock.civilTime),
            beach.latitude,beach.longitude,clock.utcOffsetSeconds);
    }

    function altitudeCrossing(beach,event,altitude) {
        let lo=event.sunsetMs, hi=lo+180*minute;
        if (sunAt(beach,hi,event.zone).altitude > altitude) return null;
        while (hi-lo>1000) {
            const mid=(lo+hi)/2;
            if (sunAt(beach,mid,event.zone).altitude>altitude) lo=mid;
            else hi=mid;
        }
        return Math.round(hi);
    }

    function physicalSky(reference,sun,selection) {
        if (!reference || !selection) return null;
        const sampler=atmosphericSkyLut.sampler(reference,sun.altitude,selection);
        const sector = (elevations,bearings) => {
            const rays=elevations.flatMap(elevation=>bearings.map(bearing=>
                sampler.rgb([0,0,0],sampler.row(elevation),sampler.column(bearing))));
            const rgb=[0,1,2].map(channel=>rays.reduce((sum,ray)=>sum+ray[channel],0)/rays.length);
            const total=rgb.reduce((a,b)=>a+b,0);
            return {rgb,luminance:y(rgb),redFraction:total>0?rgb[0]/total:null};
        };
        const west=sector([2,5,10,15],[-25,-15,15,25]);
        const opposite=sector([2,5,10,15],[-170,170]);
        return {west,opposite,redExcess:west.redFraction===null||opposite.redFraction===null ?
            null : Math.max(0,west.redFraction-opposite.redFraction)};
    }

    function directional(beach,model,sun,instantMs,asOfMs,bearings,aod) {
        const plan=model && directionalSky.derive(beach,model,{instantMs,asOfMs,solar:bearings});
        if (!plan) return null;
        const targets=[];
        const {coverage}=sunsetDiagnostics.diskPath(beach,model.points,sun,targets);
        const samples=plan.samples.filter(cell=>gap(cell.bearing,sun.azimuth)<=35);
        const sectorPoints=model.points.filter(point=> {
            const {bearing,distanceKm}=directionalSky.horizontal(beach,point);
            return distanceKm>=12 && distanceKm<=450 && gap(bearing,sun.azimuth)<=35;
        });
        const knownLayers=sectorPoints.reduce((count,point)=>count+
            ["low","mid","high"].filter(layer=>Number.isFinite(point.cover?.[layer])).length,0);
        const clouds=[];
        for (const [base,top] of [[.4,1.8],[2.8,5.5],[7,10]]) {
            for (const cell of samples.filter(cell=>cell.topKm===top).slice(0,3)) {
                const heights=[base,(base+top)/2,top];
                const illumination=heights.map(height=>Number.isFinite(aod) ?
                    atmosphericCloudLight.calculate(sun.altitude,sun.azimuth,cell.bearing,cell.distanceKm,height,aod) : null);
                const center=illumination[1];
                const area=cell.angularWidth*(cell.topElevation-cell.baseElevation)*cell.cover;
                clouds.push({cell,heights,illumination,area,relativeDirectPotential:center ?
                    area*center.diskVisible*y(center.sunlight.map((value,i)=>value*center.observer[i])) : null,
                    relativeDiffusePotential:center?.diffuse ?
                        area*(center.diffuse.upper[1]+center.diffuse.lower[1])/2*center.observer[1] : null});
            }
        }
        return {provider:plan.provider,product:plan.product,validTimeMs:plan.validTimeMs,
            initializedAtMs:plan.initializedAtMs,receivedAtMs:plan.receivedAtMs,diskPathCoverage:coverage,
            diskTargets:targets,sector:{knownLayers, sampledLayers:sectorPoints.length*3,
                cloudBins:samples.length,wholeSectorCovered:false},clouds,
            relativeDirectPotential:clouds.some(cloud=>cloud.relativeDirectPotential!==null) ?
                clouds.reduce((sum,cloud)=>sum+(cloud.relativeDirectPotential??0),0) : null,
            relativeDiffusePotential:clouds.some(cloud=>cloud.relativeDiffusePotential!==null) ?
                clouds.reduce((sum,cloud)=>sum+(cloud.relativeDiffusePotential??0),0) : null};
    }

    function bestWindow(timeline,metric) {
        let best=null;
        for(let i=1;i<timeline.length;i++) {
            const a=timeline[i-1], b=timeline[i], x=metric(a), z=metric(b);
            if (b.instantMs-a.instantMs!==step || !Number.isFinite(x) || !Number.isFinite(z) || x+z<=0) continue;
            if (!best || (x+z)/2>best.indicator) best={startMs:a.instantMs,endMs:b.instantMs,indicator:(x+z)/2};
        }
        return best;
    }

    function afterglow(timeline,sunsetMs,nauticalEndMs) {
        const samples=timeline.filter(sample=>sample.instantMs>=sunsetMs);
        const strength=sample=>sample?.atmosphere?.west.luminance ?? null;
        const peak=samples.reduce((best,sample)=>strength(sample)>(best?strength(best):0)?sample:best,null);
        if (!peak) return null;
        const threshold=strength(peak)/2;
        let lo=samples.indexOf(peak),hi=lo;
        while(lo>0 && strength(samples[lo-1])>=threshold) lo--;
        while(hi<samples.length-1 && strength(samples[hi+1])>=threshold) hi++;
        const bounded=strength(samples[hi+1])!==null && hi+1<samples.length &&
            (lo===0 || strength(samples[lo-1])!==null);
        return {peakMs:peak.instantMs,relativePeakLuminance:strength(peak),halfPeakThreshold:threshold,
            durationMinutes:bounded ? (samples[hi+1].instantMs-samples[lo].instantMs)/minute : null,
            truncated:!bounded,nauticalEndMs,method:"Clear-air half-peak indicator; not observed afterglow duration"};
    }

    function evaluate({beach,event,asOfMs,aerosol,weather,regionalAt,reference}) {
        const nauticalEndMs=altitudeCrossing(beach,event,-12);
        const civilEndMs=altitudeCrossing(beach,event,-6);
        const timeline=[], bearings=directionalSky.solarBearings(beach,environmentContext.clock(event.sunsetMs,event.zone));
        const end=nauticalEndMs ?? event.sunsetMs+180*minute;
        const sampleTimes=[];
        for(let time=event.sunsetMs-45*minute;time<end;time+=step) sampleTimes.push(time);
        sampleTimes.push(end);
        const zenith=atmosphericSkyAppearance.sampleMatchedSolarRgb(90,{index:0,blend:0});
        for(const instantMs of sampleTimes) {
            const {altitude,azimuth}=sunAt(beach,instantMs,event.zone);
            const sun={altitude,azimuth};
            const sampledAerosol=sampleHourlyAerosol(aerosol,instantMs,asOfMs);
            const aod=sampledAerosol.aod;
            const cams=Number.isFinite(aod)?sampledAerosol:{...sampledAerosol,source:"unavailable",aod:null};
            const selection=Number.isFinite(aod)?atmosphericSkyLut.select(aod):null;
            const atmosphere=physicalSky(reference,sun,selection);
            const fraction=Math.max(-1,Math.min(1,(altitude+34/60)/(16/60)));
            const visibleFraction=(Math.acos(-fraction)+fraction*Math.sqrt(1-fraction*fraction))/Math.PI;
            const diskRgb=selection && visibleFraction>0 ?
                atmosphericSkyAppearance.sampleMatchedSolarRgb(altitude,selection) : null;
            const model=regionalAt(instantMs)?.directionalModel;
            const support=directional(beach,model,sun,instantMs,asOfMs,bearings,
                Number.isFinite(aod)?Math.max(.06,Math.min(.30,aod)):null);
            timeline.push({instantMs,sun,cams,visibilityMetres:sunsetResearch.visibilityAt(weather,beach,instantMs),
                selection,atmosphere,disk:{visibleFraction,rgb:diskRgb,visibility:visibleFraction===0?"below-horizon":null,
                    effectiveTransmissionElevation:diskRgb?Math.max(0,altitude):null,
                    clearAirRelativeY:diskRgb&&zenith ? y(diskRgb)/y(zenith)*visibleFraction : null},
                directional:support});
        }
        const cloudSupported=timeline.filter(row=>row.directional!==null);
        return {version,event,asOfMs,civilEndMs,nauticalEndMs,lutVersion:reference?.manifest.version??null,timeline,
            quality:{score:null,reason:"Uncalibrated; directional cover does not resolve cloud opacity"},
            confidence:{probability:null,method:"Forecast input support only",directionalSamples:cloudSupported.length,
                atmosphericSamples:timeline.filter(row=>row.atmosphere!==null).length,totalSamples:timeline.length},
            windows:{
                disk:bestWindow(timeline,row=>row.instantMs>=event.sunsetMs-15*minute?row.disk.clearAirRelativeY:null),
                colour:bestWindow(timeline,row=>row.sun.altitude>=-3&&row.sun.altitude<=5 ?
                    row.atmosphere?.redExcess*row.atmosphere?.west.luminance:null),
                cloud:bestWindow(timeline,row=>row.directional?.relativeDirectPotential),
                afterglow:bestWindow(timeline,row=>row.instantMs>=event.sunsetMs?row.atmosphere?.west.luminance:null)
            },afterglow:afterglow(timeline,event.sunsetMs,nauticalEndMs)};
    }

    return Object.freeze({version,eventAt,evaluate,sunAt});
})();
