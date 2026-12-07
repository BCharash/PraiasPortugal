// Exercise the production catalogue, saved-choice migration and beach display.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8").replace(/^﻿/, "");
const loadJson = file => JSON.parse(read(file));
const app = read("src/js/app.js");
const storageKeys = app.slice(app.indexOf("const SETTINGS_STORAGE_KEY"), app.indexOf("// LANGUAGE SYSTEM"));
const storageFunctions = app.slice(app.indexOf("function loadSettings()"), app.indexOf("\n}", app.indexOf("function migrateSavedBeachIds()")) + 2);

function makeApp(search, dataset = {}) {
    const stored = new Map();
    const nodes = new Map();
    const fetches = [];
    const context = vm.createContext({
        URLSearchParams, location: {search},
        document: {
            documentElement: {dataset},
            getElementById(id) {
                if (!nodes.has(id)) nodes.set(id, {});
                return nodes.get(id);
            }
        },
        fetch: async file => {
            fetches.push(file);
            return {ok: true, json: async () => loadJson(file)};
        },
        localStorage: {
            getItem: id => stored.get(id) ?? null,
            setItem: (id, value) => stored.set(id, value)
        },
        appState: {selectedBeachId: null, favorites: [], settings: {startupBeach: "last"}},
        regionSpan: {}, municipalitySpan: {}, districtSpan: {}, latitudeSpan: {}, longitudeSpan: {},
        currentDashboardData: null,
        getDataStatus: () => ({}), getDatasetData: () => null,
        updateFavoriteButton: () => {}, publishApplicationEnvironment: () => {}, startCelestialAutoUpdate: () => {},
        refreshWeatherDataset: async () => null, isWeatherResultActive: () => false,
        getCurrentMarineConditions: async () => null, refreshDashboardAirQuality: async () => {}
    });
    vm.runInContext([read("src/js/data.js"), storageKeys, storageFunctions, read("src/js/display.js")].join("\n"), context);
    return {evaluate: expression => vm.runInContext(expression, context), stored, nodes, fetches};
}

