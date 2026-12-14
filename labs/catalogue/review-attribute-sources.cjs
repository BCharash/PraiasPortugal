// Node 24+. Run with a local directory for source snapshots and the review JSON.
const fs = require("node:fs/promises");
const path = require("node:path");
const {crc32, inflateRawSync} = require("node:zlib");
const {createHash} = require("node:crypto");

const root = path.resolve(__dirname, "../..");
const reviewDir = process.argv[2];
const writeListings = process.argv.includes("--write-listings");
const archiveDate = "261210";
const archive = `https://download.geofabrik.de/europe/portugal/portugal-${archiveDate}-free.shp.zip`;
const surfLayer = "https://geo.turismodeportugal.pt/server/rest/services/TDP/SIGTUR_TurismoNautico/FeatureServer/32";
const apaLayer = "https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer";
const awardList = "https://bandeiraazul.abaae.pt/galardoados/galardoados-2026/";
const fpnOfficial = "https://www.fpn.pt/praias_naturistas.html";
const fpnCustomary = "https://www.fpn.pt/Praias_toleradas.html";
const facilityFields = {
    parking: "estacionamento", toilets: "sanitarios", showers: "duche", firstAid: "posto_socorros",
    bathingSupport: "apoio_balnear", beachSupport: "apoio_praia",
    beachAccessibility: "acessivel", amphibiousChair: "cadeira_anfibia"
};
const foodClasses = new Set(["restaurant", "cafe", "bar", "fast_food", "pub", "biergarten", "ice_cream", "food_court"]);
const foodRadius = 500;
const surfRadius = 1000;
const closedFoodListings = new Set(["noah beach house"]);
const mappedFoodNameAliases = new Map([
    ["amar", "a mar"],
    ["restaurante costa alenjana", "costa alentejana"]
]);

const json = file => fs.readFile(file, "utf8").then(JSON.parse);
const digest = buffer => createHash("sha256").update(buffer).digest("hex");
const normalized = value => String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const beachName = value => normalized(value).replace(/^praia\s+/, "")
    .replace(/\b(da|das|de|do|dos|d)\b/g, "").replace(/\s+/g, " ").trim();

