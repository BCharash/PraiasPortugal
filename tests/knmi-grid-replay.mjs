import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {gunzipSync} from "node:zlib";
import vm from "node:vm";
import {decoder,encoding} from "../src/js/knmiSatelliteGrid.mjs";
import {createKnmiReadOnlyGrid} from "../labs/knmi-readonly-grid.mjs";
import {withKnmiWorkerGrid} from "../labs/knmi-worker-interface.mjs";
import {verifyExistingKnmiFrame,verifyKnmiWorker} from "../tools/check-knmi-worker.mjs";

const root=resolve(process.argv[2]??"research-local/knmi");
const json=name=>JSON.parse(readFileSync(resolve(root,name),"utf8"));
const frames=json("B5C173/manifest.json").sort((a,b)=>a.meta.observedAtMs-b.meta.observedAtMs);
const definition=json("replay/definition-v1.json");
const manifest=json("replay/manifest.json");
const {decodeGrid}=await import(pathToFileURL(resolve(root,"B5C173/decoder.mjs")));
const context=vm.createContext({URL,AbortController,TextDecoder,setTimeout,clearTimeout,
    Uint8Array,Float32Array,location:{href:"http://localhost/"}});
vm.runInContext(readFileSync("src/js/experimentalSatelliteGrid.js","utf8"),context);
const grid=vm.runInContext("experimentalSatelliteGrid",context);
const position={latitude:39,longitude:-9};
let wake, observation, bytes, now, mismatch, wrongGrid, fail, observationRequests=0;
const headers=()=>({"X-Observed-At-Ms":String(observation.observedAtMs+Number(Boolean(mismatch))),
    "X-Praias-Grid-Id":wrongGrid?"other-grid":definition.id});
const feed=grid.feed(()=>wake?.(),{now:()=>now,request:async (url,options)=>{
    assert.equal(options.credentials,"omit");
    const path=new URL(url).pathname;
    if (path==="/manifest") return Response.json({...manifest,observation});
    if (path==="/definition-v1.json") return Response.json(definition);
    assert.equal(path,"/frame");
    assert.equal(options.cache,"no-store");
    observationRequests++;
    return fail?new Response(null,{status:503}):new Response(bytes,{headers:headers()});
}});
feed.configure({manifestUrl:"/manifest",refreshMs:1,maxAgeMs:1200000,decoders:{[encoding]:decoder}});
async function load(point=position) {
    const done=new Promise(resolveDone=>{wake=resolveDone;});
    if (feed.read(point).status==="grid-loading") await done;
    wake=null;
    return feed.read(point);
}
const timings=[];
let cells=0, last;
for (const frame of frames) {
    bytes=readFileSync(resolve(root,"B5C173",frame.name));
    assert.equal(createHash("sha256").update(gunzipSync(bytes)).digest("hex"),frame.sha256);
    observation={...manifest.observation,id:frame.sha256,url:"/frame",observedAtMs:frame.meta.observedAtMs,
        responseBinding:"praias-grid-v1"};
    now=observation.observedAtMs+1;
    const start=performance.now();
    const result=await load();
    timings.push(performance.now()-start);
    assert.equal(result.status,"grid-ready");
    last=result.gridEvidence;
    const view=last.view({validTimeMs:now,asOfMs:now,...result.gridPolicy});
    const original=await decodeGrid(bytes,frame.meta);
    assert.equal(view.position(0).longitude,frame.meta.x0);
    assert.equal(view.position(0).latitude,frame.meta.y0);
    assert.ok(Math.abs(view.position(71999).longitude-definition.extent.east)<1e-10);
    assert.ok(Math.abs(view.position(71999).latitude-definition.extent.south)<1e-10);
    for (let index=0;index<72000;index++) {
        assert.equal(view.value("cloudMask",index),original.mask[index]===255?null:original.mask[index]);
        assert.equal(view.value("cloudTop",index),original.top[index]===65535?null:10*original.top[index]);
        assert.equal(view.value("opticalThickness",index),original.cot[index]===65535?null:Math.fround(original.cot[index]/100));
        cells++;
    }
}
now++;
assert.equal((await load({latitude:39.1,longitude:-9.1})).gridEvidence,last);
assert.equal(observationRequests,frames.length);
observation={...observation,id:"next",observedAtMs:now};
for (const condition of ["timestamp","grid","failure"]) {
    now++;
    mismatch=condition==="timestamp";
    wrongGrid=condition==="grid";
    fail=condition==="failure";
    const result=await load();
    assert.equal(result.status,fail?"grid-endpoint-unavailable":"grid-response-mismatch");
    assert.equal(result.gridEvidence,last);
}
feed.configure({manifestUrl:"/manifest",refreshMs:1,maxAgeMs:1200000,decoders:{[encoding]:decoder},
    replayAtMs:observation.observedAtMs+1});
const requestsBeforeMismatch=observationRequests;
const wrongReplay=await load();
assert.equal(wrongReplay.status,"grid-replay-time-mismatch");
assert.equal(wrongReplay.gridEvidence,undefined);
assert.equal(observationRequests,requestsBeforeMismatch);
const input={resource:"observation",bytes,definition};
const cancelled=new AbortController();
cancelled.abort();
await assert.rejects(decoder({...input,signal:cancelled.signal}),{name:"AbortError"});
await assert.rejects(decoder({...input,bytes:bytes.subarray(0,20)}));
await assert.rejects(decoder({...input,definition:{width:1,height:1}}),/size limit/);
await assert.rejects(decoder({...input,resource:"geometry"}),/Unsupported/);
const origin="https://praias.test";
const service="https://grid.test/grid/v1/";
const request=(path,from=origin,method="GET")=>new Request(service+path,{method,headers:{Origin:from}});
let permitted=true, stored={bytes,observedAtMs:observation.observedAtMs};
const route=createKnmiReadOnlyGrid({enabled:true,origins:[origin],limit:()=>permitted,
    readLatestTime:()=>stored.observedAtMs,readFrame:()=>stored,now:()=>now,maxAgeMs:1200000});
