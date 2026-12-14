// One-time review command. Uses the provider's multi-location endpoint and a local land polygon file.
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const [cataloguePath, landPath, outputPath] = process.argv.slice(2);
assert(cataloguePath && landPath && outputPath,
    "Usage: node audit-marine-grids.cjs <discovery.json> <Natural-Earth-land.geojson> <new-audit.json>");
assert(!fs.existsSync(outputPath), "Choose a new audit output");
const catalogue = JSON.parse(fs.readFileSync(cataloguePath));
const landBytes = fs.readFileSync(landPath);
const land = JSON.parse(landBytes);
const scopes = new Set(["mainland", "azores", "madeira"]);
const historicalSectionExceptions = new Set(["5490dad6-20e3-5811-afe7-4d10fa1ea0ad", "c4efd814-9b0a-5a0f-b6f1-139846dab91d"]);
const previouslyEligible = beach => historicalSectionExceptions.has(beach.beachId) ||
    (beach.waterEnvironment?.officialCategory === "coastal" && beach.waterEnvironment.offshoreForecast === "reference-only");
const reviewExamples = /Poças Sul dos Mosteiros|Poças de São Roque|Doca do Cavacas|Furnas Rio|Albarquel|Amoreira - Rio|Carcavelos (Poente|Nascente)/i;
const variables = ["sea_surface_temperature", "wave_height", "wave_direction", "wave_period",
    "ocean_current_velocity", "ocean_current_direction", "sea_level_height_msl"];
const endpoint = "https://marine-api.open-meteo.com/v1/marine";

function ringBounds(ring) {
    return ring.reduce(([west, south, east, north], [x, y]) =>
        [Math.min(west, x), Math.min(south, y), Math.max(east, x), Math.max(north, y)],
        [Infinity, Infinity, -Infinity, -Infinity]);
}

const landPolygons = land.features.flatMap(({geometry}) =>
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates)
    .map(rings => ({rings, bounds: ringBounds(rings[0])}))
    .filter(({bounds: [w, s, e, n]}) => w < -5 && e > -34 && s < 42.8 && n > 31);

function insideRing(x, y, ring) {
    let inside = false;
    for (let i = 1; i < ring.length; i++) {
        const [ax, ay] = ring[i - 1], [bx, by] = ring[i];
        if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    }
    return inside;
}

function separationKm(a, b) {
    const rad = Math.PI / 180;
    const h = Math.sin((b.latitude - a.latitude) * rad / 2) ** 2 +
        Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin((b.longitude - a.longitude) * rad / 2) ** 2;
    return 12742.0176 * Math.asin(Math.sqrt(Math.min(1, h)));
}

function landCrossingKm(a, b, distance) {
    // Skip the first 750 m to allow for shoreline generalization and inland-facing pins.
    const spacing = 0.25;
    const candidates = landPolygons.filter(({bounds: [w, s, e, n]}) =>
        w <= Math.max(a.longitude, b.longitude) && e >= Math.min(a.longitude, b.longitude) &&
        s <= Math.max(a.latitude, b.latitude) && n >= Math.min(a.latitude, b.latitude));
    let longest = 0, current = 0;
    for (let km = 0.75; km < distance; km += spacing) {
        const x = a.longitude + (b.longitude - a.longitude) * km / distance;
        const y = a.latitude + (b.latitude - a.latitude) * km / distance;
        const onLand = candidates.some(({rings, bounds: [w, s, e, n]}) => x >= w && x <= e && y >= s && y <= n &&
            insideRing(x, y, rings[0]) && !rings.slice(1).some(ring => insideRing(x, y, ring)));
        current = onLand ? current + spacing : 0;
        longest = Math.max(longest, current);
    }
    return longest;
}

async function auditBatch(beaches) {
    const points = beaches.map(beach => beach.representativePoint);
    const query = new URLSearchParams({
        latitude: points.map(point => point.latitude).join(","), longitude: points.map(point => point.longitude).join(","),
        cell_selection: "sea", timezone: "GMT", forecast_hours: 1, current: variables.join(",")
    });
    try {
        const response = await fetch(endpoint + "?" + query, {signal: AbortSignal.timeout(25000)});
        if (!response.ok) throw new Error("HTTP " + response.status);
        const payload = await response.json();
        const results = Array.isArray(payload) ? payload : [payload];
        assert.equal(results.length, beaches.length, "Unexpected provider result count");
        return results.map((result, i) => {
            const {latitude, longitude} = result;
            if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180)
                return {status: "invalid-grid"};
            const grid = {latitude, longitude};
            const distance = separationKm(points[i], grid);
            const barrierKm = landCrossingKm(points[i], grid, distance);
            const missing = variables.filter(key => !Number.isFinite(result.current?.[key]));
            return {status: "returned", grid, distanceKm: Number(distance.toFixed(2)), barrierKm, missing,
                flags: [distance > 25 && "distant-grid", barrierKm >= 2 && "land-barrier"].filter(Boolean)};
        });
    } catch (error) {
        return beaches.map(() => ({status: "provider-unavailable", reason: error.message}));
    }
}

async function main() {
    const report = {source: endpoint, checkedAt: new Date().toISOString(),
        land: {file: path.basename(landPath), sha256: createHash("sha256").update(landBytes).digest("hex")},
        totals: {}, excludedCoastal: [], observations: {}};
    for (const beach of catalogue.identities) {
        const eligible = scopes.has(beach.scope);
        const stats = report.totals[beach.scope] ??= {before: 0, after: 0, newlyEligible: 0, excluded: 0};
        const before = eligible && previouslyEligible(beach);
        stats.before += Number(before);
        stats.after += Number(eligible);
        stats.newlyEligible += Number(eligible && !before);
        stats.excluded += Number(!eligible);
    }
    const targets = catalogue.identities.filter(beach => scopes.has(beach.scope) &&
        (!previouslyEligible(beach) || reviewExamples.test(beach.preferredName)));
    for (let i = 0; i < targets.length; i += 20) {
        const batch = targets.slice(i, i + 20);
        const results = await auditBatch(batch);
        batch.forEach((beach, j) => {
            const {latitude, longitude} = beach.representativePoint;
            report.observations[beach.beachId] = {
                name: beach.preferredName, scope: beach.scope, request: {latitude, longitude}, ...results[j]
            };
        });
    }
    fs.writeFileSync(outputPath, JSON.stringify(report, null, 2) + "\n", {flag: "wx"});
    console.log(JSON.stringify({totals: report.totals, audited: targets.length,
        flagged: Object.values(report.observations).filter(row => row.flags?.length).length,
        unavailable: Object.values(report.observations).filter(row => row.status !== "returned").length}, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
