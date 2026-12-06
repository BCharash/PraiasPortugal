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

function getMoonApsisBracket(instantMs) {
    if (moonApsisBracket && instantMs >= moonApsisBracket.previous.time.date.getTime() &&
        instantMs < moonApsisBracket.next.time.date.getTime()) return moonApsisBracket;

    const earliest = instantMs - 45 * MOON_DAY_MS;
    const cachedNext = moonApsisBracket?.next;
    const cachedTime = cachedNext?.time.date.getTime();
    let previous = cachedTime >= earliest && cachedTime <= instantMs
        ? cachedNext : Astronomy.SearchLunarApsis(new Date(earliest));
    for (let i = 0; previous && i < 8; i++) {
        const next = Astronomy.NextLunarApsis(previous);
        const before = previous.time.date.getTime(), after = next?.time.date.getTime();
        if (!Number.isFinite(after) || after <= before || next.kind === previous.kind) break;
        if (before <= instantMs && instantMs < after) {
            moonApsisBracket = {previous, next};
            return moonApsisBracket;
        }
        previous = next;
    }
    return null;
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
        const bracket = getMoonApsisBracket(instantMs);
        if (bracket) {
            const {previous, next} = bracket;
            const [minimum, maximum] = previous.kind === 0 ? [previous.dist_km, next.dist_km] : [next.dist_km, previous.dist_km];
            const fraction = (details.distance - minimum) / (maximum - minimum);
            const atExtremum = instantMs === previous.time.date.getTime();
            if (fraction >= -.0001 && fraction <= 1.0001) {
                details.orbitFraction = atExtremum ? previous.kind : Math.max(0, Math.min(1, fraction));
            }
            details.apsis = next;
            details.distanceMotion = atExtremum ? 0 : next.kind === 0 ? -1 : 1;
        }
    }
    return details;
}
