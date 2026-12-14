//--------------------------------------------------
// Application Data
//--------------------------------------------------

let areas = [];
let beaches = [];
let beachesById = new Map();
let areasById = new Map();
const useCataloguePreview = new URLSearchParams(location.search).get("catalogue") === "preview";
const useNationalCataloguePreview = new URLSearchParams(location.search).get("catalogue") === "national";
const legacyBeachIds = new Map();
const BEACH_TERRITORIES = new Set(["mainland", "azores", "madeira"]);
const WATER_ENVIRONMENT_LABELS = {
    coastal: "beachEnvironmentCoastal", transitional: "beachEnvironmentTransitional",
    river: "beachEnvironmentRiver", lake: "beachEnvironmentLake",
    reservoir: "beachEnvironmentReservoir", unclassified: "beachEnvironmentUnclassified"
};
const WATER_ENVIRONMENT_CATEGORIES = {
    coastal: "coastal", transitional: "transitional",
    river: "river", stream: "river", "river-channel": "river", "impounded-river": "river",
    "impounded-stream": "river", "impounded-stream-pools": "river", "stream-and-rock-pools": "river",
    "stream-pool": "river", "constructed-river-pool": "river",
    lake: "lake", lagoon: "lake", "freshwater-lagoon": "lake", reservoir: "reservoir"
};
let beachTerritory = "";
let beachWaterEnvironment = "";

function classifyBeachWaterEnvironment(environment) {
    const category = Object.hasOwn(WATER_ENVIRONMENT_CATEGORIES, environment?.candidate)
        ? WATER_ENVIRONMENT_CATEGORIES[environment.candidate] : "unclassified";
    const confidence = category === "unclassified" ? "unknown"
        : environment.evidenceState === "confirmed" ? "confirmed" : "provisional";
    return {category, confidence};
}

function matchesBeachWaterEnvironment(beach) {
    const {category} = beach.physicalWaterEnvironment;
    return !beachWaterEnvironment || category === beachWaterEnvironment ||
        (category === "unclassified" && beachWaterEnvironment !== "unclassified");
}

function matchesBeachCatalogueScope(beach) {
    if (!useNationalCataloguePreview) return true;
    return (!beachTerritory || beach.territory === beachTerritory) && matchesBeachWaterEnvironment(beach);
}

function matchesBeachDiscovery(beach) {
    return matchesBeachCatalogueScope(beach) && matchesBeachAttributeFilters(beach);
}
function nationalPreviewStorageKey(key) {
    return useNationalCataloguePreview ? key.replace("praiasDePortugal", "praiasDePortugalNationalPreview") : key;
}

function readCatalogueStorage(key) {
    const stored = localStorage.getItem(key);
    if (stored !== null || !useNationalCataloguePreview) return stored;
    return localStorage.getItem(key.replace("praiasDePortugalNationalPreview", "praiasDePortugal"));
}

//--------------------------------------------------
// Data Initialization
//--------------------------------------------------

async function initializeData() {
    if (document.documentElement.dataset.catalogue !== "legacy") {
        if (useNationalCataloguePreview) {
            const response = await fetch("data/v098/discovery.json");
            if (!response.ok) throw new Error("Unable to load the v0.98 national catalogue preview.");
            const catalogue = await response.json();
            if (catalogue.schemaVersion !== 1 || catalogue.version !== "0.98") {
                throw new Error("Unsupported national catalogue preview.");
            }
            installBeachCatalogue(catalogue);
            return;
        }
        await initializeMainlandCatalogue();
        return;
    }

    const areaResponse =
        await fetch("data/areas.json");

    areas =
        await areaResponse.json();
    for (const area of areas) {
        if (area.region === "Algarve" || ["Cascais", "Oeiras"].includes(area.municipality)) {
            area.coastDirection = "east";
        }
    }


    const beachResponse =
        await fetch("data/beaches.json");

    beaches =
        await beachResponse.json();
    areasById = new Map(areas.map(area => [area.id, area]));
    beachesById = new Map(beaches.map(beach => [beach.id, beach]));

}

