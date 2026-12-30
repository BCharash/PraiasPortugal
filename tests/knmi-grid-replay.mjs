import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {gunzipSync} from "node:zlib";
import vm from "node:vm";
import {decoder,encoding} from "../src/js/knmiSatelliteGrid.mjs";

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
const input={resource:"observation",bytes,definition};
const cancelled=new AbortController();
cancelled.abort();
await assert.rejects(decoder({...input,signal:cancelled.signal}),{name:"AbortError"});
await assert.rejects(decoder({...input,bytes:bytes.subarray(0,20)}));
await assert.rejects(decoder({...input,definition:{width:1,height:1}}),/size limit/);
await assert.rejects(decoder({...input,resource:"geometry"}),/Unsupported/);
timings.sort((a,b)=>a-b);
console.log(JSON.stringify({frames:frames.length,cells,medianMs:timings[Math.floor(timings.length/2)],
    maxMs:timings.at(-1),negativeChecks:7}));
