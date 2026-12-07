//--------------------------------------------------
// Application Data
//--------------------------------------------------

let areas = [];
let beaches = [];
const useCataloguePreview = new URLSearchParams(location.search).get("catalogue") === "preview";


//--------------------------------------------------
// Data Initialization
//--------------------------------------------------

async function initializeData() {
    if (useCataloguePreview) {
        await initializeCataloguePreview();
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

async function initializeCataloguePreview() {
    const response = await fetch("labs/catalogue/pilot-result.json");
    if (!response.ok) throw new Error("Unable to load the beach catalogue preview.");
    const catalogue = await response.json();
    const areaById = new Map(catalogue.areas.map(area => [area.areaId, {
        id: area.areaId,
        name: area.name,
        region: area.region,
        municipality: area.municipality,
        district: area.district,
        beaches: []
    }]));
    const previewBeaches = catalogue.identities.filter(beach => beach.discoverable).map(beach => {
        const area = areaById.get(beach.areaId);
        const point = beach.representativePoint;
        if (!area?.region || !Number.isFinite(point?.latitude) || !Number.isFinite(point?.longitude)) {
            throw new Error(`Invalid beach catalogue preview record: ${beach.beachId}`);
        }
        area.beaches.push(beach.beachId);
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
    beaches = previewBeaches;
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
 * Return a sorted list of all regions.
 *
 * Returns:
 *     An array containing the unique region names.
 */

function getRegions() {

    return [
        ...new Set(
            areas.map(
                area => area.region
            )
        )
    ].sort();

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
