// Subdivide each great-circle edge before projecting it onto the flat sky panel.
function constellationEdgePoints(start, end) {
    const dot = start.x * end.x + start.y * end.y + start.z * end.z;
    const arc = Math.acos(Math.max(-1, Math.min(1, dot)));
    const steps = Math.max(1, Math.ceil(arc / (Math.PI / 45)));
    const points = [Astronomy.HorizonFromVector(start, "normal")];
    for (let step = 1; step < steps; step++) {
        const fraction = step / steps;
        const from = Math.sin((1 - fraction) * arc);
        const to = Math.sin(fraction * arc);
        const vector = new Astronomy.Vector(
            from * start.x + to * end.x, from * start.y + to * end.y,
            from * start.z + to * end.z, start.t
        );
        points.push(Astronomy.HorizonFromVector(vector, "normal"));
    }
    points.push(Astronomy.HorizonFromVector(end, "normal"));
    return points;
}

let lastConstellationSegments;

function getSkyConstellationSegments(instantMs, latitude, longitude) {
    if (![instantMs, latitude, longitude].every(Number.isFinite)) return [];
    const projection = getStarProjection(Math.floor(instantMs / 60000), latitude, longitude);
    if (lastConstellationSegments?.key === projection.key) return lastConstellationSegments.segments;
    const vertices = SKY_CONSTELLATION_VERTICES.map(([ra, dec, pmRa, pmDec]) =>
        horizontalStarVector(projection, ra * 15, dec, pmRa, pmDec));
    const segments = [];
    for (const line of SKY_CONSTELLATION_LINES) {
        for (let i = 1; i < line.length; i++) {
            const points = constellationEdgePoints(vertices[line[i - 1]], vertices[line[i]]);
            for (let j = 1; j < points.length; j++) {
                const from = points[j - 1], to = points[j];
                const x1 = getRelativeAzimuth(from.lon), x2 = getRelativeAzimuth(to.lon);
                const limit = CELESTIAL_AZIMUTH_HALF_RANGE;
                if (Math.abs(x1 - x2) > 180 || (x1 < -limit && x2 < -limit) || (x1 > limit && x2 > limit) ||
                    (from.lat <= 0 && to.lat <= 0)) continue;
                segments.push([x1, from.lat, x2, to.lat]);
            }
        }
    }
    lastConstellationSegments = {key:projection.key, segments};
    return segments;
}
