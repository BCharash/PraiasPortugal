# PraiasPortugal — National Beach Catalogue, Attribute Audit and Architecture

**Planning and Codex handoff | 5 December 2026 | No application changes authorized**

## Executive summary

Expand the existing 35-beach catalogue into a national catalogue covering mainland Portugal, Madeira and Açores. Use official coastal and transitional bathing waters as the authoritative baseline, supplement with named unofficial beaches, and design an extensible attribute-driven discovery system. Inland bathing waters may be retained as a future category but are not the initial priority because marine forecasts, tides and swell are not generally applicable. The owner is the only current user and can recreate favourites; backward compatibility must not compromise the ideal architecture. Existing records are useful evidence, not immutable design constraints.

This is a consolidated planning audit, not a completed national extraction. Source findings and 2026 counts below are carried forward from the preceding research discussion; they have not been independently rechecked in preparing this handoff. No application code or catalogue files have been modified.

## 1. Existing catalogue and routing evidence

The supplied beaches JSON has 35 records: Santa Rita (2), Porto Novo (1), Santa Cruz (3), Oeiras (12), Cascais (17). Existing fields: id, name, region, municipality, district, latitude, longitude. Areas JSON has five records with id, name, region, municipality, district and arrays of beach IDs. São Bruno and Caxias coordinates are approximately 19 m apart; investigate, do not automatically merge.

OSRM Table API diagnostic successfully routed all 35 beaches in one request on Windows Chrome (223 ms) and iPhone Edge (421 ms), HTTP 200, no failures. Destination snap distances averaged about 49 m; maximum 135 m; none exceeded the diagnostic review threshold of 200 m. These are not verified parking/access locations. Estimated driving times are not traffic-aware. Public demo endpoint production permissions, reliability and scale remain unresolved. Installed PWA, rural origins and actual route accuracy remain unvalidated.

## 2. National baseline and source audit

The preceding audit identified Portaria n.º 204-A/2026/1, 30 April, and reported 671 official bathing waters (523 mainland, 88 Açores, 60 Madeira), including inland waters. Verify the exact coastal/transitional subset and reconcile regional legislation before release.

