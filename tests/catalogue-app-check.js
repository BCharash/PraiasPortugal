// Exercise the production catalogue, saved-choice migration and beach display.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {gzipSync} = require("node:zlib");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8").replace(/^﻿/, "");
const loadJson = file => JSON.parse(read(file));
const carcavelosPoints = loadJson("labs/catalogue/protected-representative-points.json").byBeachId;
const app = read("src/js/app.js");
const storageKeys = app.slice(app.indexOf("const SETTINGS_STORAGE_KEY"), app.indexOf("// LANGUAGE SYSTEM"));
const storageFunctions = app.slice(app.indexOf("function loadSettings()"), app.indexOf("\n}", app.indexOf("function migrateSavedBeachIds()")) + 2);
const selectorUpdateStart = app.indexOf("function updateBeachSelectors(");
const beachSelection = app.slice(app.indexOf("async function selectBeach("), app.indexOf("\n}", selectorUpdateStart) + 2);
const startupOptionsStart = app.indexOf("function populateStartupBeachOptions()");
const startupOptions = app.slice(startupOptionsStart, app.indexOf("\n}", startupOptionsStart) + 2);
const restoreStart = app.indexOf("async function restoreSavedBeach()");
const restoreSelection = app.slice(restoreStart, app.indexOf("\n}", restoreStart) + 2);

async function checkGpsMarineGate() {
    const app = makeApp("");
    app.evaluate('let gpsMarineRequests = 0; getCurrentMarineConditions = async () => { ++gpsMarineRequests; return null; }');
    await app.evaluate(`dashboardGpsLocation = {id:"gps:test", isGps:true, name:"GPS town",
        latitude:40, longitude:-7, marineEligible:false}; displayBeach("gps:test")`);
    assert.equal(app.evaluate('currentDashboardData.marineScope'), 'unverified');
    assert.equal(app.nodes.get('dashboardSeaSection').hidden, true);
    assert.equal(app.evaluate('gpsMarineRequests'), 0, 'inland GPS must not request marine data');
    await app.evaluate('dashboardGpsLocation.marineEligible = true; displayBeach("gps:test")');
    assert.equal(app.evaluate('currentDashboardData.marineScope'), 'offshore-reference');
    assert.equal(app.nodes.get('dashboardSeaSection').hidden, false);
    assert.equal(app.evaluate('gpsMarineRequests'), 1, 'coastal GPS requests marine data');
}

