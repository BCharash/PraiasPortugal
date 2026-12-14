//--------------------------------------------------
// browse.js
//
// Purpose:
//
// Populate the drop-down lists that allow the
// user to browse beaches.
//
// Responsibilities:
//
// - Populate the Region list.
// - Populate the Area list.
// - Populate the Beach list.
//
// This module should not:
//
// - Load data.
// - Display beach information.
// - Start the application.
//--------------------------------------------------


//--------------------------------------------------
// Browse Helpers
//--------------------------------------------------

/*
 * Add an option to a select control.
 *
 * Parameters:
 *
 * select - The select element to update.
 * value  - The option value.
 * text   - The text displayed to the user.
 */

function addOption(select, value, text) {

    const option =
        document.createElement("option");

    option.value =
        value;

    option.textContent =
        text;

    select.appendChild(option);

}

function beachSearchKey(value) {
    return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const beachSearchNames = new WeakMap();

function findBeachesByName(query) {
    const key = beachSearchKey(query);
    if (!key) return [];

    return beaches.flatMap(beach => {
        let names = beachSearchNames.get(beach);
        if (!names) {
            names = [beach.name, ...(beach.aliases ?? [])].map(beachSearchKey);
            beachSearchNames.set(beach, names);
        }
        return names.some(name => name.includes(key)) ? [{beach, exact: names.includes(key)}] : [];
    }).sort((first, second) => Number(second.exact) - Number(first.exact) ||
        first.beach.name.localeCompare(second.beach.name, "pt") ||
        first.beach.areaName.localeCompare(second.beach.areaName, "pt"))
        .map(({beach}) => beach);
}

function renderBeachSearchResults() {
    const input = document.getElementById("beachSearchInput");
    const results = document.getElementById("beachSearchResults");
    const empty = document.getElementById("beachSearchEmpty");
    const matches = findBeachesByName(input.value);
    empty.hidden = !beachSearchKey(input.value) || matches.length > 0;
    results.hidden = matches.length === 0;
    function clearSearch() {
        input.value = "";
        renderBeachSearchResults();
    }
    results.replaceChildren(...matches.map(beach => createBeachResult(beach, clearSearch)));
}

function initializeBeachSearch() {
    document.getElementById("beachSearchInput").addEventListener("input", renderBeachSearchResults);
    renderBeachSearchResults();
}

function initializeRecentBeaches() {
    document.getElementById("clearRecentBeaches").addEventListener("click", () => saveRecentBeachIds([]));
    renderRecentBeaches(loadRecentBeachIds());
}

function renderRecentBeaches(beachIds) {
    const section = document.getElementById("recentBeaches");
    const list = document.getElementById("recentBeachResults");
    section.hidden = beachIds.length === 0;
    list.replaceChildren(...beachIds.map(id => {
        const beach = findBeach(id);
        const item = createBeachResult(beach);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "remove-recent-beach";
        remove.textContent = "×";
        remove.setAttribute("aria-label", `${translate("removeRecentBeach")}: ${beach.name}`);
        remove.addEventListener("click", () => saveRecentBeachIds(loadRecentBeachIds().filter(recent => recent !== id)));
        item.appendChild(remove);
        return item;
    }));
}

function createBeachResult(beach, onOpen, detail = beach.areaName) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const area = document.createElement("span");
    area.textContent = detail;
    button.type = "button";
    button.append(beach.name, area);
    button.addEventListener("click", () => {
        onOpen?.();
        selectBeach(beach.id);
    });
    item.appendChild(button);
    return item;
}


//--------------------------------------------------
// Region Browsing
//--------------------------------------------------

/*
 * Populate the Region drop-down list.
 */

const BEACH_BROWSE_STORAGE_KEY = nationalPreviewStorageKey("praiasDePortugalBeachBrowse");

function setBeachCatalogueScope(territory, waterEnvironment, {persist = true} = {}) {
    beachTerritory = BEACH_TERRITORIES.has(territory) ? territory : "";
    beachWaterEnvironment = Object.hasOwn(WATER_ENVIRONMENT_LABELS, waterEnvironment) ? waterEnvironment : "";
    document.getElementById("beachTerritory").value = beachTerritory;
    document.getElementById("beachWaterEnvironment").value = beachWaterEnvironment;
    if (persist) {
        try {
            localStorage.setItem(BEACH_BROWSE_STORAGE_KEY, JSON.stringify({territory: beachTerritory, waterEnvironment: beachWaterEnvironment}));
        } catch {
            // Browsing still works with session state when storage is unavailable.
        }
    }
    refreshBeachBrowse();
    renderBeachFilterSummary();
    renderNearbyResults();
    renderBeachMapMarkers();
    fitBeachMapToCatalogueScope();
}

function loadBeachCatalogueScope() {
    let saved;
    try {
        saved = JSON.parse(localStorage.getItem(BEACH_BROWSE_STORAGE_KEY));
    } catch {
        // Invalid preferences use the default scope.
    }
    setBeachCatalogueScope(saved?.territory, saved?.waterEnvironment, {persist: false});
}

