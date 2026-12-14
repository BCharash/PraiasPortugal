//--------------------------------------------------
// Application Data
//--------------------------------------------------

let areas = [];
let beaches = [];
let beachesById = new Map();
let areasById = new Map();
const catalogueRoute = new URLSearchParams(location.search).get("catalogue");
const catalogueConfig = document.documentElement.dataset;
const useCataloguePreview = catalogueRoute === "preview";
const useIsolatedNationalPreview = catalogueRoute === "national";
const useNationalCataloguePreview = useIsolatedNationalPreview ||
    (catalogueRoute === null && catalogueConfig.catalogueDefault === "national");
const nationalRelease = catalogueConfig.catalogueRelease;
let nationalReleaseManifest;
const legacyBeachIds = new Map();
let beachCatalogueScope = "";

function matchesBeachCatalogueScope(record) {
    return !beachCatalogueScope || record.scope === beachCatalogueScope;
}

function nationalPreviewStorageKey(key) {
    return useIsolatedNationalPreview ? key.replace("praiasDePortugal", "praiasDePortugalNationalPreview") : key;
}

function readCatalogueStorage(key) {
    const stored = localStorage.getItem(key);
    if (stored !== null || !useIsolatedNationalPreview) return stored;
    return localStorage.getItem(key.replace("praiasDePortugalNationalPreview", "praiasDePortugal"));
}

async function readVerifiedCatalogueAsset(url, expectedHash) {
    for (const cache of ["default", "reload"]) {
        const response = await fetch(url, {cache});
        if (!response.ok) throw new Error("Catalogue asset unavailable: " + url);
        const bytes = await response.arrayBuffer();
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
        const sha256 = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
        if (sha256 === expectedHash) return JSON.parse(new TextDecoder().decode(bytes));
    }
    throw new Error("Catalogue asset failed release verification: " + url);
}

async function fetchNationalCatalogueAsset(file) {
    if (!nationalRelease) {
        const response = await fetch("data/v098/" + file);
        if (!response.ok) throw new Error("Catalogue asset unavailable: " + file);
        return response.json();
    }

    if (!/^[a-f0-9]{64}$/.test(nationalRelease)) throw new Error("Invalid catalogue release");
    const base = "data/releases/" + nationalRelease + "/";
    nationalReleaseManifest ??= readVerifiedCatalogueAsset(base + "manifest.json", nationalRelease)
        .catch(error => {
            nationalReleaseManifest = undefined;
            throw error;
        });
    const manifest = await nationalReleaseManifest;
    const hash = Object.hasOwn(manifest.assets ?? {}, file) ? manifest.assets[file] : null;
    if (manifest.schemaVersion !== 1 || typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash)) {
        throw new Error("Missing catalogue asset in release: " + file);
    }
    return readVerifiedCatalogueAsset(base + file, hash);
}

//--------------------------------------------------
// Data Initialization
//--------------------------------------------------

