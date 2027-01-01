const SKY_PLANETS = [
    {id:"Mercury", titles:["Mercury", "Mercúrio"], glyph:"☿", color:"#d0cdca"},
    {id:"Venus", titles:["Venus", "Vénus"], glyph:"♀", color:"#fff9e9"},
    {id:"Mars", titles:["Mars", "Marte"], glyph:"♂", color:"#ffa17a"},
    {id:"Jupiter", titles:["Jupiter", "Júpiter"], glyph:"♃", color:"#f5dfc2"},
    {id:"Saturn", titles:["Saturn", "Saturno"], glyph:"♄", color:"#eed69a"}
];

function getSkyPlanets(instantMs, latitude, longitude) {
    if (typeof Astronomy === "undefined" || ![instantMs, latitude, longitude].every(Number.isFinite)) return [];
    const time = new Date(instantMs);
    const observer = new Astronomy.Observer(latitude, longitude, 0);
    return SKY_PLANETS.flatMap(planet => {
        const equator = Astronomy.Equator(planet.id, time, observer, true, true);
        const {altitude, azimuth} = Astronomy.Horizon(time, observer, equator.ra, equator.dec, "normal");
        return altitude <= 0 ? [] : [{
            ...planet, altitude, azimuth, magnitude:Astronomy.Illumination(planet.id, time).mag,
            inFrame:isSkyAzimuthInFrame(azimuth)
        }];
    });
}

function getPlanetMarkerStyle(magnitude) {
    // Compress the magnitude range so faint planets remain legible on a phone.
    const brightness = Number.isFinite(magnitude) ? Math.min(1, Math.max(0, (2 - magnitude) / 7)) : .5;
    return {radius:2.4 + brightness * .9, opacity:.65 + brightness * .35};
}

function getPlanetConstellation(body, date, {latitude, longitude}) {
    const observer = new Astronomy.Observer(latitude, longitude, 0);
    const equator = Astronomy.Equator(body, date, observer, false, true);
    return Astronomy.Constellation(equator.ra, equator.dec);
}

const planetRiseSetCache = new Map();

function getPlanetRiseSet(body, instantMs, {latitude, longitude}) {
    const key = `${body}:${latitude}:${longitude}`;
    const cached = planetRiseSetCache.get(key);
    if (cached?.rise <= instantMs && instantMs <= cached?.set) return cached;

    const observer = new Astronomy.Observer(latitude, longitude, 0);
    const time = new Date(instantMs);
    const rise = Astronomy.SearchRiseSet(body, observer, 1, time, -2);
    const set = Astronomy.SearchRiseSet(body, observer, -1, time, 2);
    const events = {rise:rise?.date.getTime() ?? null, set:set?.date.getTime() ?? null};
    if (planetRiseSetCache.size >= 64) planetRiseSetCache.delete(planetRiseSetCache.keys().next().value);
    planetRiseSetCache.set(key, events);
    return events;
}

function formatPlanetEventTime(eventMs, instantMs, portuguese) {
    if (!Number.isFinite(eventMs)) return "—";
    const event = environmentContext.clock(eventMs).civilTime;
    const selectedDay = environmentContext.clock(instantMs).civilTime.slice(0, 10);
    const time = event.slice(11, 16);
    if (event.startsWith(selectedDay)) return time;
    const formatter = new Intl.DateTimeFormat(portuguese ? "pt-PT" : "en-GB", {
        timeZone:environmentContext.timeZone(), day:"numeric", month:"short",
        ...(event.slice(0, 4) === selectedDay.slice(0, 4) ? {} : {year:"2-digit"})
    });
    return `${time} ${formatter.format(eventMs)}`;
}

function planetPositionText(planet, portuguese) {
    const altitude = new Intl.NumberFormat(portuguese ? "pt-PT" : "en-GB",
        {maximumFractionDigits:1}).format(planet.altitude);
    const direction = getCompassDirection(planet.azimuth);
    return `${altitude}° · ${portuguese ? direction.replaceAll("W", "O") : direction} ${Math.round(planet.azimuth) % 360}°`;
}

