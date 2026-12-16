// Run with Node.js. The browser files share one script context, as in index.html.
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");

const context = vm.createContext({assert, URLSearchParams, location:{search:""}});
context.window = context;
for (const path of [
    "src/vendor/astronomy-engine-2.1.19.min.js",
    "src/js/weatherTime.js",
    "src/js/environmentContext.js",
    "src/js/celestialService.js",
    "src/js/celestialFormatter.js",
    "src/js/weatherFormatter.js",
    "src/js/moonDetails.js",
    "src/js/sunDetails.js",
    "src/js/celestialPopover.js"
]) {
    vm.runInContext(readFileSync(join(__dirname, "..", path), "utf8"), context, {filename:path});
}

vm.runInContext(`
const observer = {latitude:39.17454, longitude:-9.35688};
const fields = new Set(MOON_READINGS.map(([field]) => field));
const initial = Date.parse("2026-12-06T12:00Z");
const at = instantMs => getMoonDetails({
    instantMs, position:calculateMoonPosition(instantMs, observer.latitude, observer.longitude)
}, observer, fields);
const sample = at(initial);

// U.S. Naval Observatory, 2026 phase table (UTC, minute resolution).
assert.ok(Math.abs(sample.nextNew - Date.parse("2026-12-09T00:52Z")) < 120000);
assert.ok(Math.abs(sample.nextFull - Date.parse("2026-12-24T01:28Z")) < 120000);
assert.equal(sample.phase, getMoonDisplayPhase(initial));
assert.ok(sample.illumination >= 0 && sample.illumination <= 1);
const newMoon = at(sample.nextNew);
assert.equal(newMoon.lastNew, sample.nextNew);
assert.ok(newMoon.nextNew > newMoon.instantMs);
assert.ok(at(sample.nextFull).nextFull > sample.nextFull);

const extremum = at(sample.apsis.time.date.getTime());
assert.equal(extremum.distanceMotion, 0);
assert.equal(extremum.orbitFraction, sample.apsis.kind);
assert.ok(extremum.apsis.time.date.getTime() > extremum.instantMs);
for (let day = 0; day < 370; day++) {
    const reading = at(initial + day * MOON_DAY_MS);
    assert.ok(reading.orbitFraction >= 0 && reading.orbitFraction <= 1);
    assert.ok(reading.apsis.time.date.getTime() > reading.instantMs);
    assert.ok([reading.altitude, reading.azimuth, reading.declination, reading.distance].every(Number.isFinite));
    assert.ok(PORTUGUESE_CONSTELLATIONS[reading.constellation.symbol]);
}

const appState = {settings:{}};
assert.deepEqual([...celestialReadingFields()], ["phase", "illumination", "altitude", "azimuth", "upcoming", "distance"]);
appState.settings.moonPopoverReadings = ["orbit", "invalid", "phase"];
assert.deepEqual([...celestialReadingFields()], ["phase", "orbit"]);
appState.settings.moonPopoverReadings = [];
assert.equal(celestialReadingFields().size, 0);

function element(tag) {
    return {
        tag, children:[], style:{}, textContent:"",
        append(...items) { this.children.push(...items); },
        replaceChildren(...items) { this.children = items; },
        setAttribute() {}
    };
}
const document = {createElement:element};
const container = element("div");
renderCelestialPopoverReadings(container, sample, fields, false);
const rows = container.children[0].children;
assert.deepEqual(rows.map(row => row.children[0].textContent), MOON_READINGS.map(row => row[1]));
assert.match(rows[5].children[1].children[0].children[0].children[1].textContent, /^New Moon/);
assert.match(rows[5].children[1].children[0].children[1].children[1].textContent, /^Full Moon/);
renderCelestialPopoverReadings(container, sample, new Set(["azimuth", "distance"]), true);
assert.deepEqual(container.children[0].children.map(row => row.children[0].textContent), ["Azimute", "Distância à Terra"]);
const constellationValue = (symbol, name, pt = false) => {
    renderCelestialPopoverReadings(container, {...sample, constellation:{symbol, name}}, new Set(["constellation"]), pt);
    return container.children[0].children[0].children[1].children[0];
};
const aries = constellationValue("Ari", "Aries");
assert.equal(aries.children[0], "Aries");
assert.equal(aries.children[1].textContent, "♈︎");
const ophiuchus = constellationValue("Oph", "Ophiuchus", true);
assert.equal(ophiuchus.children[0], "Ofiúco");
assert.equal(ophiuchus.children[1].textContent, "⛎︎");
assert.equal(constellationValue("Ori", "Orion"), "Orion");

const sunDefaults = celestialReadingFields("sun");
assert.ok(sunDefaults.has("daylightRemaining"));
assert.ok(!sunDefaults.has("daylight"));
assert.ok(sunDefaults.has("zodiacSign"));
const solarFields = new Set(SUN_READINGS.map(([field]) => field));
const solarAt = instantMs => {
    const clock = environmentContext.clock(instantMs);
    const position = getCelestialState(observer, clock).sun.position;
    return getSunDetails(position, instantMs, observer, solarFields);
};
const solar = solarAt(initial);
assert.equal(solar.zodiacSign, 8);
assert.equal(solar.constellation.symbol, "Oph");
assert.equal(solarAt(Date.parse("2026-03-20T14:00Z")).zodiacSign, 11);
assert.equal(solarAt(Date.parse("2026-03-20T16:00Z")).zodiacSign, 0);
const predawn = solarAt(Date.parse("2026-12-06T04:00Z"));
const sunset = solarAt(Date.parse("2026-12-06T20:00Z"));
assert.ok(predawn.beforeSunrise && predawn.daylightRemaining === predawn.daylight);
assert.ok(!solar.beforeSunrise && solar.daylightRemaining > 0 && solar.daylightRemaining < solar.daylight);
assert.equal(sunset.daylightRemaining, 0);
assert.ok(solar.daylightChange < 0 && solar.maximumAltitude >= solar.altitude);
assert.ok(Math.abs(solarAt(Date.parse("2026-03-29T12:00Z")).daylightChange) < 300000);
assert.equal(solar.season.type, "dec_solstice");
assert.ok(Math.abs(solar.season.instantMs - Date.parse("2026-12-21T20:50Z")) < 120000);
assert.equal(solarAt(solar.season.instantMs).season.type, "mar_equinox");
assert.equal(solar.apsis.kind, 0);
assert.ok(Math.abs(solar.apsis.time.date.getTime() - Date.parse("2027-01-03T02:33Z")) < 3600000);
const perihelion = solarAt(solarAt(initial).apsis.time.date.getTime());
assert.equal(perihelion.orbitFraction, 0);
assert.equal(perihelion.distanceMotion, 0);
assert.equal(perihelion.apsis.kind, 1);
const aphelion = solarAt(perihelion.apsis.time.date.getTime());
assert.equal(aphelion.orbitFraction, 1);
assert.equal(aphelion.apsis.kind, 0);
renderCelestialPopoverReadings(container, predawn, sunDefaults, false, "sun");
const solarLabels = container.children[0].children.map(row => row.children[0].textContent);
assert.ok(solarLabels.includes("Daylight ahead today"));
assert.ok(!solarLabels.includes("Total daylight today"));
const signValue = container.children[0].children[1].children[1].children[0];
assert.equal(signValue.children[0], "Sagittarius");
assert.equal(signValue.children[1].textContent, "♐︎");
`, context);

