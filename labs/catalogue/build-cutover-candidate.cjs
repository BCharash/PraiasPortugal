// Assemble a local release candidate from the reviewed application and a verified staging build.
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const scopes = ["mainland", "mainland-inland", "azores", "madeira"];
const files = [
    "discovery.json", "water-quality.json",
    ...["details", "listings", "food-extension"].flatMap(kind => scopes.map(scope => kind + "/" + scope + ".json"))
];
const digest = value => createHash("sha256").update(value).digest("hex");

const [, , stagingDir, outputDir] = process.argv;
assert(stagingDir && outputDir, "Usage: node build-cutover-candidate.cjs <verified-staging-dir> <new-candidate-dir>");
const stage = path.resolve(stagingDir);
const output = path.resolve(outputDir);
assert(!fs.existsSync(output), "Candidate directory already exists");
assert(!output.startsWith(root + path.sep) && output !== root, "Choose an isolated directory outside the repository");
const stagedManifest = JSON.parse(fs.readFileSync(path.join(stage, "manifest.json"), "utf8"));
const checkedAssets = files.map(file => {
    const bytes = fs.readFileSync(path.join(stage, file));
    assert.deepEqual({bytes: bytes.length, sha256: digest(bytes)}, stagedManifest[file], file);
    const parsed = JSON.parse(bytes);
    assert.equal(parsed.version, "0.98", file);
    assert.equal(parsed.scope ?? null, file.includes("/") ? path.basename(file, ".json") : null, file);
    return [file, bytes];
});
const manifest = JSON.stringify({schemaVersion: 1, assets: Object.fromEntries(
    checkedAssets.map(([file, bytes]) => [file, digest(bytes)])
)}) + "\n";
const release = digest(manifest);

const template = fs.readFileSync(path.join(root, "index.html"), "utf8")
    .replace(/ data-catalogue-(?:default|release)="[^"]*"/g, "")
    .replace(/(?:\?|&amp;)release=[a-f0-9]{64}(?=")/g, "");
assert.match(template, /<html lang="en">/);
const shell = template.replace(/\b(src|href)="([^":?#]+)([^" ]*)"/g, (original, attribute, file, suffix) => {
    if (!/\.(css|js)$/.test(file)) return original;
    const hash = digest(fs.readFileSync(path.join(root, file)));
    return `${attribute}="${file}${suffix}${suffix ? "&amp;" : "?"}release=${hash}"`;
});
const render = mode => shell.replace('<html lang="en">',
    `<html lang="en" data-catalogue-default="${mode}" data-catalogue-release="${release}">`);

fs.mkdirSync(output);
for (const name of ["assets", "icons", "src", "manifest.json"]) {
    fs.cpSync(path.join(root, name), path.join(output, name), {recursive: true});
}
for (const name of fs.readdirSync(path.join(root, "data"))) {
    if (name === "releases" || name === "v098") continue;
    fs.cpSync(path.join(root, "data", name), path.join(output, "data", name), {recursive: true});
}
const releaseDir = path.join(output, "data", "releases", release);
fs.mkdirSync(releaseDir, {recursive: true});
for (const [file, bytes] of checkedAssets) {
    const target = path.join(releaseDir, file);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, bytes);
}
fs.writeFileSync(path.join(releaseDir, "manifest.json"), manifest);
fs.writeFileSync(path.join(output, "index.html"), render("national"));
fs.writeFileSync(path.join(output, "rollback.html"), render("mainland"));
console.log(JSON.stringify({output, release, assets: files.length}));
