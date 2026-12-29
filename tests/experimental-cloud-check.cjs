const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const context = vm.createContext({});
for (const name of ["directionalSky","sunsetIntegrated","experimentalCloud"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,"../src/js",name+".js"),"utf8"),context);
}
vm.runInContext(`
    globalThis.fixture = {experimentalCloud,directionalSky,sunsetIntegrated};
`,context);
const {experimentalCloud:cloud,directionalSky:geometry,sunsetIntegrated:baseline} = context.fixture;
const config = {bands:baseline.layerBands,geometry};
const dependencies = {segments:baseline.segments,geometry};
const origin = {latitude:39,longitude:-9};
const asOfMs = Date.parse("2026-12-29T16:00:00Z");
const base = {location:origin,validTimeMs:asOfMs,asOfMs};
const depth = tau=>({lower:tau,upper:tau,wavelengthNm:550});
const clear = {low:0,mid:0,high:0};
const column = (cover=clear,optical={})=>({...origin,id:"column",supportKm:200,cover,optical});
const regional = point=>({provider:"fixture",product:"fixture",initializedAtMs:asOfMs-1000,
    receivedAtMs:asOfMs-500,validTimeMs:asOfMs,points:[point]});
const snapshot = point=>cloud.snapshot({...base,regional:regional(point)},config);
const ray = (evidence,elevation=90,wavelengthNm=550)=>cloud.ray(evidence,
    {azimuth:270,elevation,wavelengthNm},dependencies);
const json = value=>JSON.parse(JSON.stringify(value));
const close = (actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8);

const clearRay = ray(snapshot(column()));
assert.deepEqual(json(clearRay.transmission),[1,1]);
assert.equal(clearRay.state,"bounded");
const opaque = ray(snapshot(column({...clear,low:100},{low:depth(30)})));
assert.ok(opaque.transmission[1]<1e-12);
const thin = ray(snapshot(column({...clear,high:100},{high:depth(0.1)})));
close(thin.transmission[0],Math.exp(-0.1));
const overlapping = ray(snapshot(column({low:100,mid:50,high:100},{low:depth(2),mid:depth(1),high:depth(0.1)})));
close(overlapping.transmission[0],Math.exp(-3.1));
close(overlapping.transmission[1],Math.exp(-2.1));
assert.deepEqual(json(ray(snapshot(column({...clear,high:20}))).transmission),[0,1]);
assert.deepEqual(json(ray(snapshot(column({...clear,high:100},{high:depth(0.1)})),90,650).transmission),[0,1]);
assert.equal(ray(snapshot(column()),-1).state,"earth-blocked");
const horizon = ray(snapshot(column()),0);
assert.ok(horizon.intersections.length>0);
assert.ok(horizon.intersections.every(part=>Number.isFinite(part.weightKm) && part.weightKm<=6));
assert.ok(horizon.intersections.reduce((sum,part)=>sum+part.weightKm,0)>10);
const local = cloud.weatherColumn({cloudCoverLow:25,cloudCoverHigh:0},{provider:"fixture"});
const standalone = cloud.snapshot({...base,local},config);
assert.equal(standalone.satellite.reason,"missing-satellite");
assert.equal(standalone.local.layers[0].occupancy,0.25);
assert.equal(standalone.local.layers[1].occupancy,null);
assert.equal(standalone.local.layers[2].occupancy,0);
assert.deepEqual(json(cloud.renderCoverage(standalone.local)),{cloudCoverLow:25,cloudCoverMid:null,cloudCoverHigh:0});
assert.deepEqual(json(ray(standalone).transmission),[0,1]);
assert.equal(cloud.snapshot({...base,regional:{...regional(column()),receivedAtMs:asOfMs+1}},config).columns.length,0);

const pixel = {position:origin,mask:"cloudy",topKm:8,opticalDepth:depth(2),
    observedAtMs:asOfMs-1200,validity:{mask:true,top:true,opticalDepth:false},
    parallax:{method:"synthetic-offset",eastKm:2,northKm:1}};