// Compare the bright-limb orientation against independent horizontal geometry.
vm.runInContext(`{

const observer = new Astronomy.Observer(39.17,-9.35,0), r=Math.PI/180;
let above=0, below=0;
for(let day=1;day<=30;day++) for(let hour=0;hour<24;hour+=3) {
 const ms=Date.UTC(2026,11,day,hour), t=new Date(ms), phase=getMoonDisplayPhase(ms);
 const horizontal = body => {const e=Astronomy.Equator(body,t,observer,true,true);return Astronomy.Horizon(t,observer,e.ra,e.dec);};
 const m=horizontal('Moon'), s=horizontal('Sun');
 const da=(s.azimuth-m.azimuth)*r, ma=m.altitude*r, sa=s.altitude*r;
 const right=Math.cos(sa)*Math.sin(da), up=Math.sin(sa)*Math.cos(ma)-Math.cos(sa)*Math.sin(ma)*Math.cos(da);
 const expected=Math.atan2(-up,right)/r;
 const actual=getMoonDisplayRotation(ms,{latitude:39.17,longitude:-9.35},phase)+(phase<.5?0:180);
 const error=((actual-expected+180)%360+360)%360-180;
 assert.ok(Math.abs(error)<1e-7,'rotation direction: '+error);
 m.altitude>=0?above++:below++;
}
assert.equal(getMoonDisplayRotation(NaN,{latitude:39,longitude:-9},.25),0);
console.log('240 independent orientation comparisons passed, above='+above+', below='+below);

}`, context);

// Return-track artwork must face the displayed Sun for both phase halves.
vm.runInContext(`{
    for (const phase of [.25, .75]) {
        for (const [dx, dy] of [[100, 0], [-100, 0], [0, -100], [0, 100], [60, -80]]) {
            const rotation = getMoonReturnRotation(150, 200, {x:150 + dx, y:200 + dy}, phase, 37);
            const limb = (rotation + (phase < .5 ? 0 : 180)) * Math.PI / 180;
            assert.ok(Math.abs(Math.cos(limb) - dx / Math.hypot(dx, dy)) < 1e-12);
            assert.ok(Math.abs(Math.sin(limb) - dy / Math.hypot(dx, dy)) < 1e-12);
        }
    }
    assert.equal(getMoonReturnRotation(150, 200, {x:150, y:200}, .25, 37), 37);
    assert.equal(getMoonReturnRotation(150, 200, null, .25, 37), 37);
}`, context);

console.log("Sun and Moon detail checks passed");
