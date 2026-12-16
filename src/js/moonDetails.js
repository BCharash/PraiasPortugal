// Astronomy Engine provides geocentric phase, events and distance. Sky View
// supplies the selected instant and observer-relative position.
const MOON_DAY_MS = 86400000;
let moonPhaseSample;
let moonPhaseEvents;
let moonApsisBracket;

function getMoonDisplayPhase(instantMs, fallback) {
    if (!Number.isFinite(instantMs) || !globalThis.Astronomy) return fallback;
    if (moonPhaseSample?.instantMs !== instantMs) {
        moonPhaseSample = {instantMs, phase:Astronomy.MoonPhase(new Date(instantMs)) / 360};
    }
    return moonPhaseSample.phase;
}

// Clockwise SVG rotation of the phase artwork relative to the local vertical.
// Use the resolved Sky View instant, including simulator and scrubber playback.
function getMoonDisplayRotation(instantMs, {latitude, longitude}, phase) {
    if (!globalThis.Astronomy || ![instantMs, latitude, longitude, phase].every(Number.isFinite)) return 0;
    const time = new Date(instantMs);
    const observer = new Astronomy.Observer(latitude, longitude, 0);
    const moon = Astronomy.Equator("Moon", time, observer, true, true);
    const sun = Astronomy.Equator("Sun", time, observer, true, true);
    const radians = Math.PI / 180;
    const dec = moon.dec * radians, sunDec = sun.dec * radians;
    const deltaRA = (sun.ra - moon.ra) * 15 * radians;
    const limbEast = Math.cos(sunDec) * Math.sin(deltaRA);
    const limbNorth = Math.sin(sunDec) * Math.cos(dec) -
        Math.cos(sunDec) * Math.sin(dec) * Math.cos(deltaRA);
    // At exact conjunction/opposition there is no defined bright-limb direction.
    if (Math.hypot(limbEast, limbNorth) < 1e-12) return 0;
    const brightLimb = Math.atan2(limbEast, limbNorth);
    const hourAngle = (Astronomy.SiderealTime(time) * 15 + longitude - moon.ra * 15) * radians;
    const parallactic = Math.atan2(Math.sin(hourAngle),
        Math.tan(latitude * radians) * Math.cos(dec) - Math.sin(dec) * Math.cos(hourAngle));
    // PNGs are lit on the right while waxing and on the left while waning.
    const normalizedPhase = ((phase % 1) + 1) % 1;
    const rotation = (parallactic - brightLimb) / radians + (normalizedPhase < .5 ? -90 : 90);
    return ((rotation + 180) % 360 + 360) % 360 - 180;
}

function getMoonPhaseEvents(instantMs) {
    if (moonPhaseEvents && instantMs >= moonPhaseEvents.lastNew &&
        instantMs < Math.min(moonPhaseEvents.nextNew, moonPhaseEvents.nextFull)) return moonPhaseEvents;

    // Enumerate the quarter events around the instant so equality belongs to
    // the past for age, and the upcoming list always uses strictly future events.
    let quarter = Astronomy.SearchMoonQuarter(new Date(instantMs - 35 * MOON_DAY_MS));
    const events = {lastNew:null, nextNew:null, nextFull:null};
    for (let i = 0; quarter && i < 12; i++, quarter = Astronomy.NextMoonQuarter(quarter)) {
        const time = quarter.time.date.getTime();
        if (time <= instantMs && quarter.quarter === 0) events.lastNew = time;
        if (time > instantMs && quarter.quarter === 0 && events.nextNew === null) events.nextNew = time;
        if (time > instantMs && quarter.quarter === 2 && events.nextFull === null) events.nextFull = time;
        if (Object.values(events).every(Number.isFinite)) {
            moonPhaseEvents = events;
            break;
        }
    }
    return events;
}

function findCelestialApsisBracket(instantMs, cached, lookbackDays, search, advance) {
    if (cached && instantMs >= cached.previous.time.date.getTime() &&
        instantMs < cached.next.time.date.getTime()) return cached;

    const earliest = instantMs - lookbackDays * MOON_DAY_MS;
    const cachedNext = cached?.next;
    const cachedTime = cachedNext?.time.date.getTime();
    let previous = cachedTime >= earliest && cachedTime <= instantMs
        ? cachedNext : search(new Date(earliest));
    for (let i = 0; previous && i < 8; i++) {
        const next = advance(previous);
        const before = previous.time.date.getTime(), after = next?.time.date.getTime();
        if (!Number.isFinite(after) || after <= before || next.kind === previous.kind) break;
        if (before <= instantMs && instantMs < after) return {previous, next};
        previous = next;
    }
    return null;
}

function addCelestialOrbitDetails(details, bracket) {
    if (!bracket) return;
    const {previous, next} = bracket;
    const [minimum, maximum] = previous.kind === 0 ? [previous.dist_km, next.dist_km] : [next.dist_km, previous.dist_km];
    const fraction = (details.distance - minimum) / (maximum - minimum);
    const atExtremum = details.instantMs === previous.time.date.getTime();
    if (fraction >= -.0001 && fraction <= 1.0001) {
        details.orbitFraction = atExtremum ? previous.kind : Math.max(0, Math.min(1, fraction));
    }
    details.apsis = next;
    details.distanceMotion = atExtremum ? 0 : next.kind === 0 ? -1 : 1;
}

function getMoonDetails(moon, observer, fields) {
    const instantMs = moon.instantMs;
    const details = {instantMs, ...moon.position};
    if (fields.has("altitude")) {
        const altitudeAt = time => calculateMoonPosition(time, observer.latitude, observer.longitude)?.altitude;
        const difference = altitudeAt(instantMs + 60000) - altitudeAt(instantMs - 60000);
        details.altitudeMotion = Math.abs(difference) > .01 ? Math.sign(difference) : 0;
    }
    if (!globalThis.Astronomy) return details;

    const time = new Date(instantMs);
    details.phase = getMoonDisplayPhase(instantMs, details.phase);
    if (fields.has("illumination")) details.illumination = Astronomy.Illumination("Moon", time).phase_fraction;
    if (fields.has("age") || fields.has("upcoming")) Object.assign(details, getMoonPhaseEvents(instantMs));
    if (["constellation", "declination", "distance", "orbit"].some(field => fields.has(field))) {
        const vector = Astronomy.GeoMoon(time);
        if (fields.has("constellation")) {
            const equatorial = Astronomy.EquatorFromVector(vector);
            details.constellation = Astronomy.Constellation(equatorial.ra, equatorial.dec);
        }
        if (fields.has("declination")) {
            const ofDate = Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(time), vector);
            details.declination = Astronomy.EquatorFromVector(ofDate).dec;
        }
        if (fields.has("distance") || fields.has("orbit")) {
            details.distance = Math.hypot(vector.x, vector.y, vector.z) * Astronomy.KM_PER_AU;
        }
    }
    if (fields.has("orbit") || fields.has("apsis")) {
        moonApsisBracket = findCelestialApsisBracket(instantMs, moonApsisBracket, 45,
            Astronomy.SearchLunarApsis, Astronomy.NextLunarApsis);
        addCelestialOrbitDetails(details, moonApsisBracket);
    }
    return details;
}