async function initializeMainlandCatalogue() {
    const attributesRequest = fetch("data/mainland-beach-attributes.json")
        .then(response => response.ok ? response.json() : null)
        .catch(() => null);
    const visitorDetailsRequest = fetch("data/mainland-beach-visitor-details.json")
        .then(response => response.ok ? response.json() : null)
        .catch(() => null);
    const mappedFoodRequest = fetch("data/mainland-mapped-food-listings.json")
        .then(response => response.ok ? response.json() : null)
        .catch(() => null);
    const surfListingsRequest = fetch("data/mainland-surf-school-listings.json")
        .then(response => response.ok ? response.json() : null)
        .catch(() => null);
    const response = await fetch("data/mainland-catalogue.json");
    if (!response.ok) throw new Error("Unable to load the mainland beach catalogue.");
    const catalogue = await response.json();
    const [attributes, visitorDetails, mappedFood, surfListings] = await Promise.all([
        attributesRequest, visitorDetailsRequest, mappedFoodRequest, surfListingsRequest
    ]);
    installBeachCatalogue(catalogue, {attributes, visitorDetails, mappedFood, surfListings});
}

function installBeachCatalogue(catalogue, {attributes, visitorDetails, mappedFood, surfListings} = {}) {
    const aliases = new Map();
    const areaById = new Map(catalogue.areas.map(area => [area.areaId, {
        id: area.areaId,
        name: area.name,
        region: area.region,
        municipality: area.municipality,
        district: area.district,
        territory: area.territory,
        scope: area.scope,
        coastDirection: area.coastDirection,
        beaches: []
    }]));
    const catalogueBeaches = catalogue.identities.map(beach => {
        const area = areaById.get(beach.areaId);
        const point = beach.representativePoint;
        if (!area?.region || !Number.isFinite(point?.latitude) || !Number.isFinite(point?.longitude)) {
            throw new Error(`Invalid mainland beach catalogue record: ${beach.beachId}`);
        }
        area.beaches.push(beach.beachId);
        if (beach.legacyId) aliases.set(beach.legacyId, beach.beachId);
        return {
            id: beach.beachId,
            name: beach.preferredName,
            aliases: beach.aliases ?? [],
            areaId: beach.areaId,
            territory: beach.territory,
            scope: beach.scope,
            timeZone: beach.timeZone,
            identityRole: beach.identityRole,
            parentBeachId: beach.parentBeachId,
            sectionBeachIds: beach.sectionBeachIds ?? [],
            representativePoint: point,
            waterEnvironment: beach.waterEnvironment,
            physicalWaterEnvironment: useNationalCataloguePreview ? classifyBeachWaterEnvironment(beach.waterEnvironment) : undefined,
            bathingWaterCodes: beach.bathingWaterCodes ?? [],
            resolvedAttributes: useNationalCataloguePreview ? beach.attributes : undefined,
            attributes: attributes?.byBeachId?.[beach.beachId],
            attributeYear: beach.attributeYear ?? attributes?.year,
            visitorDetails: visitorDetails?.byBeachId?.[beach.beachId],
            mappedFoodListings: mappedFood?.byBeachId?.[beach.beachId],
            mappedSurfSchools: surfListings?.byBeachId?.[beach.beachId],
            areaName: area.name,
            region: area.region,
            municipality: area.municipality,
            district: area.district,
            coastDirection: beach.coastDirection ?? area.coastDirection,
            latitude: point.latitude,
            longitude: point.longitude
        };
    });
    legacyBeachIds.clear();
    for (const [slug, id] of aliases) legacyBeachIds.set(slug, id);
    beaches = catalogueBeaches;
    areas = [...areaById.values()].filter(area => area.beaches.length);
    areasById = new Map(areas.map(area => [area.id, area]));
    beachesById = new Map(beaches.map(beach => [beach.id, beach]));
}

//--------------------------------------------------
// Domain Lookup
//--------------------------------------------------