// One shared set of choices; applicability keeps Mercury-only readings separate.
const PLANET_READINGS = [
    ["apparition", "Current morning/evening apparition (Mercury and Venus)", "Aparição atual matutina/vespertina (Mercúrio e Vénus)", true],
    ["position", "Altitude and direction", "Altura e direção", true],
    ["riseSet", "Rise and set times", "Nascimento e ocaso", true],
    ["magnitude", "Apparent magnitude", "Magnitude aparente", true],
    ["diameter", "Angular diameter and trend", "Diâmetro angular e tendência", true],
    ["distance", "Distance from Earth", "Distância à Terra", false],
    ["constellation", "Constellation", "Constelação", false],
    ["illumination", "Illuminated fraction (Mercury and Venus)", "Fração iluminada (Mercúrio e Vénus)", true],
    ["elongation", "Next greatest elongation (Mercury and Venus)", "Próxima elongação máxima (Mercúrio e Vénus)", true],
    ["opposition", "Next opposition (Mars, Jupiter and Saturn)", "Próxima oposição (Marte, Júpiter e Saturno)", true],
    ["rings", "Ring opening and trend (Saturn)", "Abertura dos anéis e tendência (Saturno)", true],
    ["retrograde", "Apparent motion", "Movimento aparente", true],
    ["transit", "Next solar transit (Mercury and Venus)", "Próximo trânsito solar (Mercúrio e Vénus)", false]
];
const PLANET_EQUATORIAL_RADII_KM = {Mercury:2439.7, Venus:6051.8, Mars:3396.2, Jupiter:71492, Saturn:60268};
function initializePlanetReadingSettings() {
    if (appState.settings.planetPopoverReadingsVersion >= 1) return;
    const saved = appState.settings.planetPopoverReadings;
    // Introduce only the new default-on field; never re-enable existing choices.
    if (Array.isArray(saved) && !saved.includes("apparition"))
        appState.settings.planetPopoverReadings = [...saved, "apparition"];
    appState.settings.planetPopoverReadingsVersion = 1;
    saveSettings();
}
function planetReadingFields() {
    const saved = appState.settings.planetPopoverReadings;
    return new Set(PLANET_READINGS.filter(([id,,, enabled]) => Array.isArray(saved) ? saved.includes(id) : enabled).map(([id]) => id));
}
const planetTooltipEventCache = new Map();
function nextPlanetTooltipEvent(body, type, instantMs) {
    const key = `${body}:${type}`;
    const cached = planetTooltipEventCache.get(key);
    if (cached && instantMs >= cached.start && instantMs < cached.time) return cached.event;
    try {
        const date = new Date(instantMs);
        const event = type === "elongation" ? Astronomy.SearchMaxElongation(body, date)
            : type === "opposition" ? {time:Astronomy.SearchRelativeLongitude(body, 0, date)}
            : Astronomy.SearchTransit(body, date);
        const time = (type === "transit" ? event.peak : event.time).date.getTime();
        planetTooltipEventCache.set(key, {start:instantMs, time, event});
        return event;
    } catch { return null; }
}
// Signed apparent longitude change over two hours, unwrapped across 0/360°.
function mercuryApparentMotion(instantMs) {
    const longitude = offset => Astronomy.Ecliptic(Astronomy.GeoVector("Mercury", new Date(instantMs + offset), true)).elon;
    return ((longitude(3600000) - longitude(-3600000) + 540) % 360) - 180;
}
let mercuryRetrogradeStartCache;
function nextMercuryRetrogradeStart(instantMs) {
    const cached = mercuryRetrogradeStartCache;
    if (cached && instantMs >= cached.start && instantMs < cached.time) return cached.time;
    try {
        const day = 86400000;
        let left = instantMs, leftMotion = mercuryApparentMotion(left);
        // Daily brackets cover the next Mercury cycle; only direct-to-retrograde
        // crossings qualify, so a retrograde already underway is skipped.
        for (let step = 1; step <= 200; step++) {
            let right = instantMs + step * day;
            const rightMotion = mercuryApparentMotion(right);
            if (leftMotion >= 0 && rightMotion < 0) {
                while (right - left > 60000) {
                    const middle = (left + right) / 2;
                    if (mercuryApparentMotion(middle) >= 0) left = middle;
                    else right = middle;
                }
                mercuryRetrogradeStartCache = {start:instantMs, time:right};
                return right;
            }
            left = right;
            leftMotion = rightMotion;
        }
    } catch { /* Leave unavailable dates blank rather than inventing a result. */ }
    return null;
}
function renderPlanetReadings(container, planet, instantMs, observer, portuguese) {
    const fields = planetReadingFields();
    const body = planet.id, inferior = body === "Mercury" || body === "Venus";
    const date = new Date(instantMs), week = new Date(instantMs - 7 * 86400000);
    const locale = portuguese ? "pt-PT" : "en-GB";
    const text = (en, pt) => portuguese ? pt : en;
    const number = (value, digits = 1) => new Intl.NumberFormat(locale, {maximumFractionDigits:digits, minimumFractionDigits:digits}).format(value);
    const line = value => {
        const node = document.createElement("div");
        node.textContent = value;
        container.append(node);
        return node;
    };
    const row = (label, value) => line(`${label}: ${value}`);
    const apparition = visibility => visibility === "evening"
        ? text("Evening apparition", "Aparição vespertina")
        : text("Morning apparition", "Aparição matutina");
    container.replaceChildren();
    if (inferior && fields.has("apparition")) {
        const current = Astronomy.Elongation(body, date);
        // A 3-degree longitude window avoids flipping the label at conjunction.
        line(current.ecliptic_separation <= 3
            ? text("Near solar conjunction", "Perto da conjunção solar") : apparition(current.visibility));
    }
    if (fields.has("position")) row(text("Altitude and direction", "Altura e direção"), planetPositionText(planet, portuguese));
    if (fields.has("magnitude")) row(text("Apparent magnitude", "Magnitude aparente"), number(planet.magnitude));
    if (fields.has("riseSet")) {
        const events = getPlanetRiseSet(body, instantMs, observer);
        line(`${text("Rise", "Nascimento")} ${formatPlanetEventTime(events.rise, instantMs, portuguese)} / ${text("Set", "Ocaso")} ${formatPlanetEventTime(events.set, instantMs, portuguese)}`);
    }
    const info = Astronomy.Illumination(body, date);
    if (fields.has("diameter")) {
        const diameter = distance => 2 * Math.asin(PLANET_EQUATORIAL_RADII_KM[body] / (distance * 149597870.7)) * 648000 / Math.PI;
        const current = diameter(info.geo_dist), delta = current - diameter(Astronomy.Illumination(body, week).geo_dist);
        const trend = Math.abs(delta) < .05 ? text("stable", "estável") : delta > 0 ? text("↑ increasing", "↑ a aumentar") : text("↓ decreasing", "↓ a diminuir");
        row(text("Angular diameter", "Diâmetro angular"), `${number(current)}″ · ${trend} (${delta > 0 ? "+" : ""}${number(delta)}″ / 7d)`);
    }
    if (fields.has("distance")) row(text("Earth distance", "Distância à Terra"), `${number(info.geo_dist, 3)} AU`);
    if (fields.has("constellation")) {
        const constellation = getPlanetConstellation(body, date, observer);
        row(text("Constellation", "Constelação"), portuguese ? PORTUGUESE_CONSTELLATIONS[constellation.symbol] ?? constellation.name : constellation.name);
    }
    if (inferior && fields.has("illumination")) row(text("Illuminated fraction", "Fração iluminada"), `${number(info.phase_fraction * 100)}%`);
    if (body === "Mercury" && fields.has("retrograde")) {
        const motion = mercuryApparentMotion(instantMs);
        const stationary = Math.abs(motion) < .0001;
        const retrograde = !stationary && motion < 0;
        const status = document.createElement("span");
        status.textContent = stationary ? text("Stationary", "Estacionário")
            : retrograde ? text("Retrograde", "Retrógrado") : text("Direct", "Direto");
        if (retrograde) status.classList.add("planet-retrograde");
        else if (!stationary) status.classList.add("planet-direct");
        line(`${text("Apparent motion", "Movimento aparente")}: `).append(status);
        const nextStart = nextMercuryRetrogradeStart(instantMs);
        const nextDate = Number.isFinite(nextStart) ? new Intl.DateTimeFormat(locale, {
            timeZone:environmentContext.timeZone(), day:"numeric", month:"short", year:"numeric"
        }).format(nextStart) : "—";
        const nextRetrograde = document.createElement("span");
        nextRetrograde.textContent = text("retrograde", "retrógrado");
        nextRetrograde.classList.add("planet-retrograde");
        line(text("Next ", "Próximo movimento ")).append(nextRetrograde, `: ${nextDate}`);
    }
    if (body === "Saturn" && fields.has("rings")) {
        const change = Math.abs(info.ring_tilt) - Math.abs(Astronomy.Illumination(body, week).ring_tilt);
        row(text("Ring opening", "Abertura dos anéis"), `${number(info.ring_tilt)}° · ${Math.abs(change) < .01 ? text("stable", "estável") : change > 0 ? text("opening", "a abrir") : text("closing", "a fechar")}`);
    }
    const eventRow = (type, label) => {
        const event = nextPlanetTooltipEvent(body, type, instantMs);
        if (!event) { row(label, "—"); return; }
        const time = (type === "transit" ? event.peak : event.time).date.getTime();
        const formatted = new Intl.DateTimeFormat(locale, {timeZone:environmentContext.timeZone(), day:"numeric", month:"short", year:"numeric"}).format(time);
        let details = `${formatted} · ${Math.ceil((time - instantMs) / 86400000)}d`;
        if (type === "elongation") {
            label += ` — ${apparition(event.visibility)}`;
            details += ` · ${number(event.elongation)}°`;
        }
        if (type === "transit") details += text(" · global event; local visibility varies", " · evento global; visibilidade local variável");
        row(label, details);
    };
    if (inferior && fields.has("elongation")) eventRow("elongation", text("Next greatest elongation", "Próxima elongação máxima"));
    if (!inferior && fields.has("opposition")) eventRow("opposition", text("Next opposition", "Próxima oposição"));
    if (inferior && fields.has("transit")) eventRow("transit", text("Next solar transit", "Próximo trânsito solar"));
}