async function snapshot(name, url, range, directory = reviewDir, cachedOnly = false) {
    const file = path.join(directory, name);
    try {
        return await fs.readFile(file);
    } catch (error) {
        if (error.code !== "ENOENT" || cachedOnly) throw error;
    }
    const response = await fetch(url, {
        headers: range ? {Range: `bytes=${range}`} : {},
        signal: AbortSignal.timeout(90000)
    });
    if (range ? response.status !== 206 : !response.ok) {
        await response.body?.cancel();
        throw new Error(`${name}: HTTP ${response.status}`);
    }
    if (range && !range.startsWith("-") && !response.headers.get("content-range")?.startsWith(`bytes ${range}/`)) {
        await response.body?.cancel();
        throw new Error(`${name}: unexpected byte range`);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    await fs.writeFile(file, buffer);
    return buffer;
}

function checkedFeatures(buffer, count, identity = attributes => attributes.OBJECTID ?? attributes.objectid) {
    const response = JSON.parse(buffer);
    if (response.error || response.exceededTransferLimit || !Array.isArray(response.features) ||
        response.features.length !== count) throw new Error("Incomplete ArcGIS snapshot");
    const ids = response.features.map(({attributes}) => identity(attributes));
    if (ids.includes(undefined) || new Set(ids).size !== count) throw new Error("Invalid ArcGIS feature identities");
    return response.features;
}

// ZIP central directory offsets give the byte ranges for the four POI layer files.
async function foodLayers(directory = reviewDir, cachedOnly = false) {
    const tail = await snapshot(`geo-tail-${archiveDate}.bin`, archive, "-65536", directory, cachedOnly);
    const end = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
    if (end < 0) throw new Error("Geofabrik ZIP directory missing");
    const directorySize = tail.readUInt32LE(end + 12);
    const entries = new Map();
    for (let cursor = end - directorySize; cursor < end;) {
        if (tail.readUInt32LE(cursor) !== 0x02014b50) throw new Error("Invalid Geofabrik ZIP directory");
        const nameLength = tail.readUInt16LE(cursor + 28);
        const name = tail.toString("utf8", cursor + 46, cursor + 46 + nameLength);
        entries.set(name, {
            offset: tail.readUInt32LE(cursor + 42), compressed: tail.readUInt32LE(cursor + 20),
            length: tail.readUInt32LE(cursor + 24), checksum: tail.readUInt32LE(cursor + 16)
        });
        cursor += 46 + nameLength + tail.readUInt16LE(cursor + 30) + tail.readUInt16LE(cursor + 32);
    }
    return Promise.all(["gis_osm_pois_free_1", "gis_osm_pois_a_free_1"].map(async layer => {
        const table = entries.get(`${layer}.dbf`);
        const geometry = entries.get(`${layer}.shp`);
        if (!table || !geometry) throw new Error(`Missing POI files for ${layer}`);
        const start = Math.min(table.offset, geometry.offset);
        const last = table.offset > geometry.offset ? table : geometry;
        const rangeEnd = last.offset + last.compressed + 512;
        const bytes = await snapshot(`geo-range-${start}.bin`, archive, `${start}-${rangeEnd}`, directory, cachedOnly);
        function unpack(entry) {
            const offset = entry.offset - start;
            if (bytes.readUInt32LE(offset) !== 0x04034b50 || bytes.readUInt16LE(offset + 8) !== 8) {
                throw new Error(`Unsupported Geofabrik ZIP member in ${layer}`);
            }
            const payload = offset + 30 + bytes.readUInt16LE(offset + 26) + bytes.readUInt16LE(offset + 28);
            const data = inflateRawSync(bytes.subarray(payload, payload + entry.compressed));
            if (data.length !== entry.length || crc32(data) !== entry.checksum) {
                throw new Error(`Geofabrik ZIP checksum or length mismatch in ${layer}`);
            }
            return data;
        }
        return {layer, table: unpack(table), shape: unpack(geometry)};
    }));
}

function readFood({table, shape, layer}) {
    const rows = table.readUInt32LE(4);
    const header = table.readUInt16LE(8);
    const length = table.readUInt16LE(10);
    const fields = new Map();
    let fieldStart = 1;
    for (let pos = 32; table[pos] !== 13; pos += 32) {
        const name = table.toString("ascii", pos, pos + 11).replace(/\0.*$/, "");
        const width = table[pos + 16];
        fields.set(name, [fieldStart, width]);
        fieldStart += width;
    }
    if (fieldStart !== length || shape.readUInt32BE(0) !== 9994) throw new Error(`Invalid POI layer ${layer}`);
    const matches = [];
    let shapeStart = 100;
    for (let row = 0; row < rows; row++) {
        const rowStart = header + row * length;
        const body = shapeStart + 8;
        const type = shape.readUInt32LE(body);
        const read = key => {
            const [offset, width] = fields.get(key);
            return table.toString("utf8", rowStart + offset, rowStart + offset + width).trim();
        };
        const category = read("fclass");
        if (table[rowStart] !== 42 && foodClasses.has(category) && (type === 1 || type === 5)) {
            const longitude = type === 1 ? shape.readDoubleLE(body + 4)
                : (shape.readDoubleLE(body + 4) + shape.readDoubleLE(body + 20)) / 2;
            const latitude = type === 1 ? shape.readDoubleLE(body + 12)
                : (shape.readDoubleLE(body + 12) + shape.readDoubleLE(body + 28)) / 2;
            matches.push({name: read("name") || null, category, latitude, longitude,
                osm: `${layer}/${read("osm_id")}`});
        }
        shapeStart = body + shape.readUInt32BE(shapeStart + 4) * 2;
    }
    if (shapeStart !== shape.length) throw new Error(`Geometry and attributes differ in ${layer}`);
    return matches;
}

function distance(point, other) {
    const radians = Math.PI / 180;
    const lat = (point.latitude - other.latitude) * radians / 2;
    const lon = (point.longitude - other.longitude) * radians / 2;
    return 12742017.6 * Math.asin(Math.sqrt(Math.sin(lat) ** 2 + Math.sin(lon) ** 2 *
        Math.cos(point.latitude * radians) * Math.cos(other.latitude * radians)));
}

function nearby(point, records, radius) {
    return records.flatMap(record => {
        const metres = Math.round(distance(point, record));
        return metres <= radius ? [{...record, metres}] : [];
    }).sort((a, b) => a.metres - b.metres);
}

function readAwards(html) {
    const decode = value => value.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
        .replaceAll("&amp;", "&").replaceAll("&nbsp;", " ").trim();
    return [...html.matchAll(/<div[^>]*data-markerfor="map-awarded"[^>]*>[\s\S]*?(?=<div[^>]*data-markerfor="map-awarded"|$)/g)]
        .flatMap(([part]) => {
            if (!/<div class="type">(?:<i[^>]*><\/i>)?\s*praia costeira\b/.test(part)) return [];
            const field = name => part.match(new RegExp(`data-marker${name}="([^"]+)"`))?.[1];
            const municipality = part.match(/Concelho:<\/span>([^<]+)<\/div>/)?.[1];
            const source = part.match(/<h6>\s*<a href="([^"]+)"/)?.[1];
            if (!municipality || !source || !field("title")) throw new Error("Unexpected ABAAE marker");
            return [{name: decode(field("title")), municipality: decode(municipality), source,
                latitude: Number(field("lat")), longitude: Number(field("lon"))}];
        });
}