assert.equal((await createKnmiReadOnlyGrid()(request("manifest"))).status,404);
assert.throws(()=>createKnmiReadOnlyGrid({enabled:true}));
assert.equal((await route(request("manifest","https://other.test"))).status,403);
assert.equal((await route(request("manifest",origin,"POST"))).status,405);
const advertised=await (await route(request("manifest"))).json();
const frameRequest=new Request(new URL(advertised.observation.url,service),{headers:{Origin:origin}});
const reply=await route(frameRequest);
assert.equal(reply.status,200);
assert.equal(reply.headers.get("Access-Control-Allow-Origin"),origin);
assert.equal(reply.headers.get("X-Observed-At-Ms"),String(stored.observedAtMs));
assert.equal(reply.headers.get("X-Praias-Grid-Id"),definition.id);
assert.equal(reply.headers.get("Content-Encoding"),null);
assert.deepEqual(new Uint8Array(await reply.arrayBuffer()),new Uint8Array(bytes));
stored={...stored,observedAtMs:now};
assert.equal((await route(frameRequest)).status,409);
permitted=false;
assert.equal((await route(request("manifest"))).status,429);
permitted=true;
now+=1200001;
assert.equal((await route(request("manifest"))).status,503);
const storedTime=Date.now()-1000;
const reads=[];
let scheduled=0;
const worker=withKnmiWorkerGrid({fetch:(_request,env)=>{
    assert.equal(env.PUBLIC_ENABLED,"false");
    return new Response(null,{status:204});
},scheduled:()=>scheduled++});
const env={PUBLIC_GRID_ENABLED:"true",GRID_ALLOWED_ORIGINS:origin,GRID_MAX_AGE_MS:"1200000",
    GRID_LIMITER:{limit:async ()=>({success:true})},
    DB:{prepare:sql=>({bind:(...args)=>({first:async ()=>{
        reads.push(args);
        assert.equal(args[0],"portugal-mainland");
        if (sql.includes("body")) {
            assert.match(sql,/length\(body\) <= 400000/);
            return args[1]===storedTime?{observed_at:storedTime,body:Array.from(bytes)}:null;
        }
        return {observed_at:storedTime};
    }})})}};
assert.equal((await worker.fetch(request("manifest"),{})).status,404);
assert.equal((await worker.fetch(request("manifest"),{...env,GRID_LIMITER:null})).status,503);
assert.equal(reads.length,0);
const publicManifest=await worker.fetch(request("manifest"),env);
assert.equal(publicManifest.headers.get("Cache-Control"),"public, max-age=15");
assert.equal(publicManifest.headers.get("Access-Control-Allow-Origin"),origin);
const published=await publicManifest.json();
assert.equal(published.observation.observedAtMs,storedTime);
const publicFrame=await worker.fetch(request("frame?observedAtMs="+storedTime),env);
assert.equal(publicFrame.status,200);
assert.equal(publicFrame.headers.get("Cache-Control"),"public, max-age=300");
const stale=await worker.fetch(request("manifest"),{...env,GRID_MAX_AGE_MS:"1"});
assert.equal(stale.status,410);
assert.equal(stale.headers.get("X-Observed-At-Ms"),String(storedTime));
assert.equal(stale.headers.get("Cache-Control"),"no-store");
assert.equal((await worker.fetch(request("frame?observedAtMs="+(storedTime-1)),env)).status,409);
assert.equal((await worker.fetch(new Request("https://grid.test/diagnostic"),{...env,PUBLIC_ENABLED:"true"})).status,204);
worker.scheduled({},env,{});
assert.equal(scheduled,1);
const token="fixture-only-token";
const protectedEnv={...env,PUBLIC_GRID_ENABLED:"false",GRID_DIAGNOSTIC_ENABLED:"true",DIAGNOSTIC_KEY:token};
const protectedWorker=withKnmiWorkerGrid({
    fetch(request) {
        assert.equal(new URL(request.url).pathname,"/frame");
        if (!request.headers.has("Authorization")) return new Response(null,{status:401});
        assert.equal(request.headers.get("Authorization"),"Bearer "+token);
        return new Response(bytes,{headers:{"X-Observed-At-Ms":String(storedTime),
            "Content-Type":"application/octet-stream"}});
    }
});
assert.equal((await protectedWorker.fetch(request("manifest"),protectedEnv)).status,401);
const options={base:"https://grid.test",origin,token,maxAgeMs:1200000,now:()=>storedTime+1000,
    fetcher:(url,init)=>protectedWorker.fetch(new Request(url,init),protectedEnv)};
const verification=await verifyKnmiWorker(options);
assert.equal(verification.protectedBodiesMatch,true);
assert.equal(verification.anonymousReadsDenied,true);
assert.ok(verification.validCells.cloudMask>0);
const existing=await verifyExistingKnmiFrame(options);
assert.equal(existing.observedAt,verification.observedAt);
assert.equal(existing.cloudMaskCells,verification.validCells.cloudMask);
await assert.rejects(verifyKnmiWorker({...options,maxAgeMs:10}),/freshness/);
timings.sort((a,b)=>a-b);
console.log(JSON.stringify({frames:frames.length,cells,medianMs:timings[Math.floor(timings.length/2)],
    maxMs:timings.at(-1),negativeChecks:7,readOnlyService:true}));