const withPixel = (placement,maxAgeMs)=>cloud.snapshot({...base,regional:regional(column({...clear,low:33}))},
    {...config,satellitePixel:pixel,satellitePolicy:{placement,maxAgeMs}});
const corrected = withPixel("corrected",2000);
const raw = withPixel("raw",2000);
assert.equal(corrected.satellite.usable,true);
assert.notDeepEqual(corrected.satellite.position,corrected.satellite.raw);
assert.deepEqual(json(raw.satellite.position),origin);
assert.equal(raw.satellite.columnOpticalDepth,null);
assert.equal(corrected.columns[0].layers[0].occupancy,0.33);
assert.equal(withPixel("corrected",100).satellite.reason,"stale-satellite");
assert.deepEqual(json(ray(corrected).transmission),json(ray(raw).transmission));
assert.deepEqual(json(cloud.illumination(clearRay,{clearAirDirect:4,diffuse:2}).direct),[4,4]);
assert.equal(cloud.illumination(clearRay,{diffuse:2}).scatteredRadiance,null);

const selected = {id:"original",kind:"prospective",location:origin,prediction:{version:baseline.version,asOfMs,
    directionalColumns:{column:column()},timeline:[{instantMs:asOfMs,sun:{altitude:90,azimuth:270},
        directional:{...regional(column()),cells:[{id:"column",cover:clear}]}}]}};
const original = JSON.stringify(selected);
const report = cloud.sunsetReport(selected);
assert.equal(report.recordId,"original");
assert.deepEqual(json(report.timeline[0].path.transmission),[1,1]);
assert.equal(JSON.stringify(selected),original);
console.log("PASS experimental cloud fixtures");

const captured = require("./fixtures/praias-live-sky-cloud-1798562112000.json");
const established = require("./fixtures/praias-sky-2026-12-29T18-17-58.984Z.json");
assert.equal(established.beach.name,"Praia de Santa Rita Sul");
assert.equal(established.displayInstantMs,captured.evidence.validTimeMs);
assert.equal(established.rendering.effectiveEngine,"atmospheric");
assert.equal(typeof established.solar.meanVisualTransmission,"number");
const captureInputs = {
    location:established.beach, validTimeMs:established.displayInstantMs, asOfMs:captured.evidence.asOfMs,
    regional:{...captured.evidence.columns[0].provenance,points:captured.evidence.columns.map(column=>({
        ...column.position,id:column.id,supportKm:column.supportKm,
        cover:Object.fromEntries(column.layers.map(layer=>[layer.id,layer.occupancy===null?null:layer.occupancy*100]))
    }))}
};
const capturedSolar = {azimuth:captured.path.azimuth,altitude:captured.path.elevation};
const originalPath = cloud.diagnose(captureInputs,capturedSolar).path;
assert.equal(originalPath.state,captured.path.state);
assert.deepEqual(json(originalPath.transmission),captured.path.transmission);
assert.equal(originalPath.wavelengthNm,null);
const supplemented = structuredClone(captureInputs);
for (const point of supplemented.regional.points) {
    // Synthetic regression augmentation. The real capture had no layer COT.
    point.optical = {low:depth(2),mid:depth(2),high:depth(2)};
}
assert.deepEqual(json(cloud.diagnose(supplemented,capturedSolar).path.transmission),[0,1]);
supplemented.regional.points.push({...column({low:100,mid:100,high:100},
    {low:depth(2),mid:depth(2),high:depth(2)}),latitude:established.beach.latitude,longitude:established.beach.longitude});
const augmented = cloud.diagnose(supplemented,capturedSolar).path;
assert.equal(augmented.wavelengthNm,550);
assert.ok(augmented.intersections.some(part=>part.slantOpticalDepth?.[1]>0));
const wrongBand = cloud.diagnose(supplemented,capturedSolar,{wavelengthNm:650}).path;
assert.equal(wrongBand.wavelengthNm,650);
assert.ok(wrongBand.intersections.some(part=>part.reason==="wavelength-mismatch-or-unselected"));
supplemented.regional.points[0].optical.high = {...depth(2),wavelengthNm:650};
assert.equal(cloud.diagnose(supplemented,capturedSolar).path.wavelengthNm,null);
assert.equal(cloud.diagnose(supplemented,capturedSolar,{wavelengthNm:550}).path.wavelengthNm,550);
const directDepth = cloud.diagnose({...base,regional:regional(column({...clear,low:100},{low:depth(2)}))},
    {azimuth:270,altitude:90}).path;