function readCrosswalk(csv) {
    const readRow = line => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)]
        .map(([, quoted, plain]) => quoted?.replaceAll('""', '"') ?? plain);
    const [header, ...lines] = csv.trim().split(/\r?\n/);
    const fields = readRow(header);
    return new Map(lines.map(line => {
        const values = readRow(line);
        if (values.length !== fields.length) throw new Error("Unexpected attribute crosswalk CSV row");
        const record = Object.fromEntries(fields.map((field, index) => [field, values[index]]));
        return [record.beach_id, record];
    }));
}

function nearBeachCandidates(beach, publishedFood, food, schools) {
    const byName = new Map();
    for (const candidate of nearby(beach.representativePoint, food, foodRadius)) {
        if (!candidate.name || closedFoodListings.has(normalized(candidate.name))) continue;
        const key = normalized(candidate.name);
        if (!byName.has(key)) byName.set(key, candidate);
    }
    const existing = new Set(publishedFood.map(venue => normalized(venue.name)));
    const foodCandidates = [...byName.values()].filter(venue => {
        const name = normalized(venue.name);
        return !existing.has(name) && !existing.has(mappedFoodNameAliases.get(name));
    });
    const schoolCandidates = nearby(beach.representativePoint, schools, surfRadius);
    return {mappedFoodCount: byName.size, foodCandidates, schoolCandidates};
}

