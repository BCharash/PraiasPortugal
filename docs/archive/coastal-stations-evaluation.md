# IPMA coastal stations evaluation

These records describe the checkpoint at the time of each review. See the [current documentation](../README.md) for running behaviour and the [design journal](../design-journal.md#decision-index) for decisions.

The named prototype HTML and exported station files are external study artifacts. This checkout retains the written findings.

## IPMA Coastal Weather Stations — Codex Handoff

Praias de Portugal browser app. Evaluation prototype reviewed on 21 November 2026. Production integration remained unapproved.

### 1. Objective

Evaluate whether **observed**, station-measured weather from IPMA adds useful value alongside the app's existing model-derived Open-Meteo current conditions and forecasts. In particular, assess geographic coverage near Portugal's beaches, which sensors actually report, the freshness and hourly completeness of observations, and whether selecting nearby stations per weather parameter is feasible. Do not conflate measured observations with model forecasts.

The user has **not yet decided to integrate** this into Praias de Portugal. Keep the explorer a standalone evaluation tool until explicitly instructed otherwise. Existing app source files were supplied earlier (`conditions.js`, `weatherService.js`, `marineService.js`, `tideService.js`, `celestialService.js`), but **no app integration has been implemented** in this work.

### 2. Primary sources

- IPMA station catalog: https://api.ipma.pt/open-data/observation/meteorology/stations/stations.json
- IPMA hourly station observations: https://api.ipma.pt/open-data/observation/meteorology/stations/observations.json
- Natural Earth 1:10m coastline GeoJSON: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_coastline.geojson

The station catalog supplies identifiers, names and coordinates. The observation feed is timestamp-keyed with station IDs under each hour. A station's appearance in the catalog **does not guarantee current observations**.

### 3. Work completed, in order

1. Distinguished Open-Meteo modeled `current` values from actual IPMA station observations.
2. Created `build_coastal_stations.html`, a standalone browser-based generator that combines the IPMA station catalog with Natural Earth coastline and produces `ipma_coastal_stations.json`.
3. Initial catalog: **227 total IPMA stations**, of which **57** were within **2.5 km** of mapped coastline: **31 coastal** (≤1 km) and **26 near-coastal** (>1–2.5 km). These counts reflect that particular downloaded catalog and method, not a permanent network inventory.
4. Created `ipma_station_availability.html` to fetch/import the 24-hour observation feed, distinguish missing sentinel `-99` from valid zero, and calculate field-by-field completeness, latest valid timestamp and freshness. Initial errors occurred when the user selected the station *catalog* instead of the *observations* JSON. Error handling was improved. The analyzer subsequently worked.
5. User supplied `ipma_coastal_station_availability.json`, generated 2026-11-21 13:31 UTC, with a 24-hour feed from 2026-11-20 13:00 to 2026-11-21 12:00 UTC. **34/57** stations were considered active under the original 2-hour freshness definition, **23/57** inactive. This is a historical snapshot, not live status today.
6. Created `ipma_coastal_station_explorer.html`: region selector (Mainland/Azores/Madeira/All), coastline-distance slider 0–2.5 km, freshness selector, station search, dynamic counts, detailed field completeness, live refresh and filtered JSON export.
7. User requested a **0–10 km** slider and map to evaluate geographic distribution. Created `ipma_coastal_station_explorer_10km.html`, with an **Expand catalog to 10 km** action: fetch all station coordinates and coastline, recompute station-to-coastline distances, then refresh observations. Important: simply increasing the slider maximum on the original 57-station catalog does **not** add stations.
8. OpenStreetMap background tiles failed to load in the user's browser: markers appeared against black background. This was a tile-rendering/network issue, not evidence of incorrect station positions. Switched to an offline/embedded geographic map.
9. Created `ipma_coastal_station_explorer_offline_map.html`. User reported that clicking markers did **not** display station details, wanted a better map, wanted the map at the **bottom**, and wanted normal page scrolling instead of mouse wheel changing map zoom.
10. Created latest `ipma_coastal_station_explorer_improved_map.html`: embedded more detailed geographic outlines, map below the table, zoom only via `+`/`−` controls, drag blank map to pan, larger invisible hit targets on markers, marker click/keyboard handling, details panel. **JavaScript syntax was checked, but marker click behavior and the live catalog/map interactions have NOT been confirmed by the user.** Do not assert that this bug is fixed without testing.

### 4. Files and their roles

| File | Purpose |
|---|---|
| `ipma_coastal_station_explorer_improved_map.html` | **Latest prototype**; use as starting point for any future changes, after confirming the user has not modified it. |
| `ipma_coastal_station_explorer_offline_map.html` | Earlier embedded-map version with reported broken marker clicks. |
| `ipma_coastal_station_explorer_10km.html` | Earlier tile-map version with blocked OpenStreetMap background. |
| `ipma_coastal_station_explorer.html` | Original 2.5-km explorer. |
| `ipma_station_availability.html` | Standalone hourly observation availability analyzer. |
| `build_coastal_stations.html` | Standalone coastal catalog builder. |
| `ipma_coastal_stations.json` | Initial 57-station catalog, limited to ≤2.5 km. |
| `ipma_coastal_station_availability.json` | Original 57-station, 24-hour historical availability snapshot. |
| `ipma_filtered_station_availability.json` | User-exported **Mainland ≤2.5 km**, freshness threshold 6 hours, live-feed snapshot from 2026-11-21 13:37 UTC; contains per-field latest timestamps. Not the expanded 10-km network. |

All of these are standalone evaluation artifacts. The latest HTML embeds its initial snapshot and geographic data; it can display that snapshot offline. **Refreshing live observations and expanding the catalog require internet** and successful IPMA/Natural Earth fetches. A live 10-km expanded catalog has **not** been provided as an exported file, so its exact station count/coverage is not yet established here.

### 5. UI requirements / user feedback

- Region selector: **Mainland, Azores, Madeira, All**.
- **0–10 km** slider, explicitly labeled **distance from mapped coastline**, **not distance from a selected beach**.
- Station counts update immediately with region, distance, search and freshness settings.
- Show station observation status (fresh / stale / no data) and the **specific measurements** available.
- Show last valid observation timestamp **per field** and completeness as `valid hourly slots / total hourly slots` (typically /24).
- Show stations on an informative geographic map; markers should be clickable to open their station-specific details.
- Map must appear **below** the station table.
- Normal mouse-wheel/touch page scrolling over map must **not zoom** it. Use visible `+`/`−` buttons for zoom; drag blank map to pan.
- Avoid reliance on OpenStreetMap tile service; it failed in the user's environment. Embedded coastlines are acceptable for the evaluation. Mainland and island regions need suitable geographic framing.
- Keep the solution **one standalone HTML file**, browser-only, without Node or server-side requirements.
- The user is evaluating usefulness; prioritize reliable coverage/freshness information over sophisticated cartography.

### 6. Observation schema and calculations

The analyzer/explorer examines seven parameters (verify exact source keys against the live feed before changing mapping):

| UI field | Internal key | IPMA key used |
|---|---|---|
| Air temperature | `temperature` | `temperatura` |
| Relative humidity | `humidity` | `humidade` |
| Wind speed | `wind` | `intensidadeVentoKM`, fallback `intensidadeVento` |
| Wind direction | `direction` | `idDireccVento` |
| Precipitation | `rain` | `precAcumulada` |
| Atmospheric pressure | `pressure` | `pressao` |
| Solar radiation | `radiation` | `radiacao` |

- Treat `-99` as missing. **Zero is valid**.
- Feed has hourly timestamp slots; availability percentage = valid hourly entries / number of hourly slots in feed. A 24/24 result does **not** prove the instrument samples every hour; it shows that the public hourly feed has 24 valid entries.
- Latest valid timestamp is calculated **independently for each field**; station freshness is not a substitute for sensor freshness.
- The initial 57-station snapshot used **2 hours** to classify active/inactive. The explorer has selectable freshness (2, 3, 6, 12, 24 hours); status should be computed against current clock time, not a stored historical `active` boolean.
- Wind gusts were not analyzed as an available field in this prototype; verify IPMA feed/schema before making any categorical claim about gust availability.
- **Missing pressure or radiation may mean no sensor/capability rather than downtime**. Do not interpret the seven-field average completeness as station reliability. Prefer field-specific coverage and freshness.
- Older saved snapshots will naturally become stale; a successful refresh is needed to assess current availability.
- UTC parsing was assumed for the feed timestamp keys; validate source timezone semantics before production use.

### 7. Sample evidence (2026-11-21 snapshot)

- Initial 57 coastal/near-coastal stations: **34** with any valid observation within 2 hours; **23** without. This is not a long-term reliability estimate.
- **Santa Cruz (Aeródromo)**: all seven fields 24/24 during snapshot, with fresh observations. Excellent *candidate for evaluation* near Santa Cruz/Torres Vedras.
- **São Pedro de Moel**: temperature, humidity, wind, direction and precipitation 24/24; no pressure or radiation in snapshot.
- **Cabo da Roca**: six fields 24/24 except pressure absent.
- **Odemira – Vila Nova de Milfontes**: seven fields 22/24.
- **Portimão (Praia da Rocha)**: five fields 24/24; pressure and radiation absent.
- **Cabo Raso**: latest observation was ~21.5 hours old; weak recent completeness.
- **Cabo Carvoeiro**: wind, direction, rain and pressure appeared in part of the feed; no valid temperature.
- Some station coordinates fall near **estuaries/riverfronts** (e.g. Lisbon/Porto) rather than exposed Atlantic beaches. Distance to the Natural Earth coastline alone is not an exposure/representativeness metric.

Do not generalize from one 24-hour sample to annual uptime, geographic coverage, or sensor quality.

### 8. Current implementation details / potential bugs to verify

From the latest HTML:

- `SNAPSHOT` contains embedded initial station observations; `stations` is initialized from it.
- `selected()` filters by region, coastline distance, and name/ID.
- `render()` updates counts, table and map.
- `showStation(s)` fills `#mapInfo` with station detail, including per-field entries.
- `initMap()` installs marker/pointer interactions and explicit zoom controls.
- `drawMap(list)` draws geographic outlines and individual SVG station markers. Each marker has a transparent `circle.station-marker` hit area, click handler and Enter/Space handler.
- `expand()` downloads IPMA stations + Natural Earth coastline, computes distance for all stations, filters to ≤10 km, and merges pre-existing observations by station ID. **New stations have unknown status until refresh**.
- `refresh()` / `applyObs()` obtain the hourly observation feed and compute per-field valid counts and last timestamps.
- `exportData()` downloads filtered JSON.

**Verify, don't assume:**

1. Click/keyboard selection of marker after zoom, pan and changing region/slider; ensure overlay/pointer capture doesn't intercept hits and details remain visible.
2. Page scroll over map on MacBook trackpad, mouse wheel and mobile touch; map should not hijack scrolling.
3. `Expand catalog to 10 km` actually adds stations, with accurate region assignment, distance calculation and status update after refresh.
4. Station IDs and IPMA catalog GeoJSON fields still match; gracefully handle CORS, HTTP errors and unexpected JSON shape.
5. Rendering/zoom/fit of mainland, Azores and Madeira. `All regions` spans widely separated islands; ensure usable region-specific fit.
6. Correct freshness label for each measurement, especially when a station is generally fresh but a field is stale/missing.
7. UI doesn't imply observations are sampled exactly hourly or that absent fields indicate broken instruments.
8. The expanded catalog is recomputed when requested; consider export/import/caching for reproducible evaluations, but do not add complexity without user approval.

### 9. Potential next analytical step (not yet authorized)

Use the **full 0–10 km station network** and a refreshed 24-hour feed to quantify station distribution by geographic coastline segment, parameter and freshness. Then, if valuable, evaluate **distance from each actual beach to the nearest suitable reporting station** (a different distance calculation), including coastline orientation/exposure and appropriate parameter-specific fallbacks to Open-Meteo. The current slider measures distance *of a station from coastline*, not how far the station is from any beach. A station can be ≤1 km from coastline yet far from the beach being viewed.

If integrating into the main app later: clearly label observed versus modeled values, show station identity/distance/observation age, choose station per field, and retain forecast fallback. No integration decision has been made.

### 10. Instructions for Codex

- Start from the **latest current HTML supplied by the user**; do not assume this handoff's copy is newer than the user's local edits.
- Work incrementally, preserving existing working behavior; test interaction rather than merely checking JS syntax.
- Keep browser-only architecture; no Node requirement, no tile-server dependency.
- For modified code, user prefers a **ZIP containing the original exact filename**, with no version suffixes or parentheses in filenames inside the ZIP.
- User prefers temporary diagnostics removed after debugging.
- **Immediate known user concern:** map-marker details were broken in the previous offline version; latest improved version attempts a fix but still needs user validation.

### 11. Success criteria for the evaluation

1. The map shows real IPMA station positions on recognizable geography, with functioning clickable details.
2. Region and 0–10 km coastline-distance filters produce reliable, reproducible counts.
3. Freshness and per-field availability come from actual recent IPMA observations and are correctly labeled.
4. Page scroll is not captured by map zoom.
5. Data make it possible to judge whether coastal measured observations materially improve beach-condition information compared with Open-Meteo modeled current/forecast values.
