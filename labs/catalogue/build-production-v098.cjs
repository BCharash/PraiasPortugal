// Build a staging release from the extracted, unmodified v0.98 production ZIP.
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const scopes = {
    mainland: "mainland",
    "mainland-inland": "mainland",
    azores: "azores",
    madeira: "madeira"
};
const WATER_QUALITY = new Map([["Excelente", "excellent"], ["Boa", "good"], ["Aceitável", "sufficient"], ["Má", "poor"]]);
const roles = new Set(["independent", "parent", "section"]);
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const root = path.resolve(__dirname, "../..");
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => Buffer.from(JSON.stringify(value) + "\n");
const readJson = file => JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const byKey = (records, key) => records.sort((a, b) => a[key] < b[key] ? -1 : Number(a[key] > b[key]));

function build(input, output) {
    const sourceManifest = fs.readFileSync(path.join(input, "manifest.json"));
    const assets = new Map();
    for (const [file, expected] of Object.entries(JSON.parse(sourceManifest))) {
        assert.match(file, /^(?:maintenance\/)?[a-zA-Z0-9_.-]+$/);
        assert(!file.split("/").some(part => part === "." || part === ".."), `Invalid source path: ${file}`);
        const bytes = fs.readFileSync(path.join(input, file));
        assert.equal(bytes.length, expected.bytes, `Source size: ${file}`);
        assert.equal(digest(bytes), expected.sha256, `Source checksum: ${file}`);
        assets.set(file, bytes);
    }
    const source = file => JSON.parse(assets.get(file));
    const validation = source("validation.json");
    assert.equal(validation.version, "0.98");
    const contract = source("maintenance/Attribute_Filter_Contract_v0.93.json");
    const history = source("national-bathing-water-history.json");
    const shipped = readJson(path.join(root, "data/mainland-catalogue.json"));
    const shippedById = new Map(shipped.identities.map(beach => [beach.beachId, beach]));
    const legacy = readJson(path.join(root, "data/beaches.json"));
    const areas = new Map();
    const beaches = new Map();
    const aliases = new Map();
    const protectedPoints = {};
    const coverage = {};
    const detailAssets = new Map();
    const qualityYear = Math.max(...history.years);

    for (const [scope, territory] of Object.entries(scopes)) {
        const catalogue = source(`${scope}-catalogue.json`);
        const {byBeachId: resolved, asOfYear} = source(`${scope}-resolved-attributes.json`);
        const {byBeachId: hydrology} = source(`${scope}-hydrology-consolidated-evidence.json`);
        const {byBeachId: index} = source(`${scope}-record-index.json`);
        const ids = new Set(catalogue.identities.map(beach => beach.beachId));
        assert.equal(ids.size, validation.counts[scope].identities, `Catalogue count: ${scope}`);
        const prefix = `${scope}-`;
        const sidecars = [...assets.keys()].filter(file => file.startsWith(prefix) &&
            !(scope === "mainland" && file.startsWith("mainland-inland-")) &&
            !file.endsWith("-catalogue.json") && !file.endsWith("-record-index.json"));
        const records = new Map(sidecars.map(file => [file.slice(prefix.length), source(file).byBeachId]));
        for (const [file, rows] of [["record-index.json", index], ...records]) {
            for (const id of Object.keys(rows)) assert(ids.has(id), `Orphan ${scope}/${file}: ${id}`);
        }

        for (const area of catalogue.areas) {
            assert(!areas.has(area.areaId), `Duplicate area: ${area.areaId}`);
            areas.set(area.areaId, {...area, territory, scope});
        }
        const states = {};
        const details = {};
        const waterHistory = {};
        let hydrologyCount = 0;
        for (const beach of catalogue.identities) {
            const {beachId: id, areaId, legacyId, representativePoint: incomingPoint, identityRole = "independent"} = beach;
            assert(uuid.test(id) && !beaches.has(id), `Invalid or duplicate UUID: ${id}`);
            assert.equal(areas.get(areaId)?.scope, scope, `Area for ${id}`);
            assert(roles.has(identityRole), `Identity role for ${id}`);
            assert(index[id] && resolved[id], `Required coverage for ${id}`);
            for (const [file, rows] of records) {
                assert.equal(Boolean(index[id][file]), Object.hasOwn(rows, id), `Index coverage for ${id}/${file}`);
            }
            for (const file of Object.keys(index[id])) assert(records.has(file), `Missing indexed asset: ${scope}/${file}`);
            assert(Number.isFinite(incomingPoint.latitude) && Math.abs(incomingPoint.latitude) <= 90 &&
                Number.isFinite(incomingPoint.longitude) && Math.abs(incomingPoint.longitude) <= 180, `Point for ${id}`);
            if (legacyId) {
                assert(!aliases.has(legacyId), `Duplicate legacy slug: ${legacyId}`);
                aliases.set(legacyId, id);
            }

            const existing = shippedById.get(id);
            if (existing) {
                assert.equal(legacyId, existing.legacyId, `Shipped legacy mapping for ${id}`);
                for (const axis of ["latitude", "longitude"]) {
                    assert(Math.abs(incomingPoint[axis] - existing.representativePoint[axis]) <= 1e-12,
                        `Incoming coordinate needs review: ${id}/${axis}`);
                }
                protectedPoints[id] = existing.representativePoint;
            }
            const attributes = {};
            assert.deepEqual(Object.keys(resolved[id].attributes).sort(), Object.keys(contract.fields).sort(), `Filter fields for ${id}`);
            for (const [field, value] of Object.entries(resolved[id].attributes)) {
                assert(Object.hasOwn(contract.truthTable, value.state), `Invalid state for ${id}/${field}`);
                states[value.state] = (states[value.state] ?? 0) + 1;
                if (value.state !== "unknown" || value.awardYears?.length) {
                    attributes[field] = {state: value.state, ...(value.awardYears?.length ? {awardYears: value.awardYears} : {})};
                }
            }
            const from = file => records.get(file)?.[id];
            const water = hydrology[id];
            const recordedVisitor = from("beach-visitor-details.json");
            const facts = from("beach-attributes.json");
            const categorical = from("categorical-attribute-evidence.json");
            const normalized = from("normalized-attribute-evidence.json");
            const designation = categorical?.naturism?.designationEvidence?.some(item =>
                item.value === "official" && item.scope === "designated-location");
            const visitor = designation && !recordedVisitor?.naturism
                ? {...recordedVisitor, naturism: {status: "official"}} : recordedVisitor;
            const codes = history.byBeachId[id] ?? [];
            const grades = [];
            for (const code of codes) {
                const record = history.byBathingWaterCode[code];
                assert(record, "Unknown water-history code for " + id + ": " + code);
                waterHistory[code] = record;
                const status = record.history[qualityYear]?.split(" (")[0];
                grades.push(WATER_QUALITY.get(status) ?? null);
            }
            const season = resolved[id].season ?? categorical?.season;
            const explicitSources = Object.fromEntries(Object.entries(resolved[id].attributes)
                .filter(([, value]) => value.source).map(([field, value]) => [field, value.source]));
            details[id] = {
                sources: facts?.sources,
                resolvedSources: explicitSources,
                attributes: normalized,
                surface: resolved[id].surfaceEvidence ?? categorical?.surface,
                naturism: resolved[id].naturismEvidence ?? categorical?.naturism,
                seasonSources: season?.sources,
                food: from("mapped-food-listings.json"),
                surf: from("surf-school-listings.json"),
                hydrologyReferences: water?.evidenceRefs
            };
            if (water) hydrologyCount++;
            beaches.set(id, {
                ...beach, identityRole, territory, scope,
                aliases: [...new Set([...(beach.aliases ?? []), ...(existing?.aliases ?? [])])],
                representativePoint: existing?.representativePoint ?? incomingPoint,
                attributes, attributeYear: asOfYear,
                waterEnvironment: water ? {
                    officialCategory: water.officialCategory ?? null,
                    candidate: water.localEnvironmentCandidate ?? null,
                    evidenceState: water.evidenceState ?? null,
                    tidalInfluence: water.tidalInfluence ?? null,
                    salinity: records.get("beach-hydrology.json")?.[id]?.salinityType ?? null,
                    offshoreForecast: water.forecastPolicy?.offshoreMarineData ?? null
                } : null,
                bathingWaterCodes: codes,
                ...(grades.length ? {waterQuality: {year: qualityYear, grades}} : {}),
                ...(season?.dates?.length ? {season: season.dates} : {}),
                ...(visitor ? {visitorDetails: visitor} : {})
            });
        }
        assert.deepEqual(states, validation.counts[scope].states, `Attribute totals: ${scope}`);
        coverage[scope] = {identities: ids.size, hydrology: hydrologyCount, states};
        detailAssets.set("details/" + scope + ".json", json({version: validation.version, scope, byBeachId: details, waterHistory}));
    }

    for (const beach of beaches.values()) {
        const {beachId: id, identityRole, parentBeachId, sectionBeachIds} = beach;
        if (identityRole === "parent") {
            assert(!parentBeachId && sectionBeachIds?.length &&
                new Set(sectionBeachIds).size === sectionBeachIds.length, `Parent links: ${id}`);
            for (const section of sectionBeachIds) {
                assert.equal(beaches.get(section)?.identityRole, "section", `Child role: ${section}`);
                assert.equal(beaches.get(section).parentBeachId, id, `Child link: ${section}`);
            }
        } else if (identityRole === "section") {
            assert(!sectionBeachIds?.length && beaches.get(parentBeachId)?.identityRole === "parent" &&
                beaches.get(parentBeachId).sectionBeachIds.includes(id), `Section link: ${id}`);
        } else {
            assert(!parentBeachId && !sectionBeachIds?.length, `Independent links: ${id}`);
        }
        for (const code of beach.bathingWaterCodes) {
            assert(Object.hasOwn(history.byBathingWaterCode, code), `Unknown water code for ${id}: ${code}`);
        }
    }
    for (const id of Object.keys(history.byBeachId)) assert(beaches.has(id), `Orphan water-history link: ${id}`);
    const missingHydrology = [...beaches.values()].filter(beach => !beach.waterEnvironment).map(beach => beach.beachId).sort();
    assert.deepEqual(missingHydrology, [...validation.newSections].sort());
    for (const id of missingHydrology) {
        assert.equal(beaches.get(id).representativePoint.verificationStatus, "provisional-source-point", `Section pin: ${id}`);
    }
    for (const existing of shipped.identities) {
        assert.deepEqual(beaches.get(existing.beachId)?.representativePoint, existing.representativePoint, `Shipped point: ${existing.beachId}`);
    }
    for (const beach of legacy) assert(shippedById.has(aliases.get(beach.id)), `Unresolved legacy selection: ${beach.id}`);

    const discovery = {
        schemaVersion: 1, version: validation.version, omittedAttributeState: "unknown",
        areas: byKey([...areas.values()], "areaId"),
        identities: byKey([...beaches.values()], "beachId")
    };
    const report = {
        version: validation.version, coverage, identities: beaches.size, areas: areas.size, missingHydrology,
        protectedShippedPoints: Object.keys(protectedPoints).length, legacySelections: legacy.length
    };
    const staged = new Map([
        ["discovery.json", json(discovery)],
        ["validation-report.json", json(report)],
        ["shipped-representative-points.json", json(protectedPoints)],
        ["source/manifest.json", sourceManifest]
    ]);
    for (const [file, bytes] of detailAssets) staged.set(file, bytes);
    for (const [file, bytes] of assets) staged.set(`source/${file}`, bytes);
    const manifest = Object.fromEntries([...staged].map(([file, bytes]) =>
        [file, {bytes: bytes.length, sha256: digest(bytes)}]));
    fs.mkdirSync(output);
    for (const [file, bytes] of staged) {
        const target = path.join(output, file);
        fs.mkdirSync(path.dirname(target), {recursive: true});
        fs.writeFileSync(target, bytes, {flag: "wx"});
    }
    fs.writeFileSync(path.join(output, "manifest.json"), json(manifest), {flag: "wx"});
    console.log(JSON.stringify(report, null, 2));
}

const [, , input, output] = process.argv;
assert(input && output, "Usage: node build-production-v098.cjs <extracted-production-zip> <new-staging-directory>");
build(path.resolve(input), path.resolve(output));
