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
