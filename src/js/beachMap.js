// Load the map library only when a map is opened.
const BEACH_MAP_LEAFLET_URL = new URL("../vendor/leaflet-1.9.4/",document.currentScript.src);
const BEACH_MAP_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const beachMapAssets = new Map();
const beachMapMarkers = new Map();
let beachMap = null;
let beachMapOpening = false;
let confirmBeachMapPoint = null;

function beginBeachMapPointPick(onPick) {
    const finder = document.getElementById("beachMapFinder");
    confirmBeachMapPoint = onPick;
    finder.open = true;
    document.getElementById("beachMapPointPicker").hidden = false;
    document.getElementById("beachMap").dataset.pickingOrigin = "";
    beachMap?.closePopup();
    void showBeachMap();
    finder.scrollIntoView({block: "start"});
}

function cancelBeachMapPointPick() {
    confirmBeachMapPoint = null;
    document.getElementById("beachMapPointPicker").hidden = true;
    delete document.getElementById("beachMap").dataset.pickingOrigin;
}

function chooseBeachMapPoint(point) {
    if (!confirmBeachMapPoint || !point) return;
    const onPick = confirmBeachMapPoint;
    cancelBeachMapPointPick();
    document.getElementById("beachMapFinder").open = false;
    onPick({latitude: point.lat, longitude: point.lng});
}

function loadBeachMapAsset(tag, file) {
    if (!beachMapAssets.has(file)) {
        const element = document.createElement(tag);
        const url = new URL(file,BEACH_MAP_LEAFLET_URL).href;
        if (tag === "link") {
            element.rel = "stylesheet";
            element.href = url;
        } else {
            element.src = url;
        }
        const ready = new Promise((resolve, reject) => {
            element.onload = resolve;
            element.onerror = () => {
                element.remove();
                reject(new Error(`Could not load ${file}`));
            };
            document.head.appendChild(element);
        }).catch(error => {
            beachMapAssets.delete(file);
            throw error;
        });
        beachMapAssets.set(file, ready);
    }
    return beachMapAssets.get(file);
}

function loadBeachMapLibrary() {
    return Promise.all([
        loadBeachMapAsset("link", "leaflet.css"),
        loadBeachMapAsset("script", "leaflet.js")
    ]);
}

function createBeachMapPopup(beach) {
    const popup = document.createElement("div");
    popup.className = "beach-map-popup";
    const name = document.createElement("strong");
    name.textContent = beach.name;
    const area = document.createElement("span");
    area.textContent = beach.areaName;
    popup.append(name, area);
    const uncertainty = beachFilterUnknownText(beach);
    if (uncertainty) {
        const note = document.createElement("span");
        note.textContent = uncertainty;
        popup.appendChild(note);
    }
    const open = document.createElement("button");
    open.type = "button";
    open.dataset.i18n = "mapSelectBeach";
    open.textContent = translate("mapSelectBeach");
    open.addEventListener("click", () => {
        selectBeach(beach.id);
        beachMap.closePopup();
    });
    popup.appendChild(open);
    return popup;
}

function renderBeachMapMarkers() {
    if (!beachMap) return;
    beachMap.closePopup();
    for (const [group, marker] of beachMapMarkers) {
        const visible = group.some(beach => matchesBeachCatalogueScope(beach) && matchesBeachAttributeFilters(beach));
        const attached = beachMap.hasLayer(marker);
        if (visible && !attached) marker.addTo(beachMap);
        else if (!visible && attached) beachMap.removeLayer(marker);
    }
}

function beachMapGroups() {
    const groups = new Map();
    for (const beach of beaches) {
        const key = useNationalCataloguePreview ? JSON.stringify([beach.latitude, beach.longitude]) : beach.id;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(beach);
    }
    return groups.values();
}

function createBeachMapGroupPopup(group) {
    const visible = group.filter(beach => matchesBeachCatalogueScope(beach) && matchesBeachAttributeFilters(beach));
    if (visible.length === 1) return createBeachMapPopup(visible[0]);
    const popup = document.createElement("div");
    popup.append(...visible.map(createBeachMapPopup));
    return popup;
}

function fitBeachMapToCatalogueScope() {
    if (!beachMap) return;
    const points = beaches.filter(matchesBeachCatalogueScope).map(beach => [beach.latitude, beach.longitude]);
    if (points.length) beachMap.fitBounds(points, {padding: [24, 24], maxZoom: 14});
    else beachMap.setView([39.5, -8.5], 6);
}

async function showBeachMap() {
    const finder = document.getElementById("beachMapFinder");
    const beachesPage = document.getElementById("beachesPage");
    if (!finder.open || beachesPage.hidden) return;
    if (beachMap) {
        // The container may have been hidden by the disclosure or another tab.
        beachMap.invalidateSize({animate: false});
        return;
    }
    if (beachMapOpening) return;
    beachMapOpening = true;
    const loading = document.getElementById("beachMapLoading");
    const error = document.getElementById("beachMapError");
    const retry = document.getElementById("beachMapRetry");
    const container = document.getElementById("beachMap");
    loading.hidden = false;
    error.hidden = retry.hidden = true;

    try {
        await loadBeachMapLibrary();
        if (!finder.open || beachesPage.hidden) return;

        const leaflet = window.L;
        const tileError = document.getElementById("beachMapTileError");
        container.hidden = false;
        beachMap = leaflet.map(container, {scrollWheelZoom: true});
        beachMap.on("click", event => chooseBeachMapPoint(event.latlng));
        const icon = leaflet.divIcon({className: "beach-map-marker", iconSize: [24, 24]});
        for (const group of beachMapGroups()) {
            const [beach] = group;
            const label = group.map(item => `${item.name} · ${item.areaName}`).join(" / ");
            const marker = leaflet.marker([beach.latitude, beach.longitude], {icon, title: label})
                .bindPopup(() => createBeachMapGroupPopup(group));
            beachMapMarkers.set(group, marker);
        }
        renderBeachMapMarkers();

        fitBeachMapToCatalogueScope();

        const tiles = leaflet.tileLayer(BEACH_MAP_TILES, {
            maxZoom: 19,
            updateWhenIdle: true,
            updateWhenZooming: false,
            attribution: '&copy; <a href="https://osmfoundation.org/wiki/Licence">OpenStreetMap</a> contributors'
        });
        let tileFailed = false;
        tiles.on("loading", () => { tileFailed = false; });
        tiles.on("tileerror", () => { tileFailed = true; });
        tiles.on("load", () => { tileError.hidden = !tileFailed; });
        tiles.addTo(beachMap);
        document.getElementById("beachMapUseCentre").disabled = false;
    } catch (loadError) {
        beachMap?.remove();
        beachMap = null;
        beachMapMarkers.clear();
        container.hidden = true;
        error.hidden = retry.hidden = false;
        console.error("Could not initialize the beach map.", loadError);
    } finally {
        loading.hidden = true;
        beachMapOpening = false;
    }
}
