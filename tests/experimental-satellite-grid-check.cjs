"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {gzipSync,gunzipSync} = require("node:zlib");
const {performance} = require("node:perf_hooks");

const context = vm.createContext({URL,AbortController,TextDecoder,setTimeout,clearTimeout,
    location:{href:"http://localhost/"},
    environmentContext:{parseCivil:()=>null},getSolarHorizonTimes:()=>null});
for (const name of ["directionalSky","sunsetIntegrated","experimentalSatelliteGrid","experimentalCloud","experimentalCloudApplication"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,"../src/js",name+".js"),"utf8"),context);
}
const {grid,cloud,geometry,bands,app} = vm.runInContext(`({grid:experimentalSatelliteGrid,
    cloud:experimentalCloud,geometry:directionalSky,bands:sunsetIntegrated.layerBands,app:experimentalCloudApplication})`,context);

const width=300,height=240,cells=width*height;
const start=Date.parse("2026-12-29T16:00:00Z");
const origin={latitude:39,longitude:-9};
const metadata={schemaVersion:1,id:"synthetic-region",width,height,
    extent:{south:36,north:42,west:-12,east:-6},
    orientation:{rows:"north-to-south",columns:"west-to-east"},
    fields:{
        cloudMask:{units:"1",type:"uint8",resource:"observation",validity:"per-cell"},
        cloudTop:{units:"m",type:"float32",resource:"observation",validity:"per-cell"},
        opticalThickness:{units:"1",type:"float32",resource:"observation",validity:"per-cell"},
        viewingZenith:{units:"deg",type:"float32",resource:"geometry",validity:"all-valid"}
    }};
const manifest={schemaVersion:1,definitionUrl:"/definition",geometry:{url:"/geometry",encoding:"test-gzip"},
    observation:{id:"initial",url:"/observation",encoding:"test-gzip",observedAtMs:start-1000,
        fieldObservedAtMs:{opticalThickness:start-7000},provenance:{provider:"synthetic"}}};

// Test-only compressed bytes. This fixture asserts the decoder callback and
// full-grid pipeline without establishing any production byte layout.
const arrays = [new Uint8Array(cells),new Float32Array(cells),new Float32Array(cells),
    new Uint8Array(cells),new Uint8Array(cells),new Uint8Array(cells)];
const zenith = new Float32Array(cells);
for (let i=0;i<cells;i++) {
    arrays[0][i]=Math.floor(i/87)%2;
    arrays[1][i]=1000+Math.floor(i/16)%1100+(i>1 && i%9===0 ? ((i*104729>>>9)%128) : 0);
    arrays[2][i]=(Math.floor(i/7)%125)/4+(i>1 && i%13===0 ? ((i*15485863>>>10)%64)/8 : 0);
    arrays[3][i]=1;
    arrays[4][i]=i%57?1:0;
    arrays[5][i]=i%53?1:0;
    zenith[i]=35+Math.floor(i/width)/32;
}
arrays[3][2]=0;
const encode=list=>gzipSync(Buffer.concat(list.map(array=>Buffer.from(array.buffer))));
const payload=encode(arrays), staticPayload=encode([zenith]);
const json=value=>JSON.parse(JSON.stringify(value));

