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

const {distance, nearby, normalized} = require("./review-attribute-sources.cjs");
const ledger = readJson(path.join(__dirname, "protected-representative-points.json"));
const establishmentSnapshot = readJson(path.join(__dirname, "carcavelos-establishment-snapshot.json"));
const marineGridAudit = readJson(path.join(__dirname, "marine-grid-audit-v098.json"));

function approvedPoint(beach, correction, existing) {
    const {beachId, preferredName, identityRole, legacyId, representativePoint: originalSourcePoint} = beach;
    assert.equal(preferredName, correction.canonicalName, `Approved identity name: ${beachId}`);
    assert.equal(identityRole, correction.identityRole, `Approved identity role: ${beachId}`);
    assert.equal(legacyId, correction.legacyId, `Approved legacy ID: ${beachId}`);
    if (correction.apaBeachCode) {
        assert.equal(new URL(originalSourcePoint.source).pathname.split("/").at(-1), correction.apaBeachCode);
    }
    const {latitude, longitude} = correction;
    const {south, west, north, east} = establishmentSnapshot.bounds;
    for (const axis of ["latitude", "longitude"]) {
        assert.equal(originalSourcePoint[axis], correction.original[axis], `Approved baseline point: ${beachId}/${axis}`);
    }
    assert.equal(Boolean(correction.allowShippedPointCorrection), Boolean(existing), `Shipped point exception: ${beachId}`);
    assert(latitude > south + 0.01 && latitude < north - 0.01 &&
        longitude > west + 0.012 && longitude < east - 0.012, `Snapshot coverage: ${beachId}`);
    return {
        latitude, longitude, role: originalSourcePoint.role,
        verificationStatus: "manually-verified", protected: true, originalSourcePoint
    };
}

function correctedAssociations(point, visitor) {
    const search = records => nearby(point, records, 1000)
        .filter(item => distance(point, item) <= 1000);
    const selectUnique = (records, excluded = []) => {
        const seen = new Set(excluded.map(item => normalized(typeof item === "string" ? item : item.name)));
        return records.filter(item => {
            const name = normalized(item.name);
            if (!name || seen.has(name)) return false;
            seen.add(name);
            return true;
        });
    };
    const food = selectUnique(search(establishmentSnapshot.food.records))
        .map(({name, category, metres, latitude, longitude, osm}) => ({name, category, metres, latitude, longitude, osm}));
    const surf = selectUnique(search(establishmentSnapshot.surf.records), visitor?.surfSchools)
        .map(({id, name, metres, latitude, longitude}) => ({id, name, metres, latitude, longitude}));
    return {food: food.filter(item => item.metres <= 500), extension: food.filter(item => item.metres > 500), surf};
}

function extendFoodAssociations(beach, original, snapshot) {
    if (!snapshot) return [];
    const {nearby, normalized, records} = snapshot;
    const seen = new Set(original.map(item => normalized(item.name)));
    const additions = [];
    for (const candidate of nearby(beach.representativePoint, records, 1000)) {
        const name = normalized(candidate.name);
        if (candidate.metres <= 500 || !name || seen.has(name)) continue;
        seen.add(name);
        const {name: label, category, metres, latitude, longitude, osm} = candidate;
        additions.push({name: label, category, metres, latitude, longitude, osm});
    }
    return additions;
}

