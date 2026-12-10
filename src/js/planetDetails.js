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
        timeZone:"Europe/Lisbon", day:"numeric", month:"short",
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

function renderSkyPlanetList(planets) {
    const list = document.getElementById("skyPlanetList");
    if (!list) return;
    const portuguese = appState.settings.language === "pt";
    list.hidden = !planets.length;
    list.replaceChildren(...planets.map(planet => {
        const row = document.createElement("li");
        const outside = portuguese ? "Fora da vista do céu" : "Outside sky view";
        row.textContent = `${planet.glyph} ${planet.titles[Number(portuguese)]} · ${planetPositionText(planet, portuguese)}${planet.inFrame ? "" : ` · ${outside}`}`;
        return row;
    }));
}
