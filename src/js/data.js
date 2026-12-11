//--------------------------------------------------
// Application Data
//--------------------------------------------------

let areas = [];
let beaches = [];
const useCataloguePreview = new URLSearchParams(location.search).get("catalogue") === "preview";
const legacyBeachIds = new Map();


//--------------------------------------------------
// Data Initialization
//--------------------------------------------------

async function initializeData() {
    if (document.documentElement.dataset.catalogue !== "legacy") {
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
    const areaById = new Map(catalogue.areas.map(area => [area.areaId, {
        id: area.areaId,
        name: area.name,
        region: area.region,
        municipality: area.municipality,
        district: area.district,
        coastDirection: area.coastDirection,
        beaches: []
    }]));
    const mainlandBeaches = catalogue.identities.map(beach => {
        const area = areaById.get(beach.areaId);
        const point = beach.representativePoint;
        if (!area?.region || !Number.isFinite(point?.latitude) || !Number.isFinite(point?.longitude)) {
            throw new Error(`Invalid mainland beach catalogue record: ${beach.beachId}`);
        }
        area.beaches.push(beach.beachId);
        if (beach.legacyId) legacyBeachIds.set(beach.legacyId, beach.beachId);
        return {
            id: beach.beachId,
            name: beach.preferredName,
            aliases: beach.aliases ?? [],
            attributes: attributes?.byBeachId?.[beach.beachId],
            attributeYear: attributes?.year,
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
    beaches = mainlandBeaches;
    areas = [...areaById.values()].filter(area => area.beaches.length);
}

//--------------------------------------------------
// Domain Lookup
//--------------------------------------------------

function findBeach(id) {

    return beaches.find(
        beach => beach.id === id
    );

}


function findArea(id) {

    return areas.find(
        area => area.id === id
    );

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

function getRegions() {
    const northernmost = new Map(areas.map(area => [area.region, -Infinity]));
    for (const {region, latitude} of beaches) {
        if (northernmost.has(region) && Number.isFinite(latitude)) {
            northernmost.set(region, Math.max(northernmost.get(region), latitude));
        }
    }

    return [...northernmost.keys()].sort((first, second) =>
        northernmost.get(second) - northernmost.get(first) || first.localeCompare(second, "pt")
    );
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
    return areas.filter(area => area.region === region)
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
