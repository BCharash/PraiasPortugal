// Extract the local establishment candidates from the original cached acquisition files.
const {createHash} = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const {loadNamedFoodSnapshot, loadSurfSchoolSnapshot} = require("./review-attribute-sources.cjs");

const bounds = {south: 38.665, west: -9.355, north: 38.695, east: -9.315};
const inBounds = ({latitude, longitude}) => latitude >= bounds.south && latitude <= bounds.north &&
    longitude >= bounds.west && longitude <= bounds.east;

async function main() {
    const [, , directory, output] = process.argv;
    if (!directory || !output) throw new Error("Usage: node build-carcavelos-listing-snapshot.cjs <cached-source-directory> <output.json>");
    const [food, surf, files] = await Promise.all([
        loadNamedFoodSnapshot(directory), loadSurfSchoolSnapshot(directory), fs.readdir(directory)
    ]);
    const foodFiles = files.filter(file => /^geo-range-\d+\.bin$/.test(file) || file === "geo-tail-261210.bin").sort();
    const foodHashes = await Promise.all(foodFiles.map(async file => [
        file, createHash("sha256").update(await fs.readFile(path.join(directory, file))).digest("hex")
    ]));
    const snapshot = {
        schemaVersion: 1, bounds,
        food: {source: food.source, sha256: Object.fromEntries(foodHashes), records: food.records.filter(inBounds)},
        surf: {source: surf.source, sha256: surf.sha256, records: surf.records.filter(inBounds)}
    };
    await fs.writeFile(output, JSON.stringify(snapshot, null, 2) + "\n", {flag: "wx"});
}

main().catch(error => { console.error(error); process.exitCode = 1; });