function makeApp(search, dataset = {}, unavailable = [], marineFetch) {
    const stored = new Map();
    const nodes = new Map();
    const fetches = [];
    const makeNode = () => ({
        children: [],
        dataset: {},
        attributes: {},
        setAttribute(name, value) { this.attributes[name] = value; },
        getAttribute(name) { return this.attributes[name] ?? null; },
        append(...children) { this.children.push(...children); },
        appendChild(child) { this.append(child); },
        insertBefore(child, reference) {
            if (reference) this.children.splice(this.children.indexOf(reference), 0, child);
            else this.appendChild(child);
        },
        replaceChildren(...children) { this.children = children; },
        value: "",
        get options() { return this.children; },
        remove(index) { this.children.splice(index, 1); },
        scrollIntoView() {},
        showModal() { this.open = true; },
        close() { this.open = false; },
        addEventListener(event, handler) { this[event] = handler; }
    });
    const scopeControl = makeNode();
    scopeControl.elements = ["", "mainland", "mainland-inland", "azores", "madeira"].map(value => ({value, checked: value === ""}));
    nodes.set("beachCatalogueScopeControl", scopeControl);
    const context = vm.createContext({
        URL, URLSearchParams, AbortController, AbortSignal, setTimeout, clearTimeout, location: {search},
        window: {},
        navigator: {},
        translate: key => key,
        document: {
            documentElement: {dataset},
            head: makeNode(),
            createElement(tag) {
                const node = makeNode();
                if (tag === "fieldset") Object.defineProperty(node, "id", {
                    get() { return this.attributes.id; },
                    set(id) { this.attributes.id = id; nodes.set(id, this); }
                });
                return node;
            },
            getElementById(id) {
                if (!nodes.has(id)) nodes.set(id, makeNode());
                return nodes.get(id);
            }
        },
        fetch: async (file, options) => {
            fetches.push(file);
            if (marineFetch && file.startsWith("https://marine-api.open-meteo.com/")) return marineFetch(file, options);
            if (unavailable.includes(file)) return {ok: false};
            if (file.startsWith("https://routing.openstreetmap.de/")) {
                const coordinates = new URL(file).pathname.split("/").at(-1).split(";").map(pair => {
                    const [longitude, latitude] = pair.split(",").map(Number);
                    return {longitude, latitude};
                });
                const [origin, ...destinations] = coordinates;
                const distances = destinations.map(point => context.straightLineDistanceKm(origin, point) * 1000);
                return {ok: true, json: async () => ({
                    code: "Ok", distances: [distances], durations: [distances.map(metres => metres * 0.06)],
                    sources: [{distance: 0}], destinations: destinations.map(() => ({distance: 0}))
                })};
            }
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
    vm.runInContext([read("src/js/data.js"), read("src/js/dashboardLocation.js"), storageKeys, storageFunctions, read("src/js/display.js"),
        read("src/js/browse.js"), read("src/js/beachFilters.js"), read("src/js/beachProfiles.js"),
        read("src/js/beachMap.js"), read("src/js/interfaceTranslations.js"), read("src/js/nearby.js"),
        read("src/js/weatherTime.js"), "const weatherTime = window.weatherTime;", read("src/js/tideService.js"),
        read("src/js/environmentContext.js"), "const environmentContext = window.environmentContext;",
        read("src/js/beachEvidence.js"), read("src/js/beachWaterQuality.js"), read("src/js/beachVisitorListings.js"), read("src/js/alerts.js"),
        beachSelection, startupOptions, restoreSelection].join("\n"), context);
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
    assert.deepEqual(app.fetches, [
        "data/mainland-beach-attributes.json", "data/mainland-beach-visitor-details.json",
        "data/mainland-mapped-food-listings.json", "data/mainland-surf-school-listings.json", "data/mainland-catalogue.json"
    ]);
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

    const otherIds = [...expected.values()].filter(id => id !== sulId).slice(0, 6);
    for (const id of otherIds) {
        await app.evaluate(`selectBeach(${JSON.stringify(id)}, {fromBrowse: true})`);
    }
    assert.deepEqual(JSON.parse(app.stored.get(recentKey)), [...otherIds].reverse());
    await app.evaluate(`selectBeach(${JSON.stringify(otherIds[0])}, {fromFavorite: true})`);
    assert.deepEqual(JSON.parse(app.stored.get(recentKey)), [otherIds[0], ...otherIds.slice(1).reverse()]);
    searchInput.value = "baleia";
    searchInput.input();
    app.nodes.get("recentBeachResults").children[1].children[0].click();
    assert.equal(app.evaluate("currentDashboardData.beach.id"), otherIds[5]);
    assert.equal(app.evaluate("appState.currentPage"), "beaches");
    assert.deepEqual(JSON.parse(app.stored.get(recentKey)),
        [otherIds[5], otherIds[0], ...otherIds.slice(1, 5).reverse()]);
    assert.equal(searchInput.value, "baleia");

    const reloaded = makeApp("");
    reloaded.stored.set(recentKey, app.stored.get(recentKey));
    await reloaded.evaluate("initializeData()");
    reloaded.evaluate("initializeRecentBeaches()");
    assert.equal(reloaded.nodes.get("recentBeachResults").children.length, 6);
    assert.equal(reloaded.nodes.get("recentBeachResults").children[0].children[0].children[0],
        reloaded.evaluate(`findBeach(${JSON.stringify(otherIds[5])}).name`));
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
        ["last", "lastBeach", otherIds[1], otherIds[0], sulId, otherIds[2], otherIds[3]]);
    for (const [index, option] of startupChoices.entries()) {
        assert.equal(option.textContent.startsWith("♥ "), index === 2 || index === 3);
    }
    assert.equal(reloaded.evaluate("startupBeachSelect.value"), otherIds[3]);
    await reloaded.evaluate(`selectBeach(${JSON.stringify(otherIds[4])}, {fromBrowse: true})`);
    assert.equal(reloaded.evaluate("startupBeachSelect.options[4].value"), otherIds[4]);
    assert.equal(reloaded.evaluate("startupBeachSelect.value"), otherIds[3]);
    const firstRecent = reloaded.nodes.get("recentBeachResults").children[0];
    assert.equal(firstRecent.children[1].textContent, "×");
    firstRecent.children[1].click();
    assert.equal(JSON.parse(reloaded.stored.get(recentKey)).includes(otherIds[4]), false);
    assert.equal(reloaded.evaluate("appState.selectedBeachId"), otherIds[4]);
    assert.equal(reloaded.evaluate("startupBeachSelect.options[4].value"), sulId);
    reloaded.nodes.get("clearRecentBeaches").click();
    assert.deepEqual(JSON.parse(reloaded.stored.get(recentKey)), []);
    assert.equal(reloaded.nodes.get("recentBeaches").hidden, true);
    assert.deepEqual(JSON.parse(reloaded.evaluate("JSON.stringify(startupBeachSelect.options.map(option => option.value))")),
        ["last", "lastBeach", otherIds[1], otherIds[0], otherIds[3]]);

    const mapApp = makeApp("");
    await mapApp.evaluate("initializeData()");
    mapApp.evaluate("renderBeachAttributes(null)");
    assert.equal(mapApp.nodes.get("beachAttributes").hidden, true);
    mapApp.evaluate("initializeNearbyFinder()");
    assert.equal(mapApp.nodes.get("nearbyUseBeach").disabled, true);
    await mapApp.evaluate("showBeachMap()");
    assert.equal(mapApp.evaluate("document.head.children.length"), 0);
    mapApp.evaluate(`
        const pins = [];
        const mapView = {
            handlers: {},
            layers: new Set(),
            on(event, handler) { this.handlers[event] = handler; },
            hasLayer(marker) { return this.layers.has(marker); },
            removeLayer(marker) { this.layers.delete(marker); },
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
                    addTo(map) { map.layers.add(this); }
                };
            },
            tileLayer(url, options) { tileLayer.options = options; return tileLayer; }
        };
        document.getElementById("beachesPage").hidden = false;
        document.getElementById("beachMapFinder").open = true;
        const openingMap = showBeachMap();
        document.head.children.forEach(asset => asset.onload());
    `);
    await mapApp.evaluate("openingMap");
    assert.equal(mapApp.evaluate("pins.length"), 173);
    assert.equal(mapApp.evaluate("mapView.bounds.length"), 173);
    assert.equal(mapApp.evaluate("mapView.layers.size"), 173);
    assert.equal(mapApp.evaluate("mapView.options.scrollWheelZoom"), true);
    assert.equal(mapApp.evaluate("tileLayer.options.updateWhenIdle"), true);
    assert.equal(mapApp.evaluate("tileLayer.options.updateWhenZooming"), false);
    const popup = mapApp.evaluate(`pins[beaches.findIndex(beach => beach.id === ${JSON.stringify(sulId)})].content()`);
    assert.equal(popup.children[0].textContent, "Praia do Sul");
    assert.equal(popup.children[1].textContent, "Ericeira");
    assert.equal(mapApp.stored.size, 0);
    popup.children[2].click();
    assert.equal(mapApp.nodes.get("beachAttributes").hidden, false);
    assert.equal(mapApp.nodes.get("beachAttributeBlueFlag").textContent, "beachAttributeAwarded");
    assert.equal(mapApp.nodes.get("beachAttributeParking").textContent, "beachAttributeYes · beachAttributeReported 2024");
    assert.equal(mapApp.nodes.get("beachAttributeAccessibleParkingRow").hidden, true);
    assert.equal(mapApp.nodes.get("nearbyUseBeach").disabled, false);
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

    assert.ok(Math.abs(mapApp.evaluate(`straightLineDistanceKm(
        {latitude:0, longitude:0}, {latitude:0, longitude:1})`) - 111.195) < 0.001);
    mapApp.evaluate(`
        const locationRequests = [];
        navigator.geolocation = {
            getCurrentPosition(success, error, options) { locationRequests.push({success, error, options}); }
        };
        document.getElementById("nearbyRadius").valueAsNumber = 25;
    `);
    const savedBeforeNearby = [...mapApp.stored];
    mapApp.nodes.get("nearbyUseBeach").click();
    assert.equal(mapApp.nodes.get("nearbyUseBeach").attributes["aria-pressed"], "true");
    const nearbyList = mapApp.nodes.get("nearbyResults");
    assert.equal(nearbyList.hidden, true);
    assert.equal(mapApp.fetches.some(url => url.includes("/table/v1/driving/")), false);
    await mapApp.nodes.get("nearbySearch").click();
    assert.equal(nearbyList.children[0].children[0].children[1].textContent, "0\u00a0min · 0\u00a0km · Ericeira");
    const nearbyMapLink = nearbyList.children[0].children[1];
    assert.equal(nearbyMapLink.textContent, "nearbyOpenInMaps");
    assert.equal(nearbyMapLink.target, "_blank");
    assert.equal(new URL(nearbyMapLink.href).searchParams.get("query"),
        mapApp.evaluate('`${nearbyOrigin.latitude},${nearbyOrigin.longitude}`'));
    const routingCredits = mapApp.nodes.get("beachAttributeSourceLinks");
    const routingCreditUrl = "https://routing.openstreetmap.de/about.html";
    assert.ok(routingCredits.children.some(item => item.children[0].href === routingCreditUrl));
    assert.ok(mapApp.evaluate(`(() => {
        const matches = findNearbyBeaches(nearbyRoutes.routes, "time", 25);
        return matches.length > 1 && matches.every(({time}, i) =>
            time <= 25 && (i === 0 || time >= matches[i - 1].time));
    })()`));
    const radiusInput = mapApp.nodes.get("nearbyRadius");
    radiusInput.valueAsNumber = NaN;
    radiusInput.input();
    assert.equal(mapApp.nodes.get("nearbyResultStatus").textContent, "nearbyInvalidLimit");
    assert.ok(routingCredits.children.every(item => item.children[0].href !== routingCreditUrl));
    radiusInput.valueAsNumber = 25;
    radiusInput.input();
    mapApp.nodes.get("nearbyUseLocation").click();
    assert.equal(mapApp.nodes.get("nearbyOriginStatus").textContent, "nearbyLocating");
    assert.equal(mapApp.nodes.get("nearbyUseBeach").attributes["aria-pressed"], "false");
    assert.equal(nearbyList.hidden, true);
    assert.equal(nearbyList.children.length, 0);
    assert.equal(mapApp.evaluate("locationRequests[0].options.maximumAge"), 0);
    assert.equal(mapApp.evaluate("locationRequests[0].options.enableHighAccuracy"), true);
    radiusInput.input();
    assert.equal(nearbyList.hidden, true);
    mapApp.evaluate("locationRequests[0].error({code: 1})");
    assert.equal(mapApp.nodes.get("nearbyOriginStatus").textContent, "nearbyLocationDenied");
    assert.equal(nearbyList.hidden, true);
    mapApp.nodes.get("nearbyUseLocation").click();
    mapApp.evaluate("locationRequests[1].error({code: 3})");
    assert.equal(mapApp.nodes.get("nearbyOriginStatus").textContent, "nearbyLocationTimedOut");
    assert.equal(nearbyList.hidden, true);
    mapApp.nodes.get("nearbyUseLocation").click();
    mapApp.nodes.get("nearbyPickPoint").click();
    mapApp.evaluate("mapView.handlers.click({latlng:{lat:39, lng:-15}})");
    assert.equal(mapApp.nodes.get("nearbyPickPoint").attributes["aria-pressed"], "true");
    await mapApp.nodes.get("nearbySearch").click();
    assert.equal(mapApp.nodes.get("nearbyResultStatus").textContent, "nearbyNoResults");
    assert.equal(mapApp.nodes.get("beachMapPointPicker").hidden, true);
    assert.equal(mapApp.nodes.get("beachMapFinder").open, false);
    assert.equal(mapApp.nodes.get("nearbyOriginSource").textContent, "nearbyMapLocation");
    assert.equal(mapApp.nodes.get("nearbyCoordinatePair").textContent, "39.00000, -15.00000");
    mapApp.evaluate("locationRequests[2].success({coords:{latitude:0, longitude:0}})");
    assert.equal(mapApp.nodes.get("nearbyPickPoint").attributes["aria-pressed"], "true");
    assert.equal(mapApp.evaluate("nearbyOrigin.longitude"), -15);
    mapApp.nodes.get("nearbyUseLocation").click();
    mapApp.evaluate(`locationRequests[3].success({
        coords: {...beaches.find(beach => beach.name === "Praia de Odeceixe-Mar"), accuracy: 47}
    })`);
    assert.equal(mapApp.nodes.get("nearbyUseLocation").attributes["aria-pressed"], "true");
    assert.equal(mapApp.nodes.get("nearbyPickPoint").attributes["aria-pressed"], "false");
    await mapApp.nodes.get("nearbySearch").click();
    assert.equal(nearbyList.children[0].children[0].children[0], "Praia de Odeceixe-Mar");
    assert.equal(mapApp.nodes.get("nearbyOriginSource").textContent, "nearbyDeviceLocation");
    assert.match(mapApp.nodes.get("nearbyCoordinatePair").textContent, /^37\.\d{5}, -8\.\d{5}$/);
    assert.deepEqual([...mapApp.stored], savedBeforeNearby);
    const secondNearbyId = mapApp.evaluate('findNearbyBeaches(nearbyRoutes.routes, "time", 25)[1].beach.id');
    nearbyList.children[1].children[0].click();
    assert.equal(mapApp.evaluate("beachSelect.value"), secondNearbyId);
    assert.equal(mapApp.evaluate("appState.currentPage"), "beaches");
    assert.equal(nearbyList.children[0].children[0].children[0], "Praia de Odeceixe-Mar");

    assert.equal(mapApp.evaluate('matchesBeachCondition(false, "exclude")'), true);
    assert.equal(mapApp.evaluate('matchesBeachCondition(undefined, "exclude")'), true);
    assert.equal(mapApp.evaluate('matchesBeachCondition(undefined, "include")'), true);
    assert.equal(mapApp.evaluate('matchesBeachCondition(undefined, "indifferent")'), true);
    mapApp.evaluate(`
        document.getElementById("beachSearchInput").value = "odeceixe";
        initializeBeachSearch();
        initializeBeachProfiles(initializeBeachAttributeFilters());
    `);
    const filterCount = mapApp.nodes.get("beachFilterCount");
    const filterRadios = id => mapApp.nodes.get(id).children[1].children.map(label => label.children[0]);
    function chooseFilter(id, mode) {
        const radios = filterRadios(id);
        const selected = radios.find(radio => radio.value === mode);
        for (const radio of radios) radio.checked = radio === selected;
        selected.change();
    }
    assert.deepEqual(filterRadios("beachFilterToilets").map(radio => [radio.type, radio.value, radio.checked]),
        [["radio", "include", false], ["radio", "indifferent", true], ["radio", "exclude", false]]);
    assert.equal(filterCount.textContent, "beachFilterMatching (173/173)");
    const groups = mapApp.nodes.get("beachFilterGroups").children;
    const renderedIds = groups.flatMap(group => group.children[1].children.map(field => field.id));
    assert.equal(groups.length, 7);
    assert.ok(groups.every(group => !group.open));
    groups[0].open = true;
    assert.ok(groups.slice(1).every(group => !group.open));
    assert.equal(renderedIds.length, 26);
    assert.equal(mapApp.evaluate("BEACH_FILTER_BY_ID.size"), 43);
    assert.deepEqual(groups.slice(0, 3).map(group => group.children[0].dataset.i18n),
        ["beachFilterBathingSeason", "beachFilterAwards", "beachFilterWaterQuality"]);
    assert.deepEqual(JSON.parse(mapApp.evaluate("JSON.stringify(BEACH_FILTER_GROUPS.beachFilterAwards.map(item => item.field))")),
        ["blueFlag", "goldQuality", "zeroPollution", "accessibleBeachAward"]);
    assert.deepEqual(renderedIds.slice(3, 8), ["beachFilterTransitional", "beachFilterQualityExcellent",
        "beachFilterQualityGood", "beachFilterQualitySufficient", "beachFilterQualityPoor"]);
    assert.equal(mapApp.evaluate('BEACH_FILTER_BY_ID.has("beachResolved-localWeir")'), false);
    assert.deepEqual(renderedIds, JSON.parse(mapApp.evaluate(
        "JSON.stringify(BEACH_FILTER_CONDITIONS.filter(item => !item.nationalOnly).map(item => item.id))"
    )));
    chooseFilter("beachFilterNaturism", "include");
    assert.match(filterCount.textContent, /7 beachFilterConfirmed.*166 beachFilterUncertain/);
    mapApp.nodes.get("resetBeachFilters").click();
    chooseFilter("beachFilterYearRoundRestaurant", "include");
    assert.match(filterCount.textContent, /173\/173.*18 beachFilterConfirmed.*155 beachFilterUncertain/);
    const strict = mapApp.nodes.get("confirmedOnlyTop");
    strict.checked = true;
    strict.change();
    assert.equal(mapApp.nodes.get("confirmedOnlyBottom").checked, true);
    assert.equal(mapApp.evaluate("mapView.layers.size"), 18);
    chooseFilter("beachFilterYearRoundRestaurant", "exclude");
    assert.equal(mapApp.evaluate("mapView.layers.size"), 0);
    mapApp.nodes.get("resetBeachFiltersTop").click();
    assert.equal(mapApp.nodes.get("includeUnknownBottom").checked, true);
    chooseFilter("beachFilterYearRoundRestaurant", "exclude");
    assert.equal(mapApp.evaluate("mapView.layers.size"), 155);
    mapApp.nodes.get("resetBeachFilters").click();
    chooseFilter("beachFilterQualityExcellent", "include");
    chooseFilter("beachFilterQualityGood", "include");
    assert.equal(mapApp.evaluate('matchesBeachAttributeFilters({attributes:{annualWaterQuality:"excellent"}})'), true);
    assert.equal(mapApp.evaluate('matchesBeachAttributeFilters({attributes:{annualWaterQuality:"good"}})'), true);
    assert.equal(mapApp.evaluate('matchesBeachAttributeFilters({attributes:{annualWaterQuality:"poor"}})'), false);
    assert.equal(mapApp.evaluate("matchesBeachAttributeFilters({})"), true);
    mapApp.nodes.get("resetBeachFilters").click();
    chooseFilter("beachFilterNaturism", "exclude");
    assert.match(filterCount.textContent, /166\/173.*7 beachFilterRemoved/);
    assert.equal(mapApp.evaluate('matchesBeachAttributeFilters(findBeach("a398497a-e831-8e5b-8c1a-00e870c931ed"))'), false);
    mapApp.nodes.get("resetBeachFilters").click();
    assert.equal(mapApp.nodes.get("beachFilterAwardYear").textContent, " (2026)");
    chooseFilter("beachFilterBlueFlag", "include");
    assert.equal(filterCount.textContent,
        "beachFilterMatching (152/173) · 114 beachFilterConfirmed · 38 beachFilterUncertain · 21 beachFilterRemoved");
    assert.equal(mapApp.evaluate("mapView.layers.size"), 152);
    assert.equal(mapApp.nodes.get("beachSearchResults").hidden, false);
    assert.equal(nearbyList.hidden, false);
    chooseFilter("beachFilterBlueFlag", "exclude");
    assert.equal(filterCount.textContent,
        "beachFilterMatching (59/173) · 21 beachFilterConfirmed · 38 beachFilterUncertain · 114 beachFilterRemoved");
    assert.equal(mapApp.evaluate("mapView.layers.size"), 59);
    mapApp.nodes.get("beachSearchInput").input();
    const filteredNameResults = mapApp.nodes.get("beachSearchResults");
    assert.equal(filteredNameResults.hidden, false);
    const nameResultContent = filteredNameResults.children[0].children[0].children;
    assert.equal(nameResultContent[0], "Praia de Odeceixe-Mar");
    assert.equal(nameResultContent.length, 2);
    assert.ok(nearbyList.children.every(item =>
        item.children[2]?.textContent.includes("beachAttributeBlueFlag") ||
        mapApp.evaluate(`beaches.some(beach => beach.name === ${JSON.stringify(item.children[0].children[0])} && beach.attributes?.blueFlag === false)`)));
    assert.equal(mapApp.evaluate("beachSelect.value"), secondNearbyId);
    assert.equal(mapApp.nodes.get("beachFiltersActive").hidden, false);
    chooseFilter("beachFilterBlueFlag", "indifferent");
    chooseFilter("beachFilterTransitional", "exclude");
    assert.equal(filterCount.textContent,
        "beachFilterMatching (164/173) · 151 beachFilterConfirmed · 13 beachFilterUncertain · 9 beachFilterRemoved");
    assert.equal(mapApp.evaluate("mapView.layers.size"), 164);
    assert.equal(mapApp.evaluate('beachFilterUnknownText(beaches.find(beach => !beach.attributes?.waterType))'),
        "beachAttributeUnknown · beachAttributeWater");
    assert.equal(mapApp.evaluate('matchesBeachAttributeFilters({attributes:{waterType:"transitional"}})'), false);
    chooseFilter("beachFilterTransitional", "include");
    assert.equal(filterCount.textContent,
        "beachFilterMatching (22/173) · 9 beachFilterConfirmed · 13 beachFilterUncertain · 151 beachFilterRemoved");
    assert.equal(mapApp.evaluate('matchesBeachAttributeFilters({attributes:{waterType:"transitional"}})'), true);
    assert.equal(mapApp.evaluate('matchesBeachAttributeFilters({attributes:{waterType:"coastal"}})'), false);
    mapApp.nodes.get("resetBeachFilters").click();
    assert.equal(filterCount.textContent, "beachFilterMatching (173/173)");
    assert.equal(mapApp.nodes.get("beachFiltersActive").hidden, true);
    assert.equal(mapApp.evaluate("mapView.layers.size"), 173);
    assert.equal(mapApp.nodes.get("beachSearchInput").value, "odeceixe");
    assert.equal(radiusInput.valueAsNumber, 25);
    assert.equal(nearbyList.hidden, false);
    for (const id of ["beachFilterToilets", "beachFilterShowers", "beachFilterParking"]) {
        chooseFilter(id, "include");
    }
    assert.equal(filterCount.textContent, "beachFilterMatching (173/173) · 92 beachFilterConfirmed · 81 beachFilterUncertain · 0 beachFilterRemoved");
    assert.equal(mapApp.evaluate("mapView.layers.size"), 173);
    assert.match(nearbyList.children[0].children[2].textContent, /beachAttributeShowers/);
    chooseFilter("beachFilterParking", "exclude");
    assert.equal(filterCount.textContent, "beachFilterMatching (28/173) · 0 beachFilterConfirmed · 28 beachFilterUncertain · 145 beachFilterRemoved");
    assert.equal(mapApp.evaluate("mapView.layers.size"), 28);
    assert.equal(filteredNameResults.hidden, false);
    mapApp.nodes.get("resetBeachFilters").click();

    chooseFilter("beachFilterSupervision", "include");
    assert.equal(filterCount.textContent, "beachFilterMatching (173/173) · 153 beachFilterConfirmed · 20 beachFilterUncertain · 0 beachFilterRemoved");
    chooseFilter("beachFilterSupervision", "exclude");
    assert.equal(filterCount.textContent, "beachFilterMatching (20/173) · 0 beachFilterConfirmed · 20 beachFilterUncertain · 153 beachFilterRemoved");
    assert.equal(mapApp.evaluate('matchesBeachAttributeFilters({attributes:{seasonalSupervision:false}})'), true);
    mapApp.nodes.get("resetBeachFilters").click();

    const profileStorage = "praiasDePortugalBeachProfiles";
    const profileSelect = mapApp.nodes.get("beachProfileSelect");
    const profileName = mapApp.nodes.get("beachProfileName");
    const saveProfile = mapApp.nodes.get("saveBeachProfile");
    assert.equal(profileSelect.disabled, true);
    chooseFilter("beachFilterToilets", "include");
    profileName.value = "Facilities nearby";
    radiusInput.valueAsNumber = 25;
    saveProfile.click();
    assert.equal(profileSelect.value, "Facilities nearby");
    assert.deepEqual(JSON.parse(mapApp.stored.get(profileStorage)), [{
        name: "Facilities nearby",
        filters: {modes: {beachFilterToilets: "include"}}
    }]);
    profileName.value = " facilities nearby ";
    const originalProfiles = mapApp.stored.get(profileStorage);
    chooseFilter("beachFilterShowers", "include");
    saveProfile.click();
    const profileDialog = mapApp.nodes.get("beachProfileConfirm");
    const confirmProfileAction = mapApp.nodes.get("confirmBeachProfileAction");
    assert.equal(profileDialog.open, true);
    assert.equal(confirmProfileAction.textContent, "beachProfileReplace");
    mapApp.nodes.get("cancelBeachProfileAction").click();
    assert.equal(profileDialog.open, false);
    assert.equal(mapApp.stored.get(profileStorage), originalProfiles);
    chooseFilter("beachFilterShowers", "indifferent");
    chooseFilter("beachFilterToilets", "exclude");
    saveProfile.click();
    confirmProfileAction.click();
    assert.deepEqual(JSON.parse(mapApp.stored.get(profileStorage)), [{
        name: "Facilities nearby",
        filters: {modes: {beachFilterToilets: "exclude"}}
    }]);
    chooseFilter("beachFilterToilets", "include");
    saveProfile.click();
    confirmProfileAction.click();
    mapApp.nodes.get("resetBeachFilters").click();
    chooseFilter("beachFilterBlueFlag", "exclude");
    profileName.value = "Explore awards";
    saveProfile.click();
    assert.equal(JSON.parse(mapApp.stored.get(profileStorage)).length, 2);

    radiusInput.valueAsNumber = 50;
    profileSelect.value = "Facilities nearby";
    profileSelect.change();
    const originBefore = mapApp.evaluate("JSON.stringify(nearbyOrigin)");
    mapApp.nodes.get("applyBeachProfile").click();
    assert.equal(profileSelect.value, "Facilities nearby");
    assert.equal(filterRadios("beachFilterToilets").find(radio => radio.checked).value, "include");
    assert.equal(filterRadios("beachFilterBlueFlag").find(radio => radio.checked).value, "indifferent");
    assert.equal(radiusInput.valueAsNumber, 50);
    assert.equal(filterCount.textContent, "beachFilterMatching (173/173) · 149 beachFilterConfirmed · 24 beachFilterUncertain · 0 beachFilterRemoved");
    assert.equal(mapApp.evaluate("JSON.stringify(nearbyOrigin)"), originBefore);
    assert.equal(mapApp.evaluate("beachSelect.value"), secondNearbyId);
    assert.equal(mapApp.nodes.get("beachSearchInput").value, "odeceixe");
    const profilesReloaded = makeApp("");
    const storedProfiles = JSON.parse(mapApp.stored.get(profileStorage));
    storedProfiles[1].radiusKm = 25;
    storedProfiles[1].filters.modes.beachFilterWater = "include";
    storedProfiles[1].filters.modes.beachFilterOfficialNaturism = "include";
    storedProfiles[1].filters.modes.beachFilterSeasonalRestaurant = "include";
    storedProfiles[1].filters.modes.beachFilterTransitional = "exclude";
    profilesReloaded.stored.set(profileStorage, JSON.stringify(storedProfiles));
    await profilesReloaded.evaluate("initializeData()");
    profilesReloaded.evaluate("initializeBeachProfiles(initializeBeachAttributeFilters())");
    const restoredSelect = profilesReloaded.nodes.get("beachProfileSelect");
    assert.deepEqual(restoredSelect.options.map(option => option.value), ["", "Facilities nearby", "Explore awards"]);
    restoredSelect.value = "Explore awards";
    restoredSelect.change();
    const updateProfile = profilesReloaded.nodes.get("updateBeachProfile");
    assert.equal(updateProfile.hidden, true);
    profilesReloaded.evaluate('document.getElementById("nearbyRadius").valueAsNumber = 12');
    const restoredRadius = profilesReloaded.nodes.get("nearbyRadius");
    profilesReloaded.nodes.get("applyBeachProfile").click();
    assert.equal(profilesReloaded.evaluate('beachFilterModes.has("beachFilterSeasonalRestaurant")'), false);
    assert.equal(profilesReloaded.evaluate('beachFilterModes.has("beachFilterCoastal") || beachFilterModes.has("beachFilterNaturism")'), false);
    assert.equal(restoredRadius.valueAsNumber, 12);
    assert.equal(profilesReloaded.nodes.get("beachProfileRecallStatus").textContent, "beachProfileApplied");
    assert.equal(profilesReloaded.nodes.get("beachFilterCount").textContent,
        "beachFilterMatching (54/173) · 7 beachFilterConfirmed · 47 beachFilterUncertain · 119 beachFilterRemoved");
    const restoredWaterRadios = profilesReloaded.nodes.get("beachFilterTransitional").children[1].children;
    assert.equal(restoredWaterRadios[2].children[0].checked, true);
    assert.equal(restoredSelect.value, "Explore awards");
    assert.equal(updateProfile.hidden, true);
    const [includeShowers, indifferentShowers] =
        profilesReloaded.nodes.get("beachFilterShowers").children[1].children.map(label => label.children[0]);
    includeShowers.checked = true;
    includeShowers.change();
    assert.equal(updateProfile.hidden, false);
    indifferentShowers.change();
    assert.equal(updateProfile.hidden, true);
    includeShowers.change();
    assert.equal(updateProfile.hidden, false);
    updateProfile.click();
    assert.equal(updateProfile.hidden, true);
    const profilePair = JSON.parse(profilesReloaded.stored.get(profileStorage));
    assert.equal(profilePair[0].name, "Facilities nearby");
    assert.ok(profilePair.every(profile => !Object.hasOwn(profile, "radiusKm")));
    assert.equal(profilePair[1].name, "Explore awards");
    assert.deepEqual(profilePair[1].filters.modes, {
        beachFilterTransitional: "exclude", beachFilterBlueFlag: "exclude", beachFilterShowers: "include"
    });
    profilesReloaded.nodes.get("deleteBeachProfile").click();
    assert.equal(profilesReloaded.nodes.get("beachProfileConfirm").open, true);
    assert.equal(profilesReloaded.nodes.get("confirmBeachProfileAction").textContent, "beachProfileDelete");
    profilesReloaded.nodes.get("cancelBeachProfileAction").click();
    assert.deepEqual(JSON.parse(profilesReloaded.stored.get(profileStorage)), profilePair);
    profilesReloaded.nodes.get("deleteBeachProfile").click();
    profilesReloaded.nodes.get("confirmBeachProfileAction").click();
    assert.deepEqual(JSON.parse(profilesReloaded.stored.get(profileStorage)), [profilePair[0]]);
    assert.equal(restoredSelect.value, "");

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
        const addedBeaches = [{id:"tavira-test", longitude:-7.65}, {id:"sagres-test", longitude:-8.92}];
        areas.push(...added);
        beaches.push(...addedBeaches);
        for (const area of added) areasById.set(area.id, area);
        for (const beach of addedBeaches) beachesById.set(beach.id, beach);
        const order = getAreas("Algarve").map(area => area.id)
            .filter(id => ["sagres-test", "quarteira", "olhao", "tavira-test"].includes(id));
        areas.splice(-2);
        beaches.splice(-2);
        for (const area of added) areasById.delete(area.id);
        for (const beach of addedBeaches) beachesById.delete(beach.id);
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
    await app.evaluate(`selectBeach(${JSON.stringify(expected.get("praia-de-carcavelos"))})`);
    assert.match(app.nodes.get("beachAttributeSeason").textContent, /1 May – 30 Sept?\.?$/);
    assert.equal(app.nodes.get("beachAttributeSupervision").textContent, "beachAttributeSupervisedInSeason");
    assert.equal(app.nodes.get("beachAttributeBlueFlag").textContent, "beachAttributeAwarded");
    assert.equal(app.nodes.get("beachAttributeAccessibleParking").textContent, "beachAttributeYes");
    assert.equal(app.nodes.get("beachAttributeToilets").textContent, "beachAttributeYes");
    assert.equal(app.nodes.get("beachAttributeShowers").textContent, "beachAttributeYes");
    assert.equal(app.nodes.get("beachAttributeFirstAidRow").hidden, false);
    assert.equal(app.nodes.get("beachAttributeAmphibiousChair").textContent, "beachAttributeYes");
    assert.equal(app.nodes.get("beachAttributeAnnualWaterQuality").textContent,
        "beachAttributeQualityExcellent · 2026");
    assert.ok(app.nodes.get("beachAttributeSourceLinks").children.some(item =>
        item.children[0].href.endsWith("/praia-carcavelos-acessibilidade")));
    const listingRows = field => app.nodes.get(`beachAttribute${field}`).children;
    const verifiedListings = field => listingRows(field).filter(item =>
        item.children[1]?.attributes["aria-label"] === "beachAttributeVerified").map(item => item.children[0].textContent);
    assert.deepEqual(verifiedListings("Food"), [
        "A Pastorinha · beachFoodRestaurant · beachFoodBeachside · beachFoodYearRound",
        "Tricana Carcavelos · beachFoodRestaurant · beachFoodBeachside"
    ]);
    assert.deepEqual(verifiedListings("SurfSchools"), ["Carcavelos Surf School"]);
    assert.ok(listingRows("Food").some(item =>
        item.children[1]?.attributes["aria-label"] === "beachAttributeUnverified" &&
        item.children[1].className.includes("beach-evidence-unverified") &&
        / · \d+ m$/.test(item.children[0].textContent)));
    assert.ok(listingRows("Food").some(item => item.className === "beach-listing-more"));
    for (const field of ["Food", "SurfSchools"]) {
        assert.ok(listingRows(field).every(item => !item.href), `${field} source links belong under Sources`);
    }
    const listingSources = app.nodes.get("beachAttributeSourceLinks").children.map(item => item.children[0].href);
    assert.ok(listingSources.includes("https://osmfoundation.org/wiki/Licence"));
    assert.ok(listingSources.includes("https://geo.turismodeportugal.pt/server/rest/services/TDP/SIGTUR_TurismoNautico/FeatureServer/32"));
    const guincho = expected.get("praia-grande-do-guincho");
    assert.ok(guincho);
    await app.evaluate(`selectBeach(${JSON.stringify(guincho)})`);
    assert.equal(app.nodes.get("beachAttributeBlueFlag").textContent,
        "beachAttributeAwarded · Guincho Norte, Guincho Sul");
    assert.equal(app.nodes.get("beachAttributeSupervision").textContent, "beachAttributeSupervisedInSeason");
    assert.match(verifiedListings("Food").join(" / "), /beachFoodYearRound.*beachAttributeSeasonal/);
    assert.ok(app.nodes.get("beachAttributeSourceLinks").children.some(item =>
        item.children[0].href === "https://www.bardoguincho.pt/en/bar-do-guincho/"));
    await app.evaluate('selectBeach(findBeach("a398497a-e831-8e5b-8c1a-00e870c931ed").id)');
    assert.equal(app.nodes.get("beachAttributeNaturism").textContent,
        "beachNaturismOfficialNearby · Praia das Adegas");
    await app.evaluate(`selectBeach(${JSON.stringify(nazare)})`);
    assert.equal(app.nodes.get("beachAttributeSupervision").textContent, "beachAttributeSupervisedInSeason");
    assert.deepEqual(verifiedListings("Food"),
        ["Tasca do Assa · beachFoodRestaurant · beachFoodNearby · beachFoodYearRound",
         "Mário Peixe · beachFoodRestaurant · beachFoodNearby · beachFoodYearRound"]);
    await app.evaluate('selectBeach("daf7c2d3-823e-8744-81c3-bf067a5c33b5")');
    assert.deepEqual(verifiedListings("Food"),
        ["Restaurante da Adraga · beachFoodRestaurant · beachFoodBeachside · beachFoodWinterService"]);
    await app.evaluate(`selectBeach(${JSON.stringify(expected.get("praia-de-caxias"))})`);
    for (const field of ["FirstAid", "AmphibiousChair", "AnnualWaterQuality", "Naturism"]) {
        assert.equal(app.nodes.get(`beachAttribute${field}Row`).hidden, true);
        assert.equal(app.nodes.get(`beachAttribute${field}`).textContent, "");
    }
    assert.equal(app.nodes.get("beachAttributeBlueFlagRow").hidden, false);
    assert.equal(app.nodes.get("beachAttributeBlueFlag").textContent, "beachAttributeNo");
    for (const [id, field, expected] of [
        ["1a431bfc-c153-8277-8a18-61931ad0f39b", "Naturism", "beachNaturismOfficial · beachAttributeSouthSection"],
        ["1df5cdd4-1c62-4ccb-9eed-27d05946b04f", "AmphibiousChair", "beachAttributeYes · beachAttributeSouthSection"],
        ["e6552a02-45a8-8e3e-824d-757fd4adfe3f", "SurfSchools", "Boa Onda Surf School · beachAttributeSeasonal"],
        ["037809fc-a504-856a-8c65-cbc6848bedee", "Food", "Restaurante O Raposo · beachFoodRestaurant · beachFoodBeachside"]
    ]) {
        await app.evaluate(`selectBeach(${JSON.stringify(id)})`);
        assert.equal(app.nodes.get(`beachAttribute${field}Row`).hidden, false);
        if (field === "Food" || field === "SurfSchools") assert.deepEqual(verifiedListings(field), [expected]);
        else assert.equal(app.nodes.get(`beachAttribute${field}`).textContent, expected);
    }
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
    preview.evaluate("initializeBeachProfiles(initializeBeachAttributeFilters())");
    preview.nodes.get("beachProfileName").value = "Preview profile";
    const confirmedBottom = preview.nodes.get("confirmedOnlyBottom");
    confirmedBottom.checked = true;
    confirmedBottom.change();
    preview.nodes.get("saveBeachProfile").click();
    preview.nodes.get("resetBeachFilters").click();
    assert.equal(preview.nodes.get("beachProfileSelect").value, "");
    assert.equal(preview.nodes.get("includeUnknownTop").checked, true);
    preview.nodes.get("beachProfileSelect").value = "Preview profile";
    preview.nodes.get("applyBeachProfile").click();
    assert.equal(preview.nodes.get("confirmedOnlyTop").checked, true);
    assert.equal(preview.stored.has("praiasDePortugalCataloguePreviewBeachProfiles"), true);
    assert.equal(preview.stored.has(profileStorage), false);
    await preview.evaluate(`selectBeach(${JSON.stringify(sulId)}, {fromBrowse: true})`);
    assert.equal(preview.stored.get("praiasDePortugalCataloguePreviewRecentBeaches"), JSON.stringify([sulId]));
    assert.equal(preview.stored.has(recentKey), false);
    preview.evaluate(`saveSelectedBeach(${JSON.stringify(expected.get(saved))})`);
    assert.equal(preview.stored.get("praiasDePortugalCataloguePreviewSelectedBeach"), expected.get(saved));
    assert.equal(preview.stored.has(selectionKey), false);

    const national = makeApp("?catalogue=national");
    const recent = [saved, startup];
    national.stored.set(selectionKey, saved);
    national.stored.set(settingsKey, JSON.stringify({startupBeach: startup, language: "pt"}));
    national.stored.set(favoritesKey, JSON.stringify([saved, expected.get(startup)]));
    national.stored.set(recentKey, JSON.stringify(recent));
    national.stored.set(profileStorage, JSON.stringify([{name: "Saved profile", filters: {modes: {beachFilterToilets: "include"}}}]));
    await national.evaluate("initializeData()");
    national.evaluate("loadSettings(); loadSelectedBeach(); loadFavorites(); migrateSavedBeachIds(); migrateSavedBeachIds();");
    assert.deepEqual(national.fetches, ["data/v098/discovery.json"]);
    assert.equal(national.evaluate("beaches.length"), 963);
    assert.equal(national.evaluate("beaches.filter(beach => beach.surface?.length).length"), 210);
    national.evaluate(`
        const featureBeach = {...beaches[0], surface: [{value: "sand", status: "mapped-provisional"}, {value: "gravel", status: "confirmed"}],
            resolvedAttributes: {goldQuality: {state: "present", awardYears: [2026]}, accessibleRamp: {state: "present"},
                playground: {state: "present"}, picnicArea: {state: "unknown"}}};
        renderBeachAttributes(featureBeach);
    `);
    assert.equal(national.nodes.get("beachAttributeSurface").textContent, "beachSurfaceSand (beachProvisionalEvidence), beachSurfaceGravel");
    assert.equal(national.nodes.get("beachAttributeOtherAwards").textContent, "beachResolved-goldQuality · 2026");
    assert.equal(national.nodes.get("beachAttributeAccessDetails").textContent, "beachResolved-accessibleRamp");
    assert.equal(national.nodes.get("beachAttributeAmenities").textContent, "beachResolved-playground");
    national.evaluate("renderBeachAttributes({...featureBeach, surface: undefined, resolvedAttributes: {}})");
    for (const field of ["Surface", "OtherAwards", "AccessDetails", "Amenities"]) {
        assert.equal(national.nodes.get("beachAttribute" + field + "Row").hidden, true);
    }
    const cascaisOrder = JSON.parse(national.evaluate('JSON.stringify(getBeaches("cascais").map(beach => beach.name))'));
    assert.deepEqual(cascaisOrder.slice(-4), [
        "Praia da Parede", "Praia Carcavelos Poente", "Praia de Carcavelos", "Praia Carcavelos Nascente"
    ]);
    const vilaOrder = JSON.parse(national.evaluate('JSON.stringify(getBeaches("vila-do-bispo").map(beach => beach.name))'));
    assert.deepEqual(vilaOrder.slice(0, 7), [
        "Praia da Murração", "Praia da Barriga", "Praia da Cordoama", "Praia Castelejo",
        "Praia da Ponta Ruiva", "Praia do Telheiro", "Praia do Beliche"
    ]);
    assert.deepEqual(vilaOrder.slice(-5), [
        "Praia da Figueira", "Praia Salema", "Praia Boca do Rio", "Praia Almádena - Cabanas Velhas", "Praia Burgau"
    ]);
    const nationalPoints = JSON.parse(national.evaluate("JSON.stringify(Object.fromEntries(beaches.map(beach => [beach.id, beach.representativePoint])))"));
    for (const beach of loadJson("data/mainland-catalogue.json").identities) {
        const point = nationalPoints[beach.beachId];
        const baseline = carcavelosPoints[beach.beachId]?.allowShippedPointCorrection ? point.originalSourcePoint : point;
        assert.deepEqual(baseline, beach.representativePoint);
    }
    assert.equal(national.evaluate("appState.settings.startupBeach"), expected.get(startup));
    assert.equal(national.evaluate("appState.selectedBeachId"), expected.get(saved));
    assert.equal(national.evaluate("JSON.stringify(appState.favorites)"), JSON.stringify(recent.map(id => expected.get(id))));
    assert.equal(national.evaluate("JSON.stringify(loadRecentBeachIds())"), JSON.stringify(recent.map(id => expected.get(id))));
    assert.equal(national.evaluate("loadBeachProfiles()[0].filters.modes.beachFilterToilets"), "include");
    assert.equal(national.stored.get(selectionKey), saved);
    assert.equal(national.stored.get(settingsKey), JSON.stringify({startupBeach: startup, language: "pt"}));
    national.evaluate(`
        const previewMarineRequests = [];
        const previewWeatherRequests = [];
        refreshWeatherDataset = async beach => { previewWeatherRequests.push(beach.id); return null; };
        let deferMarine = false, finishMarine, marineSignal;
        getCurrentMarineConditions = async (beach, {offshoreReference, signal}) => {
            previewMarineRequests.push({id: beach.id, offshoreReference});
            marineSignal = signal;
            const now = Date.now();
            const result = {sea: {temperature: 20}, waves: {height: 0.8}, timezone: "Europe/Lisbon",
                hourly: {time: [now - 3600000, now, now + 3600000].map(value => new Date(value).toISOString()),
                    tide: {seaLevel: [0.1, 0.2, 0.1]}}};
            return deferMarine ? new Promise(resolve => { finishMarine = () => resolve(result); }) : result;
        };
        const canShowOffshore = beach => Boolean(offshoreForecastLocation(beach));
        const previewSites = ["mainland", "mainland-inland", "azores", "madeira"]
            .map(scope => beaches.find(beach => beach.scope === scope && (scope === "mainland-inland" || canShowOffshore(beach))));
        const sheltered = beaches.find(beach => beach.waterEnvironment?.officialCategory === "transitional");
        previewSites.push(sheltered);
        previewSites.push(beaches.find(beach => beach.identityRole === "parent"));
        previewSites.push(findBeach(previewSites.at(-1).sectionBeachIds[0]));
    `);
    assert.equal(await national.evaluate("restoreSavedBeach()"), true);
    assert.equal(national.evaluate("beachSelect.value"), expected.get(startup));
    const previewIds = JSON.parse(national.evaluate("JSON.stringify(previewSites.map(beach => beach.id))"));
    for (const id of previewIds) {
        await national.evaluate(`selectBeach(${JSON.stringify(id)})`);
        assert.equal(national.evaluate("beachSelect.value"), id);
        assert.equal(national.evaluate("currentDashboardData.beach.id"), id);
        const eligible = national.evaluate("canShowOffshore(currentDashboardData.beach)");
        assert.equal(national.nodes.get("dashboardSeaSection").hidden, !eligible);
        assert.equal(national.evaluate("currentDashboardData.marineStatus"), eligible ? "ready" : "unverified");
        assert.equal(national.evaluate("currentDashboardData.marine?.sea.temperature ?? null"), eligible ? 20 : null);
        assert.equal(national.evaluate("currentDashboardData.marine?.waves.height ?? null"), eligible ? 0.8 : null);
        assert.equal(national.evaluate("currentDashboardData.tide?.heights[0] ?? null"), eligible ? 0.1 : null);
    }
    await national.evaluate("selectBeach(previewSites.at(-2).id)");
    assert.equal(national.evaluate("appState.selectedBeachId"), previewIds.at(-2));
    await national.evaluate("displayBeach(appState.selectedBeachId, {manualRefresh: true})");
    assert.equal(national.evaluate("previewMarineRequests.every(request => request.offshoreReference && canShowOffshore(findBeach(request.id)))"), true);
    assert.equal(national.evaluate("beaches.filter(canShowOffshore).length"), 797);
    assert.deepEqual(JSON.parse(national.evaluate(`JSON.stringify(Object.fromEntries(
        ["mainland", "mainland-inland", "azores", "madeira"].map(scope =>
            [scope, beaches.filter(beach => beach.scope === scope && canShowOffshore(beach)).length])
    ))`)), {mainland: 649, "mainland-inland": 0, azores: 88, madeira: 60});
    assert.equal(national.evaluate(`canShowOffshore(findBeach("c3c79f8d-94c1-5490-bcc1-827b84aab60d")) &&
        beaches.filter(beach => !beach.waterEnvironment).every(canShowOffshore) &&
        beaches.filter(beach => beach.waterEnvironment?.officialCategory === "transitional").every(canShowOffshore)`), true);
    assert.equal(national.stored.get(recentKey), JSON.stringify(recent));
    assert.equal(national.evaluate("JSON.stringify([...beachMapGroups()].flat().map(beach => beach.id).sort())"),
        national.evaluate("JSON.stringify(beaches.map(beach => beach.id).sort())"));
    assert.equal(national.evaluate(`(() => {
        const [parent, section] = previewSites.slice(-2);
        const sectionIndex = beaches.indexOf(section);
        beaches[sectionIndex] = {...section, latitude: parent.latitude, longitude: parent.longitude};
        const sharedPin = [...beachMapGroups()].find(group => group.includes(parent));
        beaches[sectionIndex] = section;
        return sharedPin.some(beach => beach.id === section.id) &&
            createBeachMapGroupPopup(sharedPin).children.length === sharedPin.length;
    })()`), true);
    await national.evaluate("Promise.all(previewSites.map(beach => selectBeach(beach.id)))");
    assert.equal(national.evaluate("currentDashboardData.beach.id"), previewIds.at(-1));
    assert.equal(national.evaluate("previewSites.every(beach => previewWeatherRequests.includes(beach.id))"), true);
    national.evaluate("deferMarine = true; const delayedCoast = selectBeach(previewSites[0].id);");
    await national.evaluate("selectBeach(previewSites[1].id)");
    assert.equal(national.evaluate("marineSignal.aborted"), true);
    national.evaluate("finishMarine()");
    await national.evaluate("delayedCoast");
    assert.equal(national.evaluate("currentDashboardData.beach.id"), previewIds[1]);
    assert.equal(national.evaluate("currentDashboardData.marine"), null);
    assert.equal(national.evaluate("currentDashboardData.tide"), null);
    national.evaluate("deferMarine = false");
    await national.evaluate("selectBeach(previewSites[0].id)");
    assert.equal(national.evaluate("currentDashboardData.marineStatus"), "ready");
    assert.equal(national.evaluate("currentDashboardData.marine.sea.temperature"), 20);
    assert.equal(national.evaluate("currentDashboardData.marine.waves.height"), 0.8);
    assert.equal(national.evaluate("currentDashboardData.tide.heights[0]"), 0.1);
    for (const [scope, count] of Object.entries({mainland: 649, "mainland-inland": 166, azores: 88, madeira: 60})) {
        national.evaluate(`setBeachCatalogueScope(${JSON.stringify(scope)})`);
        assert.equal(national.evaluate("beaches.filter(matchesBeachCatalogueScope).length"), count);
        assert.ok(national.evaluate("getRegions().length"));
        assert.equal(national.evaluate("getRegions().flatMap(getAreas).every(matchesBeachCatalogueScope)"), true);
        const physicalCount = scope === "mainland" ? count - 5 : count;
        assert.match(national.nodes.get("beachFilterCount").textContent, new RegExp(`\\(${physicalCount}/${physicalCount}\\)`));
    }
    await national.evaluate(`selectBeach(${JSON.stringify(previewIds[2])})`);
    assert.equal(national.nodes.get("beachCatalogueScopeControl").elements.find(option => option.checked).value, "");
    const scopeControl = national.nodes.get("beachCatalogueScopeControl");
    assert.equal(national.evaluate("initializeBeachCatalogueScope()"), undefined);
    for (const scope of ["mainland", "mainland-inland"]) {
        scopeControl.change({target: scopeControl.elements.find(option => option.value === scope)});
        assert.equal(national.evaluate("initializeBeachCatalogueScope()"), scope);
        assert.equal(scopeControl.elements.find(option => option.checked).value, scope);
        assert.equal(national.evaluate("getRegions().flatMap(getAreas).every(matchesBeachCatalogueScope)"), true);
    }
    assert.equal(national.evaluate("appState.selectedBeachId"), previewIds[2]);
    assert.deepEqual(JSON.parse(national.evaluate("JSON.stringify([regionSelect.value, areaSelect.value, beachSelect.value])")), ["", "", ""]);
    national.evaluate("populateAreas(getRegions()[0])");
    assert.equal(national.evaluate("areaSelect.value"), "");
    assert.equal(national.evaluate("beachSelect.value"), "");
    national.evaluate("populateBeaches(getAreas(getRegions()[0])[0].id)");
    assert.equal(national.evaluate("beachSelect.value"), "");
    national.evaluate('setBeachCatalogueScope("")');
    assert.equal(national.evaluate("beaches.filter(matchesBeachCatalogueScope).length"), 963);
    assert.deepEqual(JSON.parse(national.evaluate("JSON.stringify(regionSelect.children.slice(1).map(group => group.label))")), [
        "beachCatalogueMainlandCoastal", "beachCatalogueMainlandInland", "beachCatalogueAzores", "beachCatalogueMadeira"
    ]);
    assert.equal(national.evaluate('getAreas("mainland::Algarve").every(area => area.scope === "mainland")'), true);
    assert.equal(national.evaluate('getAreas("mainland-inland::Algarve").every(area => area.scope === "mainland-inland")'), true);
    const allRegionOptions = JSON.parse(national.evaluate("JSON.stringify(getRegions())"));
    assert.ok(allRegionOptions.includes("mainland::Algarve"));
    assert.ok(allRegionOptions.includes("mainland-inland::Algarve"));
    await national.evaluate("selectBeach(previewSites[1].id)");
    assert.match(national.evaluate("regionSelect.value"), /^mainland-inland::/);
    assert.equal(national.nodes.get("dashboardSeaSection").hidden, true);
    await national.evaluate("selectBeach(previewSites[0].id)");
    assert.match(national.evaluate("regionSelect.value"), /^mainland::/);
    assert.equal(national.nodes.get("dashboardSeaSection").hidden, false);
    national.evaluate(`
        setBeachCatalogueScope("mainland-inland");
        const nationalFilters = initializeBeachAttributeFilters();
        nationalFilters.applyProfile(loadBeachProfiles()[0].filters);
    `);
    assert.equal(national.evaluate('beachFilterModes.get("beachFilterToilets")'), "include");

    const uuidPreview = makeApp("?catalogue=national");
    const uuidRecents = [previewIds[3], previewIds[2], expected.get(saved)];
    uuidPreview.stored.set(selectionKey, expected.get(saved));
    uuidPreview.stored.set(recentKey, JSON.stringify(uuidRecents));
    uuidPreview.stored.set(favoritesKey, JSON.stringify([previewIds[3], expected.get(saved)]));
    uuidPreview.stored.set(settingsKey, JSON.stringify({startupBeach: previewIds[2], language: "pt"}));
    uuidPreview.stored.set(profileStorage, national.stored.get(profileStorage));
    await uuidPreview.evaluate("initializeData()");
    uuidPreview.evaluate("loadSettings(); loadSelectedBeach(); loadFavorites(); migrateSavedBeachIds(); migrateSavedBeachIds();");
    assert.equal(uuidPreview.evaluate("appState.settings.startupBeach"), previewIds[2]);
    assert.equal(uuidPreview.evaluate("appState.selectedBeachId"), expected.get(saved));
    assert.equal(uuidPreview.evaluate("JSON.stringify(loadRecentBeachIds())"), JSON.stringify(uuidRecents));
    assert.equal(uuidPreview.evaluate("JSON.stringify(appState.favorites)"), JSON.stringify([previewIds[3], expected.get(saved)]));
    assert.equal(uuidPreview.evaluate("loadBeachProfiles()[0].name"), "Saved profile");
    assert.equal([...uuidPreview.stored.keys()].some(key => key.includes("NationalPreview")), false);
    assert.equal(national.evaluate("beachCatalogueScope"), "mainland-inland");
    assert.equal(national.evaluate(`findBeachesByName(previewSites[2].name).some(beach => beach.id === previewSites[2].id)`), true);
    assert.equal(national.evaluate(`appState.favorites.every(id => findBeach(id) && !matchesBeachCatalogueScope(findBeach(id))) &&
        loadRecentBeachIds().some(id => !matchesBeachCatalogueScope(findBeach(id)))`), true);
    assert.equal(national.evaluate(`matchesBeachAttributeFilters({resolvedAttributes: {toilets: {state: "absent"}}})`), false);
    assert.equal(national.evaluate("matchesBeachAttributeFilters({resolvedAttributes: {}})"), true);
    national.evaluate(`
        document.getElementById("beachSearchInput").value = previewSites[2].name;
        renderBeachSearchResults();
    `);
    national.nodes.get("beachSearchResults").children[0].children[0].click();
    assert.equal(national.evaluate("appState.selectedBeachId"), previewIds[2]);
    assert.equal(national.evaluate("beachCatalogueScope"), "");
    assert.equal(national.nodes.get("beachSearchInput").value, "");
    assert.equal(national.evaluate('beachFilterModes.get("beachFilterToilets")'), "include");

    national.evaluate("        setBeachCatalogueScope(\"\");\n        const carcavelos = beaches.find(beach => beach.name === \"Praia de Carcavelos\");\n        const east = beaches.find(beach => beach.name === \"Praia Carcavelos Nascente\");\n        const west = beaches.find(beach => beach.name === \"Praia Carcavelos Poente\");\n        const island = beaches.find(beach => beach.region === \"São Miguel\");\n        const validatedRelations = west.longitude < carcavelos.longitude && carcavelos.longitude < east.longitude && offshoreForecastLocation(west) === west && offshoreForecastLocation(east) === east;\n        const childrenKeepEvidence = [east, west].every(section => section.waterEnvironment === null &&\n            section.resolvedAttributes.blueFlag === undefined);");
    assert.equal(national.evaluate("validatedRelations && childrenKeepEvidence"), true);
    const {distance} = require("../labs/catalogue/review-attribute-sources.cjs");
    const {food, surf} = loadJson("data/v098/listings/mainland.json");
    const {foodExtension} = loadJson("data/v098/food-extension/mainland.json");
    for (const [id, point] of Object.entries(carcavelosPoints)) {
        const beach = JSON.parse(national.evaluate(`JSON.stringify(findBeach(${JSON.stringify(id)}))`));
        assert.equal(beach.name, point.canonicalName);
        assert.equal(beach.latitude, point.latitude);
        assert.equal(beach.longitude, point.longitude);
        assert.equal(beach.identityRole, point.identityRole);
        assert.equal(beach.representativePoint.verificationStatus, "manually-verified");
        assert.equal(beach.representativePoint.protected, true);
        assert.deepEqual(beach.bathingWaterCodes, ["PTCQ8X"]);
        const source = beach.representativePoint.originalSourcePoint;
        assert.deepEqual({latitude: source.latitude, longitude: source.longitude}, point.original);
        if (point.apaBeachCode) assert.ok(source.source.endsWith("/" + point.apaBeachCode));
        for (const [rows, minimum, maximum] of [[food[id], 0, 500], [foodExtension[id], 501, 1000], [surf[id], 0, 1000]]) {
            assert.ok(rows.length, id);
            for (const item of rows) {
                const exact = distance(point, item);
                assert.ok(item.metres >= minimum && item.metres <= maximum && exact <= 1000);
                assert.equal(item.metres, Math.round(exact));
            }
        }
        assert.equal(national.evaluate(`offshoreForecastLocation(findBeach(${JSON.stringify(id)})).id`), id);
    }
    assert.equal(national.evaluate("new Set(RESOLVED_BEACH_FILTERS.map(condition => condition.field)).size"), 27);
    national.evaluate(`
        appState.settings.language = "en";
        const warningNow = Date.now();
        ipmaWarningsState.warnings = normalizeIpmaWarnings([
            ["AOR", "orange", "Precipitação", -1, 1],
            ["AOR", "orange", "Precipitação", 1, 2],
            ["AOR", "orange", "Precipitação", 2, 3],
            ["AOR", "yellow", "Precipitação", -1, 2],
            ["AOR", "orange", "Vento", -1, 2],
            ["ACE", "red", "Precipitação", -1, 2],
            ["AOR", "red", "Precipitação", -2, -1],
            ["AOR", "red", "Agitação marítima", -1, 1]
        ].map(([area, level, hazard, start, end], index) => ({
            idAreaAviso: area, awarenessLevelID: level, awarenessTypeName: hazard, text: "Details " + index,
            startTime: new Date(warningNow + start * 3600000).toISOString(),
            endTime: new Date(warningNow + end * 3600000).toISOString()
        })));
        renderIpmaWarnings(island);
    `);
    const warningBanner = national.nodes.get("ipmaWarningBanner");
    const warningLabels = warningBanner.children.filter(item => typeof item !== "string");
    assert.deepEqual(warningLabels.map(item => [item.dataset.level, item.textContent]), [
        ["red", "IPMA · Agitação marítima"], ["orange", "IPMA · Precipitação"],
        ["orange", "IPMA · Vento"], ["yellow", "IPMA · Precipitação"]
    ]);
    assert.match(warningBanner.getAttribute("aria-label"), /Agitação marítima · ipmaRed/);
    warningBanner.onclick();
    assert.equal(national.nodes.get("ipmaWarningDialog").open, true);
    const warningItems = national.nodes.get("ipmaWarningList").children;
    assert.equal(warningItems.length, 6);
    assert.deepEqual(warningItems.map(item => item.children[2].textContent).sort(),
        ["Details 0", "Details 1", "Details 2", "Details 3", "Details 4", "Details 7"]);
    assert.equal(national.evaluate('JSON.stringify(ipmaWarningArea(island))'), JSON.stringify(["AOR", "Açores · Grupo Oriental"]));
    assert.equal(national.evaluate('ipmaWarningArea(beaches.find(beach => beach.region === "Porto Santo"))[0]'), "MPS");
    assert.equal(national.evaluate('ipmaWarningArea(beaches.find(beach => beach.name === "Maiata"))[0]'), "MCN");
    assert.equal(national.evaluate('ipmaWarningArea(beaches.find(beach => beach.name === "Formosa" && beach.territory === "madeira"))[0]'), "MCS");
    assert.equal(national.evaluate('ipmaWarningArea(beaches.find(beach => beach.name === "Ribeira do Natal"))[0]'), undefined);
    assert.equal(national.evaluate('ipmaWarningArea(beaches.find(beach => beach.district === "Faro"))[0]'), "FAR");
    assert.equal(national.evaluate('JSON.stringify(ipmaWarningArea({district: "Faro"}))'), "[]");
    await national.evaluate("selectBeach(island.id)");
    assert.equal(national.evaluate("environmentContext.timeZone()"), "Atlantic/Azores");
    assert.equal(national.evaluate('environmentContext.clock(Date.parse("2026-10-25T00:30:00Z")).utcOffsetSeconds'), 0);
    assert.equal(national.evaluate('environmentContext.clock(Date.parse("2026-10-25T01:30:00Z")).utcOffsetSeconds'), -3600);
    await national.evaluate("selectBeach(carcavelos.id)");
    assert.equal(national.evaluate("environmentContext.timeZone()"), "Europe/Lisbon");
    await national.evaluate('loadNationalEvidence("mainland")');
    assert.ok(national.fetches.includes("data/v098/details/mainland.json"));
    const firstDetailFetch = national.fetches.length;
    await national.evaluate('loadNationalEvidence("mainland")');
    assert.equal(national.fetches.length, firstDetailFetch);
    assert.equal(await national.evaluate('loadWaterQualityHistory().then(pack => carcavelos.bathingWaterCodes.every(code => Object.hasOwn(pack.waterHistory[code].history, 2025)))'), true);
    assert.equal(await national.evaluate('loadNationalEvidence("mainland").then(pack => { const output = document.createElement("div"); renderNationalEvidenceContent(output, carcavelos, pack); return output.children[0].textContent; })'), "beachHydrologyEvidence");
    const overview = national.nodes.get("beachWaterQualityOverview");
    assert.equal(national.nodes.get("beachWaterQualityHeadline").textContent, "beachAttributeQualityExcellent · 2025");
    assert.equal(overview.children[0].children.length, 15);
    assert.equal(overview.children[0].children[0].getAttribute("aria-label"), "2011 · beachAttributeQualityExcellent");
    assert.equal(overview.children[2].hidden, true);
    overview.children[0].children[0].click();
    assert.equal(overview.children[2].textContent, "2011 · beachAttributeQualityExcellent");
    assert.equal(overview.children[2].hidden, false);
    assert.equal(national.nodes.get("beachWaterQualityExpanded").hidden, true);
    national.nodes.get("beachWaterQualityToggle").onclick();
    assert.equal(national.nodes.get("beachWaterQualityExpanded").hidden, false);
    assert.equal(national.nodes.get("beachWaterQualityExpanded").children[0].children[1].open, undefined);
    const syntheticRatings = national.evaluate('JSON.stringify(waterQualityOverview(["A","B"], {years:[2023,2024,2025], waterHistory:{A:{history:{2023:"Boa",2024:"Excelente (qualifier)"}}, B:{history:{2024:"Boa",2025:"Sem classificação"}}}}))');
    const synthetic = JSON.parse(syntheticRatings);
    assert.equal(synthetic.latest.year, 2024);
    assert.deepEqual(synthetic.latest.grades, ["good", "excellent"]);
    assert.equal(synthetic.latest.ratings[0].label, "beachAttributeQualityExcellent (qualifier)");
    assert.equal(synthetic.years[2].incomplete, true);
    assert.equal(synthetic.streak, 0);
    const radio = national.nodes.get("beachListingRadius");
    assert.equal(radio.value, "500");
    assert.equal(national.fetches.some(url => url.includes("/food-extension/")), false);
    const activeDiscoveryFilters = national.evaluate("JSON.stringify([...beachFilterModes])");
    radio.value = "750";
    radio.onchange();
    await national.evaluate('loadNearbyListings("mainland")');
    const extension = await national.evaluate('loadFoodExtension("mainland")');
    assert.ok(Object.values(extension.foodExtension).flat().length > 0);
    assert.ok(Object.values(extension.foodExtension).flat().every(item => item.metres > 500 && item.metres <= 1000));
    assert.equal(national.evaluate("JSON.stringify([...beachFilterModes])"), activeDiscoveryFilters);
    assert.equal(national.stored.get("praiasDePortugalNationalPreviewBeachListingRadius"), "750");
    assert.equal(national.evaluate("beachListingRadius()"), 750);
    assert.notEqual(national.nodes.get("beachListingContent-food").children[0].textContent, "beachListingCoverageLimit");
    const listingTest = "renderListingGroup('food', {id:'fixture', municipality:'Cascais', visitorDetails:{food:[{name:'Same Name',type:'restaurant',location:'beachside'}]}}, {food:{fixture:[{name:'Same Name',category:'restaurant',metres:250}]},coverage:{food:500}}, ";
    national.evaluate(listingTest + "750)");
    const foodContent = national.nodes.get("beachListingContent-food");
    assert.equal(foodContent.children[0].textContent, "beachListingCoverageLimit");
    assert.match(foodContent.children[1].children[0].children[0].textContent, /250 m/);
    assert.equal(foodContent.children[2].textContent, "beachListingDocumentedServices");
    assert.match(foodContent.children[3].children[0].children[0].textContent, /beachFoodBeachside/);
    assert.doesNotMatch(foodContent.children[3].children[0].children[0].textContent, /250 m/);
    const mapPin = foodContent.children[1].children[0].children[1];
    assert.equal(mapPin.textContent, "📍");
    assert.match(mapPin.href, /maps\/search/);
    assert.equal(mapPin.getAttribute("aria-label"), "beachListingSearchMap · Same Name");
    assert.equal(foodContent.children.length, 4);
    const evidenceLinks = JSON.parse(await national.evaluate(`(async () => {
        const output = document.createElement("div");
        const pack = await loadNationalEvidence(carcavelos.scope);
        const sources = await loadVisitorListingSources(carcavelos);
        renderNationalEvidenceContent(output, carcavelos, pack, sources);
        return JSON.stringify(output.children.at(-1).children.map(item => item.children[0].href));
    })()`));
    assert.ok(evidenceLinks.includes("https://osmfoundation.org/wiki/Licence"));
    assert.ok(evidenceLinks.some(url => url.includes("SIGTUR_TurismoNautico")));
    assert.equal(new Set(evidenceLinks).size, evidenceLinks.length);
    national.evaluate(listingTest + "100)");
    assert.equal(foodContent.children[0].textContent, "beachNoMappedListings");
    assert.notEqual(national.nodes.get("beachListingContent-surf").children[0]?.textContent, "beachListingCoverageLimit");
    assert.equal(national.evaluate('JSON.stringify(filterNearbyListings([{metres:250},{metres:251},{metres:100},{}],250).map(item=>item.metres))'), "[100,250]");
    assert.equal(await national.evaluate('loadNearbyListings("azores").then(pack => pack.coverage.surf)'), null);
    assert.equal(national.evaluate("matchesNationalWaterQuality([null], 'excellent', QUALITY_FILTER_IDS.excellent)"), undefined);
    assert.equal(national.evaluate("matchesNationalWaterQuality(['excellent', null], 'excellent', QUALITY_FILTER_IDS.excellent)"), true);
    national.evaluate('nationalFilters.applyProfile({}); renderBeachFilterSummary();');
    assert.match(national.nodes.get("beachFilterCount").textContent, /\(958\/958\)/);
    national.evaluate('{ const group = [carcavelos, east, west]; const attributes = group.map(beach => beach.resolvedAttributes); ' +
        'group.forEach((beach, i) => { beach.resolvedAttributes = {toilets: {state: i === 0 ? "present" : "absent"}}; }); ' +
        'beachFilterModes.set("beachFilterToilets", "include"); renderBeachFilterSummary(); ' +
        'group.forEach((beach, i) => { beach.resolvedAttributes = attributes[i]; }); beachFilterModes.clear(); }');
    assert.match(national.nodes.get("beachFilterCount").textContent, /beachFilterParentOnly/);
    assert.equal(national.evaluate('beaches.filter(beach => beach.scope === "mainland" && beach.identityRole !== "parent").length'), 644);

    const lab = makeApp("", {catalogue: "legacy"});
    await lab.evaluate("initializeData()");
    assert.deepEqual(lab.fetches, ["data/areas.json", "data/beaches.json"]);
    assert.equal(lab.evaluate("beaches.length"), 35);

    const withoutAttributes = makeApp("", {}, [
        "data/mainland-beach-attributes.json", "data/mainland-mapped-food-listings.json", "data/mainland-surf-school-listings.json"
    ]);
    await withoutAttributes.evaluate("initializeData()");
    await withoutAttributes.evaluate(`selectBeach(${JSON.stringify(sulId)})`);
    assert.equal(withoutAttributes.nodes.get("selectedBeachName").textContent, "Praia do Sul");
    assert.equal(withoutAttributes.nodes.get("beachAttributes").hidden, true);
    assert.equal(withoutAttributes.nodes.get("beachAttributeBlueFlagRow").hidden, true);
    assert.equal(withoutAttributes.nodes.get("beachAttributeBlueFlag").textContent, "");
    assert.equal(withoutAttributes.nodes.get("beachAttributeSources").hidden, true);
    await withoutAttributes.evaluate('selectBeach("1df5cdd4-1c62-4ccb-9eed-27d05946b04f")');
    assert.equal(withoutAttributes.nodes.get("beachAttributes").hidden, false);
    assert.equal(withoutAttributes.nodes.get("beachAttributesYear").hidden, true);
    assert.equal(withoutAttributes.nodes.get("beachAttributeAmphibiousChairRow").hidden, false);

    const routingApp = makeApp("");
    await routingApp.evaluate("initializeData()");
    routingApp.evaluate(`
        initializeNearbyFinder();
        setNearbyOrigin(beaches[0], "nearbyUseBeach");
        const [shorter, faster, disconnected] = beaches;
        loadNearbyRouteBatch = async () => [
            {beach: shorter, distance: 18, time: 23},
            {beach: faster, distance: 22, time: 19},
            {beach: disconnected}
        ];
    `);
    const routingLimit = routingApp.nodes.get("nearbyRadius");
    const routingResults = routingApp.nodes.get("nearbyResults");
    const routingStatus = routingApp.nodes.get("nearbyResultStatus");
    const routingSearch = routingApp.nodes.get("nearbySearch");
    routingLimit.valueAsNumber = 20;
    await routingSearch.click();
    assert.equal(routingResults.children[0].children[0].children[1].textContent.split(" · ")[0], "19\u00a0min");
    assert.equal(routingStatus.textContent, "nearbySomeRoutesMissing");
    const measure = routingApp.nodes.get("nearbyMeasure");
    measure.value = "distance";
    measure.change();
    assert.equal(routingResults.hidden, true);
    routingLimit.valueAsNumber = 20;
    await routingSearch.click();
    assert.equal(routingResults.children[0].children[0].children[1].textContent.split(" · ")[0], "18\u00a0km");
    routingLimit.value = "20";
    routingApp.evaluate('appState.settings.distanceUnit = "mi"; renderNearbyResults();');
    assert.equal(routingApp.nodes.get("nearbyDistanceOption").textContent, "mi");
    assert.ok(Math.abs(Number(routingLimit.value) - 20 / 1.609344) < 1e-6);
    routingLimit.valueAsNumber = Number(routingLimit.value);
    await routingSearch.click();
    assert.equal(routingResults.children[0].children[0].children[1].textContent.split(" · ")[0], "11.2\u00a0mi");
    routingApp.evaluate("loadNearbyRouteBatch = async () => [{beach: disconnected}]");
    await routingSearch.click();
    assert.equal(routingStatus.textContent, "nearbyNoRoutes");
    routingApp.evaluate("loadNearbyRouteBatch = async () => { throw new Error('Offline'); }");
    await routingSearch.click();
    assert.equal(routingStatus.textContent, "nearbyRoutingUnavailable");
    routingApp.evaluate("let finishRoute; loadNearbyRouteBatch = () => new Promise(resolve => { finishRoute = resolve; });");
    const staleSearch = routingSearch.click();
    routingApp.evaluate('setNearbyOrigin(beaches[1], "nearbyUseBeach"); finishRoute([{beach: shorter, distance: 18, time: 23}]);');
    await staleSearch;
    assert.equal(routingResults.hidden, true);
    assert.equal(routingSearch.disabled, false);
}

async function benchmarkCatalogue() {
    const timings = {mainland: [], national: []};
    for (let run = 0; run < 25; run++) {
        const variants = run % 2 ? ["mainland", "national"] : ["national", "mainland"];
        for (const variant of variants) {
            const app = makeApp(variant === "national" ? "?catalogue=national" : "");
            const measure = async work => {
                const start = performance.now();
                await work();
                return performance.now() - start;
            };
            const startup = await measure(async () => {
                await app.evaluate("initializeData()");
                app.evaluate("populateRegions(); const filters = initializeBeachAttributeFilters();");
            });
            const mapOpen = await measure(() => app.evaluate(`
                const layers = new Set();
                window.L = {
                    map() { return {on() {}, hasLayer: marker => layers.has(marker),
                        removeLayer: marker => layers.delete(marker), closePopup() {}, fitBounds() {}}; },
                    divIcon: options => options,
                    marker() { return {bindPopup() { return this; }, addTo() { layers.add(this); }}; },
                    tileLayer() { return {on() {}, addTo() {}}; }
                };
                document.getElementById("beachMapFinder").open = true;
                const opening = showBeachMap();
                document.head.children.forEach(asset => asset.onload());
                opening;
            `));
            const filtering = await measure(() => app.evaluate(`
                filters.applyProfile({modes: {beachFilterToilets: "include", beachFilterShowers: "exclude"}});
            `));
            const typing = await measure(() => app.evaluate(`findBeachesByName("pra"); findBeachesByName("praia");`));
            if (run >= 5) timings[variant].push({startup, mapOpen, filtering, typing});
            if (run === 24) {
                const bodies = app.fetches.map(file => fs.readFileSync(path.join(root, file)));
                app.evaluate(`
                    const sample = beaches.slice(0, 6).map(beach => beach.id);
                    appState.settings.startupBeach = sample[1];
                    appState.favorites = sample;
                    saveSettings(); saveFavorites(); saveSelectedBeach(sample[0]); saveRecentBeachIds(sample);
                    localStorage.setItem(BEACH_PROFILES_STORAGE_KEY, JSON.stringify([{name: "Beach access",
                        filters: {modes: {beachFilterToilets: "include", beachFilterShowers: "exclude"}}}]));
                `);
                const storage = [...app.stored].map(([key, value]) => key + value).join("");
                console.log(JSON.stringify({variant, requests: bodies.length,
                    rawBytes: bodies.reduce((sum, body) => sum + body.length, 0),
                    gzipBytes: bodies.reduce((sum, body) => sum + gzipSync(body).length, 0),
                    markers: app.evaluate("beachMapMarkers.size"), activeFilterPins: app.evaluate("layers.size"),
                    storageKeys: app.stored.size, storageUtf16Bytes: storage.length * 2}, null, 2));
            }
        }
    }
    for (const [variant, samples] of Object.entries(timings)) {
        const results = Object.fromEntries(Object.keys(samples[0]).map(key => {
            const sorted = samples.map(sample => sample[key]).sort((a, b) => a - b);
            return [key, {median: Number(((sorted[9] + sorted[10]) / 2).toFixed(2)), p95: Number(sorted[18].toFixed(2))}];
        }));
        console.log(JSON.stringify({variant, samples: samples.length, milliseconds: results}, null, 2));
    }
}

async function checkOffshoreModel() {
    let request;
    let modelLatitude = 38.65;
    const context = vm.createContext({
        fetch: async url => {
            request = new URL(url);
            return {ok: true, json: async () => ({latitude: modelLatitude, longitude: -9.45,
                current: {sea_surface_temperature: 19}, hourly: {}, daily: {}})};
        },
        getTemperatureSymbol: () => "°C", getWindSpeedSymbol: () => "km/h", getWaveHeightSymbol: () => "m",
        convertTemperature: value => value, convertWindSpeed: value => value,
        convertWaveHeight: value => value, convertTideHeight: value => value,
        translate: key => key, HYDROGRAPHIC_ZERO_OFFSET: 2.08
    });
    vm.runInContext(read("src/js/marineService.js") + "\n" + read("src/js/dashboardCharts.js"), context);
    const model = await vm.runInContext("getCurrentMarineConditions({latitude: 38.7, longitude: -9.4}, {offshoreReference: true})", context);
    assert.equal(request.searchParams.get("cell_selection"), "sea");
    assert.equal(request.searchParams.get("current").includes("sea_level_height_msl"), true);
    assert.equal(request.searchParams.get("hourly").includes("sea_level_height_msl"), true);
    assert.equal(model.modelLatitude, 38.65);
    assert.equal(model.modelLongitude, -9.45);
    modelLatitude = 95;
    await assert.rejects(vm.runInContext(
        "getCurrentMarineConditions({latitude: 38.7, longitude: -9.4}, {offshoreReference: true})", context),
        /Invalid offshore marine model grid/);
    modelLatitude = 38.65;
    const seriesIds = scope => vm.runInContext(`JSON.stringify(buildForecastChartSeries({
        marineScope: ${JSON.stringify(scope)}, marine: {hourly: {tide: {seaLevel: [1, 2]}}}
    })[2].map(series => series.id))`, context);
    assert.deepEqual(JSON.parse(seriesIds("offshore-reference")), ["waterTemperature", "surfHeight", "tideLabel"]);
    assert.ok(JSON.parse(seriesIds(null)).includes("tideLabel"));
    await vm.runInContext("getCurrentMarineConditions({latitude: 38.7, longitude: -9.4})", context);
    assert.equal(request.searchParams.get("cell_selection"), null);
    assert.equal(request.searchParams.get("hourly").includes("sea_level_height_msl"), true);
}

async function checkAzoresWeatherRequests() {
    const requests = [];
    const context = vm.createContext({URL, URLSearchParams, AbortController, setTimeout, clearTimeout,
        fetch: async url => { requests.push(new URL(url)); return {ok:false, status:503}; }});
    vm.runInContext(read("src/js/weatherService.js"), context);
    await assert.rejects(vm.runInContext('getCurrentWeather({id:"azores", latitude:37.7, longitude:-25.6, timeZone:"Atlantic/Azores"})', context));
    assert.equal(requests.length, 2);
    assert.ok(requests.every(url => url.searchParams.get("timezone") === "Atlantic/Azores"));
}

async function checkLiveMarineReturn() {
    const preview = makeApp("?catalogue=national", {}, [], fetch);
    await preview.evaluate("initializeData()");
    preview.evaluate(read("src/js/marineService.js"));
    await preview.evaluate('selectBeach(beaches.find(beach => beach.name === "Aldeia do Mato").id)');
    assert.equal(preview.fetches.filter(url => url.includes("marine-api.open-meteo.com")).length, 0);
    assert.equal(preview.nodes.get("dashboardSeaSection").hidden, true);

    for (const [id, point] of Object.entries(carcavelosPoints)) {
        await preview.evaluate(`selectBeach(${JSON.stringify(id)})`);
        assert.equal(preview.nodes.get("dashboardSeaSection").hidden, false);
        assert.equal(preview.evaluate("currentDashboardData.marineStatus"), "ready");
        const request = new URL(preview.fetches.at(-1));
        assert.equal(Number(request.searchParams.get("latitude")), point.latitude);
        assert.equal(Number(request.searchParams.get("longitude")), point.longitude);
        assert.equal(request.searchParams.get("cell_selection"), "sea");
        assert.equal(preview.evaluate("Number.isFinite(currentDashboardData.marine.sea.temperature)"), true);
        assert.equal(preview.evaluate("Number.isFinite(currentDashboardData.marine.waves.height)"), true);
        assert.equal(preview.evaluate("Number.isFinite(currentDashboardData.tide.currentHeight)"), true);
        const grid = JSON.parse(preview.evaluate("JSON.stringify([currentDashboardData.marine.modelLatitude, currentDashboardData.marine.modelLongitude])"));
        assert.ok(grid.every(Number.isFinite));
        console.log(point.canonicalName, "request", point.latitude, point.longitude, "model grid", ...grid);
    }
    for (const name of ["Poças Sul dos Mosteiros", "Poças de São Roque", "Poças do Gomes - Doca do Cavacas", "Praia de Albarquel", "Praia Amoreira - Rio"]) {
        await preview.evaluate(`selectBeach(beaches.find(beach => beach.name === ${JSON.stringify(name)}).id)`);
        assert.equal(preview.evaluate("currentDashboardData.marineStatus"), "ready", name);
        assert.equal(preview.evaluate("currentDashboardData.marineScope"), "offshore-reference", name);
        assert.ok(preview.evaluate("Number.isFinite(currentDashboardData.tide.currentHeight)"), name);
        const point = JSON.parse(preview.evaluate("JSON.stringify(currentDashboardData.beach)"));
        const latest = new URL(preview.fetches.at(-1));
        assert.equal(Number(latest.searchParams.get("latitude")), point.latitude, name);
        assert.equal(Number(latest.searchParams.get("longitude")), point.longitude, name);
        assert.equal(latest.searchParams.get("cell_selection"), "sea", name);
        if (["Poças Sul dos Mosteiros", "Poças de São Roque"].includes(name)) {
            assert.equal(preview.evaluate("currentDashboardData.marineGridConcern"), "land-barrier", name);
        }
        console.log(name, "model grid",
            preview.evaluate("currentDashboardData.marine.modelLatitude"),
            preview.evaluate("currentDashboardData.marine.modelLongitude"),
            preview.evaluate("currentDashboardData.marineGridConcern ?? 'no flag'"));
    }
    assert.equal(preview.fetches.filter(url => url.includes("marine-api.open-meteo.com")).length, 8);
    console.log("Live inland-to-Carcavelos and both sections passed for offshore forecasts and sea level.");
}

async function checkPackagedFilterVectors(pathToVectors) {
    const {single, pairs} = JSON.parse(fs.readFileSync(pathToVectors, "utf8"));
    const app = makeApp("?catalogue=national");
    const check = ({state, mode, pass, discloseUnknown}) => {
        const value = JSON.stringify({resolvedAttributes: {toilets: {state}}});
        const actual = app.evaluate("(() => { beachFilterModes.clear(); beachFilterModes.set('beachFilterToilets', " +
            JSON.stringify(mode) + "); return [matchesBeachAttributeFilters(" + value + "), " +
            "unknownBeachFilterConditions(" + value + ").length > 0]; })()");
        assert.equal(actual[0], pass);
        assert.equal(actual[1], discloseUnknown);
    };
    single.forEach(check);
    for (const {first, second, pass} of pairs) {
        const value = JSON.stringify({resolvedAttributes: {toilets: {state:first.state}, showers: {state:second.state}}});
        const modes = JSON.stringify([["beachFilterToilets", first.mode], ["beachFilterShowers", second.mode]]);
        assert.equal(app.evaluate("(() => { beachFilterModes.clear(); for (const [key, mode] of " + modes +
            ") beachFilterModes.set(key, mode); return matchesBeachAttributeFilters(" + value + "); })()"), pass);
    }
    console.log("Passed " + single.length + " single and " + pairs.length + " paired packaged filter vectors.");
}

const vectorArgument = process.argv.indexOf("--filter-vectors");
module.exports = {makeApp};
if (require.main === module) (vectorArgument >= 0 ? checkPackagedFilterVectors(process.argv[vectorArgument + 1]) : process.argv.includes("--benchmark") ? benchmarkCatalogue() : process.argv.includes("--live-marine") ? checkLiveMarineReturn() : checkCatalogue().then(checkOffshoreModel).then(checkAzoresWeatherRequests).then(checkGpsMarineGate).then(() =>
    console.log("Catalogue migration, browsing, favourites, Dashboard display, and preview compatibility passed."))).catch(
    error => { console.error(error); process.exitCode = 1; });
