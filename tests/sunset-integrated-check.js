/* Run sunset-integrated-check.html from an HTTP server. Optional archive paths
   are supplied through ?flores= and ?mainland= URLs on the same origin. */
(async () => {
    const report=document.getElementById("result");
    const fetchResource=window.fetch.bind(window);
    window.fetch=(input,options)=>new URL(input,location.href).hostname==="raw.githubusercontent.com"?
        Promise.resolve(new Response(null,{status:404})):fetchResource(input,options);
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
        const fixtureRow=(index,cloud,clear,gap,heat)=>({instantMs:event.sunsetMs+index*5*minute,
            disk:{visibleFraction:index>0?0:1,unsupportedPathFraction:gap?.4:0,
                rays:[...(cloud?[{path:{cloudEvidenceKm:2,transmission:null}}]:[]),
                    ...(clear?[{path:{unsupportedKm:0,transmission:1}}]:[])]},
            atmosphere:heat==null?{}:{warmPotential:[{y0:10,value:heat}],angularExtentSteradians:heat,
                colourDiversity:heat,directionalContrast:{westY:2,oppositeY:1}},
            scenery:{}});
        const describe=(timeline,pt=false)=>sunsetInterpretation.describe({event,timeline},pt);
        const cloudy=fixtureRow(-1,true,false,true,.2), clearRow=fixtureRow(-2,false,true,false,.1);
        assert("Clear and cloudy paths are independently interpreted",
            describe([clearRow])[0].findings.some(line=>line.includes("unobstructed")) &&
            describe([cloudy])[0].findings.some(line=>line.includes("Cloud crosses")));
        assert("Mixed path evidence and geographic gaps are separately reported",
            describe([clearRow,cloudy])[0].findings.length===2 &&
            describe([clearRow,cloudy])[0].limits.some(line=>line.includes("leave sampled areas")));
        const missing=describe([fixtureRow(0,false,false,true,null)]);
        assert("Incomplete inputs do not become clear sky or colour estimates",
            !missing[0].findings.some(line=>line.includes("unobstructed")) &&
            missing[1].findings[0].includes("No event-time") && missing[2].findings[0].includes("No cloud"));
        const retrospective=describe([fixtureRow(0,false,false,true,.2),
            {...fixtureRow(1,false,false,true,.1)}, {...fixtureRow(2,false,false,false,.8),timeStatus:"forecast-only-or-pending"}]);
        assert("Retrospective prose disregards pending values and Portuguese is localised",
            retrospective[1].findings[0].includes("strongest in the samples") &&
            describe([cloudy],true)[0].findings[0].includes("Há nuvens"));
        const sceneRow=(index,high,bearing)=>({...fixtureRow(index,false,false,false,.2),scenery:{
            state:"conditional",layeringPotential:high>=20?2:1,records:[{bearing,area:1}],
            byLayer:[{layer:"low",coverPercent:25},{layer:"mid",coverPercent:0},{layer:"high",coverPercent:high}],
            horizonGapBearingPairs:index===0?[[270,285]]:[],directPotential:index===0?.1:0
        }});
        const sceneSummary=describe([sceneRow(-1,5,0),sceneRow(0,35,270)])[2];
        assert("Cloud prose describes sampled changes, layering and supported horizon openings",
            ["increases","More than one layer","west horizon","shifts from the north"].every(fragment=>
                sceneSummary.findings.some(line=>line.includes(fragment))) && sceneSummary.limits[0].includes("parts of the sky"));
        const afterRows=[fixtureRow(0,false,false,false,.4),fixtureRow(1,false,false,false,.1)];
        const interpreted=sunsetInterpretation.describe({event,timeline:afterRows,afterglow:{
            atmosphere:temporal(afterRows,row=>row.atmosphere.warmPotential[0].value)
        }})[3];
        assert("Afterglow interprets an interpolated crossing and preserves the perceptual limitation",
            interpreted.findings.some(line=>line.includes("drops below half")) &&
            interpreted.limits.some(line=>line.includes("will be visible remains uncertain")));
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
        const oldIsland={...azores,territory:undefined,timeZone:"Europe/Lisbon"};
        const nextIsland=eventAt(oldIsland,sunsetDate+86400000);
        assert("Legacy Flores coordinates recover the island zone without changing event identity",
            eventAt(oldIsland,sunsetDate).id===islandEvent.id &&
            environmentContext.clock(islandEvent.sunsetMs,islandEvent.zone).utcOffsetSeconds===-3600 &&
            eventAt(oldIsland,nextIsland.sunriseMs-1000).id===islandEvent.id &&
            eventAt(oldIsland,nextIsland.sunriseMs+1000).id===nextIsland.id);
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
        const browserBlob=window.Blob;
        let currentBeach=beach, retrievedAt=inputs.asOfMs, exported, hours=values;
        window.getApplicationEnvironment=()=>({beach:currentBeach,
            aerosol:{fetchedAtMs:retrievedAt,hours}});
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
            for(let attempt=0;attempt<160;attempt++) {
                if (condition()) return;
                await new Promise(resolve=>setTimeout(resolve,20));
            }
            throw new Error("Sunset view did not reach expected state: "+view.element.textContent.slice(0,320));
        };
        try {
            localStorage.removeItem(key);
            localStorage.removeItem(key+"/forecast-revisions");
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
            const first=JSON.parse(frozen).prediction;
            assert("Prospective timeline includes the full hour and nautical contact",
                first.timeline[0].instantMs===event.sunsetMs-60*minute &&
                Math.abs(first.timeline.at(-1).sun.altitude+12)<.01);
            retrievedAt=inputs.asOfMs+30000;
            Date.now=()=>retrievedAt;
            hours=Object.fromEntries(Object.entries(values).map(([time,value])=>[time,{...value,aod:.25}]));
            view.update(Date.now(),beach,false);
            await waitFor(()=>view.element.textContent.includes("Latest forecast"));
            assert("Materially newer CAMS creates a separate prospective revision",localStorage.getItem(key)===frozen);
            retrievedAt+=15000;
            view.update(Date.now(),beach,false);
            await waitFor(()=>view.element.textContent.includes("Saved prospective forecast"));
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
            window.Blob=class {
                constructor(parts) { this.parts=parts; }
                async text() { return this.parts.join(""); }
            };
            URL.createObjectURL=blob=>{exported=blob;return "blob:test";};
            HTMLAnchorElement.prototype.click=()=>{};
            view.element.querySelector(".sunset-export").click();
            const output=JSON.parse(await exported.text());
            assert("Multiple observations and snapshot export",output.observations.length===2 &&
                output.observations[0].observerId==="A" && output.observations[1].observerId==="B" &&
                output.observations[0].setting==="outdoors" && output.observations[1].setting==="remote" &&
                output.observations[0].observation.skyIntensity===0 && output.observations[1].observation.skyIntensity===null &&
                output.observations.every(row=>row.observation.disk===null &&
                    output.prospectiveForecastRevisions.some(revision=>row.snapshotId===revision.id)));
            assert("Export retains original and latest timelines and source timestamps",
                output.prospectiveForecastRevisions.length===2 &&
                JSON.stringify(output.prospectiveForecastRevisions[0])===frozen &&
                output.prospectiveForecastRevisions[1].prediction.timeline[0].cams.aod===.25);
            const phaseOne=view.element.querySelector(".sunset-experimental-cloud");
            assert("Experimental export is off by default",output.experimentalCloud===undefined && !phaseOne?.checked);
            if (new URLSearchParams(location.search).has("dev")) {
                assert("Developer mode exposes the shared cloud export switch",!!phaseOne);
                const comparison=view.element.querySelector(".sunset-cloud-comparison");
                comparison.open=true;
                await waitFor(()=>comparison.textContent.includes("Path coverage"));
                assert("Developer comparison displays evidence and fallback reasons",
                    comparison.textContent.includes("Solar transmission") &&
                    comparison.textContent.includes("Regional forecast unavailable"));
                phaseOne.click();
                view.element.querySelector(".sunset-export").click();
                const trial=JSON.parse(await exported.text());
                assert("Experimental export uses the selected revision without mutating saved forecasts",
                    trial.experimentalCloud.recordId===trial.selectedRecordId &&
                    trial.experimentalCloud.timeline.length>0 &&
                    JSON.stringify(trial.prospectiveForecastRevisions[0])===frozen);
            } else assert("Ordinary sunset view hides the experimental controls",!phaseOne);
            currentBeach=ocean;
            Date.now=()=>Date.parse("2026-12-28T00:01:00Z");
            view.update(Date.now(),ocean,false);
            await waitFor(()=>view.element.textContent.includes("Retrospective reconstruction"));
            assert("First opening after sunset during subsequent night generates an assessment",
                view.element.textContent.includes("Solar disk visibility") && !localStorage.getItem(afterSunsetKey));
            currentBeach=beach;
            view.update(event.sunsetMs-minute,beach,false,{simulated:true});
            await waitFor(()=>view.element.textContent.includes("Saved prospective forecast"));
            assert("Reverse scrubbing restores the correct immutable snapshot",
                view.element.textContent.includes("Saved prospective forecast") && localStorage.getItem(key)===frozen);
            [...view.element.querySelectorAll("button")].find(button=>button.textContent==="Show retrospective reconstruction").click();
            await waitFor(()=>view.element.textContent.includes("includes outdoor observations"));
            view.element.querySelector(".sunset-export").click();
            const reconstruction=JSON.parse(await exported.text());
            const rebuilt=reconstruction.assessment.prediction;
            assert("A separate reconstruction exports beside the original immutable forecast",
                JSON.stringify(reconstruction.prospectiveForecastRevisions[0])===frozen &&
                reconstruction.originalForecastId===reconstruction.prospectiveForecastRevisions[0].id &&
                rebuilt.timeline[0].instantMs===event.sunsetMs-60*minute &&
                rebuilt.timeline.at(-1).instantMs===rebuilt.reconstructionWindow.endMs &&
                Math.abs(rebuilt.timeline.at(-1).sun.altitude+12)<.01);
            assert("Physical trace export includes every predictor and forecast revision",
                reconstruction.schemaVersion===5 && !Object.hasOwn(reconstruction,"selectedPrediction") &&
                !Object.hasOwn(reconstruction,"snapshot") && reconstruction.selectedRecordId===reconstruction.assessment.id &&
                reconstruction.prospectiveForecastRevisions.length===2 && rebuilt.timeline.every(row=>
                    row.disk && row.atmosphere && row.scenery) && !!rebuilt.afterglow);
            assert("Retrospective uses the archived publication with native validity beyond live expiry",
                rebuilt.timeline.some(row=>row.directional?.sources?.some(source=>source.source.commit)));
            assert("Only matched outdoor reports appear as observed evidence",
                rebuilt.timeline.flatMap(row=>row.observations).every(row=>row.source==="outdoor-observation") &&
                rebuilt.timeline.some(row=>row.observations.length) &&
                reconstruction.assessment.provenance.outdoorSampleCount===1);
            Date.now=()=>event.sunsetMs+minute;
            [...view.element.querySelectorAll("button")].find(button=>button.textContent==="Refresh reconstruction").click();
            await waitFor(()=>view.element.textContent.includes("Times still ahead"));
            assert("Twilight keeps future times visibly pending or forecast-only",localStorage.getItem(key)===frozen);
            const gap=atmosphericArchive.localInputs(beach,{beach,weather:{fetchedAtMs:Date.now(),
                utcOffsetSeconds:0,hourly:{time:["2026-12-27T16:00","2026-12-27T18:00"],
                    visibility:[10000,5000],relative_humidity_2m:[60,80]}}},event.sunsetMs-60*minute,event.sunsetMs+60*minute,Date.now());
            assert("Missing native weather hour cannot be interpolated across",
                gap.weatherAt(Date.parse("2026-12-27T17:00:00Z")).visibility===null);
            const spring=atmosphericArchive.hourlyWeather({timezone:"Atlantic/Azores",
                hourly:{time:["2026-03-29T00:00","2026-03-29T01:00","2026-03-29T02:00"],visibility:[100,200,300]}});
            assert("Azores DST source conversion rejects a nonexistent civil hour",
                spring.length===2 && spring[1][0]-spring[0][0]===3600000);
        } finally {
            Date.now=realNow;
            URL.createObjectURL=exportUrl;
            HTMLAnchorElement.prototype.click=anchorClick;
            window.Blob=browserBlob;
            view.element.remove();
            localStorage.removeItem(key);
            localStorage.removeItem(key+"/forecast-revisions");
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
        const measuredLoad=performance.now();
        const pilotStart=Date.parse("2026-12-28T16:20:00Z");
        const pilotEnd=Date.parse("2026-12-28T18:25:00Z");
        const pilotAsOf=Date.parse("2026-12-27T23:00:00Z");
        const pilotArchive=await atmosphericArchive.load(beach,pilotStart,pilotEnd,pilotAsOf);
        assert("Shared archive data remains immutable in memory",pilotArchive.runs.length>0 &&
            pilotArchive.runs.every(run=>Object.isFrozen(run) && Object.isFrozen(run.columns[0][3][0])));
        const pilotModel=atmosphericArchive.regionalAt(pilotArchive,beach,pilotStart,pilotAsOf)?.directionalModel;
        assert("The archive distinguishes a published pilot from an event with no eligible supplement",
            pilotArchive.pilotStatus==="pilot-available" &&
            (await atmosphericArchive.load(beach,pilotStart+2*86400000,pilotEnd+2*86400000,
                pilotAsOf+2*86400000)).pilotStatus==="no-eligible-pilot-supplement");
        assert("Published pilot supplement merges the 48 returned cells with its matching archived run",
            pilotModel?.points.length===73 && pilotModel.points.filter(point=>point.source?.tranche).length===48);
        const coldLoadMs=performance.now()-measuredLoad;
        const coverage=liveskyPilotGeometry.assess("2026-12-28",time=>
            atmosphericArchive.regionalAt(pilotArchive,beach,time,pilotAsOf)?.directionalModel?.points??[]);
        assert("Both pilot beaches exceed 90% weighted disk geography with unchanged support",
            coverage.every(row=>row.diskFraction>=.90 && row.sceneSupported>3000 && row.upstreamSupported>30000));
        const pilotSite={id:"7ef7a620-c8ea-45c1-8c77-3dfcb77968a4",latitude:39.17118,longitude:-9.35859};
        const siteArchive=await atmosphericArchive.load(pilotSite,pilotStart,pilotEnd,pilotAsOf);
        const localPilot=atmosphericArchive.localInputs(pilotSite,{},pilotStart,pilotEnd,pilotAsOf,siteArchive);
        assert("Pilot event-time AOD and reused local weather are available without dashboard requests",
            localPilot.aerosolAt(pilotStart).aod>0 && localPilot.weatherAt(pilotStart).visibility?.value>0);
        const physics={id:"fb020fed-222e-42cf-9c3d-df36f239c1b4",latitude:39.13865,longitude:-9.37952};
        const complete=[];
        for (const site of [pilotSite,physics]) {
            const event=eventAt(site,pilotStart);
            const {startMs,endMs}=sunsetIntegrated.reconstructionWindow(site,event);
            const opened=Date.parse("2026-12-29T01:00:00Z");
            const archived=await atmosphericArchive.load(site,startMs,endMs,opened);
            const local=atmosphericArchive.localInputs(site,{},startMs,endMs,opened,archived);
            const reconstructed=evaluate({beach:site,event,asOfMs:opened,reference,
                regionalAt:time=>atmosphericArchive.regionalAt(archived,site,time,opened),
                reconstruction:{...local,observationsAt:()=>[]}});
            const supported=reconstructed.timeline.filter(row=>row.selection && row.directional &&
                Object.values(row.localWeather).every(field=>field!==null)).length;
            complete.push({site:site.id,rows:reconstructed.timeline.length,supported});
        }
        assert("Both complete pilot timelines reconstruct after midnight with no live payload",
            complete.every(result=>result.rows===26 && result.supported===result.rows));
        reports.push({archive:"Pilot",coldLoadMs,mergedReturnedCells:pilotModel.points.length,pilotCells:48,coverage,complete});
        const scanTime=Date.parse("2026-12-19T16:10:00Z");
        const skyArchive=await atmosphericArchive.load(beach,scanTime-10*minute,scanTime+10*minute,scanTime+30*minute);
        const scan=atmosphericArchive.satelliteAt(skyArchive,beach,scanTime);
        assert("Archived KNMI sample carries scan time and only retrieval-derived cloud evidence",
            scan?.observedAtMs===scanTime && scan.samples.length>0 && scan.receivedAtMs===null &&
            !atmosphericArchive.satelliteAt(skyArchive,azores,scanTime) &&
            !atmosphericArchive.satelliteAt(skyArchive,beach,scanTime+40*minute));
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
            const island=flores.snapshot.location;
            const from=saved.event.sunsetMs-60*minute, to=saved.nauticalEndMs;
            const archive=await atmosphericArchive.load(island,from,to,saved.event.sunsetMs+4*3600000);
            const restored=atmosphericArchive.localInputs(island,{},from,to,saved.event.sunsetMs+4*3600000,archive);
            assert("Closed-app Flores AOD uses archived native brackets without an active response",
                restored.aerosolAt(saved.event.sunsetMs).aod>.30 &&
                restored.weatherAt(saved.event.sunsetMs).visibility===null && !archive.runs.length);
            reports.push({archive:"Flores",unsupportedAod:23,visibleUnknownDisk:10,directionalSamples:0,crossing});
        }
        const mainland=await load("mainland");
        if (mainland) {
            const {observer,asOfMs,sources:{regionalBundle,localWeather}}=mainland;
            const recorded=mainland.events[0];
            const event=eventAt(observer,recorded.sunsetMs);
            const archived=await atmosphericArchive.load(observer,event.sunsetMs-60*minute,recorded.nauticalEndMs,
                event.sunsetMs+12*3600000);
            const local=atmosphericArchive.localInputs(observer,{},event.sunsetMs-60*minute,recorded.nauticalEndMs,
                event.sunsetMs+12*3600000,archived).weatherAt(event.sunsetMs);
            assert("Closed-app mainland retains event-time visibility, humidity and local cover",
                local.visibility?.value>0 && Number.isFinite(local.relative_humidity_2m?.value) &&
                Number.isFinite(local.cloud_cover_low?.value));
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
        if (location.protocol!=="file:") {
            const previousFetch=window.fetch;
            let refreshReads=0;
            window.fetch=(input,options)=>new URL(input,location.href).hostname==="raw.githubusercontent.com"
                ? (refreshReads++,Promise.resolve(Response.json({schemaVersion:1,timeBasis:"UTC",entries:[]})))
                : previousFetch(input,options);
            try {
                await Promise.all([beach,physics].map(site=>atmosphericArchive.load(site,pilotStart,pilotEnd,pilotAsOf,
                    {revalidate:true})));
                await atmosphericArchive.load(beach,pilotStart,pilotEnd,pilotAsOf);
                assert("A refreshed archive manifest is shared across locations and subsequent reads",refreshReads===1);
            } finally { window.fetch=previousFetch; }
        }
        report.textContent=JSON.stringify({result:"PASS",checks:assertions.length,assertions,reports},null,2);
    } catch (error) {
        report.textContent=JSON.stringify({result:"FAIL",assertions,error:error.stack},null,2);
    } finally {
        window.fetch=fetchResource;
    }
})();
