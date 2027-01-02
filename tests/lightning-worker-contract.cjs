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

async function verifyRefresh() {
    let clock = now;
    let pending;
    let worker = "not-found";
    let fallback = "current";
    const requests = [];
    const timers = new Map();
    const document = {hidden:false};
    const settings = {lightningFeed:"cloudflare"};
    const fixture = vm.createContext({
        URL, AbortController, TextDecoder, document,
        window:{location:{origin}}, appState:{settings},
        Date:class extends Date { static now() { return clock; } },
        setTimeout(callback, delay) {
            const id = Symbol();
            timers.set(id, {callback, delay});
            return id;
        },
        clearTimeout(id) { timers.delete(id); },
        async fetch(url, options) {
            assert.equal(options.credentials,"omit");
            assert.equal(options.cache,"no-store");
            requests.push(url);
            if (url.includes("workers.dev")) {
                if (worker === "pending") return new Promise(resolve => { pending = resolve; });
                if (worker === "not-found") return new Response(null,{status:404});
                if (worker === "rate-limit") return new Response(null,{status:429,headers:{"Retry-After":"240"}});
                const published = new Date(clock - (worker === "stale" ? 360000 : 60000)).toISOString();
                const time = new Date(clock-120000).toISOString();
                const point = {latitude:39,longitude:-9,time};
                return Response.json({...response, refresh_in_seconds:90, snapshot:{...snapshot,
                    source_updated_utc:published, retrieved_utc:new Date(clock).toISOString(),
                    event_count:2, events:[point,point]}});
            }
            if (fallback === "failed") throw new TypeError("Network error");
            return Response.json({schema:"lm-descargas-ipma-v1", source:"IPMA", collector:{ok:true},
                source_updated_utc:new Date(clock-120000).toISOString(), fetched_utc:new Date(clock).toISOString(),
                events:[{id:"luso",lat:39,lon:-9,t:(clock-180000)/1000}]});
        }
    });
    vm.runInContext(fs.readFileSync("src/js/lightning.js","utf8"),fixture);
    const run = script => vm.runInContext(script,fixture);
    run("updateDashboardLightning = () => {}");
    const refresh = () => run("refreshLightning()");
    const active = () => run("activeLightningSnapshot()");
    await refresh();
    assert.equal(requests.length,2);
    assert.equal(active().feed,"luso");
    assert.equal(run("lightningFeeds.cloudflare.error.status"),404);

    clock += 60000;
    await refresh();
    assert.equal(requests.length,3);
    assert.ok(requests.at(-1).includes("lusometeo"));
    clock += 60000;
    worker = "current";
    await refresh();
    assert.equal(requests.length,4);
    assert.equal(active().feed,"cloudflare");
    assert.equal(active().events.length,1);
    assert.equal(run("lightningFeeds.cloudflare.error"),null);
    await refresh();
    assert.equal(requests.length,4);

    clock += 60000;
    worker = "rate-limit";
    await refresh();
    assert.equal(requests.length,6);
    assert.equal(active().feed,"luso");
    assert.equal(run("lightningDue('cloudflare')"),clock+240000);

    document.hidden = true;
    clock += 240000;
    await refresh();
    assert.equal(requests.length,6);
    document.hidden = false;
    worker = "pending";
    const inFlight = refresh();
    await refresh();
    assert.equal(requests.length,7);
    pending(new Response(null,{status:503}));
    fallback = "failed";
    await inFlight;
    assert.equal(requests.length,8);
    assert.equal(active().feed,"luso");
    assert.equal(run("lightningFeeds.luso.error.key"),"lightningFetchFailed");
    assert.equal(timers.size,1);

    clock += 240000;
    worker = "stale";
    fallback = "current";
    await refresh();
    assert.equal(active().feed,"luso");
    assert.equal(run("lightningFreshness(lightningFeeds.cloudflare.snapshot, Date.now())"),"stale");
    assert.equal(run("lightningDue('cloudflare')"),clock+90000);
    settings.lightningFeed = "luso-only";
    clock += 60000;
    const before = requests.length;
    await refresh();
    assert.equal(requests.length,before+1);
    assert.ok(requests.at(-1).includes("lusometeo"));

    await assert.rejects(run("readLightningJson")(new Response(" ".repeat(2_000_001))),/too large/);
    console.log("PASS fallback, recovery, duplicate suppression, backoff, visibility and payload bounds");
}

verifyRefresh().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
