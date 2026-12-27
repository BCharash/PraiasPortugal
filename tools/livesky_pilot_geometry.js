// Load alongside Praias astronomy, directionalSky, SunsetAppearance and sunsetIntegrated.
const liveskyPilotGeometry = (() => {
    const sites=[
        {id:"santa-rita-sul",latitude:39.17118,longitude:-9.35859,timeZone:"Europe/Lisbon"},
        {id:"praia-da-fisica",latitude:39.13865,longitude:-9.37952,timeZone:"Europe/Lisbon"}
    ];
    const rad=Math.PI/180, minute=60000, step=5*minute;
    const distance=(a,b)=>directionalSky.horizontal(a,b).distanceKm;
    const destination=(site,bearing,km)=>directionalSky.destination(site,
        km*Math.sin(bearing*rad),km*Math.cos(bearing*rad));
    const sum=values=>values.reduce((a,b)=>a+b,0);

    function diskTargets(site,sun) {
        const radius=16/60, centre=sun.altitude+34/60, bottom=Math.max(-centre,-radius);
        if (bottom>=radius) return [];
        const rays=[];
        for (let i=0;i<8;i++) {
            const vertical=bottom+(radius-bottom)*(i+.5)/8, half=Math.sqrt(radius**2-vertical**2);
            for (const side of [-.75,-.25,.25,.75]) {
                const bearing=sun.azimuth+side*half/Math.cos(centre*rad);
                rays.push({half,bearing,parts:sunsetIntegrated.segments(0,centre+vertical).parts});
            }
        }
        const total=sum(rays.map(ray=>ray.half));
        return rays.flatMap(({half,bearing,parts})=>parts.map(part=>({
            ...destination(site,bearing,part.distanceKm),weight:part.weightKm*half/total
        })));
    }

    function events(day) {
        return sites.map(site=>{
            const event=sunsetIntegrated.eventAt(site,Date.parse(day+"T15:00:00Z"));
            const {startMs,endMs}=sunsetIntegrated.reconstructionWindow(site,event);
            const times=[];
            for (let time=startMs;time<endMs;time+=step) times.push(time);
            times.push(endMs);
            return {site,event,times};
        });
    }

    function greedy(targets,existing,limit) {
        const centres=new Map();
        for (const target of targets) {
            const latitude=Math.round(target.latitude*20)/20, longitude=Math.round(target.longitude*16)/16;
            centres.set(latitude+"/"+longitude,{latitude,longitude});
        }
        // Select against 10 km to tolerate some provider snapping. The acceptance
        // audit always applies the unchanged 12 km radius to returned centres.
        const remaining=targets.filter(target=>!existing.some(point=>distance(target,point)<=10));
        const buckets=new Map();
        for(const [index,target] of remaining.entries()) {
            const key=Math.floor(target.latitude*5)+"/"+Math.floor(target.longitude*5);
            if (!buckets.has(key)) buckets.set(key,[]);
            buckets.get(key).push(index);
        }
        const options=[...centres.values()].map(point=>{
            const lat=Math.floor(point.latitude*5), lon=Math.floor(point.longitude*5);
            const nearby=[];
            for(let y=lat-1;y<=lat+1;y++) for(let x=lon-1;x<=lon+1;x++) {
                nearby.push(...(buckets.get(y+"/"+x)??[]));
            }
            return {point,targets:nearby.filter(index=>distance(point,remaining[index])<=10)};
        });
        const picked=[], covered=new Set();
        while (picked.length<limit) {
            let best=-1, weight=0;
            for (let i=0;i<options.length;i++) {
                const score=sum(options[i].targets.map(index=>covered.has(index)?0:remaining[index].weight));
                if (score>weight) { best=i; weight=score; }
            }
            if (best<0) break;
            const [selected]=options.splice(best,1);
            picked.push(selected.point);
            for (const index of selected.targets) covered.add(index);
        }
        return picked;
    }

    function assess(day,at) {
        return events(day).map(({site,times})=>{
            let diskRequired=0,diskSupported=0,sceneRequired=0,sceneSupported=0;
            let upstreamRequired=0,upstreamSupported=0,upstreamPaths=0;
            for (const time of times) {
                const points=at(time);
                const sun={...sunsetPrediction.sunAt(site,time,site.timeZone),
                    azimuthAt:point=>sunsetPrediction.sunAt(point,time,site.timeZone).azimuth};
                for (const target of diskTargets(site,sun)) {
                    diskRequired+=target.weight;
                    if (points.some(point=>distance(target,point)<=point.supportKm)) diskSupported+=target.weight;
                }
                const scenery=sunsetIntegrated.scenery(site,sun,points,null);
                sceneRequired+=scenery.requiredTargets;
                sceneSupported+=scenery.supportedTargets;
                for (const record of scenery.records) if (record.upstream) {
                    upstreamPaths++;
                    upstreamRequired+=record.upstream.requiredKm;
                    upstreamSupported+=record.upstream.supportedKm;
                }
            }
            return {site:site.id,samples:times.length,diskRequired,diskSupported,
                diskFraction:diskSupported/diskRequired,sceneRequired,sceneSupported,
                upstreamPaths,upstreamRequired,upstreamSupported};
        });
    }

    function plan(day,tier,at,limit) {
        const targets=events(day).flatMap(({site,times})=>times.flatMap(time=>{
            const sun={...sunsetPrediction.sunAt(site,time,site.timeZone),
                azimuthAt:point=>sunsetPrediction.sunAt(point,time,site.timeZone).azimuth};
            if (tier==="disk") return diskTargets(site,sun);
            if (tier==="scenery") {
                if (time!==times[0]) return [];
                return Array.from({length:13},(_,index)=>150+index*15).flatMap(bearing=>
                    [12,25,50,100,150,225,325].map(km=>({
                        ...destination(site,bearing,km),weight:(km<=50?3:1)*
                            (Math.abs(bearing-240)<=60?2:1)
                    })));
            }
            const scene=sunsetIntegrated.scenery(site,sun,at(time),null);
            return scene.records.filter(row=>row.upstream?.unsupportedKm>0).flatMap(row=>{
                const local=SunsetAppearance.cloudSun(sun.altitude,sun.azimuth,row.bearing,row.distanceKm,row.height);
                const elevation=row.earthVisibleSolarFraction<1?(local.local+16/60-local.dip)/2:local.local;
                return sunsetIntegrated.segments(row.height,elevation).parts.map(part=>({
                    ...destination(row,sun.azimuthAt(row),part.distanceKm),
                    weight:part.weightKm*row.area*row.earthVisibleSolarFraction
                }));
            });
        }));
        const sampleTime=events(day)[0].event.sunsetMs;
        return greedy(targets,at(sampleTime),limit);
    }

    return Object.freeze({plan,assess});
})();
