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
const selectorUpdateStart = app.indexOf("function updateBeachSelectors(");
const beachSelection = app.slice(app.indexOf("async function selectBeach("), app.indexOf("\n}", selectorUpdateStart) + 2);
const startupOptionsStart = app.indexOf("function populateStartupBeachOptions()");
const startupOptions = app.slice(startupOptionsStart, app.indexOf("\n}", startupOptionsStart) + 2);

function makeApp(search, dataset = {}) {
    const stored = new Map();
    const nodes = new Map();
    const fetches = [];
    const makeNode = () => ({
        children: [],
        dataset: {},
        append(...children) { this.children.push(...children); },
        appendChild(child) { this.append(child); },
        replaceChildren(...children) { this.children = children; },
        get options() { return this.children; },
        remove(index) { this.children.splice(index, 1); },
        addEventListener(event, handler) { this[event] = handler; }
    });
    const context = vm.createContext({
        URLSearchParams, location: {search},
        window: {},
        translate: key => key,
        document: {
            documentElement: {dataset},
            head: makeNode(),
            createElement: makeNode,
            getElementById(id) {
                if (!nodes.has(id)) nodes.set(id, makeNode());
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
        appState: {currentPage: "beaches", selectedBeachId: null, favorites: [], settings: {startupBeach: "last"}},
        favoriteBeachSelect: {},
        startupBeachSelect: makeNode(),
        regionSelect: makeNode(),
        areaSelect: makeNode(),
        beachSelect: makeNode(),
        regionSpan: {}, municipalitySpan: {}, districtSpan: {}, latitudeSpan: {}, longitudeSpan: {},
        currentDashboardData: null,
        getDataStatus: () => ({}), getDatasetData: () => null,
        updateFavoriteButton: () => {}, updateDashboard: () => {}, publishApplicationEnvironment: () => {},
        startCelestialAutoUpdate: () => {},
        refreshWeatherDataset: async () => null, isWeatherResultActive: () => false,
        getCurrentMarineConditions: async () => null, refreshDashboardAirQuality: async () => {}
    });
    context.startupBeachSelect.append({value: "last", textContent: "Last selected beach"});
    vm.runInContext([read("src/js/data.js"), storageKeys, storageFunctions, read("src/js/display.js"),
        read("src/js/browse.js"), read("src/js/beachMap.js"), beachSelection, startupOptions].join("\n"), context);
    return {evaluate: expression => vm.runInContext(expression, context), stored, nodes, fetches};
}

async function checkCatalogue() {
    const legacy = loadJson("data/beaches.json");
    const app = makeApp("");
    const selectionKey = "praiasDePortugalSelectedBeach";
    const recentKey = "praiasDePortugalRecentBeaches";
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

    assert.ok(app.evaluate('findBeachesByName("  SAO  LOURENCO ").some(beach => beach.name === "Praia de São Lourenço")'));
    assert.equal(app.evaluate('findBeachesByName("COVA GALA")[0].name'), "Praia da Cova-Gala");
    assert.equal(app.evaluate('findBeachesByName("praia da baleia")[0].areaName'), "Ericeira");
    assert.equal(app.evaluate('findBeachesByName("ribeira ou dos pescadores")[0].name'), "Praia dos Pescadores");
    app.evaluate("initializeBeachSearch()");
    app.evaluate("renderRecentBeaches(loadRecentBeachIds())");
    assert.equal(app.nodes.get("recentBeaches").hidden, true);
    const searchInput = app.nodes.get("beachSearchInput");
    const searchResults = app.nodes.get("beachSearchResults");
    searchInput.value = "no matching beach name";
    searchInput.input();
    assert.equal(app.nodes.get("beachSearchEmpty").hidden, false);
    searchInput.value = "baleia";
    searchInput.input();
    assert.equal(app.nodes.get("beachSearchEmpty").hidden, true);
    const baleia = searchResults.children.map(item => item.children[0])
        .find(button => button.children[0] === "Praia do Sul");
    assert.equal(baleia.children[1].textContent, "Ericeira");
    baleia.click();
    const sulId = app.evaluate('findBeachesByName("praia da baleia")[0].id');
    assert.equal(app.stored.get(selectionKey), sulId);
    assert.equal(app.evaluate("beachSelect.value"), sulId);
    assert.equal(app.evaluate("currentDashboardData.beach.id"), sulId);
    assert.equal(app.evaluate("appState.currentPage"), "beaches");
    assert.equal(searchInput.value, "");
    assert.equal(searchResults.hidden, true);
    assert.equal(searchResults.children.length, 0);
    assert.deepEqual(JSON.parse(app.stored.get(recentKey)), [sulId]);
    assert.equal(app.nodes.get("recentBeaches").hidden, false);

    const otherIds = [...expected.values()].filter(id => id !== sulId).slice(0, 5);
    for (const id of otherIds) {
        await app.evaluate(`selectBeach(${JSON.stringify(id)}, {fromBrowse: true})`);
    }
    assert.deepEqual(JSON.parse(app.stored.get(recentKey)), [...otherIds].reverse());
    await app.evaluate(`selectBeach(${JSON.stringify(otherIds[0])}, {fromFavorite: true})`);
    assert.deepEqual(JSON.parse(app.stored.get(recentKey)), [otherIds[0], ...otherIds.slice(1).reverse()]);
    searchInput.value = "baleia";
    searchInput.input();
    app.nodes.get("recentBeachResults").children[1].children[0].click();
    assert.equal(app.evaluate("currentDashboardData.beach.id"), otherIds[4]);
    assert.equal(app.evaluate("appState.currentPage"), "beaches");
    assert.deepEqual(JSON.parse(app.stored.get(recentKey)),
        [otherIds[4], otherIds[0], ...otherIds.slice(1, 4).reverse()]);
    assert.equal(searchInput.value, "baleia");

    const reloaded = makeApp("");
    reloaded.stored.set(recentKey, app.stored.get(recentKey));
    await reloaded.evaluate("initializeData()");
    reloaded.evaluate("renderRecentBeaches(loadRecentBeachIds())");
    assert.equal(reloaded.nodes.get("recentBeachResults").children.length, 5);
    assert.equal(reloaded.nodes.get("recentBeachResults").children[0].children[0].children[0],
        reloaded.evaluate(`findBeach(${JSON.stringify(otherIds[4])}).name`));
    reloaded.stored.set(recentKey, JSON.stringify(["invalid", sulId, null, sulId]));
    assert.equal(reloaded.evaluate("JSON.stringify(loadRecentBeachIds())"), JSON.stringify([sulId]));
    reloaded.stored.set(recentKey, "invalid JSON");
    assert.equal(reloaded.evaluate("loadRecentBeachIds().length"), 0);

    reloaded.stored.set(recentKey, JSON.stringify([sulId, otherIds[0], otherIds[2]]));
    reloaded.evaluate(`appState.favorites = ${JSON.stringify([otherIds[1], otherIds[0], otherIds[1]])};
        appState.settings.startupBeach = ${JSON.stringify(otherIds[3])};
        populateStartupBeachOptions()`);
    const startupChoices = JSON.parse(reloaded.evaluate("JSON.stringify(startupBeachSelect.options)"));
    assert.deepEqual(startupChoices.map(option => option.value),
        ["last", otherIds[1], otherIds[0], sulId, otherIds[2], otherIds[3]]);
    for (const [index, option] of startupChoices.entries()) {
        assert.equal(option.textContent.startsWith("♥ "), index === 1 || index === 2);
    }
    assert.equal(reloaded.evaluate("startupBeachSelect.value"), otherIds[3]);
    await reloaded.evaluate(`selectBeach(${JSON.stringify(otherIds[4])}, {fromBrowse: true})`);
    assert.equal(reloaded.evaluate("startupBeachSelect.options[3].value"), otherIds[4]);
    assert.equal(reloaded.evaluate("startupBeachSelect.value"), otherIds[3]);

    const mapApp = makeApp("");
    await mapApp.evaluate("initializeData()");
    await mapApp.evaluate("showBeachMap()");
    assert.equal(mapApp.evaluate("document.head.children.length"), 0);
    mapApp.evaluate(`
        const pins = [];
        const mapView = {
            fitBounds(points) { this.bounds = points; },
            invalidateSize() { this.invalidations = (this.invalidations ?? 0) + 1; },
            closePopup() { this.closedPopup = true; }
        };
        const tileLayer = {
            handlers: {},
            on(event, handler) { this.handlers[event] = handler; },
            addTo() {}
        };
        window.L = {
            map(container, options) { mapView.options = options; return mapView; },
            divIcon: options => options,
            marker(point, options) {
                return {
                    bindPopup(content) { pins.push({point, options, content}); return this; },
                    addTo() {}
                };
            },
            tileLayer: () => tileLayer
        };
        document.getElementById("beachesPage").hidden = false;
        document.getElementById("beachMapFinder").open = true;
        const openingMap = showBeachMap();
        document.head.children.forEach(asset => asset.onload());
    `);
    await mapApp.evaluate("openingMap");
    assert.equal(mapApp.evaluate("pins.length"), 173);
    assert.equal(mapApp.evaluate("mapView.bounds.length"), 173);
    assert.equal(mapApp.evaluate("mapView.options.scrollWheelZoom"), true);
    const popup = mapApp.evaluate(`pins[beaches.findIndex(beach => beach.id === ${JSON.stringify(sulId)})].content()`);
    assert.equal(popup.children[0].textContent, "Praia do Sul");
    assert.equal(popup.children[1].textContent, "Ericeira");
    assert.equal(mapApp.stored.size, 0);
    popup.children[2].click();
    assert.equal(mapApp.evaluate("currentDashboardData.beach.id"), sulId);
    assert.equal(mapApp.evaluate("appState.currentPage"), "beaches");
    assert.equal(mapApp.evaluate("regionSelect.value"), "Lisboa");
    assert.equal(mapApp.evaluate("areaSelect.value"), "ericeira");
    assert.equal(mapApp.evaluate("beachSelect.value"), sulId);
    assert.equal(mapApp.evaluate("mapView.closedPopup"), true);
    assert.deepEqual(JSON.parse(mapApp.stored.get(recentKey)), [sulId]);
    await mapApp.evaluate("showBeachMap()");
    assert.equal(mapApp.evaluate("mapView.invalidations"), 1);
    assert.equal(mapApp.evaluate("pins.length"), 173);
    assert.equal(mapApp.evaluate("document.head.children.length"), 2);
    mapApp.evaluate("tileLayer.handlers.loading(); tileLayer.handlers.tileerror(); tileLayer.handlers.load()");
    assert.equal(mapApp.nodes.get("beachMapTileError").hidden, false);

    searchInput.value = "";
    searchInput.input();
    assert.equal(searchResults.hidden, true);
    assert.equal(app.nodes.get("beachSearchEmpty").hidden, true);

    assert.deepEqual(JSON.parse(app.evaluate("JSON.stringify(getRegions())")),
        ["Norte", "Centro", "Oeste", "Lisboa", "Setúbal", "Alentejo", "Algarve"]);
    assert.deepEqual(JSON.parse(app.evaluate(`(() => {
        areas.push({region: "New region"});
        beaches.push({region: "New region", latitude: 42});
        const regions = getRegions();
        beaches.pop();
        areas.pop();
        return JSON.stringify(regions);
    })()`)), ["New region", "Norte", "Centro", "Oeste", "Lisboa", "Setúbal", "Alentejo", "Algarve"]);

    assert.deepEqual(JSON.parse(app.evaluate('JSON.stringify(getAreas("Lisboa").map(area => area.id))')),
        ["ericeira", "sintra", "cascais", "oeiras"]);
    assert.deepEqual(JSON.parse(app.evaluate('JSON.stringify(getBeaches("oeiras").map(beach => beach.name))')), [
        "Praia da Torre", "Praia da Laje", "Praia de Santo Amaro de Oeiras", "Praia das Fontainhas",
        "Praia de Paço de Arcos", "Praia Velha", "Praia da Giribita", "Praia de Caxias",
        "Praia de São Bruno", "Praia da Cruz Quebrada", "Praia do Dafundo", "Praia de Algés"
    ]);
    assert.deepEqual(JSON.parse(app.evaluate('JSON.stringify(getAreas("Algarve").map(area => area.id))')),
        ["aljezur", "vila-do-bispo", "portimao", "lagoa", "silves", "albufeira", "quarteira",
            "olhao", "castro-marim", "vila-real-de-santo-antonio"]);
    assert.deepEqual(JSON.parse(app.evaluate('JSON.stringify(getBeaches("aljezur").map(beach => beach.name))')), [
        "Praia de Odeceixe-Mar", "Praia de Vale dos Homens", "Praia de Monte Clérigo",
        "Praia da Arrifana", "Praia da Bordeira"
    ]);
    assert.deepEqual(JSON.parse(app.evaluate('JSON.stringify(getBeaches("vila-do-bispo").map(beach => beach.name))')), [
        "Praia da Cordoama", "Praia do Beliche", "Praia do Tonel", "Praia da Mareta",
        "Praia do Martinhal", "Praia do Barranco", "Praia da Ingrina", "Praia do Zavial"
    ]);
    assert.deepEqual(JSON.parse(app.evaluate('JSON.stringify(getBeaches("cascais").map(beach => beach.name))')), [
        "Praia do Abano", "Praia Grande do Guincho", "Praia da Cresmina", "Praia de Santa Marta",
        "Praia da Ribeira de Cascais", "Praia da Rainha", "Praia da Conceição", "Praia da Duquesa",
        "Praia das Moitas", "Praia do Tamariz", "Praia da Poça", "Praia da Azarujinha",
        "Praia de São Pedro do Estoril", "Praia da Bafureira", "Praia das Avencas",
        "Praia da Parede", "Praia de Carcavelos"
    ]);
    assert.equal(app.evaluate(`getRegions().every(region => getAreas(region).every(area => {
        const group = getBeaches(area.id);
        return group.every((beach, j) => {
            if (j === 0) return true;
            const previous = group[j - 1];
            if (beach.coastDirection === "east") {
                return previous.coastDirection !== "east" || previous.longitude <= beach.longitude;
            }
            return previous.coastDirection !== "east" && previous.latitude >= beach.latitude;
        });
    }))`), true);
    assert.deepEqual(JSON.parse(app.evaluate(`(() => {
        const added = [
            {id:"tavira-test", region:"Algarve", name:"Tavira", coastDirection:"east", beaches:["tavira-test"]},
            {id:"sagres-test", region:"Algarve", name:"Sagres", coastDirection:"east", beaches:["sagres-test"]}
        ];
        areas.push(...added);
        beaches.push({id:"tavira-test", longitude:-7.65}, {id:"sagres-test", longitude:-8.92});
        const order = getAreas("Algarve").map(area => area.id)
            .filter(id => ["sagres-test", "quarteira", "olhao", "tavira-test"].includes(id));
        areas.splice(-2);
        beaches.splice(-2);
        return JSON.stringify(order);
    })()`)), ["sagres-test", "quarteira", "olhao", "tavira-test"]);

    const browse = JSON.parse(app.evaluate("JSON.stringify(getRegions().flatMap(region => getAreas(region).flatMap(area => getBeaches(area.id))))"));
    assert.equal(browse.length, 173);
    assert.equal(new Set(browse.map(beach => beach.id)).size, 173);
    const wholeBeachBatch = loadJson("labs/catalogue/whole-beach-candidate-batch.json");
    const strongPinBatch = loadJson("labs/catalogue/strong-pin-candidate-batch.json");
    const reviewedPinBatch = loadJson("labs/catalogue/reviewed-provisional-pin-batch.json");
    for (const {areaId, beachId, preferredName, representativePoint} of
        [...wholeBeachBatch.beaches, ...strongPinBatch.beaches, ...reviewedPinBatch.beaches]) {
        const area = JSON.parse(app.evaluate(`JSON.stringify(getBeaches(${JSON.stringify(areaId)}))`));
        const beach = area.find(beach => beach.id === beachId);
        assert.ok(beach, preferredName);
        assert.equal(beach.name, preferredName);
        assert.equal(beach.latitude, representativePoint.latitude);
        assert.equal(beach.longitude, representativePoint.longitude);
    }
    const figueira = JSON.parse(app.evaluate('JSON.stringify(getBeaches("figueira-da-foz"))'));
    assert.equal(figueira.length, 6);
    assert.ok(figueira.some(beach => beach.id === "851ff906-a062-4eec-bf95-eedbcaaca52d"));
    const ericeira = JSON.parse(app.evaluate('JSON.stringify(getBeaches("ericeira"))'));
    assert.equal(ericeira.length, 6);
    const coxos = ericeira.find(beach => beach.name === "Praia dos Coxos");
    assert.ok(coxos);
    const nazare = wholeBeachBatch.beaches.find(beach => beach.areaId === "nazare").beachId;
    const saoJacinto = strongPinBatch.beaches.find(beach => beach.areaId === "aveiro").beachId;
    for (const id of [coxos.id, nazare, saoJacinto, reviewedPinBatch.beaches[0].beachId]) {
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
    await preview.evaluate(`selectBeach(${JSON.stringify(sulId)}, {fromBrowse: true})`);
    assert.equal(preview.stored.get("praiasDePortugalCataloguePreviewRecentBeaches"), JSON.stringify([sulId]));
    assert.equal(preview.stored.has(recentKey), false);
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