async function run() {
    let now=start, observed=manifest, def=metadata, frameBytes=payload, manifestError, badDecoded=false;
    const requests=[], timings=[];
    const request=async function(url,options) {
        assert.equal(this,undefined);
        const {pathname,search}=new URL(url);
        requests.push(pathname);
        assert.equal(search,"");
        assert.equal(options.credentials,"omit");
        if (manifestError && pathname==="/manifest") return manifestError();
        if (pathname==="/manifest") return Response.json(observed);
        if (pathname==="/definition") return Response.json(def);
        return new Response(pathname==="/geometry"?staticPayload:frameBytes);
    };
    let observationDecodes=0,geometryDecodes=0,largeBacking=false;
    const decoder=({resource,bytes,definition,observation,signal})=>{
        assert.ok(!signal.aborted);
        const t=performance.now();
        const raw=gunzipSync(bytes);
        const size=definition.width*definition.height;
        // The Node decoder buffer is an implementation detail. Transfer one
        // owned ArrayBuffer so the fixture can share all observation views.
        const buffer=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
        if (resource==="geometry") {
            geometryDecodes++;
            assert.equal(observation,null);
            return {fields:{viewingZenith:{values:new Float32Array(buffer)}}};
        }
        observationDecodes++;
        assert.ok(observation.id);
        const fields={
            cloudMask:{values:new Uint8Array(buffer,0,size),validity:new Uint8Array(buffer,9*size,size)},
            cloudTop:{values:new Float32Array(buffer,size,size),validity:new Uint8Array(buffer,10*size,size)},
            opticalThickness:{values:new Float32Array(buffer,5*size,size),validity:new Uint8Array(buffer,11*size,size)}
        };
        if (badDecoded) fields.cloudMask.validity[0]=2;
        if (largeBacking) fields.cloudMask.values=new Uint8Array(new ArrayBuffer(grid.limits.decodedBytes+1),0,size);
        timings.push(performance.now()-t);
        return {fields};
    };
    let wake;
    const feed=grid.feed(()=>{wake?.();wake=null;},{request,now:()=>now});
    const ready=async (point=origin)=>{
        const done=new Promise(resolve=>{wake=resolve;});
        const current=feed.read(point);
        if (current.status==="grid-loading") await done;
        else wake=null;
        return feed.read(point);
    };
    const settings={manifestUrl:"/manifest",decoders:{"test-gzip":decoder},refreshMs:2000,
        maxAgeMs:20000,fieldMaxAgeMs:{opticalThickness:6000}};
    const snapshot=(options,validTimeMs=now)=>cloud.snapshot({location:origin,validTimeMs,asOfMs:now},
        {geometry,bands,gridPolicy:options.gridPolicy,gridEvidence:options.gridEvidence,gridStatus:options.status});

    assert.equal(feed.read(origin).status,"grid-unconfigured");
    assert.equal(requests.length,0);
    feed.configure(settings);
    const outside=await ready({latitude:20,longitude:-9});
    assert.equal(outside.status,"grid-outside-domain");
    assert.deepEqual(requests,["/manifest","/definition"]);
    requests.length=0;
    feed.configure(settings);
    const cold=performance.now();
    const first=await ready();
    const coldMs=performance.now()-cold;
    assert.equal(first.status,"grid-ready");
    assert.deepEqual(requests,["/manifest","/definition","/geometry","/observation"]);
    assert.equal(observationDecodes,1);
    const evidence=snapshot(first), view=evidence.satelliteGrid;
    assert.equal(evidence.evidenceMode,"forecast-with-satellite");
    assert.equal(view.definition.width*view.definition.height,72000);
    assert.ok(view.field("cloudTop").values instanceof Float32Array);
    assert.equal(view.field("cloudMask").values.length,72000);
    assert.equal(view.field("opticalThickness"),null);
    assert.equal(view.fieldStatus.opticalThickness.reason,"stale-field");
    assert.equal(view.value("cloudTop",0),null);
    assert.equal(view.value("cloudTop",1),1000);
    assert.equal(view.value("cloudMask",0),0);
    const observedGeometry=evidence.satelliteGeometry;
    assert.equal(observedGeometry.placement,"raw");
    assert.equal(observedGeometry.cell(0).occupancy,0);
    assert.equal(observedGeometry.cell(0).cloudTopMetres,null);
    assert.equal(observedGeometry.cell(2).occupancy,null);
    assert.equal(observedGeometry.cell(2).retrievedTopMetres,1000);
    assert.equal(observedGeometry.cell(2).cloudTopMetres,null);
    assert.equal(observedGeometry.cell(114).occupancy,1);
    assert.equal(observedGeometry.cell(114).cloudTopMetres,null);
    const cloudy=observedGeometry.at(view.position(87));
    assert.equal(cloudy.cloudTopMetres,1005);
    assert.deepEqual(json(cloudy.raw),json(view.position(87)));
    assert.ok(Number.isFinite(cloudy.bearing) && Number.isFinite(cloudy.topElevation));
    const reconstruct=app.satelliteReconstruction();
    const paintContext={evidence,baseline:{directional:null},clock:{instantMs:now,civilTime:"2026-12-29T16:00:00",utcOffsetSeconds:0}};
    const plan=reconstruct(paintContext).directional;
    assert.ok(plan.samples.length>0 && plan.samples.length<=30);
    assert.equal(plan, reconstruct(paintContext).directional);
    assert.equal(plan.observedAtMs,view.observedAtMs);
    assert.ok(plan.samples.some(sample=>sample.topElevation<=5));
    const anchor=plan.samples[0];
    assert.equal(anchor.windHeightKm,Math.max(0,anchor.topKm-.5));
    const lower={...anchor,topKm:anchor.topKm-.1,baseKm:0};
    const upper={...anchor,satellite:false};
    const hybrid=reconstruct({...paintContext,baseline:{directional:{solar:plan.solar,samples:[lower,upper]}}}).directional;
    assert.ok(hybrid.samples.includes(lower));
    assert.ok(!hybrid.samples.includes(upper));
    assert.equal(hybrid.diagnostics.forecastAnchors,1);
    assert.equal(app.rendering(reconstruct,paintContext).status,"algorithm-active");
    assert.equal(reconstruct({...paintContext,evidence:snapshot(first,start-1500)}),null);
    assert.throws(()=>feed.configure({...settings,manifestUrl:"https://other.example/manifest",replayAtMs:start}),/same-origin/);
    assert.equal(observedGeometry.at({latitude:44,longitude:-9}),null);
    assert.equal(view.value("viewingZenith",0),35);
    assert.equal(view.decodedBytes,1152000);
    assert.equal(view.index(-1,1),-1);
    assert.equal(view.cellAt({latitude:44,longitude:-9}),-1);
    const cell=view.index(30,40);
    assert.equal(view.cellAt(view.position(cell)),cell);
    assert.deepEqual(json(view.position(0)),{latitude:42,longitude:-12});
    const corrected=view.coordinates(cell,{placement:"corrected",eastKm:2,northKm:1});
    assert.notDeepEqual(json(corrected.position),json(corrected.raw));
    assert.deepEqual(json(view.coordinates(cell).position),json(corrected.raw));
    const subset=view.subset({south:40.9,north:41.5,west:-11.7,east:-10.8});
    assert.ok(subset.size>0);
    assert.equal([...subset].length,subset.size);
    assert.ok([...subset].includes(cell));
    const summary=observedGeometry.summarize({south:40.9,north:41.5,west:-11.7,east:-10.8});
    assert.equal(summary.cells,subset.size);
    assert.equal(summary.cloudy,[...subset].filter(index=>view.value("cloudMask",index)===1).length);
    assert.equal(summary.occupancy,summary.cloudy/summary.known);
    assert.equal(view.subset({south:30,north:32,west:-12,east:-6}).size,0);
    assert.throws(()=>view.subset(metadata.extent),/cell budget/);
    assert.equal(snapshot(first,start-1500).satelliteGrid.fieldStatus.cloudMask.reason,"field-not-yet-available");
    assert.equal(JSON.stringify(evidence).includes('"values"'),false);
    assert.ok(JSON.stringify(evidence).length<5000);

    const other={latitude:39.5,longitude:-9.5};
    assert.equal(snapshot(feed.read(other)).satelliteGrid.identity,view.identity);
    assert.equal(requests.length,4);
    assert.equal(feed.read({latitude:20,longitude:-9}).status,"grid-outside-domain");
    feed.pause();
    assert.equal(snapshot(feed.read(other)).satelliteGrid.identity,view.identity);
    now+=2001;
    const repeat=await ready(other);
    assert.equal(snapshot(repeat).satelliteGrid.identity,view.identity);
    assert.equal(observationDecodes,1);
    assert.equal(requests.length,5);

    const updates=[];
    for (let i=0;i<8;i++) {
        now+=2001;
        observed={...manifest,observation:{...manifest.observation,id:"frame-"+i,
            url:"/observation-"+i,observedAtMs:now-500,fieldObservedAtMs:{opticalThickness:now-750}}};
        const t=performance.now();
        const result=await ready(other);
        updates.push(performance.now()-t);
        const current=snapshot(result).satelliteGrid;
        assert.equal(current.fieldStatus.opticalThickness.reason,null);
        assert.equal(current.value("opticalThickness",0),null);
        assert.equal(current.value("opticalThickness",1),0);
        assert.equal(current.identity.observationId,"frame-"+i);
        assert.equal(current.field("viewingZenith").values,view.field("viewingZenith").values);
    }
    assert.equal(geometryDecodes,1);
    assert.equal(observationDecodes,9);

    manifestError=()=>new Response(null,{status:503});
    now+=25000;
    const failed=await ready();
    assert.equal(failed.status,"grid-observation-unavailable");
    assert.equal(failed.lastSuccessfulObservedAtMs,observed.observation.observedAtMs);
    assert.equal(snapshot(failed).evidenceMode,"forecast-only");
    assert.equal(snapshot(failed).satelliteGrid.fieldStatus.cloudMask.reason,"stale-field");

    const staleTime=observed.observation.observedAtMs+1000;
    manifestError=()=>new Response(null,{status:410,headers:{"X-Observed-At-Ms":String(staleTime)}});
    now+=2000;
    const stale=await ready();
    assert.equal(stale.status,"grid-stale");
    assert.equal(stale.observedAtMs,staleTime);
    assert.equal(stale.lastSuccessfulObservedAtMs,failed.lastSuccessfulObservedAtMs);

    manifestError=undefined;
    def={...metadata,width:400,height:700};
    feed.configure(settings);
    assert.equal((await ready()).status,"grid-invalid-definition");
    def=metadata;
    frameBytes=new Uint8Array(grid.limits.payloadBytes+1);
    feed.configure(settings);
    assert.equal((await ready()).status,"grid-payload-size-limit");
    frameBytes=new Uint8Array([0]);
    feed.configure(settings);
    assert.equal((await ready()).status,"grid-decode-failed");
    frameBytes=payload;
    badDecoded=true;
    feed.configure(settings);
    assert.equal((await ready()).status,"grid-invalid-decoded-fields");
    badDecoded=false;
    largeBacking=true;
    feed.configure(settings);
    assert.equal((await ready()).status,"grid-decoded-size-limit");
    largeBacking=false;
    feed.configure({...settings,decoders:{}});
    assert.equal((await ready()).status,"grid-decoder-unavailable");

    def={...metadata,width:3,height:2,orientation:{rows:"south-to-north",columns:"east-to-west"}};
    const smallDecoder=({resource})=>resource==="geometry"?{fields:{}}:{fields:{
        cloudMask:{values:new Uint8Array(6),validity:new Uint8Array(6).fill(1)}
    }};
    observed={...observed,observation:{...observed.observation,observedAtMs:now-500}};
    feed.configure({...settings,decoders:{"test-gzip":smallDecoder}});
    const small=snapshot(await ready()).satelliteGrid;
    assert.deepEqual(json(small.position(0)),{latitude:36,longitude:-6});
    assert.equal(small.cellAt({latitude:42,longitude:-12}),5);
    assert.equal(small.fieldStatus.opticalThickness.reason,"missing-field");
    assert.equal(small.usable,true);
    feed.configure(null);
    assert.equal(feed.read(origin).status,"grid-unconfigured");

    const median=list=>[...list].sort((a,b)=>a-b)[Math.floor(list.length/2)].toFixed(2);
    console.log("PASS grid transport, decoder, full-resolution access, caching, freshness, memory limits and fallback");
    console.log(JSON.stringify({cells,compressedObservationBytes:payload.length,compressedGeometryBytes:staticPayload.length,
        decodedObservationBytes:arrays.reduce((total,array)=>total+array.byteLength,0),
        decodedGeometryBytes:zenith.byteLength,decodedRetainedBytes:view.decodedBytes,
        coldLoadMs:Number(coldMs.toFixed(2)),refreshMedianMs:Number(median(updates)),
        injectedDecoderMedianMs:Number(median(timings.slice(0,9)))}));
}
run().catch(error=>{console.error(error);process.exitCode=1;});
