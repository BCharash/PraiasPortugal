// Reusable event-time inputs. Runtime renderer freshness is deliberately separate.
const atmosphericArchive = (() => {
    const directory=new URL("../../data/atmospheric-archive/",document.currentScript.src);
    const published=new URL("https://raw.githubusercontent.com/BCharash/PraiasPortugal/livesky-data/atmospheric-archive/");
    const hour=3600000, day=24*hour;
    const cache=new Map();
    const manifestRefreshes=new Map();
    const weatherFields=["visibility","relative_humidity_2m","cloud_cover","cloud_cover_low","cloud_cover_mid","cloud_cover_high"];
    const layers=["low","mid","high"];
    const finite=Number.isFinite;
    const identity=beach=>[beach.id,beach.latitude,beach.longitude].join("/");
    const inBounds=(bounds,beach)=>bounds && beach.latitude>=bounds.south && beach.latitude<=bounds.north &&
        beach.longitude>=bounds.west && beach.longitude<=bounds.east;
    const supportsPilot=beach=>inBounds({south:39.10,north:39.20,west:-9.43,east:-9.31},beach);

    function freeze(value) {
        if (value && typeof value==="object") {
            for (const child of Object.values(value)) freeze(child);
            return Object.freeze(value);
        }
        return value;
    }

    async function read(base,path,{gzip=false,fresh=false}={}) {
        const url=new URL(path,base);
        const key=url.href;
        if (manifestRefreshes.has(key)) return manifestRefreshes.get(key);
        if (!fresh && cache.has(key)) return cache.get(key);
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),3500);
        const pending=(async ()=>{
            const response=await fetch(url,{signal:controller.signal,cache:fresh?"no-cache":"default"});
            if (!response.ok) throw new Error("archive-http-"+response.status);
            if (!gzip) return freeze(await response.json());
            const stream=response.body.pipeThrough(new DecompressionStream("gzip"));
            return freeze(await new Response(stream).json());
        })().finally(()=>clearTimeout(timer));
        const remember=value=>{
            cache.set(key,value);
            if (cache.size>32) cache.delete(cache.keys().next().value);
        };
        if (fresh) {
            const refresh=pending.then(value=>{
                if (value?.schemaVersion===1 && value.timeBasis==="UTC" && Array.isArray(value.entries))
                    remember(Promise.resolve(value));
                return value;
            }).finally(()=>manifestRefreshes.delete(key));
            manifestRefreshes.set(key,refresh);
            return refresh;
        } else {
            remember(pending);
            pending.catch(()=>{if (cache.get(key)===pending) cache.delete(key);});
        }
        return pending;
    }

    function validRun(run,entry) {
        return run?.schemaVersion===1 && run.kind===entry.kind && run.region===entry.region &&
            run.initializedAtMs===entry.initializedAtMs && run.receivedAtMs===entry.receivedAtMs &&
            run.publishedAtMs===entry.publishedAtMs && (entry.eventDay===undefined || run.eventDay===entry.eventDay) &&
            Array.isArray(run.columns);
    }

    async function load(beach,startMs,endMs,asOfMs,{revalidate=false}={}) {
        const bases=[directory];
        if (location.protocol!=="file:") bases.push(published);
        const manifests=await Promise.all(bases.map(async base=>{
            try {
                const manifest=await read(base,"manifest.json",{fresh:revalidate && base===published});
                return manifest.schemaVersion===1 && manifest.timeBasis==="UTC" && Array.isArray(manifest.entries)?
                    {base,entries:manifest.entries}:null;
            } catch { return null; }
        }));
        const matches=manifests.filter(Boolean).flatMap(({base,entries})=>entries.filter(entry=>
            entry.kind==="regional-cloud-forecast" &&
            /^cloud-[a-f0-9]{64}\.json(?:\.gz)?$/.test(entry.path) &&
            entry.receivedAtMs<=asOfMs && entry.publishedAtMs<=asOfMs && inBounds(entry.bounds,beach) &&
            entry.publishedAtMs>=asOfMs-90*day &&
            entry.firstValidTimeMs<=endMs && entry.lastValidTimeMs>=startMs)
            .map(entry=>({base,entry})));
        const unique=new Map(matches.map(item=>[item.entry.path,item]));
        // Prefer the bundled copy when both manifests point to identical content.
        for (const item of matches) if (item.base===directory) unique.set(item.entry.path,item);
        const eligible=[...unique.values()].sort((a,b)=>b.entry.initializedAtMs-a.entry.initializedAtMs);
        const selected=[];
        // Load the newest useful regular run plus fallbacks that can supply earlier hours.
        for (const item of eligible.filter(item=>item.entry.region==="mainland-portugal-v1")) {
            if (selected.length>=5) break;
            selected.push(item);
            if (item.entry.firstValidTimeMs<=startMs && item.entry.lastValidTimeMs>=endMs &&
                item.entry.publishedAtMs<=startMs) break;
        }
        const eventDay=new Date(startMs).toISOString().slice(0,10);
        const supplement=eligible.find(item=>item.entry.region==="santa-cruz-pilot-v1" &&
            item.entry.eventDay===eventDay);
        if (supplement) {
            const paired=eligible.find(item=>item.entry.region==="mainland-portugal-v1" &&
                item.entry.initializedAtMs===supplement.entry.initializedAtMs);
            if (paired && !selected.includes(paired)) selected.push(paired);
            selected.push(supplement);
        }
        const runs=await Promise.all(selected.map(async ({base,entry})=>{
            try {
                const run=await read(base,entry.path,{gzip:entry.encoding==="gzip"});
                return validRun(run,entry)?run:null;
            } catch { return null; }
        }));
        const evidenceEntries=new Map();
        for (const {base,entries} of manifests.filter(Boolean).reverse()) for (const entry of entries) {
            if (!/^evidence-[a-f0-9]{64}\.json\.gz$/.test(entry.path) ||
                entry.firstValidTimeMs>endMs || entry.lastValidTimeMs<startMs) continue;
            const matchesLocation=entry.location && identity(entry.location)===identity(beach);
            if (entry.kind==="satellite-cloud-retrieval"?
                inBounds(entry.bounds,beach) && entry.observedAtMs<=asOfMs:
                matchesLocation && entry.receivedAtMs<=asOfMs) evidenceEntries.set(entry.path,{base,entry});
        }
        const evidence=await Promise.all([...evidenceEntries.values()].map(async ({base,entry})=>{
            try {
                const record=await read(base,entry.path,{gzip:true});
                return record.schemaVersion===1 && record.kind===entry.kind?record:null;
            } catch { return null; }
        }));
        const pilotStatus=!supportsPilot(beach)?"outside-pilot-area":
            runs.some(run=>run?.region==="santa-cruz-pilot-v1")?"pilot-available":
            supplement?"pilot-supplement-unavailable":manifests.some(Boolean)?
                "no-eligible-pilot-supplement":"archive-manifest-unavailable";
        return {schemaVersion:1,timeBasis:"UTC",runs:runs.filter(Boolean),evidence:evidence.filter(Boolean),pilotStatus,
            reason:runs.some(Boolean)?null:matches.length?"archived-run-unavailable":manifests.some(Boolean)?
                "no-archived-run-for-location-and-time":"archive-manifest-unavailable"};
    }

    function satelliteAt(archive,beach,time) {
        const scan=archive.evidence.filter(row=>row.kind==="satellite-cloud-retrieval" &&
            inBounds(row.bounds,beach) && Math.abs(row.observedAtMs-time)<=300000)
            .sort((a,b)=>Math.abs(a.observedAtMs-time)-Math.abs(b.observedAtMs-time))[0];
        if (!scan) return null;
        const {grid}=scan;
        const nearest=(values,target)=>values.reduce((best,value,index)=>
            Math.abs(value-target)<Math.abs(values[best]-target)?index:best,0);
        const x=nearest(grid.longitudes,beach.longitude), y=nearest(grid.latitudes,beach.latitude);
        const mask=atob(grid.mask), height=atob(grid.topMetresLE);
        if (mask.length!==grid.latitudes.length*grid.longitudes.length || height.length!==2*mask.length) return null;
        const samples=[];
        for(let row=Math.max(0,y-1);row<=Math.min(y+1,grid.latitudes.length-1);row++) {
            for(let col=Math.max(0,x-1);col<=Math.min(x+1,grid.longitudes.length-1);col++) {
                const index=row*grid.longitudes.length+col;
                const category=mask.charCodeAt(index);
                const topMetres=height.charCodeAt(2*index)+256*height.charCodeAt(2*index+1);
                if (category===0 || category===1 && topMetres>0 && topMetres<=20000) {
                    samples.push({latitude:grid.latitudes[row],longitude:grid.longitudes[col],
                        cloud:category===1,topMetres:category===1?topMetres:null});
                }
            }
        }
        return samples.length?{kind:scan.kind,provider:scan.provider,product:scan.product,
            observedAtMs:scan.observedAtMs,receivedAtMs:scan.receivedAtMs,source:scan.source,samples,
            limitations:["cloud mask and tops near the beach","view-path opacity unresolved","parallax uncorrected"]}:null;
    }

    function bracket(frames,time,maximumGap=hour) {
        const index=frames.findIndex(frame=>frame[0]>=time);
        if (index<0) return null;
        const upper=frames[index], lower=upper[0]===time?upper:frames[index-1];
        if (!lower || upper[0]-lower[0]>maximumGap) return null;
        return {lower,upper,weight:upper===lower?0:(time-lower[0])/(upper[0]-lower[0])};
    }

    function sample(pair,field) {
        if (!pair) return null;
        const a=pair.lower[field], b=pair.upper[field];
        return finite(a) && finite(b)?a+(b-a)*pair.weight:null;
    }

    function regionalAt(archive,beach,time,asOfMs) {
        const available=archive.runs.filter(run=>inBounds(run.bounds,beach) &&
            run.initializedAtMs<=time && run.receivedAtMs<=asOfMs && run.publishedAtMs<=asOfMs &&
            run.firstValidTimeMs<=time && run.lastValidTimeMs>=time);
        const ordering=(a,b)=>Number(b.publishedAtMs<=time)-Number(a.publishedAtMs<=time) ||
            b.initializedAtMs-a.initializedAtMs;
        const pilot=available.filter(run=>run.region==="santa-cruz-pilot-v1" &&
            run.eventDay===new Date(time).toISOString().slice(0,10)).sort(ordering)[0];
        const base=available.filter(run=>run.region==="mainland-portugal-v1" &&
            (!pilot || pilot.initializedAtMs===run.initializedAtMs)).sort(ordering)[0];
        const run=base??pilot;
        if (!run) return null;
        const points=new Map();
        for (const source of [base,pilot].filter(Boolean)) for (const [latitude,longitude,supportKm,frames,columnSource] of source.columns) {
            const pair=bracket(frames,time);
            if (!pair) continue;
            const cover=Object.fromEntries(layers.map((layer,index)=>[layer,sample(pair,index+1)]));
            if (!Object.values(cover).some(finite)) continue;
            points.set(latitude+"/"+longitude,{latitude,longitude,supportKm,cover,
                lowerValidTimeMs:pair.lower[0],upperValidTimeMs:pair.upper[0],source:columnSource??source.source});
        }
        return points.size?{directionalModel:{provider:run.provider,product:run.product,
            initializedAtMs:run.initializedAtMs,receivedAtMs:run.receivedAtMs,publishedAtMs:run.publishedAtMs,
            validTimeMs:time,sources:[base,pilot].filter(Boolean).map(item=>({
                source:item.source,receivedAtMs:item.receivedAtMs,publishedAtMs:item.publishedAtMs,
                initializedAtMs:item.initializedAtMs})),points:[...points.values()]}}:null;
    }

    function hourlyWeather(weather) {
        const hourly=weather?.hourly;
        if (!hourly?.time?.length) return [];
        const offsets=new Map();
        const counts=new Map();
        const seen=new Map();
        for (const civil of hourly.time) counts.set(civil,(counts.get(civil)??0)+1);
        return hourly.time.flatMap((civil,index)=>{
            const channel=weather.timezone;
            const raw=weatherTime.parseConditionTime(civil,channel?0:weather.utcOffsetSeconds);
            if (!finite(raw)) return [];
            let time=raw;
            if (channel) {
                try {
                    const date=civil.slice(0,10);
                    if (!offsets.has(date)) offsets.set(date,[...new Set([-12,0,12,24].map(offset=>
                        environmentContext.clock(raw+offset*hour,channel).utcOffsetSeconds))]);
                    const candidates=offsets.get(date).map(offset=>raw-offset*1000)
                        .filter(value=>environmentContext.clock(value,channel).civilTime.slice(0,16)===civil.slice(0,16))
                        .sort((a,b)=>a-b);
                    const occurrence=seen.get(civil)??0;
                    seen.set(civil,occurrence+1);
                    if (candidates.length!==counts.get(civil)) return [];
                    time=candidates[occurrence];
                } catch { return []; }
            }
            return [[time,...weatherFields.map(field=>finite(hourly[field]?.[index])?hourly[field][index]:null)]];
        }).sort((a,b)=>a[0]-b[0]);
    }

    function localInputs(beach,env,startMs,endMs,asOfMs,archive={evidence:[]},{retain=true}={}) {
        const start=Math.floor(startMs/hour)*hour, end=Math.ceil(endMs/hour)*hour;
        const key="praiasAtmosphericArchive/v1/"+identity(beach)+"/"+start;
        let saved=null;
        if (retain) {
            try { saved=JSON.parse(localStorage.getItem(key)); } catch {}
        }
        const matches=env.beach && identity(env.beach)===identity(beach);
        const weather=matches?env.weather:null, cams=matches?env.aerosol:null;
        const weatherStamp=weather?.fetchedAtMs??env.status?.lastUpdated??env.status?.fetchedAtMs;
        const keep=frames=>frames.filter(row=>row[0]>=start && row[0]<=end);
        const weatherRows=finite(weatherStamp) && weatherStamp<=asOfMs?keep(hourlyWeather(weather)):[];
        const camsRows=finite(cams?.fetchedAtMs) && cams.fetchedAtMs<=asOfMs?
            keep(Object.entries(cams.hours).map(([time,value])=>[Number(time),value.aod,value.dust]).sort((a,b)=>a[0]-b[0])):[];
        const available=(source,frames)=>frames.length && frames.some(row=>row.some((value,index)=>index>0 && finite(value)))?source:null;
        // Keep immutable per-source revisions and fill an expired live response from the local cache.
        const weatherSource=available({retrievedAtMs:weatherStamp,source:"Open-Meteo Best Match",
            cloudSource:weather?.cloudSource??null,frames:weatherRows},weatherRows);
        const aerosolSource=available({retrievedAtMs:cams?.fetchedAtMs,source:"CAMS AOD 550 nm",
            domain:cams?.domain??null,frames:camsRows},camsRows);
        const ordered=sources=>[...new Map(sources.filter(source=>source && source.retrievedAtMs<=asOfMs)
            .map(source=>[source.retrievedAtMs,source])).values()].sort((a,b)=>b.retrievedAtMs-a.retrievedAtMs);
        const fromArchive=kind=>archive.evidence.filter(row=>row.kind===kind && row.location &&
            identity(row.location)===identity(beach)).map(row=>({...row.series,provenance:row.provenance}));
        const weatherSources=ordered([...fromArchive("local-weather"),...(saved?.weatherSources??[saved?.weather]),weatherSource]);
        const aerosolSources=ordered([...fromArchive("local-aerosol"),...(saved?.aerosolSources??[saved?.aerosol]),aerosolSource]);
        const summary={schemaVersion:1,timeBasis:"UTC",location:identity(beach),savedAtMs:asOfMs,
            weather:weatherSources[0]??null,aerosol:aerosolSources[0]??null};
        if (retain && asOfMs-start<30*day && (weatherSource || aerosolSource)) {
            try {
                localStorage.setItem(key,JSON.stringify({...summary,weatherSources:weatherSources.slice(0,4),
                    aerosolSources:aerosolSources.slice(0,4)}));
                for (const storageKey of Object.keys(localStorage)) {
                    if (storageKey.startsWith("praiasAtmosphericArchive/v1/") &&
                        Number(storageKey.split("/").at(-1))<asOfMs-30*day) localStorage.removeItem(storageKey);
                }
            } catch {}
        }
        const at=(sources,time)=>sources.map(source=>({source,pair:bracket(source.frames,time)}));
        const values=(rows,fields)=>Object.fromEntries(fields.map((field,index)=>{
            const match=rows.find(({pair})=>sample(pair,index+1)!==null);
            return [field,match?{value:sample(match.pair,index+1),source:match.source.source,
                retrievedAtMs:match.source.retrievedAtMs,lowerValidTimeMs:match.pair.lower[0],
                upperValidTimeMs:match.pair.upper[0],provenance:match.source.provenance,cloudSource:field.startsWith("cloud_cover")?
                    match.source.cloudSource:undefined}:null];
        }));
        return {metadata:{...summary,weather:summary.weather && {...summary.weather,frames:undefined},
            aerosol:summary.aerosol && {...summary.aerosol,frames:undefined}},
            weatherAt:time=>values(at(weatherSources,time),weatherFields),
            aerosolAt:time=>{
                const match=at(aerosolSources,time).find(({pair})=>sample(pair,1)!==null);
                return match?{source:"open-meteo-cams-hourly-aod550",domain:match.source.domain,
                    fetchedAtMs:match.source.retrievedAtMs,forecastTimeMs:time,
                    lowerTimeMs:match.pair.lower[0],upperTimeMs:match.pair.upper[0],
                    aod:sample(match.pair,1),dustUgM3:sample(match.pair,2),provenance:match.source.provenance}:
                    {source:"unavailable",forecastTimeMs:time,aod:null,reason:"missing-archived-aod-bracket"};
            }};
    }

    return Object.freeze({load,regionalAt,supportsPilot,satelliteAt,localInputs,hourlyWeather,bracket});
})();
