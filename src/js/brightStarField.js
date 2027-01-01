// Approximate visible tints from the catalogue's B−V colour index.
const STAR_COLOR_STOPS = [
    [-0.3, [163, 193, 255]],
    [0, [216, 228, 255]],
    [0.35, [248, 246, 255]],
    [0.65, [255, 242, 207]],
    [1.2, [255, 206, 155]],
    [2, [255, 166, 120]]
];

function brightStarColor(index) {
    if (index === null) return "#f8f8ff";
    const upper = STAR_COLOR_STOPS.findIndex(([limit]) => index <= limit);
    if (upper <= 0) return `rgb(${STAR_COLOR_STOPS[upper === 0 ? 0 : STAR_COLOR_STOPS.length - 1][1].join(",")})`;
    const [low, from] = STAR_COLOR_STOPS[upper - 1];
    const [high, to] = STAR_COLOR_STOPS[upper];
    const fraction = (index - low) / (high - low);
    return `rgb(${from.map((value, i) => Math.round(value + fraction * (to[i] - value))).join(",")})`;
}

const brightStarCatalogue = SKY_BRIGHT_STARS.map(([id, ra, dec, magnitude, index, pmRa, pmDec, name, constellation]) => ({
    id, name, constellation, ra:ra * 15, dec, magnitude, pmRa, pmDec,
    color:brightStarColor(index),
    radius:Math.min(1.9, Math.max(.65, 1.65 - magnitude * .19))
}));

let lastBrightStarField;
let lastStarProjection;

function getStarProjection(minute, latitude, longitude) {
    const key = `${minute}:${latitude}:${longitude}`;
    if (lastStarProjection?.key === key) return lastStarProjection;
    const time = new Astronomy.AstroTime(new Date(minute * 60000));
    const rotation = Astronomy.Rotation_EQJ_HOR(time, new Astronomy.Observer(latitude, longitude, 0));
    lastStarProjection = {key, time, rotation, yearsToDegrees:time.tt / (365.25 * 3600000)};
    return lastStarProjection;
}

function horizontalStarVector(projection, ra, dec, pmRa, pmDec) {
    const {time, rotation, yearsToDegrees} = projection;
    const correctedDec = dec + pmDec * yearsToDegrees;
    const correctedRa = ra + pmRa * yearsToDegrees / Math.cos(dec * Math.PI / 180);
    const vector = Astronomy.VectorFromSphere(new Astronomy.Spherical(correctedDec, correctedRa, 1), time);
    return Astronomy.RotateVector(rotation, vector);
}

function getBrightSkyStars(instantMs, latitude, longitude, solarAltitude, magnitudeLimit) {
    if (![instantMs, latitude, longitude, solarAltitude, magnitudeLimit].every(Number.isFinite) || solarAltitude >= 0) return [];
    const minute = Math.floor(instantMs / 60000);
    const twilightAltitude = Math.max(-18, Math.round(solarAltitude * 10) / 10);
    if (twilightAltitude >= 0) return [];
    const key = `${minute}:${latitude}:${longitude}:${twilightAltitude}:${magnitudeLimit}`;
    if (lastBrightStarField?.key === key) return lastBrightStarField.stars;
    const projection = getStarProjection(minute, latitude, longitude);
    // Reveal bright stars through civil twilight, then approach the selected
    // density by astronomical dusk.
    const depth = -twilightAltitude;
    const twilightLimit = depth <= 6 ? -1.5 + depth * .55
        : 1.8 + (Math.max(1.8, magnitudeLimit + .6) - 1.8) * (depth - 6) / 12;
    const stars = [];
    for (const star of brightStarCatalogue) {
        if (star.magnitude > magnitudeLimit || star.magnitude >= twilightLimit) break;
        const opacity = Math.min(1, (twilightLimit - star.magnitude) / .6) *
            Math.min(1, -twilightAltitude / 3) * Math.min(1, Math.max(.35, .9 - star.magnitude * .1));
        const vector = horizontalStarVector(projection, star.ra, star.dec, star.pmRa, star.pmDec);
        const horizontal = Astronomy.HorizonFromVector(vector, "normal");
        if (horizontal.lat <= 0 || !isSkyAzimuthInFrame(horizontal.lon)) continue;
        stars.push({id:star.id, name:star.name, constellation:star.constellation, magnitude:star.magnitude,
            altitude:horizontal.lat, azimuth:horizontal.lon, radius:star.radius, color:star.color, opacity});
    }
    lastBrightStarField = {key, stars};
    return stars;
}
