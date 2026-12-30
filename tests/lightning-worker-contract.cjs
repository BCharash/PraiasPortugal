const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const context=vm.createContext({URL});
vm.runInContext(fs.readFileSync("src/js/directionalSky.js","utf8"),context);
vm.runInContext(fs.readFileSync("src/js/lightning.js","utf8"),context);
const parse=vm.runInContext("parseCloudflareLightning",context);
const urlFor=vm.runInContext("lusoLightningUrl",context);
const summarize=vm.runInContext("getLightningSummary",context);
const now=Date.parse("2026-12-30T14:00:00Z");
const snapshot={schema:"praias-ipma-public-experimental-v1",provider:"IPMA",coverage:"unknown",
    source_updated_utc:"2026-12-30T13:58:00Z",retrieved_utc:"2026-12-30T13:59:00Z",
    event_count:1,events:[{latitude:39,longitude:-9,time:"2026-12-30T14:56:00+01:00"}]};
const response={success:true,mode:"live",snapshot};
const result=parse(response,now);
assert.equal(result.latest,Date.parse("2026-12-30T13:56:00Z"));
assert.equal(result.updated,Date.parse(snapshot.source_updated_utc));
assert.equal(result.checked,Date.parse(snapshot.retrieved_utc));
assert.equal(result.received,now);
assert.equal(result.coverage,"unknown");
assert.equal(parse({...response,snapshot:{...snapshot,event_count:0,events:[]}},now).events.length,0);
assert.throws(()=>parse({...response,snapshot:null},now));
assert.throws(()=>parse({...response,snapshot:{...snapshot,event_count:0}},now));
for (const time of [1767102960000,"2026-12-30T13:56:00","2026-12-30T15:00:00Z"]) {
    assert.throws(()=>parse({...response,snapshot:{...snapshot,events:[{...snapshot.events[0],time}]}},now));
}
const origin="https://bcharash.github.io";
const url=new URL(urlFor(origin,now));
assert.equal(url.searchParams.get("client"),origin);
assert.equal(url.searchParams.get("slot"),String(Math.floor(now/60000)));
assert.equal(urlFor(origin,now+59999),url.href);
assert.notEqual(urlFor(origin,now+60000),url.href);
const shared=Object.freeze([{latitude:39,longitude:-9,instantMs:now-60000},
    {latitude:39.2,longitude:-9,instantMs:now-120000}].map(Object.freeze));
const south=summarize(shared,{latitude:38.95,longitude:-9},20,15,now);
const north=summarize(shared,{latitude:39.25,longitude:-9},20,15,now);
assert.equal(south.count,1);
assert.equal(north.count,1);
assert.equal(south.nearest.latitude,39);
assert.equal(north.nearest.latitude,39.2);
assert.equal(south.nearest.bearing,0);
assert.equal(north.nearest.bearing,180);
assert.ok(south.nearest.distanceKm>5 && south.nearest.distanceKm<6);
assert.equal(shared[0].distanceKm,undefined);
console.log("PASS IPMA wire contract, unknown coverage and LusoMeteo origin/minute bucket");