| Source | Data | Acquisition assessment |
|---|---|---|
| [APA GIS](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Aguas_Balneares/MapServer) | Official code, name, coordinates | Documented JSON/GeoJSON; layer fields id, codigo, nome, latitude, longitude, shape; reported limit 1000 records. Verify pagination, layer scope, CRS and completeness. |
| [2026 legislation](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728) | Official status, municipality, hydrographic region, bathing season, supervision designation | Published tables; parse and reconcile by code. Obtain regional schedules separately where necessary. |
| [InfoÁgua](https://infoagua.apambiente.pt/pt/praias) and [attribute dictionary](https://infoagua.apambiente.pt/en/beaches/beach-info) | Facilities, lifeguards, awards, water quality, hazards, warnings | Publicly displayed; bulk detailed API not established. Highest priority technical investigation. |
| [ABAAE Blue Flag](https://bandeiraazul.abaae.pt/galardoados/galardoados-2026/) | Annual awards and suspensions | Published list; match by code where possible, otherwise name and geography. |
| [Quercus Gold Quality](https://praiasouro.quercus.pt/wp-content/uploads/2026/05/2026_ListaQualidadeOuro_2026.pdf) | Annual awards | Published PDF reportedly includes APA codes. |
| [Accessible Beach programme](https://idipd.mtsss.gov.pt/programa-praia-acessivel) | Awards, adapted facilities, assisted bathing | Annual lists; verify equipment coverage. |
| [FPN official naturist beaches](https://www.fpn.pt/praias_naturistas.html), [customary beaches](https://www.fpn.pt/Praias_toleradas.html) | Naturism status | Verify official designations against municipal decisions and customary use separately. |
| [EEA bathing water data](https://www.eea.europa.eu/en/datahub/datahubitem-view/c3858959-90da-4c1b-b9ca-492db0e514df) | Historical water quality, reported 1990–2025 | Downloadable dataset; confirm identifier compatibility. |
| OpenStreetMap / Overpass | Named beaches, geometry, amenities, paths, restrictions | Machine-readable; coverage variable; ODbL attribution and derivative database obligations require review. |
| [OSM-derived beach dataset](https://drawonamap.com/datasets/portugal-beaches/) | Reported 1355 beach features, September 2026 | Candidate discovery only; features are not necessarily unique named beaches; verify license and scope. |
| [ICNF](https://geocatalogo.icnf.pt/catalogo.html), DGT, regional authorities | Protected areas, Natura 2000, administrative boundaries | Spatial joins; verify regional coverage and reuse terms. |
| Municipal websites, tourism and surf directories | Local names, access, regulations, services | Supplement and manually verify; not assumed bulk accessible. |
| IPMA, IH, Atmora, OSRM | Dynamic weather, marine, tide and routing data | Runtime layer; validate coverage, terms and freshness separately. |

### Reported 2026 positive attribute counts

National totals including inland waters: supervision 601, bathing support facilities 519, Gold Quality 434, Blue Flag 396, Accessible Beach 239, amphibious wheelchair 215. Reported coastal/transitional award counts: Blue Flag 350, Gold Quality 381 (370 coastal + 11 transitional), Accessible Beach 179. These are prior audit figures, not independently verified here, and not coverage percentages. Awards may overlap; award receipt and current flag status differ (five awarded beaches reportedly did not raise Blue Flags in 2026).

InfoÁgua publishes definitions for coastal/transitional/inland waters, Blue Flag, accessibility, amphibious wheelchair, lifeguard, restaurant, parking, beach and bathing support infrastructure, information panel, regular cleaning, waste collection, showers, toilets, first aid, waves of special interest, rockfall hazard, maintenance, annual water quality, monitoring and current warnings. Detailed bulk retrieval and missing-value semantics remain unverified.

FPN's prior reported official list: Bela Vista, Adiça, Meco, Salto, Alteirinhos, Malhão, Adegas, Barreta and Homem Nu. Verify current official decisions, municipalities (especially Homem Nu, where prior audit noted inconsistency), and designated sections. Absence from a list does not prove naturism prohibited.

## 3. Comprehensive attribute registry

Define the registry independently of current data availability. Prioritize objective attributes; subjective or inferred attributes must be clearly labelled. Suggested categories and fields follow.

| Category | Candidate attributes |
|---|---|
| Official and environmental | Official bathing water, praia de banhos, Blue Flag (Bandeira Azul), Gold Quality (Qualidade de Ouro), Praia Acessível, limited-use beach, official naturist designation, protected area, Natura 2000, annual water quality, historical quality, current warnings |
| Physical | Surface (fine/coarse sand, pebbles, rock, mixed), sand colour, water type (ocean, estuary, lagoon, river, lake), length, width, orientation, seabed material and gradient, open coast/bay/cove, urban/rural/natural setting, cliffs, dunes, rock formations, rock pools, natural shade, wind shelter, wave shelter, breakwaters, high-tide submergence, isolation |
| Safety | Lifeguard service, season and hours, first aid, emergency communications, designated swimming area, rescue equipment, information board, hazardous cliffs, rockfall, rip currents, strong currents, submerged rocks, shore break, tidal isolation, restrictions, emergency vehicle access |
| Food and commercial | Restaurant, beach bar, café, snack bar, kiosk, ice cream, grocery nearby, beach equipment rental, sunbeds, parasols, water-sports rental, surf school, concession; distance, season and hours where available |
| Amenities | Public/free toilets, showers, foot washing, changing rooms, drinking water, bins, recycling, cleaning, seating, picnic tables/area, barbecue facilities, playground, Wi-Fi, lockers, artificial shade, promenade, boardwalk, lighting |
| Transport and access | Paved/unpaved road, parking capacity, free/paid/accessible parking, EV charging, bicycle parking/path, bus/train/ferry, boat-only or pedestrian-only access, walking trails, stairs and step count, steepness, level access, parking-to-beach distance, access difficulty |
| Accessibility | Official award, wheelchair entrance, step-free access, adapted parking/toilets/showers/changing rooms/restaurant/first aid, accessible boardwalk, amphibious wheelchair/walking aids, assisted bathing, accessible shade, visual/hearing assistance, tactile and colour-blind-friendly signage |
| Naturism and regulations | Official/customary/prohibited/unknown naturism, whole beach or section, mixed use, dogs and off-leash dogs, seasonal restrictions, horse riding, fishing, camping, motorhome overnight parking, fires, barbecues, drones, motorized water sports, smoking restrictions |
| Recreation | Swimming, children's bathing, surfing, bodyboarding, snorkelling, scuba, freediving, windsurfing, kitesurfing, wingfoiling, SUP, kayaking, sailing, volleyball, football, fishing, walking, running, hiking, cycling, wildlife/birdwatching, photography, rock pools, sunrise/sunset |
| Atmosphere | Crowd density and seasonality, urban/commercial development, remoteness, quiet, family/tourist orientation, scenery, nightlife, accommodation, coastal trails |
| Dynamic | Air/apparent/water temperature, wind/gusts/direction and onshore component, wave/swell height/period/direction, tide height/trend/time to high or low, cloud/sunshine, rain probability/intensity, lightning distance, UV, visibility/fog, current water warnings, exposure, road/direct distance and travel time, occupancy where reliable |

Distinguish permitted activities, general suitability and suitability under current conditions. Never infer swimming safety from missing hazards or favourable forecasts. Physical orientation may support exposure modelling but does not establish safety.

## 4. Feasibility matrix

High = authoritative or machine-readable source identified, not proof of complete coverage. Moderate = plausible but extraction, matching or coverage unresolved. Difficult = local/manual or complex modelling.

| Feasibility | Attributes and sources |
|---|---|
| High | Official status/name/coordinates (APA GIS); municipality (legislation/DGT); bathing season and supervision designation (legislation); Blue Flag (ABAAE); Gold Quality (Quercus); Accessible Beach (IDiPD); official naturism (FPN/municipalities); annual/historical quality (APA/EEA); protected areas/Natura 2000 (ICNF/regional data); routing (OSRM feasibility only); weather/tides/radar (existing integrations, verify nationwide) |
| Moderate | Amphibious wheelchair/assisted bathing (APA/IDiPD); customary naturism (FPN/OSM); current warnings (InfoÁgua); restaurant/bar/café, toilets/showers, first aid, parking/free/accessible parking, cleaning, waste, panels, support infrastructure, rockfall, maintenance, special waves (APA/OSM); surface, length, orientation, transport, walking access, surfing suitability (OSM/geometry/local sources); lightning (Atmora unvalidated) |
| Difficult | Daily lifeguard hours, seasonal business hours, beach width, shade, wind/wave shelter, rock pools, dogs and other local restrictions, access difficulty, swimming suitability, crowd density and subjective atmosphere |

## 5. Filtering semantics and temporal model

For each binary predicate offer Require / Indifferent / Exclude. Underlying evidence must distinguish confirmed present, confirmed absent and unknown. Default strict truth table:

| Evidence | Require | Indifferent | Exclude |
|---|---|---|---|
| Present | pass | pass | fail |
| Absent | fail | pass | pass |
| Unknown | fail | pass | fail |

Optional global include-uncertain mode should label uncertain matches rather than silently treating them as confirmed. Combine active predicates with AND by default; categorical attributes may support multiple acceptable values (OR within a category). Numeric attributes use min/max/range and explicit units. Unknown numeric values follow the same uncertainty policy. No data is not evidence of absence. A complete authoritative annual award list can support a negative for its defined year and scope, unlike an incomplete amenities map.

Provide a planned visit date/time, default now, in the beach's local timezone (mainland/Madeira vs Açores). Distinguish ever/seasonally available, scheduled on date, scheduled at time, and actually confirmed operating. Store exact validity dates, recurring weekly hours, exceptions and year; do not assume bathing season implies daily hours or actual attendance. Annual award status is separate from permanent beach identity. Distinguish restaurant existence from open at visit time; dogs permitted in winter may differ from summer. Unknown schedule must not become closed. Support saved filter profiles (swimming, winter walks, naturist, family, quiet) and reset.

## 6. Proposed normalized catalogue architecture

Finalize schema only after inspecting actual national data. Proposed files:

- regions.json: region ID, bilingual labels if needed, display order.
- areas.json: area ID, regionId, label, order; no manually duplicated beach ID arrays.
- beaches.json: stable internal ID, preferred Portuguese name, aliases, areaId, municipality, district where applicable, island, representative latitude/longitude, water type, optional geometry reference and access coordinates. External IDs separate from internal identity; allow multiple external records or beach sections where appropriate.
- attributeDefinitions.json: stable attribute ID, category, labels (PT/EN), description, type, allowed values, units, filter control, seasonality, icon, sources, refresh cadence and missing-value policy.
- beachAttributes.json: sparse beach-specific evidence, value/status, source and external ID, observed/verified date, validity, confidence, scope, schedule and manual override.
- annualDesignations.json: year-specific official status, awards, supervision and bathing seasons; avoid duplicate competing canonical values in other files.
- Dynamic runtime layer: weather, waves, tides, alerts, routing and temporary restrictions; timestamp, expiry and source.

Relationships: beach references area; area references region. Derive inverse lists and indexes at load time. Use stable IDs after initial redesign; favourites can be recreated now. Keep provenance per attribute, not just per beach. Retain conflicting source evidence and explicit resolution decisions. Keep raw source snapshots and manual overrides outside generated output. Catalogue version, source versions, schema version and generation date should be recorded. Consider partitioning attributes by region or category only if measured payload size warrants it.

### Geographical organization

Candidate regions: Norte, Centro, Oeste, Lisboa, Península de Setúbal, Alentejo, Algarve, Madeira, Açores. These are usability groupings, not official administrative divisions. Example areas: Santa Rita, Porto Novo, Santa Cruz, Peniche, Nazaré, Ericeira, Sintra, Cascais, Oeiras, Costa da Caparica, Sesimbra, Arrábida, Tróia, Comporta, Sines, Porto Covo, Vila Nova de Milfontes, Sagres, Lagos, Portimão, Albufeira, Faro, Tavira; islands can be grouped by island and local destinations. Determine final groupings after counting beaches per municipality/island. Keep administrative fields distinct from browse regions; avoid catch-all areas where practical.

## 7. Unofficial beaches and amenity enrichment

Acquire named OSM natural=beach features and leisure=beach_resort candidates (not all resorts are beaches). Include points, polygons and relations; deduplicate geometry and aliases, and validate against municipal and local sources. A polygon centroid may lie offshore or inland: choose a representative shoreline point and separate vehicle access point. Include named local subdivisions where meaningful. Match APA code first, then normalized accent-insensitive name, aliases, municipality/island, proximity and geometry overlap. Review ambiguous matches manually; nearby beaches may be distinct. Do not equate one bathing-water monitoring point with one physical beach in every case.

OSM direct tags to investigate: name, alt_name, surface, nudism, dog, access, lifeguard, supervised, wheelchair, fee, opening_hours, sport. Coverage is unmeasured. Amenity tags: amenity=restaurant/cafe/bar/fast_food/parking/toilets/shower/drinking_water/charging_station/ferry_terminal; leisure=picnic_table/playground; highway=bus_stop/footway/steps; railway=station; tourism=camp_site; bridge=boardwalk. Verify tag semantics and current usage. Associate facilities spatially with beach geometry or access points, not just centroid. Store distances and facility identity; offer thresholds such as 100/250/500 m. Walking distance is preferable where feasible; cliffs, railways and roads can make straight-line proximity misleading. Lack of mapped facilities is unknown, not confirmed absence. Do not perform national Overpass requests at every app launch. Review licensing before combining and distributing datasets.

Spatial enrichment: intersect ICNF and regional protected-area layers and DGT administrative boundaries; derive orientation and length from shoreline/geometry with documented methodology. Terrain and bathymetry-based shelter, erosion and hazard modelling are later work, not assumed reliable.

## 8. Catalogue Builder and InfoÁgua diagnostic

Build a standalone maintenance/acquisition utility separate from the PWA. It may be a local script or diagnostic HTML depending on CORS and extraction requirements; choose after investigation. Pipeline: acquire raw snapshots → normalize → match identities → enrich → resolve conflicts/manual overrides → validate → generate versioned JSON → publish coverage report. PWA consumes processed local data and does not query all sources on each launch.

Highest priority: inspect public InfoÁgua network requests in browser Developer Tools (Network, Fetch/XHR). Determine documented API availability, public list/detail endpoints, code-based lookup, pagination, attribute dictionary, schedules, warnings, response schema, CORS, authentication, rate limits and reuse permission. Prefer documented bulk access; use underlying public JSON endpoints only where authorized; individual page extraction is less desirable. Do not bypass authentication or restrictions. Contact APA if necessary. Capture sanitized sample responses, endpoint documentation, request timings, errors and source versions. No credentials in exports.

Diagnostic should retrieve official GIS and legislation, enumerate fields and distinct values, identify geographic coverage, export raw JSON and report counts by mainland/island/water type. For each attribute count present, absent, unknown, conflicting, stale and not applicable; report denominator and coverage by source, geography and official/unofficial status. Positive count alone is not completeness. Test joins by official code and report unmatched/duplicate codes. Measure request size, pagination, runtime and failure handling. Do not fabricate unavailable attributes.

## 9. Integration with PraiasPortugal and Atmora

Use one shared map infrastructure for beach markers, favourites, location, clusters and Atmora cloud/rain/lightning layers. Preserve viewport when changing modes. Support region/area/beach browsing, accent-insensitive search, favourites, nearby list, map exploration and later weather-based discovery. Catalogue completeness should not force long dropdowns. Show filtered counts and results on map/list; expose advanced attributes by category and allow saved profiles. Recently viewed optional.

Filtering pipeline: local geography and static predicates → seasonal predicates → route batch → dynamic weather/marine predicates → sorted results. Optimize ordering based on measured costs and correctness. Straight-line distance is a useful candidate prefilter for road distance (account for access point differences); for travel time use conservative bounds or avoid unsafe pruning. Batch OSRM Table requests for remaining candidates, respect provider limits and cache by origin, destinations and profile. Do not route on every map pan or filter change; recompute when origin or candidate set requires it. Distinguish islands and ferry/boat access; no route is not zero distance. Display estimated driving time (not live traffic), road distance and direct distance; fallback clearly labelled. Separate beach weather coordinates from verified vehicle access. Dynamic forecast requests should be cached, batched where supported, timestamped and limited to relevant candidates. Atmora lightning remains untested. Do not claim real-time safety or guaranteed service availability.

## 10. Implementation roadmap and acceptance criteria

1. Acquire official GIS and annual legislation; determine exact coastal/transitional counts and regional coverage.
2. Investigate InfoÁgua data access and run national attribute availability diagnostic.
3. Acquire annual awards, naturism and historical quality; reconcile by official codes.
4. Discover supplementary OSM and municipal beaches; resolve duplicates and sections.
5. Analyze geographical distribution; finalize region/area hierarchy and normalized schema.
6. Generate initial catalogue with verified high-value attributes; add amenity and accessibility enrichment progressively.
7. Validate schema, unique IDs, references, coordinate ranges and coastal plausibility, source matching, annual dates, provenance and uncertainty semantics.
8. Integrate local catalogue and data-driven filters; test Require/Indifferent/Exclude, unknowns, date boundaries, timezones, multiple predicates and saved profiles.
9. Integrate shared Atmora map and routing; test Windows, iPhone, installed PWA, offline fallback, rural and island origins, large candidate sets and provider failures.
10. Establish reproducible annual updates and manual correction workflow; retain beaches that lose official designation unless independently invalidated.

Acceptance: every official in-scope bathing water reconciled or explicitly reported; no silent duplicate merges; every beach assigned valid area/region; source and validity traceable for every populated attribute; no unknown-to-false coercion; reproducible output and coverage report; no unapproved application changes. Exact national counts, per-attribute coverage, InfoÁgua bulk access, licenses, production routing policy and final hierarchy remain open. Codex should inspect the latest repository and source data, propose concrete acquisition and schema decisions, and obtain approval before modifying application code. Existing favourites are not a migration constraint.