async function checkCatalogue() {
    const legacy = loadJson("data/beaches.json");
    const app = makeApp("");
    const selectionKey = "praiasDePortugalSelectedBeach";
    const favoritesKey = "praiasDePortugalFavorites";
    const settingsKey = "praiasDePortugalSettings";
    const saved = legacy[0].id;
    const startup = legacy[1].id;
    const expected = new Map(loadJson("data/mainland-catalogue.json").identities
        .filter(beach => beach.legacyId).map(beach => [beach.legacyId, beach.beachId]));
    app.stored.set(selectionKey, saved);
    app.stored.set(favoritesKey, JSON.stringify([...legacy.map(beach => beach.id), expected.get(saved)]));
    app.stored.set(settingsKey, JSON.stringify({startupBeach: startup, language: "pt"}));
    app.evaluate("loadSettings(); loadSelectedBeach(); loadFavorites()");
    await app.evaluate("initializeData()");
    app.evaluate("migrateSavedBeachIds()");
    assert.deepEqual(app.fetches, ["data/mainland-catalogue.json"]);
    assert.equal(app.stored.get(selectionKey), expected.get(saved));
    assert.deepEqual(JSON.parse(app.stored.get(settingsKey)), {startupBeach: expected.get(startup), language: "pt"});
    assert.deepEqual(JSON.parse(app.stored.get(favoritesKey)), legacy.map(beach => expected.get(beach.id)));
    const stableStorage = [...app.stored];
    app.evaluate("migrateSavedBeachIds()");
    assert.deepEqual([...app.stored], stableStorage);

    assert.deepEqual(JSON.parse(app.evaluate("JSON.stringify(getRegions())")),
        ["Norte", "Centro", "Oeste", "Lisboa", "Setúbal", "Algarve"]);
    assert.deepEqual(JSON.parse(app.evaluate(`(() => {
        areas.push({region: "Alentejo"});
        beaches.push({region: "Alentejo", latitude: 38.48});
        const regions = getRegions();
        beaches.pop();
        areas.pop();
        return JSON.stringify(regions);
    })()`)), ["Norte", "Centro", "Oeste", "Lisboa", "Setúbal", "Alentejo", "Algarve"]);

    assert.deepEqual(JSON.parse(app.evaluate('JSON.stringify(getAreas("Lisboa").map(area => area.id))')),
        ["ericeira", "cascais", "oeiras"]);
    assert.deepEqual(JSON.parse(app.evaluate('JSON.stringify(getBeaches("oeiras").map(beach => beach.name))')), [
        "Praia da Torre", "Praia da Laje", "Praia de Santo Amaro de Oeiras", "Praia das Fontainhas",
        "Praia de Paço de Arcos", "Praia Velha", "Praia da Giribita", "Praia de Caxias",
        "Praia de São Bruno", "Praia da Cruz Quebrada", "Praia do Dafundo", "Praia de Algés"
    ]);
    assert.deepEqual(JSON.parse(app.evaluate('JSON.stringify(getAreas("Algarve").map(area => area.id))')),
        ["quarteira", "olhao"]);
    assert.equal(app.evaluate(`getRegions().every(region => getAreas(region).every(area => {
        const group = getBeaches(area.id);
        const westToEast = region === "Algarve" || ["Cascais", "Oeiras"].includes(area.municipality);
        return group.every((beach, j) => j === 0 || (westToEast
            ? group[j - 1].longitude <= beach.longitude
            : group[j - 1].latitude >= beach.latitude));
    }))`), true);
    assert.deepEqual(JSON.parse(app.evaluate(`(() => {
        const added = [
            {id:"tavira-test", region:"Algarve", name:"Tavira", beaches:["tavira-test"]},
            {id:"sagres-test", region:"Algarve", name:"Sagres", beaches:["sagres-test"]}
        ];
        areas.push(...added);
        beaches.push({id:"tavira-test", longitude:-7.65}, {id:"sagres-test", longitude:-8.92});
        const order = getAreas("Algarve").map(area => area.id);
        areas.splice(-2);
        beaches.splice(-2);
        return JSON.stringify(order);
    })()`)), ["sagres-test", "quarteira", "olhao", "tavira-test"]);

    const browse = JSON.parse(app.evaluate("JSON.stringify(getRegions().flatMap(region => getAreas(region).flatMap(area => getBeaches(area.id))))"));
    assert.equal(browse.length, 57);
    assert.equal(new Set(browse.map(beach => beach.id)).size, 57);
    const wholeBeachBatch = loadJson("labs/catalogue/whole-beach-candidate-batch.json");
    const strongPinBatch = loadJson("labs/catalogue/strong-pin-candidate-batch.json");
    for (const {areaId, beachId, preferredName} of [...wholeBeachBatch.beaches, ...strongPinBatch.beaches]) {
        const area = JSON.parse(app.evaluate(`JSON.stringify(getBeaches(${JSON.stringify(areaId)}))`));
        assert.ok(area.some(beach => beach.id === beachId && beach.name === preferredName), preferredName);
    }
    const figueira = JSON.parse(app.evaluate('JSON.stringify(getBeaches("figueira-da-foz"))'));
    assert.equal(figueira.length, 4);
    assert.ok(figueira.some(beach => beach.id === "851ff906-a062-4eec-bf95-eedbcaaca52d"));
    const ericeira = JSON.parse(app.evaluate('JSON.stringify(getBeaches("ericeira"))'));
    assert.equal(ericeira.length, 6);
    const coxos = ericeira.find(beach => beach.name === "Praia dos Coxos");
    assert.ok(coxos);
    const nazare = wholeBeachBatch.beaches.find(beach => beach.areaId === "nazare").beachId;
    const saoJacinto = strongPinBatch.beaches.find(beach => beach.areaId === "aveiro").beachId;
    for (const id of [coxos.id, nazare, saoJacinto]) {
        app.evaluate(`appState.favorites.push(${JSON.stringify(id)}); saveFavorites(); loadFavorites()`);
        assert.ok(JSON.parse(app.stored.get(favoritesKey)).includes(id));
    }
    for (const old of legacy) assert.ok(browse.some(beach => beach.id === expected.get(old.id)), old.id);
    for (const {id, name, latitude, longitude} of browse) {
        await app.evaluate(`saveSelectedBeach(${JSON.stringify(id)}); displayBeach(${JSON.stringify(id)})`);
        assert.equal(app.nodes.get("selectedBeachName").textContent, name);
        const mapLink = new URL(app.nodes.get("viewOnMapLink").href);
        assert.equal(mapLink.searchParams.get("query"), `${latitude},${longitude}`);
        assert.equal(app.evaluate("currentDashboardData.beach.id"), id);
    }

    const preview = makeApp("?catalogue=preview");
    await preview.evaluate("initializeData()");
    preview.evaluate(`saveSelectedBeach(${JSON.stringify(expected.get(saved))})`);
    assert.equal(preview.stored.get("praiasDePortugalCataloguePreviewSelectedBeach"), expected.get(saved));
    assert.equal(preview.stored.has(selectionKey), false);

    const lab = makeApp("", {catalogue: "legacy"});
    await lab.evaluate("initializeData()");
    assert.deepEqual(lab.fetches, ["data/areas.json", "data/beaches.json"]);
    assert.equal(lab.evaluate("beaches.length"), 35);
}

checkCatalogue().then(() => console.log("Catalogue migration, browsing, favourites, Dashboard display, and preview compatibility passed."),
    error => { console.error(error); process.exitCode = 1; });