function build(input, output, foodSnapshot) {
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
    assert.equal(ledger.schemaVersion, 1);
    assert.equal(ledger.baselineVersion, validation.version);
    assert.equal(establishmentSnapshot.schemaVersion, 1);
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
    const waterHistory = {};
    const sourceDocuments = Object.fromEntries(source("maintenance/Data_Source_Registry.json").sources
        .filter(record => record.id.startsWith("apa-quality-") && record.baselineArtifact && record.url)
        .map(record => [record.baselineArtifact, record.url]));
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
        const food = records.get("mapped-food-listings.json") ?? {};
        const surf = records.get("surf-school-listings.json") ?? {};
        const foodExtension = {};
        const listingSourcesByBeachId = {};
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
            const correction = ledger.byBeachId[id];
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
            const point = correction ? approvedPoint(beach, correction, existing) : existing?.representativePoint ?? incomingPoint;
            if (correction) {
                protectedPoints[id] = point;
                listingSourcesByBeachId[id] = {food: {
                    attribution: "© OpenStreetMap contributors · Geofabrik",
                    url: establishmentSnapshot.food.source,
                    license: "https://opendatacommons.org/licenses/odbl/1-0/"
                }};
                const listings = correctedAssociations(point, visitor);
                for (const [target, rows] of [[food, listings.food], [foodExtension, listings.extension], [surf, listings.surf]]) {
                    if (rows.length) target[id] = rows;
                    else delete target[id];
                }
            }
            const codes = history.byBeachId[id] ?? [];
            if (correction) assert.deepEqual(codes, ["PTCQ8X"], `Protected water-history association: ${id}`);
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
            const surface = resolved[id].surfaceEvidence ?? categorical?.surface;
            const surfaceEntries = new Map();
            for (const {value, status} of surface?.evidence ?? []) {
                if (typeof value !== "string" || !value || value === "unknown") continue;
                const current = surfaceEntries.get(value);
                if (!current || status === "confirmed") surfaceEntries.set(value, {value, status});
            }
            details[id] = {
                sources: facts?.sources,
                resolvedSources: explicitSources,
                attributes: normalized,
                surface,
                naturism: resolved[id].naturismEvidence ?? categorical?.naturism,
                seasonSources: season?.sources,
                hydrologyReferences: water?.evidenceRefs
            };
            if (water) hydrologyCount++;
            const marineForecastEligibility = scope === "mainland-inland" ? "inland" : "offshore-reference";
            const auditedGrid = marineGridAudit.observations[id];
            const marineGridReview = marineForecastEligibility === "offshore-reference" && auditedGrid?.flags?.length &&
                auditedGrid.request.latitude === point.latitude && auditedGrid.request.longitude === point.longitude
                ? {grid: auditedGrid.grid, flags: auditedGrid.flags} : undefined;
            beaches.set(id, {
                ...beach, identityRole, territory, scope,
                aliases: [...new Set([...(beach.aliases ?? []), ...(existing?.aliases ?? [])])],
                representativePoint: point, marineForecastEligibility, marineGridReview,
                ...(surfaceEntries.size ? {surface: [...surfaceEntries.values()]} : {}),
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
        if (foodSnapshot) {
            for (const id of ids) {
                if (ledger.byBeachId[id]) continue;
                const additions = extendFoodAssociations(beaches.get(id), food[id] ?? [], foodSnapshot);
                if (additions.length) foodExtension[id] = additions;
            }
        }
        assert.deepEqual(states, validation.counts[scope].states, "Attribute totals: " + scope);
        coverage[scope] = {identities: ids.size, hydrology: hydrologyCount, states};
        detailAssets.set("details/" + scope + ".json", json({version: validation.version, scope, byBeachId: details}));
        const listingSources = Object.fromEntries(Object.entries({food: "mapped-food-listings.json", surf: "surf-school-listings.json"})
            .filter(([, suffix]) => assets.has(prefix + suffix))
            .map(([kind, suffix]) => {
                const {attribution, source: url, license} = source(prefix + suffix);
                return [kind, {attribution, url, license}];
            }));
        const extensionSource = foodSnapshot?.source ?? establishmentSnapshot.food.source;
        const correctedListingIds = Object.keys(listingSourcesByBeachId);
        if (correctedListingIds.length) {
            assert.equal(listingSources.surf?.url, establishmentSnapshot.surf.source);
            assert.equal(extensionSource, establishmentSnapshot.food.source);
        }
        detailAssets.set("listings/" + scope + ".json", json({version: validation.version, scope, food, surf, listingSources,
            coverage: {food: Object.keys(food).length ? 500 : null, surf: Object.keys(surf).length ? 1000 : null},
            ...(correctedListingIds.length ? {listingSourcesByBeachId} : {}),
            ...(foodSnapshot || correctedListingIds.length ? {foodExtensionAvailable: true} : {}),
            ...(!foodSnapshot && correctedListingIds.length ? {foodExtensionBeachIds: correctedListingIds} : {})}));
        if (foodSnapshot || correctedListingIds.length) detailAssets.set("food-extension/" + scope + ".json", json({version: validation.version, scope,
            foodExtension, foodExtensionSource: {
                url: extensionSource, attribution: "© OpenStreetMap contributors · Geofabrik",
                license: "https://opendatacommons.org/licenses/odbl/1-0/",
                distanceMethod: "haversine from catalogue representative pin to OSM point or area bounding-box centre",
                innerMetresExclusive: 500, outerMetresInclusive: 1000
            }}));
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
        assert.equal(beaches.get(id).representativePoint.verificationStatus,
            ledger.byBeachId[id] ? "manually-verified" : "provisional-source-point", `Section pin: ${id}`);
    }
    for (const existing of shipped.identities) {
        const point = beaches.get(existing.beachId)?.representativePoint;
        const baseline = ledger.byBeachId[existing.beachId] ? point.originalSourcePoint : point;
        assert.deepEqual(baseline, existing.representativePoint, `Shipped point: ${existing.beachId}`);
    }
    for (const id of Object.keys(ledger.byBeachId)) {
        assert.equal(beaches.get(id)?.representativePoint.protected, true, `Protected point: ${id}`);
    }
    for (const beach of legacy) assert(shippedById.has(aliases.get(beach.id)), `Unresolved legacy selection: ${beach.id}`);

    const discovery = {
        schemaVersion: 1, version: validation.version, omittedAttributeState: "unknown",
        areas: byKey([...areas.values()], "areaId"),
        identities: byKey([...beaches.values()], "beachId")
    };
    const report = {
        version: validation.version, coverage, identities: beaches.size, areas: areas.size, missingHydrology,
        protectedShippedPoints: shippedById.size, approvedPointCorrections: Object.keys(ledger.byBeachId), legacySelections: legacy.length
    };
    const staged = new Map([
        ["discovery.json", json(discovery)],
        ["water-quality.json", json({version: validation.version, years: history.years, waterHistory, sourceDocuments})],
        ["validation-report.json", json(report)],
        ["shipped-representative-points.json", json(protectedPoints)],
        ["protected-representative-points.json", json(ledger)],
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

async function main() {
    const [, , input, output, option, directory] = process.argv;
    assert(input && output && (!option || option === "--food-snapshots" && directory),
        "Usage: node build-production-v098.cjs <extracted-production-zip> <new-staging-directory> [--food-snapshots <cached-Geofabrik-directory>]");
    let foodSnapshot;
    if (directory) {
        const {loadNamedFoodSnapshot} = require("./review-attribute-sources.cjs");
        foodSnapshot = {...await loadNamedFoodSnapshot(path.resolve(directory)), nearby, normalized};
    }
    build(path.resolve(input), path.resolve(output), foodSnapshot);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