async function main() {
    if (!reviewDir) throw new Error("Usage: node labs/catalogue/review-attribute-sources.cjs SNAPSHOT_DIRECTORY");
    await fs.mkdir(reviewDir, {recursive: true});
    const facilityColumns = ["codigo_praia", "data_inicio_epoca_balnear", ...Object.values(facilityFields)];
    const [catalogue, attributes, visitors, crosswalk, surf, surfCount, access, accessCount, facilities, facilityCount, awards, layers] = await Promise.all([
        json(path.join(root, "data/mainland-catalogue.json")),
        json(path.join(root, "data/mainland-beach-attributes.json")),
        json(path.join(root, "data/mainland-beach-visitor-details.json")),
        fs.readFile(path.join(root, "docs/inventory/mainland-beach-attributes-review-2026.csv"), "utf8").then(readCrosswalk),
        snapshot("surf.txt", `${surfLayer}/query?where=1%3D1&outFields=*&outSR=4326&f=json`),
        snapshot("surfCount.txt", `${surfLayer}/query?where=1%3D1&returnCountOnly=true&f=json`),
        snapshot("apaAccess.txt", `${apaLayer}/1/query?where=1%3D1&outFields=*&outSR=4326&f=json`),
        snapshot("apaAccessCount.txt", `${apaLayer}/1/query?where=1%3D1&returnCountOnly=true&f=json`),
        snapshot("apaFacility.txt", `${apaLayer}/0/query?where=1%3D1&outFields=${encodeURIComponent(facilityColumns.join(","))}&returnGeometry=false&f=json`),
        snapshot("apaFacilityCount.txt", `${apaLayer}/0/query?where=1%3D1&returnCountOnly=true&f=json`),
        snapshot("award.txt", awardList),
        foodLayers()
    ]);
    const schoolCount = JSON.parse(surfCount).count;
    const accessTotal = JSON.parse(accessCount).count;
    const facilityTotal = JSON.parse(facilityCount).count;
    const inSeason = site => new Date(site.data_inicio_epoca_balnear).getUTCFullYear() === attributes.year;
    const facilitySites = new Map(checkedFeatures(facilities, facilityTotal, site => site.codigo_praia)
        .map(({attributes: site}) => site).filter(inSeason).map(site => [String(site.codigo_praia), site]));
    const schools = readSurfSchools(surf, schoolCount);
    const accessSites = new Map(checkedFeatures(access, accessTotal)
        .filter(({attributes: site}) => site.acessivel === 1 && inSeason(site))
        .map(({attributes: site}) => [String(site.codigo_praia), {
            siteCode: site.codigo_praia, waterCode: site.codigo_agua_balnear, name: site.nome_praia, source: site.url_infopraia
        }]));
    const awardMarkers = readAwards(awards.toString("utf8"));
    if (awardMarkers.length < 200) throw new Error("Incomplete coastal award marker snapshot");
    const food = layers.flatMap(readFood);
    const areas = new Map(catalogue.areas.map(area => [area.areaId, area]));
    const rows = catalogue.identities.map(beach => {
        const area = areas.get(beach.areaId);
        const existing = attributes.byBeachId[beach.beachId] ?? {};
        const visitor = visitors.byBeachId[beach.beachId] ?? {};
        const link = crosswalk.get(beach.beachId);
        const sites = (link?.apa_site_profiles ?? "").split(" | ").filter(Boolean);
        const facilityMatches = sites.map(url => facilitySites.get(url.split("/").at(-1)));
        const completeFacilityMatch = sites.length > 0 && facilityMatches.every(Boolean) &&
            ["named-beach", "whole-beach"].includes(link?.apa_link_scope);
        const additionalFacilityIndicators = completeFacilityMatch ? Object.entries(facilityFields)
            .filter(([name, field]) => !existing.apaFacilities?.[name] && facilityMatches.every(site => site[field] === 1))
            .map(([name]) => name) : [];
        const accessMatches = sites.map(url => accessSites.get(url.split("/").at(-1)))
            .filter(site => site && site.waterCode === link.apa_water_code);
        const wholeAccessMatch = sites.length > 0 && sites.length === accessMatches.length &&
            ["named-beach", "whole-beach"].includes(link?.apa_link_scope);
        const awardCandidates = nearby(beach.representativePoint, awardMarkers, 500)
            .filter(award => normalized(award.municipality.replace(/ \(Algarve\)$/, "")) === normalized(area.municipality))
            .map(award => ({...award, nameMatch: [beach.preferredName, ...(beach.aliases ?? [])]
                .some(name => beachName(name) === beachName(award.name))}));
        return {
            id: beach.beachId, beach: beach.preferredName, municipality: area.municipality, region: area.region,
            publishedFood: visitor.food ?? [], publishedSurfSchools: visitor.surfSchools ?? [],
            publishedNaturism: visitor.naturism ?? null,
            publishedBlueFlag: existing.blueFlag ?? null,
            publishedAccessible: visitor.accessibility?.beachAccessibility ?? existing.apaFacilities?.beachAccessibility ?? null,
            ...nearBeachCandidates(beach, visitor.food ?? [], food, schools),
            awardCandidates, accessMatches, wholeAccessMatch, accessScope: link?.apa_link_scope ?? null,
            completeFacilityMatch, additionalFacilityIndicators
        };
    });
    const summary = rows => ({
        beaches: rows.length,
        publishedFood: rows.filter(row => row.publishedFood.length).length,
        publishedYearRoundRestaurant: rows.filter(row => row.publishedFood.some(venue => venue.type === "restaurant" && venue.season === "yearRound")).length,
        withMappedFood: rows.filter(row => row.mappedFoodCount).length,
        withMappedRestaurantLead: rows.filter(row => row.foodCandidates.some(venue => venue.category === "restaurant")).length,
        withRestaurantLeadAndNoPublishedRestaurant: rows.filter(row =>
            row.foodCandidates.some(venue => venue.category === "restaurant") &&
            !row.publishedFood.some(venue => venue.type === "restaurant")).length,
        withUnreviewedFood: rows.filter(row => row.foodCandidates.length).length,
        withUnreviewedFoodAndNoPublishedFood: rows.filter(row => row.foodCandidates.length && !row.publishedFood.length).length,
        publishedSurfSchools: rows.filter(row => row.publishedSurfSchools.length).length,
        withSchoolCandidates: rows.filter(row => row.schoolCandidates.length).length,
        withSchoolCandidatesAndNoPublishedSchool: rows.filter(row => row.schoolCandidates.length && !row.publishedSurfSchools.length).length,
        publishedBlueFlag: rows.filter(row => row.publishedBlueFlag === true).length,
        publishedNoBlueFlag: rows.filter(row => row.publishedBlueFlag === false).length,
        blueFlagUnknown: rows.filter(row => row.publishedBlueFlag === null).length,
        pendingExactAwards: rows.filter(row => row.publishedBlueFlag === null && row.awardCandidates.some(candidate => candidate.nameMatch)).length,
        pendingNearbyAwards: rows.filter(row => row.publishedBlueFlag === null && row.awardCandidates.length &&
            !row.awardCandidates.some(candidate => candidate.nameMatch)).length,
        publishedAccessible: rows.filter(row => row.publishedAccessible === true).length,
        additionalAccessMatches: rows.filter(row => row.wholeAccessMatch && !row.publishedAccessible).length,
        scopedOrPartialAccessMatches: rows.filter(row => row.accessMatches.length && !row.wholeAccessMatch && !row.publishedAccessible).length,
        completeFacilityMatches: rows.filter(row => row.completeFacilityMatch).length,
        withAdditionalFacilityIndicators: rows.filter(row => row.additionalFacilityIndicators.length).length
    });
    const byRegion = Object.fromEntries([...new Set(rows.map(row => row.region))].sort()
        .map(region => [region, summary(rows.filter(row => row.region === region))]));
    const output = {
        status: "Review only", foodRadius, surfRadius, archive,
        attribution: "Food location candidates: © OpenStreetMap contributors (ODbL), extracted by Geofabrik.",
        sources: {surfLayer, accessLayer: `${apaLayer}/1`, facilityLayer: `${apaLayer}/0`, awardList, fpnOfficial, fpnCustomary},
        digests: {surf: digest(surf), access: digest(access), facilities: digest(facilities), awards: digest(awards),
            foodLayers: layers.map(({layer, table, shape}) => ({layer, dbf: digest(table), shp: digest(shape)}))},
        sourceCounts: {schoolCount, schoolsWithSurfAndCoordinates: schools.length,
            accessTotal, accessible2026Sites: accessSites.size, facilityTotal, facility2026Sites: facilitySites.size,
            coastalAwardMarkers: awardMarkers.length,
            mappedFoodFeatures: food.length},
        total: summary(rows), byRegion, rows
    };
    await fs.writeFile(path.join(reviewDir, "mainland-attribute-candidate-review.json"), JSON.stringify(output, null, 2) + "\n");
    if (writeListings) {
        const foodByBeachId = Object.fromEntries(rows.filter(row => row.foodCandidates.length)
            .map(row => [row.id, row.foodCandidates.map(({name, category, metres}) => ({name, category, metres}))]));
        const surfByBeachId = {};
        for (const row of rows) {
            const names = new Set(row.publishedSurfSchools.map(school => normalized(
                typeof school === "string" ? school : school.name)));
            const listings = [];
            for (const {name, metres} of row.schoolCandidates) {
                const key = normalized(name);
                if (names.has(key)) continue;
                names.add(key);
                listings.push({name, metres});
            }
            if (listings.length) surfByBeachId[row.id] = listings;
        }
        await Promise.all([
            ["mainland-mapped-food-listings.json", {
                attribution: "© OpenStreetMap contributors", source: archive,
                license: "https://opendatacommons.org/licenses/odbl/1-0/", byBeachId: foodByBeachId
            }],
            ["mainland-surf-school-listings.json", {
                attribution: "Turismo de Portugal, I.P. · SIGTUR", source: surfLayer,
                license: "https://creativecommons.org/licenses/by/4.0/", byBeachId: surfByBeachId
            }]
        ].map(([file, listings]) => fs.writeFile(path.join(root, "data", file), JSON.stringify(listings, null, 2) + "\n")));
    }
    console.log(JSON.stringify({sourceCounts: output.sourceCounts, total: output.total, byRegion}, null, 2));
}

function readSurfSchools(surf, schoolCount) {
    return checkedFeatures(surf, schoolCount).flatMap(({attributes, geometry}) =>
        attributes.surf === "Sim" && attributes.escola && geometry ? [{
            id: attributes.OBJECTID, name: attributes.escola, address: attributes.endereco,
            website: attributes.website, municipality: attributes.municipio,
            latitude: geometry.y, longitude: geometry.x
        }] : []);
}

async function loadNamedFoodSnapshot(directory) {
    const records = (await foodLayers(directory, true)).flatMap(readFood)
        .filter(item => item.name && !closedFoodListings.has(normalized(item.name)));
    return {records, source: archive};
}

async function loadSurfSchoolSnapshot(directory) {
    const [surf, count] = await Promise.all(["surf.txt", "surfCount.txt"].map(file =>
        fs.readFile(path.join(directory, file))));
    return {
        records: readSurfSchools(surf, JSON.parse(count).count),
        source: surfLayer,
        sha256: {"surf.txt": digest(surf), "surfCount.txt": digest(count)}
    };
}

module.exports = {loadNamedFoodSnapshot, loadSurfSchoolSnapshot, distance, nearby, normalized};

if (require.main === module) {
    main().catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    });
}