function syncBeachCatalogueScope(beach) {
    if (matchesBeachCatalogueScope(beach)) return;
    const territory = beachTerritory && beachTerritory !== beach.territory ? beach.territory : beachTerritory;
    const environment = matchesBeachWaterEnvironment(beach) ? beachWaterEnvironment : "";
    setBeachCatalogueScope(territory, environment, {persist: false});
}

function initializeBeachCatalogueScope() {
    if (!useNationalCataloguePreview) return;
    const territory = document.getElementById("beachTerritory");
    const environment = document.getElementById("beachWaterEnvironment");
    const lookup = document.getElementById("beachLookup");
    lookup.before(
        document.getElementById("beachGeographicBrowseHeading"),
        document.getElementById("beachGeographicBrowse"),
        document.getElementById("beachWaterEnvironmentStatus")
    );
    document.getElementById("beachCatalogueScopeControl").hidden = false;
    document.getElementById("beachWaterEnvironmentControl").hidden = false;
    const changeScope = () => setBeachCatalogueScope(territory.value, environment.value);
    territory.addEventListener("change", changeScope);
    environment.addEventListener("change", changeScope);
    loadBeachCatalogueScope();
}

function showBeachInNationalBrowse(beach) {
    if (!matchesBeachDiscovery(beach)) {
        beachSelect.value = "";
        return;
    }
    const region = beach.scope + "::" + beach.region;
    regionSelect.value = region;
    populateAreas(region);
    areaSelect.value = beach.areaId;
    populateBeaches(beach.areaId);
    beachSelect.value = beach.id;
}

function refreshBeachBrowse() {
    populateRegions();
    const beach = findBeach(appState.selectedBeachId);
    if (beach) showBeachInNationalBrowse(beach);
}

function beachWaterEnvironmentText(beach) {
    const environment = beach?.physicalWaterEnvironment;
    if (!environment) return "";
    const name = translate(WATER_ENVIRONMENT_LABELS[environment.category]);
    return environment.confidence === "provisional" ? name + " · " + translate("beachEnvironmentProvisional") : name;
}

function renderSelectedBeachWaterEnvironment(beach) {
    const row = document.getElementById("selectedBeachWaterEnvironment");
    if (!row) return;
    const value = beachWaterEnvironmentText(beach);
    row.hidden = !value;
    document.getElementById("selectedBeachWaterEnvironmentValue").textContent = value;
}
function populateRegions() {
    const groups = getRegionGroups();
    regionSelect.replaceChildren();
    for (const {label, regions} of groups) {
        if (!regions.length) continue;
        const container = label ? document.createElement("optgroup") : regionSelect;
        if (label) {
            container.label = translate(label);
            container.dataset.regionGroupLabel = label;
            regionSelect.appendChild(container);
        }
        for (const {value, name} of regions) addOption(container, value, name);
    }
    const first = groups.find(group => group.regions.length)?.regions[0];
    if (first) {
        regionSelect.value = first.value;
        populateAreas(first.value);
    } else {
        areaSelect.replaceChildren();
        beachSelect.replaceChildren();
    }
}


//--------------------------------------------------
// Area Browsing
//--------------------------------------------------

/*
 * Populate the Area drop-down list for
 * the selected region.
 *
 * Parameters:
 *
 * region - The selected region.
 */

function populateAreas(region) {

    areaSelect.innerHTML =
        "";


    const areas =
        getAreas(region);


    areas.forEach(area => {

        addOption(
            areaSelect,
            area.id,
            area.name
        );

    });


    if (areas.length > 0) {

        areaSelect.value =
            areas[0].id;

        populateBeaches(
            areas[0].id
        );

    }

}


//--------------------------------------------------
// Beach Browsing
//--------------------------------------------------

/*
 * Populate the Beach drop-down list for the
 * selected area.
 *
 * Parameters:
 *
 * areaId - The selected area.
 */

function populateBeaches(areaId) {

    beachSelect.innerHTML =
        "";


    const beaches =
        getBrowseBeaches(areaId);


    //--------------------------------------------------
    // Placeholder
    //--------------------------------------------------

    const placeholder =
        document.createElement("option");

    placeholder.value =
        "";

    placeholder.textContent =
        "Select a beach";

    placeholder.disabled =
        true;

    placeholder.selected =
        true;

    beachSelect.appendChild(
        placeholder
    );


    //--------------------------------------------------
    // Beaches
    //--------------------------------------------------

    beaches.forEach(beach => {

        addOption(
            beachSelect,
            beach.id,
            beachWaterEnvironment && beach.physicalWaterEnvironment?.confidence !== "confirmed"
                ? beach.name + " · " + beachWaterEnvironmentText(beach) : beach.name
        );

    });


    //--------------------------------------------------
    // No beach is selected automatically.
    //
    // The user must explicitly select a beach.
    //--------------------------------------------------

}
