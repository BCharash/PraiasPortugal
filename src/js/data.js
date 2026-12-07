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


    const beachResponse =
        await fetch("data/beaches.json");

    beaches =
        await beachResponse.json();

}

async function initializeMainlandCatalogue() {
    const response = await fetch("data/mainland-catalogue.json");
    if (!response.ok) throw new Error("Unable to load the mainland beach catalogue.");
    const catalogue = await response.json();
    const areaById = new Map(catalogue.areas.map(area => [area.areaId, {
        id: area.areaId,
        name: area.name,
        region: area.region,
        municipality: area.municipality,
        district: area.district,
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
            region: area.region,
            municipality: area.municipality,
            district: area.district,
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
 * Return the areas in a region.
 *
 * Parameters:
 *     region - The region to search.
 *
 * Returns:
 *     An array of areas.
 */

function getAreas(region) {

    return areas.filter(
        area => area.region === region
    );

}


/*
 * Return the beaches belonging to an area.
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
        );

}
