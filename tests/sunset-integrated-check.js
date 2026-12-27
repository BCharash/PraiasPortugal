/* Run sunset-integrated-check.html from an HTTP server. Optional archive paths
   are supplied through ?flores= and ?mainland= URLs on the same origin. */
(async () => {
    const report=document.getElementById("result");
    const assertions=[];
    const assert=(name,condition)=>{
        if (!condition) throw new Error(name);
        assertions.push(name);
    };
    const close=(a,b,tolerance=1e-8)=>Math.abs(a-b)<tolerance;
    const {corridor,illumination,segments,solarDisk,temporal,eventAt,evaluate,pool}=sunsetIntegrated;
    const beach={id:"test-santa-rita",latitude:39.17118,longitude:-9.35859,timeZone:"Europe/Lisbon"};
    const azores={id:"test-flores",latitude:39.45941,longitude:-31.26206,territory:"azores",timeZone:"Europe/Lisbon"};
    const minute=60000, sunsetDate=Date.parse("2026-12-27T15:00:00Z");
    const event=eventAt(beach,sunsetDate);
    const next=eventAt(beach,sunsetDate+86400000);
    try {
        const clear={id:"clear",...beach,supportKm:12,cover:{low:0,mid:0,high:0}};
        const partial={...clear,opticalDepth:{low:0,mid:Math.log(2),high:0}};
        const opaque={...clear,opticalDepth:{low:0,mid:Infinity,high:0}};
        const observe=points=>corridor(beach,0,0,80,points);
        assert("Complete clear directional conditions",observe([clear]).transmission===1);
        assert("Partially transmitting observer path",close(observe([partial]).transmission,.5));
        assert("Opaque observer path",observe([opaque]).transmission===0);
        const unknown=observe([]);
        assert("Missing directional conditions",unknown.transmission===null && unknown.unsupportedKm===unknown.requiredKm);
        const mixed=corridor(beach,0,0,15,[clear]);
        assert("Partial directional support",mixed.transmission===null && mixed.supportedKm>0 && mixed.unsupportedKm>0);
        assert("Fractional cover remains optically unresolved",
            observe([{...clear,cover:{low:50,mid:0,high:0}}]).transmission===null);
        const east=directionalSky.destination(beach,25,0);
        const upstream=corridor(east,0,1,80,[clear,{...opaque,...east,id:"upstream"}]);
        assert("Independent opaque upstream path",upstream.transmission===0 && observe([clear]).transmission===1);
        assert("Diffuse independent of opaque upstream",illumination(.6,.2,1,upstream.transmission).diffuse===.2 &&
            illumination(.6,.2,1,upstream.transmission).direct===0);
        assert("Conditional direct bounds",illumination(.6,.2,null,.5).directBounds[1]===.3);
        assert("Earth shadow above and below tangent",segments(5,-3).blocked && !segments(8,-2).blocked);
        assert("Partial disk geometry",close(solarDisk(beach,{altitude:-34/60,azimuth:240},[],null).visibleFraction,.5));
        assert("Duplicate returned centres deduplicate",pool({points:[clear,clear]}).length===1);
        const samples=[10,4,null,6,2].map((value,index)=>({instantMs:index*5*minute,value}));
        const trace=temporal(samples,row=>row.value,{log:true});
        assert("Interpolated log threshold crossing",close(trace.intervals[0].endMs/minute,5*Math.log(.5)/Math.log(.4)));
        assert("Missing sample interrupts integration",trace.coveredMinutes===10 && trace.intervals.length===2 &&
            trace.intervals[1].startCensored);
        const interrupted=temporal([10,null,2].map((value,i)=>({instantMs:i*5*minute,value})),row=>row.value);
        assert("Missing next node cannot close an interval",interrupted.coveredMinutes===0 && !interrupted.intervals.length);
        assert("First opening after sunset retains event",eventAt(beach,event.sunsetMs+minute).id===event.id);
        assert("Midnight and sunrise rollover",eventAt(beach,Date.parse("2026-12-28T00:01:00Z")).id===event.id &&
            eventAt(beach,next.sunriseMs-1000).id===event.id && eventAt(beach,next.sunriseMs+1000).id===next.id);
        assert("Reverse scrubbing selects original event",eventAt(beach,next.sunriseMs-1000).id===event.id);
        const islandEvent=eventAt(azores,sunsetDate);
        assert("Beach change and Azores use island civil zone",islandEvent.zone==="Atlantic/Azores" &&
            islandEvent.id!==event.id && islandEvent.sunsetMs>event.sunsetMs);
        const reference=await atmosphericSkyLut.load();
        const cloud={...directionalSky.destination(beach,0,20),id:"high-cloud",supportKm:12,
            cover:{low:0,mid:0,high:60}};
        const scene=sunsetIntegrated.scenery(beach,{altitude:2,azimuth:240,azimuthAt:()=>240},
            [cloud],atmosphericSkyLut.select(.12));
        const cloudLight=scene.records.find(row=>row.cover===60);
        assert("E3 separates foreground and upstream while retaining direct and diffuse potential",
            cloudLight.clearAirDirectPotential>0 && cloudLight.diffuseClearAirPotential>0 &&
            cloudLight.foreground.transmission===null && cloudLight.upstream.transmission===null &&
            cloudLight.direct===null && cloudLight.directBounds[1]>0);
        const values=Object.fromEntries(Array.from({length:24},(_,hour)=>{
            const time=Date.parse("2026-12-27T00:00:00Z")+hour*3600000;
            return [time,{aod:.45,dust:0}];
        }));
        const inputs={beach,event,reference,asOfMs:event.sunsetMs-120000,
            aerosol:{fetchedAtMs:event.sunsetMs-120000,hours:values},regionalAt:()=>null};
        const prediction=evaluate(inputs);
        assert("Out-of-range AOD retained and classified",prediction.timeline.every(row=>
            row.selection.requestedAod===.45 && row.selection.effectiveAod===.30 &&
            row.atmosphere.reasons.includes("aod-outside-lut")));
        assert("Physical indicators use loaded Lab 7C data",prediction.timeline.some(row=>
            row.atmosphere.luminance>0 && row.atmosphere.colourDiversity>0));
        const serialized=JSON.stringify(prediction);
        for (const skyRenderingEngine of ["classic","enhanced","atmospheric"]) {
            for (const skyClouds of [true,false]) {
                window.appState={settings:{skyRenderingEngine,skyClouds,atmosphericBrightness:skyClouds?50:200,
                    atmosphericTwilight:skyClouds?0:200,atmosphericLateTwilight:skyClouds?200:0,
                    atmosphericSaturation:skyClouds?70:130,atmosphericHighlightCompression:skyClouds?0:100,
                    cloudExposureMatching:skyClouds?0:1}};
                assert("Rendering invariance "+skyRenderingEngine+"/"+skyClouds,JSON.stringify(evaluate(inputs))===serialized);
            }
        }

        const realNow=Date.now;
        const exportUrl=URL.createObjectURL;
        const anchorClick=HTMLAnchorElement.prototype.click;
        let currentBeach=beach, retrievedAt=inputs.asOfMs, exported;
        window.getApplicationEnvironment=()=>({beach:currentBeach,
            aerosol:{fetchedAtMs:retrievedAt,hours:values}});
        window.getRegionalModelFeedStatus=()=>"ready";
        window.getRegionalAtmosphere=()=>null;
        window.syncLiveSkyRegionalFeed=()=>{};
        window.subscribeApplicationEnvironment=()=>{};
        window.liveSkyController=null;
        window.atmosphericDisplay={normalize:settings=>settings};
        const view=createSunsetPredictionView(()=>{});
        const key="praiasSunsetPrediction/"+event.id;
        const ocean={...beach,id:"test-post-sunset",longitude:-9.45};
        const afterSunsetKey="praiasSunsetPrediction/"+eventAt(ocean,sunsetDate).id;
        const waitFor=async condition=>{
            for(let attempt=0;attempt<80;attempt++) {
                if (condition()) return;
                await new Promise(resolve=>setTimeout(resolve,10));
            }
            throw new Error("Sunset view did not reach expected state: "+view.element.textContent.slice(0,320));
        };
        try {
            localStorage.removeItem(key);
            localStorage.removeItem(key+"/observations");
            localStorage.removeItem(afterSunsetKey);
            Date.now=()=>inputs.asOfMs;
            document.body.append(view.element);
            view.element.open=true;
            view.update(Date.now(),beach,false,{simulated:true});
            await waitFor(()=>view.element.textContent.includes("Preview only"));
            assert("Simulator playback cannot save a prospective snapshot",!localStorage.getItem(key));
            view.update(Date.now(),beach,false);
            await waitFor(()=>view.element.textContent.includes("Saved prospective forecast"));
            const frozen=localStorage.getItem(key);
            assert("Prospective snapshot stored before sunset",JSON.parse(frozen).kind==="prospective");
            Date.now=()=>event.sunsetMs+minute;
            retrievedAt=Date.now();
            view.update(Date.now(),beach,false);
            assert("Previously stored prospective snapshot remains immutable",localStorage.getItem(key)===frozen);

            const form=view.element.querySelector("form");
            const record=async (setting,observer,number)=>{
                const controls=form.elements;
                controls[1].value=number;
                controls[10].value=observer;
                controls[11].value=setting;
                const count=JSON.parse(localStorage.getItem(key+"/observations")??"[]").length;
                form.querySelector("button").click();
                await waitFor(()=>JSON.parse(localStorage.getItem(key+"/observations")??"[]").length===count+1);
            };
            await record("outdoors","A","0");
            await record("remote","B","");
            URL.createObjectURL=blob=>{exported=blob;return "blob:test";};
            HTMLAnchorElement.prototype.click=()=>{};
            [...view.element.querySelectorAll("button")].find(button=>button.textContent==="Export JSON").click();
            const output=JSON.parse(await exported.text());
            assert("Multiple observations and snapshot export",output.observations.length===2 &&
                output.observations[0].observerId==="A" && output.observations[1].observerId==="B" &&
                output.observations[0].setting==="outdoors" && output.observations[1].setting==="remote" &&
                output.observations[0].observation.skyIntensity===0 && output.observations[1].observation.skyIntensity===null &&
                output.observations.every(row=>row.observation.disk===null && row.snapshotId===output.snapshot.id));
            currentBeach=ocean;
            Date.now=()=>Date.parse("2026-12-28T00:01:00Z");
            view.update(Date.now(),ocean,false);
            await waitFor(()=>view.element.textContent.includes("Retrospective assessment"));
            assert("First opening after sunset during subsequent night generates an assessment",
                view.element.textContent.includes("Solar disk visibility") && !localStorage.getItem(afterSunsetKey));
            currentBeach=beach;
            view.update(event.sunsetMs-minute,beach,false,{simulated:true});
            assert("Reverse scrubbing restores the correct immutable snapshot",
                view.element.textContent.includes("Saved prospective forecast") && localStorage.getItem(key)===frozen);
        } finally {
            Date.now=realNow;
            URL.createObjectURL=exportUrl;
            HTMLAnchorElement.prototype.click=anchorClick;
            view.element.remove();
            localStorage.removeItem(key);
            localStorage.removeItem(key+"/observations");
            localStorage.removeItem(afterSunsetKey);
        }

        const params=new URLSearchParams(location.search);
        const load=async key=>{
            const url=params.get(key);
            if (!url) return null;
            const response=await fetch(url);
            if (!response.ok) throw new Error("Cannot read "+key+" archive");
            return response.json();
        };
        const reports=[];
        const flores=await load("flores");
        if (flores) {
            const saved=flores.snapshot.prediction;
            const timeline=saved.timeline;
            const count=fn=>timeline.filter(fn).length;
            const optical=timeline.map(row=>solarDisk(azores,row.sun,[],row.selection));
            assert("Flores archived classifications",count(row=>row.selection.unsupported)===23 &&
                optical.filter(row=>row.visibleFraction>0 && row.state==="unknown").length===10 &&
                count(row=>!!row.directional)===0);
            const glow=temporal(timeline.filter(row=>row.instantMs>=saved.event.sunsetMs),
                row=>row.atmosphere?.west.luminance,{log:true});
            const crossing=(glow.intervals[0].endMs-saved.event.sunsetMs)/minute;
            assert("Flores archived half-peak crossing",close(crossing,6.10413,.0001));
            reports.push({archive:"Flores",unsupportedAod:23,visibleUnknownDisk:10,directionalSamples:0,crossing});
        }
        const mainland=await load("mainland");
        if (mainland) {
            const {observer,asOfMs,sources:{regionalBundle,localWeather}}=mainland;
            const recorded=mainland.events[0];
            const event=eventAt(observer,recorded.sunsetMs);
            const regionalAt=time=>regionalAtmosphere.forLocation(regionalBundle,observer,asOfMs,time);
            const candidate=evaluate({beach:observer,event,asOfMs,regionalAt,reference,weather:localWeather});
            const baseline=sunsetDiagnostics.evaluate(observer,asOfMs,recorded.sunsetMs,time=>({...regionalAt(time),
                visibility:sunsetResearch.visibilityAt(localWeather,observer,time)}));
            assert("Preserved mainland scorer reproduces archived scores",
                ["disk","colour","afterglow","overall"].every(key=>baseline[key]===recorded.result[key]));
            const totals=values=>values.reduce((sum,value)=>sum+value,0);
            const rays=candidate.timeline.flatMap(row=>row.disk.rays??[]);
            const upstream=candidate.timeline.flatMap(row=>row.scenery.records.flatMap(record=>record.upstream?[record.upstream]:[]));
            reports.push({archive:"Mainland",event:event.date,beach:observer.name,
                run:new Date(regionalBundle.model.initializedAtMs).toISOString(),
                uniqueCells:Object.keys(candidate.directionalColumns).length,baseline:{
                    disk:baseline.disk,colour:baseline.colour,afterglow:baseline.afterglow,overall:baseline.overall,
                    diskSamples:baseline.samples.filter(row=>row.diskPathCoverage>0).length},
                support:candidate.support,diskRaysWithSupport:rays.filter(ray=>ray.path.supportedKm>0).length,
                diskRays:rays.length,diskRequiredKm:totals(rays.map(ray=>ray.path.requiredKm)),
                diskUnsupportedKm:totals(rays.map(ray=>ray.path.unsupportedKm)),
                supportedSceneryTargets:totals(candidate.timeline.map(row=>row.scenery.supportedTargets)),
                requiredSceneryTargets:totals(candidate.timeline.map(row=>row.scenery.requiredTargets)),
                upstreamPaths:upstream.length,upstreamWithSomeSupport:upstream.filter(path=>path.supportedKm>0).length,
                upstreamFullySupported:upstream.filter(path=>path.requiredKm>0 && path.unsupportedKm===0).length,
                upstreamRequiredKm:totals(upstream.map(path=>path.requiredKm)),
                upstreamUnsupportedKm:totals(upstream.map(path=>path.unsupportedKm))});
        }
        report.textContent=JSON.stringify({result:"PASS",checks:assertions.length,assertions,reports},null,2);
    } catch (error) {
        report.textContent=JSON.stringify({result:"FAIL",assertions,error:error.stack},null,2);
    }
})();