function findBeach(id) {
    return beachesById.get(id);
}


function findArea(id) {
    return areasById.get(id);
}


//--------------------------------------------------
// Data Queries
//--------------------------------------------------

/*
 * Return the regions north to south, using each region's northernmost beach.
 *
 * Returns:
 *     An array containing the unique region names.
 */

function getRegionNames(scope, candidates = beaches) {
    const northernmost = new Map(useNationalCataloguePreview ? [] : areas.map(area => [area.region, -Infinity]));
    for (const {region, latitude, scope: beachScope} of beaches) {
        if (scope && beachScope !== scope) continue;
        if (!useNationalCataloguePreview && !northernmost.has(region)) continue;
        if (region && Number.isFinite(latitude)) {
            northernmost.set(region, Math.max(northernmost.get(region) ?? -Infinity, latitude));
        }
    }

    return [...northernmost.keys()].sort((first, second) =>
        northernmost.get(second) - northernmost.get(first) || first.localeCompare(second, "pt")
    );
}

function getRegionGroups() {
    if (!useNationalCataloguePreview) {
        return [{regions: getRegionNames().map(name => ({name, value: name}))}];
    }
    const candidates = beaches.filter(matchesBeachDiscovery);
    const groups = [
        ["mainland", "mainland", "beachCatalogueMainlandCoastal"],
        ["mainland-inland", "mainland", "beachCatalogueMainlandInland"],
        ["azores", "azores", "beachCatalogueAzores"],
        ["madeira", "madeira", "beachCatalogueMadeira"]
    ];
    return groups.filter(([, territory]) => !beachTerritory || territory === beachTerritory)
        .map(([scope, , label]) => ({
            label: !beachTerritory || beachTerritory === "mainland" ? label : null,
            regions: getRegionNames(scope, candidates).map(name => ({name, value: scope + "::" + name}))
        }));
}
function getRegions() {
    return getRegionGroups().flatMap(group => group.regions.map(region => region.value));
}
/*
 * Return the areas in coastal order using their first beach in that direction.
 *
 * Parameters:
 *     region - The region to search.
 *
 * Returns:
 *     An array of areas.
 */

function getAreas(region) {
    const [scope, name] = region.includes("::") ? region.split("::") : ["", region];
    return areas.filter(area => area.region === name && (!scope || area.scope === scope))
        .map(area => ({area, firstBeach: getBrowseBeaches(area.id)[0]}))
        .filter(group => !useNationalCataloguePreview || group.firstBeach)
        .sort((first, second) => compareCoast(first.firstBeach, second.firstBeach,
            first.area.coastDirection, second.area.coastDirection) ||
            first.area.name.localeCompare(second.area.name, "pt"))
        .map(({area}) => area);
}

function compareCoast(first, second, firstDefault, secondDefault = firstDefault) {
    if (!first || !second) return Number(!first) - Number(!second);
    const firstEast = (first.coastDirection ?? firstDefault) === "east";
    const secondEast = (second.coastDirection ?? secondDefault) === "east";
    if (firstEast !== secondEast) return Number(firstEast) - Number(secondEast);
    return firstEast ? first.longitude - second.longitude : second.latitude - first.latitude;
}

/*
 * Return the beaches belonging to an area in coastal order.
 *
 * Parameters:
 *     areaId - The area to search.
 *
 * Returns:
 *     An array of beach objects.
 */

function getBeaches(areaId) {

    const area =
        findArea(areaId);


    if (!area)
        return [];

    return area.beaches
        .map(
            beachId =>
                findBeach(beachId)
        )
        .filter(
            beach =>
                beach !== undefined
        )
        .sort((first, second) =>
            compareCoast(first, second, area.coastDirection) ||
            first.name.localeCompare(second.name, "pt")
        );

}

function getBrowseBeaches(areaId) {
    const candidates = getBeaches(areaId);
    return useNationalCataloguePreview ? candidates.filter(matchesBeachDiscovery) : candidates;
}