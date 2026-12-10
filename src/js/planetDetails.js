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
            ...planet, altitude, azimuth,
            inFrame:isSkyAzimuthInFrame(azimuth)
        }];
    });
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