async function initializeData() {
    if (document.documentElement.dataset.catalogue !== "legacy") {
        if (useNationalCataloguePreview) {
            const catalogue = await fetchNationalCatalogueAsset("discovery.json");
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

function catalogueAttributeSummary(beach) {
    const fields = beach.attributes ?? {};
    const fact = key => fields[key]?.state === "present" ? true : fields[key]?.state === "absent" ? false : undefined;
    const facilityKeys = ["toilets", "showers", "parking", "firstAid", "beachSupport", "bathingSupport", "beachAccessibility", "amphibiousChair"];
    return {season: beach.season, seasonalSupervision: fact("seasonalSupervision"), accessibleParking: fact("accessibleParking"),
        blueFlag: fields.blueFlag?.awardYears?.includes(beach.attributeYear) ? fact("blueFlag") : undefined,
        apaFacilities: Object.fromEntries(facilityKeys.map(key => [key, fact(key)]))};
}

// Reviewed browse directions only. Representative points remain the data used by maps and providers.
const VILA_DO_BISPO_EASTWARD = new Set([
    "a352bd10-608e-531c-b9ed-70a30499d26c", // Baleeira
    "cea583f1-201a-5947-a4b7-2da9617d41ab", // Rebolinhos
    "56c58663-322e-5c25-8aae-12214ce99456", // Furnas
    "80b0383a-35ed-55c3-af7c-25f0d1906e94", // Figueira
    "ede5bceb-e420-5085-b8a5-4320ca41ddf2", // Salema
    "d5434181-1854-5ab7-b8b9-d35524bfd29f", // Boca do Rio
    "221f2ca0-616a-5948-9b19-0d0bc0cba03f", // Cabanas Velhas
    "23bb9d1f-5fd9-56fe-b3e6-26951f980a03" // Burgau
]);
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
    const identities = new Map(catalogue.identities.map(beach => [beach.beachId, beach]));
    const catalogueBeaches = catalogue.identities.map(beach => {
        const area = areaById.get(beach.areaId);
        const point = beach.representativePoint;
        const parent = identities.get(beach.parentBeachId);
        const parentDirection = parent?.areaId === beach.areaId ? parent.coastDirection : undefined;
        const reviewedDirection = beach.areaId === "vila-do-bispo" && VILA_DO_BISPO_EASTWARD.has(beach.beachId) ? "east" : undefined;
        if (!area?.region || !Number.isFinite(point?.latitude) || !Number.isFinite(point?.longitude)) {
            throw new Error(`Invalid mainland beach catalogue record: ${beach.beachId}`);
        }
        area.beaches.push(beach.beachId);
        if (beach.legacyId) aliases.set(beach.legacyId, beach.beachId);
        return {
            id: beach.beachId,
            name: beach.preferredName,
            aliases: beach.aliases ?? [],
            territory: beach.territory,
            scope: beach.scope,
            timeZone: beach.timeZone,
            identityRole: beach.identityRole,
            parentBeachId: beach.parentBeachId,
            sectionBeachIds: beach.sectionBeachIds ?? [],
            representativePoint: point,
            waterEnvironment: beach.waterEnvironment,
            surface: beach.surface,
            bathingWaterCodes: beach.bathingWaterCodes ?? [],
            resolvedAttributes: useNationalCataloguePreview ? beach.attributes : undefined,
            attributes: useNationalCataloguePreview ? catalogueAttributeSummary(beach) : attributes?.byBeachId?.[beach.beachId],
            waterQuality: beach.waterQuality,
            attributeYear: beach.attributeYear ?? attributes?.year,
            visitorDetails: beach.visitorDetails ?? visitorDetails?.byBeachId?.[beach.beachId],
            mappedFoodListings: mappedFood?.byBeachId?.[beach.beachId],
            mappedSurfSchools: surfListings?.byBeachId?.[beach.beachId],
            areaName: area.name,
            region: area.region,
            municipality: area.municipality,
            district: area.district,
            coastDirection: beach.coastDirection ?? parentDirection ?? reviewedDirection ?? area.coastDirection,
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


// Reviewed offshore coverage only. Facility, award and visitor evidence remains section-specific.
const REVIEWED_OFFSHORE_SECTIONS = new Set([
    "5490dad6-20e3-5811-afe7-4d10fa1ea0ad",
    "c4efd814-9b0a-5a0f-b6f1-139846dab91d"
]);

function offshoreForecastLocation(beach) {
    if (beach.scope === "mainland-inland") return null;
    const eligible = site => site?.waterEnvironment?.officialCategory === "coastal" &&
        site.waterEnvironment.offshoreForecast === "reference-only";
    if (eligible(beach)) return beach;
    if (beach.waterEnvironment && !["unknown", null].includes(beach.waterEnvironment.officialCategory)) return null;
    if (!REVIEWED_OFFSHORE_SECTIONS.has(beach.id) || beach.identityRole !== "section") return null;
    const parent = findBeach(beach.parentBeachId);
    if (!eligible(parent) || !parent.sectionBeachIds.includes(beach.id)) return null;
    return beach;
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

function getRegionNames(scope) {
    const northernmost = new Map(areas.filter(area => !scope || area.scope === scope).map(area => [area.region, -Infinity]));
    for (const {region, latitude, scope: beachScope} of beaches) {
        if (scope && beachScope !== scope) continue;
        if (northernmost.has(region) && Number.isFinite(latitude)) {
            northernmost.set(region, Math.max(northernmost.get(region), latitude));
        }
    }

    return [...northernmost.keys()].sort((first, second) =>
        northernmost.get(second) - northernmost.get(first) || first.localeCompare(second, "pt")
    );
}

function getRegionGroups() {
    if (!useNationalCataloguePreview || beachCatalogueScope) {
        return [{regions: getRegionNames(beachCatalogueScope).map(name => ({name, value: name}))}];
    }
    return [
        ["mainland", "beachCatalogueMainlandCoastal"],
        ["mainland-inland", "beachCatalogueMainlandInland"],
        ["azores", "beachCatalogueAzores"],
        ["madeira", "beachCatalogueMadeira"]
    ].map(([scope, label]) => ({
        label,
        regions: getRegionNames(scope).map(name => ({name, value: `${scope}::${name}`}))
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
    const [scope, name] = region.includes("::") ? region.split("::") : [beachCatalogueScope, region];
    return areas.filter(area => area.region === name && (!scope || area.scope === scope))
        .map(area => ({area, firstBeach: getBeaches(area.id)[0]}))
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