close(directDepth.transmission[0],Math.exp(-2));
close(directDepth.transmission[1],Math.exp(-2));
assert.equal(cloud.compareSunset(selected,selected.prediction.timeline[0]).experimental.coverage,1);
console.log("PASS Santa Rita Sul replays and diagnose wavelength regressions");

async function checkApplication() {
    Object.assign(context,{URL,AbortController,setTimeout,clearTimeout,location:{href:"http://localhost:8000/"}});
    vm.runInContext(fs.readFileSync(path.join(__dirname,"../src/js/experimentalCloudApplication.js"),"utf8"),context);
    const app = vm.runInContext("experimentalCloudApplication",context);
    let stamp=asOfMs, requests=0, statusCode=200;
    let payload={schemaVersion:1,location:origin,observations:[pixel]};
    let changed;
    const update=()=>changed?.();
    const feed=app.satelliteFeed(update,{now:()=>stamp,request:async (url,options)=>{
        requests++;
        assert.equal(url.searchParams.get("lat"),String(origin.latitude));
        assert.equal(options.credentials,"omit");
        return {ok:statusCode===200,text:async()=>JSON.stringify(payload)};
    }});
    const settled=()=>new Promise(resolve=>{changed=resolve;});
    assert.equal(feed.read(origin).status,"endpoint-unconfigured");
    assert.equal(requests,0);
    feed.configure({url:"/processed.json",maxAgeMs:2000,refreshMs:1000,placement:"corrected"});
    assert.equal(feed.read(origin).status,"endpoint-loading");
    assert.equal(feed.read(origin).status,"endpoint-loading");
    await settled();
    const result=feed.read(origin);
    assert.equal(result.status,"endpoint-ready");
    assert.equal(requests,1);
    const live=cloud.snapshot({...base,regional:regional(column())},{...config,...result});
    assert.equal(live.evidenceMode,"forecast-with-satellite");
    assert.equal(live.satellite.placement,"corrected");
    assert.equal(live.satellite.validity.opticalDepth,false);
    assert.equal(live.columns.length,1);
    assert.equal(cloud.snapshot({...base,asOfMs:stamp+1000},{...config,...result}).evidenceMode,"forecast-only");
    stamp+=1001;
    statusCode=503;
    feed.read(origin);
    await settled();
    assert.equal(feed.read(origin).status,"endpoint-unavailable");
    assert.equal(cloud.snapshot(base,{...config,...feed.read(origin)}).evidenceMode,"forecast-only");
    stamp+=1001;
    statusCode=200;
    payload={...payload,location:{...origin,longitude:0}};
    feed.read(origin);
    await settled();
    assert.equal(feed.read(origin).status,"endpoint-invalid-payload");
    feed.configure(null);
    assert.equal(feed.read(origin).status,"endpoint-unconfigured");
    assert.equal(app.rendering(null,null).status,"algorithm-unconfigured");
    assert.equal(app.rendering(()=>{throw Error("fixture");},{}).status,"algorithm-failed");
    const plan = {mode:"live",solar:{},validTimeMs:stamp,knownAt:()=> "unknown",samples:[]};
    const output=app.rendering(()=>({directional:plan,wind:{at:()=>({e:1,n:2})},solarTransmission:0,
        opacityScale:{high:0,low:2},illumination:{mid:{directScale:0.5}}}),{baseline:{}});
    assert.deepEqual(json(output.applied),["placement","motion","transparency","solar-disk","illumination"]);
    assert.equal(output.solarTransmission,0);
    assert.equal(output.opacity.high,0);
    assert.equal(output.opacity.low,undefined);
    assert.equal(output.illumination.mid.diffuseScale,1);
    console.log("PASS application adapters, renderer fallback and satellite delivery fixtures");
}
checkApplication().catch(error=>{console.error(error);process.exitCode=1;});
