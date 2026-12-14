# Praias de Portugal v0.98 implementation plan

Status — Breakpoint 3 was independently reviewed and approved for continued development in national preview mode. The checkpoint is commit `1f62583` on `main`. The user reviewed it in VS Code Live Server. Physical iPhone acceptance remains open. On 14 December 2026 the user corrected the earlier pass report and reported that temperature, surf and tides were absent after switching from inland to coastal in the previous preview. The current selector and marine changes were still awaiting device testing. The production ZIP remains the integration baseline. [Codex handoff](Praias_Codex_Integration_v098.md)

## Resume here

Open the [national preview on GitHub Pages](https://bcharash.github.io/PraiasPortugal/index.html?catalogue=national) after the [Pages deployment for the checkpoint](https://github.com/BCharash/PraiasPortugal/actions) succeeds. Locally, open the repository-root `index.html` in Live Server and append `?catalogue=national`. Use **Browse scope** directly below **Browse for beaches** on the **Beaches** page. Record the deployment result and any iPhone observations against commit `1f62583`. Later preview changes should use subsequent commits.

The approved preview workstreams and their current results are recorded in [National preview evidence and environmental coverage](#national-preview-evidence-and-environmental-coverage).

1. Keep the single [Browse area selector](#browse-area-and-water-environment-evidence). Use physical water environment as descriptive and hydrological evidence.
2. Complete resolved attribute filtering, annual bathing-water history, visitor listings and evidence presentation. Preserve confirmed, provisional and unknown states and the eleven expected section hydrology gaps.
3. Implement section-aware physical beach counts while retaining each selectable parent and section UUID.
4. Carry location-specific time zones through the environment and dashboard paths and verify IPMA warning-area assignments.
5. Reconcile offshore eligibility using geographical evidence for additional open-ocean beaches, including undeveloped sites. Preserve useful coastal tidal functionality with explicit source and geographical scope.

Automate browser coverage, storage migration, request isolation and performance checks wherever the environment supports them. Keep the existing finder and map interaction. Clustering or a finder redesign requires measured browser or device evidence of a need. At the next review, report completed work, regression results, remaining limitations and decisions requiring approval. The production default and unattended maintenance publication each require explicit approval.

## Baseline inspection

| Catalogue | Selectable identities |
|---|---:|
| Mainland coastal and transitional | 649 |
| Mainland inland | 166 |
| Azores | 88 |
| Madeira | 60 |
| Total | 963 |

All 61 manifest-listed archive entries matched their declared size and SHA-256. All 173 shipped UUIDs and their legacy ID mappings are present. Three representative-point comparisons differ at floating-point precision, at Leirosa, Cova-Gala and Murtinheira. Carry forward the shipped coordinates at cutover and record later accepted corrections in a protected ledger.

The archive defines five parents and twelve sections. Eleven new sections have provisional APA pins and resolved attributes, with consolidated hydrology missing for those same eleven UUIDs. Guincho Norte already exists. The 963 total describes selectable identities. Physical-place counts account for parent and section scope.

At the original inspection, [data.js](../src/js/data.js) loaded one mainland catalogue and omitted relationship and time-zone fields. [beachFilters.js](../src/js/beachFilters.js) read legacy attributes and visitor details, and [display.js](../src/js/display.js) started marine requests upon selection. The preview changes are recorded below. The shared [environment clock](../src/js/environmentContext.js) still uses Lisbon time, and [alerts.js](../src/js/alerts.js) maps Lisboa only.

## First steps and breakpoints after approval

| Breakpoint | Work to that point | Evidence and stop condition |
|---|---|---|
| 1. Baseline and compatibility report | Record the current revision, run the existing catalogue and environment checks, and capture the browser state to exercise during migration. Build a repeatable, read-only ZIP comparison covering checksums, UUIDs, legacy mappings, coordinates, areas, relationship integrity and required versus sparse sidecars. | Report the four catalogue totals, all 173 preserved IDs, pin differences and expected hydrology gaps. An unexplained identity, pin or relationship difference blocks generation. A pre-existing test failure is recorded and investigated before using the affected check as a release gate. |
| 2. Validated import output | Build the deterministic importer and compact discovery payload in a staging location. Keep original evidence references and coordinate roles. Compare two runs of the same inputs and run the identity migration and coordinate protection checks. | Identical output across runs, complete resolved-attribute coverage, no orphaned joins and all existing saved-ID targets resolving. Stop at this checkpoint and present the import and compatibility report before wiring the national loader. |
| 3. Preview loader and selection | Wire the validated release through app data initialization in preview. Restore saved selection, favourites, recents and startup choices. Exercise one site in each territory, a mainland inland site, a parent and a co-located section. Add request gating as part of this preview so new selections can exercise the dashboard safely. | Preview smoke tests pass. No request or data carryover for ineligible sites, and the current default experience still passes regression checks. Selection or provider regressions block expansion of the preview. |

Breakpoints 1 and 2 precede application wiring. The first review package will include the validation report, any exceptions requiring a decision, and the results of the existing regression checks. The production switch and live maintenance publication have separate review gates.

### Breakpoint 1 results

Baseline revision `ade4bd8c2a2b262e749ea0d61095ec9d758e6c85`. The [read-only archive checker](../labs/catalogue/Test-ProductionV098.ps1) validates the packaged baseline and emits JSON. Run it from the repository root.

```powershell
& ./labs/catalogue/Test-ProductionV098.ps1 -ArchivePath 'path/to/Praias_Production_v098.zip'
```

The checker reported zero validation errors, 173 retained UUIDs and 35 retained legacy mappings. Resolved attributes cover all 963 identities. The record indexes agree with hydrology coverage, including the eleven documented gaps. The three pin differences are below `1e-12` degrees. This threshold distinguishes reportable movement from floating-point differences during comparison. The cutover still carries forward the exact shipped coordinates.

The catalogue regression passed, including legacy saved-choice migration, browsing, favourites, Dashboard display and preview compatibility. The environment contract passed all six checks under UTC, America/Los_Angeles and Atlantic/Azores using the same JavaScript sources in a Node harness. The headless browser could not start its GPU process in this workspace, so browser verification remains open for preview.

For the browser upgrade fixture, seed separate legacy-slug and current-UUID cases in a fresh test profile. Include a selected beach, favourites, ordered recents, a saved startup UUID distinct from the last selection, and a named filter profile with Include and Exclude modes. Use the existing production storage keys for the upgrade case and check preview-key isolation separately. Assert the UUIDs, recent ordering, startup resolution, and profile choices after reload and repeat migration. The existing catalogue regression already covers saved-choice migration in its isolated test harness. The full browser fixture will run against the preview.

### Breakpoint 2 results

The [staging importer](../labs/catalogue/build-production-v098.cjs) verifies the archive manifest, checks identity and sidecar joins, and writes a fresh staging directory. Extract the ZIP into a dedicated input directory and choose an output directory that does not exist.

```powershell
Expand-Archive -LiteralPath 'path/to/Praias_Production_v098.zip' -DestinationPath 'path/to/extracted-v098'
node labs/catalogue/build-production-v098.cjs 'path/to/extracted-v098' 'path/to/new-stage'
```

Two builds produced identical manifests and all 65 listed files matched their hashes and sizes in both builds. A same-size corrupted input failed checksum validation before an output directory was created. The existing catalogue regression passed again.

The staged `discovery.json` is 938,681 bytes uncompressed. It contains 963 identities and 165 areas, with source-file scope attached to each identity. It carries forward all 173 shipped representative-point records and resolves all 35 legacy selections. It includes a sparse filter-state map where omitted attributes mean unknown. Hydrology candidates retain their evidence status, and eleven new sections have no consolidated hydrology entry. Water-history links resolve to packaged codes. The full source documents, original coordinate records, and detailed evidence remain available under `source/`. The staging manifest was written last.

The staging output is held outside the application tree. Preview loader wiring, browser upgrade testing, provider eligibility and production publication remain at later breakpoints.

### Breakpoint 3 results

Open `index.html?catalogue=national` through the usual local web server to try the national preview. It loads the validated [discovery payload](../data/v098/discovery.json) by itself. The default route and the earlier `?catalogue=preview` route retain their mainland catalogue paths.

The national preview reads production selections, favourites, recents, settings and named profiles until their corresponding preview keys are written. All national preview writes are isolated. In **Beaches**, **Browse area** offers All Portugal, Mainland coastal, Mainland inland, Azores and Madeira. Scope limits the geographic selectors, finder map, Nearby results and attribute match counts. Attribute filters are independent and the active profile stays applied when scope changes. Name search, favourites and recents remain national. Opening a result outside the current browse area synchronizes the selectors. Parents and sections link in both directions, and exact co-location keeps each UUID selectable.

Existing filter keys for supported facilities, accessibility, seasonal supervision, Blue Flag and regulatory water category read the v0.98 resolved evidence in preview. Active unknown values pass with disclosure. Unavailable profile criteria remain in stored profiles. The preview has no full historical quality, visitor listings or evidence presentation yet. Every existing UUID and the 35 legacy mappings resolve, and all 173 shipped representative-point records remain exact. The eleven new sections without consolidated hydrology are expected gaps and their pins remain provisional.

#### Water data and applicability

| Capability | Preview behavior and evidence required |
|---|---|
| Offshore model forecast | 538 catalogue records carry coastal classification and explicit reference-only policy. The preview requests the provider's sea grid and labels waves, currents and modelled sea surface temperature as offshore. It retains returned grid coordinates in the provider response metadata. This policy supports 404 mainland coastal, 78 Azores and 56 Madeira sites. |
| Local bathing conditions | Require a source with site or water-body coverage and observation or forecast validity. Annual water quality remains historical. |
| Reference-station tides | Require a named station, its location, provider and datum. Show their scope as the station. No station feed or assignment is wired in this preview. |
| Verified local tide predictions | Require verified tidal connectivity, a provider assignment and a reviewed transfer method and datum where needed. At Breakpoint 3, preview requests and tide charts omitted model sea level. The follow-up below restores it as offshore reference information. |
| Nearby measured water temperature | Requires the observation location, distance or linked water body, source and observation time. Offshore modelled surface temperature uses its own label. |

The other 425 identities, including all 166 mainland inland sites, make zero offshore requests. Weather remains independent of marine scope. Selection aborts an outstanding preview marine request and rejects late responses by display generation and beach identity. The regression deliberately delivers a coastal response after switching inland and verifies that the inland dashboard stays clear. The current mainland route retains its existing environmental behavior. [Open-Meteo Marine Forecast API](https://open-meteo.com/en/docs/marine-weather-api)

#### Test results and performance

The catalogue regression passed for the production baseline and national preview. It covers saved-ID migration and repeated restoration, isolated writes, separate startup and last-selected IDs, a named filter profile, direct name search outside the active scope, favourites and recents outside scope, inclusive unknown evidence, each territory and mainland inland, section links, a synthetic shared pin, manual refresh, delayed response isolation and offshore request and chart contracts. The weather request contract passed 11 checks and the environment contract passed six. The separate weather service contract still stops at the existing temperature formatter assertion. Its fixture expects `18°C` and the formatter inserts a space. Both files match the baseline revision.

Run `node tests/catalogue-app-check.js --benchmark` to reproduce the measurements. The table shows median and p95 milliseconds from 20 samples per route on the Windows workspace using Node. The harness alternates routes, discards five warm-up passes, reads the actual catalogue files and uses mock DOM and Leaflet objects. The startup path includes reads, JSON parsing, initial browse setup and filter initialization. Map open includes marker creation and attachment. The filter operation updates counts, Nearby output and attached markers. These timings exclude browser paint, tile fetch, provider latency and device overhead.

| Operation | Mainland median / p95 | National median / p95 |
|---|---:|---:|
| Catalogue startup | 3.91 / 4.45 ms | 10.52 / 15.96 ms |
| Map open and marker setup | 0.39 / 0.54 ms | 1.73 / 2.37 ms |
| Apply two attribute filters with map open | 0.61 / 0.83 ms | 2.48 / 3.10 ms |
| First two name queries | 1.27 / 1.37 ms | 5.64 / 6.97 ms |

| Startup cost | Mainland | National |
|---|---:|---:|
| Catalogue HTTP requests | 5 | 1 |
| Uncompressed catalogue response bytes | 631,221 | 971,711 |
| Estimated gzip payload bytes | 60,758 | 87,971 |
| Marker objects in All Portugal view | 173 | 963 |
| Saved-state storage for the same five-key fixture | 1,612 bytes | 1,762 bytes |

The local server returned the national discovery file and preview page over HTTP. The gzip figures are estimates from compressing each response body separately. Saved-state figures count keys and values as UTF-16, excluding browser overhead. The preview writes no catalogue data into localStorage, IndexedDB or Cache Storage. Keeping both complete copies of the benchmark preferences adds about 1.76 kB alongside the existing 1.61 kB. Test payloads and rendered content differ in coverage, so these numbers establish a comparison for the current routes. The main device risk is the 963-marker All Portugal map.

#### Browser and iPhone checks still open

The earlier iPhone pass report was withdrawn. The previous preview showed no sea temperature, surf or tides after the reported inland-to-coast switch. The exact coastal catalogue identity is still unknown. Recheck both directions on the updated preview.

Headless Edge failed at GPU startup in this workspace. The in-process GPU fallback timed out on a minimal page. Local HTTP and Node tests completed. Use the following interactive checks for detailed measurements and release acceptance.

1. In desktop Edge or Chrome and on the oldest supported iPhone in Safari, use a test origin reachable from the device. Open the default and national routes in fresh tabs with the same startup preference. Measure five cold and five warm loads from navigation to usable Beach controls, and record the median and slowest run plus actual transferred catalogue bytes from the network inspector. Repeat on the phone's normal connection or a representative slower link.
2. On iPhone, type a broad query and a full beach name, apply Include and Exclude filters with Nearby and the map open, and switch between all four browse areas. Record delayed input, scrolling stalls and any long frame around the update. Compare first map paint and pan or pinch responsiveness in All Portugal and a single area. Record device model, iOS version, network, OS memory reloads and visible marker count where possible.
3. Use a fresh browser profile with legacy slug and UUID fixtures. Open the national URL, select a beach outside the active area through search, favourites and recents, apply an existing named profile, and reload twice. Check saved startup and last selection, original saved lists and profile contents, recent ordering, and default-route settings. Inspect storage before and after the first write.
4. Open an eligible coastal beach, then switch quickly to an inland site and an unverified section while the offshore request is loading. Confirm that weather still works, no inland marine request starts, and offshore values disappear immediately. Verify the offshore labels and chart on iPhone, including portrait layout and VoiceOver. Confirm the working preview paths with a live marine response.

#### Approved decisions and next review

- Automatic sea-grid forecasts are approved for the 538 currently eligible sites. Use this set as a conservative starting point. For additional candidates, document geographical exposure, continuity to open water, the model cell and any sheltering or barrier. Keep uncertain cases under review and maintain the inland request guard. Formal bathing-water designation is optional evidence for offshore reference coverage.
- Preserve useful coastal tidal functionality as a production acceptance criterion. Review three independently labelled products in preview: named reference-station information, offshore model sea level, and verified local tide predictions. Restore appropriate coastal information as its own product while local predictions are being qualified. Preserve provider, place and datum where available, and guard against showing any coastal value after a switch to an ineligible site.
- Review the actual browser and iPhone results for the All Portugal map. Change the finder or introduce clustering only if measurements demonstrate a need. For a short device pass, compare cold and warm load, switch browse areas, pan and pinch the national map, reload saved selections, and switch from an eligible coastal beach to an inland beach while the dashboard is loading.

## Browse area and water-environment evidence

The single **Browse area** selector was restored after the independent selectors added complexity in preview. It offers All Portugal, Mainland coastal, Mainland inland, Azores and Madeira. All Portugal keeps the four labelled Region groups in that order. The water-environment evidence stays in the catalogue for descriptive and hydrological use. The earlier assessment below groups the 963 selectable identities before filters or section-aware counting.

| Water environment | v0.98 identities | Evidence handling |
|---|---:|---|
| Ocean / Coastal | 563 | Provisional coastal candidates. Category-only evidence does not establish open-ocean exposure. |
| Estuary / Transitional | 31 | Provisional transitional candidates. |
| River / Stream | 122 | Provisional rivers, streams and related channels, pools and impoundments. |
| Lake / Lagoon | 1 | Provisional freshwater lagoon. |
| Reservoir | 42 | Provisional reservoir candidates. |
| Unclassified | 204 | Unknown or missing physical environment, including eleven expected section hydrology gaps. |

The audit found 759 provisional classifications and 204 unknowns. Any future search or filter using this evidence requires a specific user request. Keep physical environment, regulatory category, tidal influence, salinity and offshore eligibility separate. The original source candidate and evidence state remain in each available hydrology record.

The catalogue regression covers all four browse groups, same-named regions in distinct groups, active attribute profile continuity, and national name search and saved choices. The preview-only offshore forecast and sea-level changes retain their own tests. The restored selector still awaits a device check.
## Marine recovery after switching from inland to coast

Before section reconciliation, the preview permitted offshore requests for 538 eligible identities. Whole-beach **Praia de Carcavelos** already qualified, while Nascente and Poente lacked individual hydrology records. The separate offshore assignments for those sections are described below.

The preview again requests offshore sea level for eligible sites and labels it **Offshore model sea level**. A successful response leaves the Sea heading clear of model explanation and grid coordinates. Loading, failed and retained-data states remain available when relevant. The trend and turning points come from the offshore model series, with heights relative to global mean sea level. The preview applies no approximate Hydrographic Zero offset to that product. Site-specific tides and named reference-station data remain separate work. Inland and unverified sites still issue zero marine requests. [Open-Meteo Marine API datum](https://open-meteo.com/en/docs/marine-weather-api)

The catalogue regression passed, including a late coastal response arriving after a switch inland, then a fresh successful switch back to the coast. The opt-in live check `node tests/catalogue-app-check.js --live-marine` used the real provider and passed for **Aldeia do Mato → Praia de Carcavelos**. It verified zero marine requests inland and finite sea temperature, wave height and offshore model sea level after returning to the coast. This is a Node harness result. Safari verification is open, including the original site pair if identified.

## National preview evidence and environmental coverage

The single **Browse area** selector remains the geographic control. Detailed water-environment classifications are descriptive and hydrological evidence. Search and attribute filters for physical water environment require a specific future request. The default catalogue and unattended publication retain their separate approval gates.

- The preview exposes all 28 contracted resolved fields through Include, Indifferent and Exclude. Unknown values remain inclusive and are disclosed. Verified visitor listings support the existing visitor criteria. Official designation and documented customary naturism have separate criteria and retain the existing combined profile key. Regulatory bathing-water categories remain the existing filters. Mapped-only surface observations are shown as provisional evidence. The archive has no confirmed surface values in the categorical sidecars.
- The latest archive water-quality year is 2025. The annual filters use verified linked water codes for that year, with OR across selected grades. Missing or ungraded results stay unknown. The evidence disclosure shows the annual records for each linked code from 2011 through 2025 with the original Portuguese statuses and report provenance. Verified visitor listings are in the beach summary. Mapped food and surf observations appear separately with distance and attribution. Sparse records on new sections remain sparse.
- The national finder counts **958 physical places** across **963 selectable identities**. Its five parents stay selectable and any parent-only matches are reported separately from the physical counts. Sections keep their own resolved and visitor evidence.
- Weather requests and dashboard, astronomy and warning formatting use the selected location time zone. The Azores repeated hour is covered by a regression. The provider returns a fixed offset for its civil forecast range. Forecast series that cross a daylight-saving boundary still need end-to-end testing against provider timestamps. [Open-Meteo weather API](https://open-meteo.com/en/docs)
- IPMA routing covers mainland districts, the three Azores groups, Porto Santo, and reviewed north and south Madeira coast assignments. Five remaining Machico catalogue locations have ambiguous assignments and show the unmapped status. [IPMA district and island registry](https://api.ipma.pt/open-data/distrits-islands.json) · [IPMA Madeira north coast](https://www.ipma.pt/pt/otempo/prev-sam/timeline.jsp?p=MCN&print=true) · [IPMA Madeira south coast](https://www.ipma.pt/pt/otempo/prev-sam/?p=MCS&print=true) · [Porto da Cruz location evidence](https://visitmadeira.com/en/where-to-go/madeira/east-coast/machico/alagoa-beach/)
- The two Carcavelos sections bring offshore eligibility to **540** identities. Municipal and APA sources identify Nascente and Poente as sections of one beach. A 14 December provider check returned the whole-beach grid for Nascente and a neighboring marine grid for Poente. Nascente shares the reviewed whole-beach request point. Poente requests at its own coordinates. These are explicit offshore-only assignments and the two underlying hydrology gaps remain. Unreviewed sections and inland sites retain the marine guard. [Municipal beach profile](https://ambiente.cascais.pt/pt/espacos/praias/praia-carcavelos) · [APA Poente record](https://infoagua.apambiente.pt/pt/praias/praia-detalhe/9636731676) · [Open-Meteo Marine API](https://open-meteo.com/en/docs/marine-weather-api)

### Verification and limitations

The catalogue regression, 12 single and 144 paired archive filter vectors, the weather service contract (10), weather request contract (11), and environment contract (6) passed in the JavaScript harness. The formatter test now expects the shipped space before the temperature unit. The live marine check selected Aldeia do Mato, Praia de Carcavelos, Nascente and Poente. It confirmed zero inland offshore requests and finite sea temperature, wave height and offshore model sea level at eligible sites as asserted in the check. Two staged import manifests matched. The default-route regressions passed.

The preview fetches one discovery payload of 1,049,590 bytes uncompressed, about 96 kB gzip in the benchmark. At that checkpoint, evidence, listings and water history shared four scope packs. The later presentation update splits them as described below. The Windows Node benchmark was about 10.8 ms median catalogue startup, 2.9 ms to apply filters with a mock map open and 1.7 ms to create markers. Browser rendering, tiles and iPhone memory use are outside those timings.

For the next device check, open the evidence disclosure at a site with history, apply a filter whose unknowns are included, and switch Aldeia do Mato → Praia de Carcavelos → either section. Check that the Sea panel reappears for covered sites, that the selected site and readings agree, and that evidence for the previous beach never appears under the current selection. Check one Azores dashboard for local time. Browser and physical-device acceptance remain open. Other coastal and undeveloped-site assignments, named reference-station data, verified local tide predictions and the remaining Madeira warning boundaries still need evidence review.

## Compact water quality and Beach Attributes

The user reported that the preceding preview passed the iPhone checklist. This presentation update remains in national preview and still needs its own device check.

- The collapsed **Bathing water quality** panel shows the most recent available classification and its actual year. It shows a colour-coded annual strip with equal segments, reporting endpoints, and a consecutive-year summary when supported. Each year is a keyboard- and touch-operable button and its label retains published qualifiers. Grey represents unclassified or missing results. When the latest reporting year has no grade, the panel flags that year and shows the latest earlier grade. If the displayed year has different grades across linked waters, the panel displays their range. Incomplete waters in that year are disclosed separately.
- Expanding the panel shows each verified linked water’s annual classifications. A nested source disclosure contains its monitored-water identifier, report and page. The panel represents annual historical classifications. It has no live advisory feed, and the attribute filters still use the latest reporting year and inclusive unknowns.
- **Beach Attributes** contains separate Food & Drink and Surf Schools disclosures, existing visitor attributes and a nested evidence/source disclosure. A shared radius starts at 500 m and remembers the selected 100 m, 250 m, 500 m, 750 m or 1 km. Counts reflect recorded straight-line distances from the representative beach location. Listings sort by distance. Each map action appears as a pin icon with an accessible label. The action uses the establishment name and municipality when the record lacks exact coordinates. Listing attributions and licence links appear in Beach evidence and sources. Independently documented services appear separately from the mapped counts, even when a mapped listing has the same name. The distance selector affects displayed listings only. Empty mapped results say “No mapped establishments within this distance.”
- The archived associations remain intact at 500 m for food and 1 km for mainland surf. A separately attributed OpenStreetMap extension adds 10,055 named food associations between 501 m and 1 km from the cached 10 December 2026 Geofabrik POI layers. The original points or area bounding-box centres are used to measure straight-line distance from each representative beach pin. The extension covers all four catalogue scopes. Listings load it for radii above 500 m. Opening the evidence disclosure can also load it to identify applicable sources. Its entries are mapped candidates. No 1 km radius guarantees a complete business inventory. The cached SIGTUR snapshot contains mainland records only. The original inland, Azores and Madeira surf coverage gaps remain visible. [Geofabrik Portugal extract](https://download.geofabrik.de/europe/portugal.html) · [OpenStreetMap attribution and ODbL](https://www.openstreetmap.org/copyright)
- The importer puts verified history in a shared water-quality payload, listings in scope-specific payloads and detailed evidence in scope-specific packs loaded on expansion. Run the existing importer with the optional `--food-snapshots <cached-Geofabrik-directory>` to reproduce the dated 1 km extension. It uses cached POI ranges, checks the ZIP member checksums and preserves the original 500 m and 1 km input associations. The discovery payload, verified UUID-to-water associations and filter calculation are unchanged. The catalogue regression covers the fallback year and range, raw qualifiers, a touch-triggered strip tooltip, nested provenance, inclusive boundary distances, sort order and persisted radius. The live Carcavelos offshore check and all 156 archived filter vectors also passed.

## Coastline ordering in mixed browse areas

The Cascais picker places Carcavelos Poente, the selectable whole beach and Carcavelos Nascente together after Parede. The two provisional APA direction links place Nascente west of Poente, the reverse of their named sections. The preview displays Poente at the western pin and Nascente at the eastern pin. The whole-beach entry lies between them. These display names follow the provisional pin positions. The source names, UUIDs, coordinates, evidence and forecast assignments remain attached to their original records. The preview retains the production Beaches tile order. The source coordinates stay available for a separate pin review. [Cascais beach list](https://www.cascais.pt/praias-de-cascais) · [APA Poente](https://infoagua.apambiente.pt/pt/praias/praia-detalhe/9636731676) · [APA Nascente](https://infoagua.apambiente.pt/pt/praias/praia-detalhe/8979630472)

Sections use their parent’s coast direction where they share an area and have no direction of their own. Vila do Bispo places the reviewed south-coast additions in the eastward stretch after the west-coast beaches. The catalogue regression checks both mixed areas and the preserved representative points. [Vila do Bispo beach guide](https://www.cm-viladobispo.pt/visitar/o-que-visitar/praias) · [Vila do Bispo beach map](https://www.playocean.net/portugal/vila-do-bispo/mapa-de-praias)

## Delivery phases

### 1. Import and identity preservation

Treat v0.98 as an immutable release. Join the four catalogues and sidecars by UUID, using the record indexes to distinguish expected sparse records from missing files. Keep verified beach codes, monitored-water codes, and representative points in their separate roles. Validate unique UUIDs, area references, coordinates, legacy aliases, parent–section reciprocity and cycles, attribute enums, and water-code references. Ship a compact discovery payload and load detailed evidence, history, and listings on demand. Preserve the existing legacy-slug migration, retain unresolved saved IDs through load failures, and verify repeated upgrades.

### 2. Geographic browsing and section navigation

Keep the grouped Browse area selector. Use mainland regions or island groups at the next level. Carry descriptive water-environment evidence forward and disclose provisional status when surfaced. Keep regulatory category, physical environment, tidal influence and salinity independent. Preserve coastal ordering where applicable and use consistent local ordering elsewhere.

Apply browse scope consistently to the geographic picker, Nearby, the finder map and their counts. Keep name search, favourites and recents national, and synchronize browse selectors when opening a result through those paths. Keep parents and sections searchable and independently selectable, link them in both directions, and count matching sections as physical places. Show parent-only matches separately when scope is unresolved. Expand co-located marker groups to offer each UUID.

### 3. Resolved filters and provenance

Read the 28 contracted attributes from v0.98 resolved records. Retain visitor-specific filters through explicit evidence mappings and migrate existing profile settings. Use a shared matcher across discovery surfaces.

| Evidence state | Include | Indifferent | Exclude |
|---|---|---|---|
| Present | Pass | Pass | Fail |
| Absent | Fail | Pass | Pass |
| Unknown | Pass and disclose | Pass | Pass and disclose |
| Not applicable | Fail | Pass | Pass |

Combine conditions with AND and values within a categorical group with OR. Identify unknown active conditions on results and distinguish confirmed and uncertain matches in counts. Resolve missing, conflicting, stale, provisional or wrong-scope evidence to unknown when confirmation is required. Sections use their own facility and award evidence. Preserve mixed surfaces, and distinguish official naturism designations from customary use.

Show water quality by verified bathing-water code and year. Display each linked water separately and preserve original Portuguese statuses and qualifiers. Show award years and supervision dates. Give live advisories their own presentation. Show mapped food and surf listings as nearby observations, with source and distance, alongside independently verified beachside services. In the evidence view include source, scope, date or year, verification status, and original value where supplied. Surface missing provenance references as evidence gaps.

**Gate:** Bundled filter vectors pass, existing profiles migrate, and tests cover temporal evidence, unknown matches, and section scope.

### 4. Hydrology, local time, and warnings

Use the per-site capability gate introduced in preview to control dashboard requests, charts and cards. Weather and astronomy apply to every valid pin. Extend offshore reference coverage only where geographical and provider evidence supports the model view. Keep reference-station information and offshore model sea level available where appropriate and clearly labelled. Local tides require verified tidal connectivity, provider or station, and datum. Local temperature requires a verified provider for the site or water body. Inland sites have no marine fallback. Unverified sections keep water capabilities unverified until documented evidence supports them. Preserve useful existing coastal information through explicit applicability rules, and prevent stale readings from appearing after a site change.

Carry the selected site's time zone through forecast requests and rendering, astronomy, charts, and warnings. Extend IPMA mapping through verified warning-area assignments and show a coverage state for unmapped locations.

**Gate:** Exercise verified open coast, sheltered or tidal water, inland water, an unverified section, rapid switching, and Azores daylight-saving behavior. Ineligible locations issue zero marine requests.

#### Desktop preview performance check — 14 December 2026

Headless Edge 159 on Windows (Core i9-9900K) loaded both routes from the same loopback HTTP server. The first populated Region picker was the startup milestone. Each route had five browser-cache-cold and five warm navigations. Values below are in milliseconds unless indicated.

| Measurement | Default catalogue | National preview |
| --- | ---: | ---: |
| Cold picker ready, median / slowest | 236 / 325 | 160 / 168 |
| Warm picker ready, median / slowest | 108 / 126 | 99 / 115 |
| Blue Flag toggle through two animation frames, median / slowest | 33 / 35 | 33 / 35 |
| Cold catalogue transfer, bytes | 632,721 | 1,049,890 |
| Warm catalogue transfer, bytes | 0 | 0 |
| Startup localStorage key and value text, estimated UTF-16 bytes | 1,182 | 1,212 |
| Marker icons present at the end of the map check | 152 | 942 |

The filter test used ten toggles per route with the Leaflet map open. Both maps initialized. The marker count describes rendered icons at the sampled viewport. It differs from the total catalogue size. The local server served uncompressed responses. The separate gzip estimate for catalogue bodies is 60,758 bytes for default and 95,868 bytes for national. The browser storage estimate covers localStorage text. The check did not measure disk or HTTP cache overhead.

In a separate warm run, the first marker icons appeared after 123 ms in the default route and 124 ms in national preview. Three scripted mouse drags per route gave animation frame intervals with a 95th percentile of about 17 ms in both routes. The longest observed interval was 17 ms for default and 350 ms for national. National also took substantially longer to acknowledge scripted input. Headless input pacing and the unequal number of animation frames limit this comparison. Repeat the drag in visible desktop Edge or Chrome and check pan and pinch on iPhone before deciding whether map optimization is warranted. Basemap paint, deployed transfer and physical-device performance remain open.

#### Browse scope and compact IPMA warnings

After the user reported that the preview map looked good, the national preview places its geographic control directly below the Browse for beaches heading, after Attribute filters. Browse scope offers All Portugal, Mainland coastal, Mainland inland, Azores and Madeira. Mainland coastal includes estuaries. A previously saved combined mainland scope falls back to the scope of the restored startup beach, or All Portugal when no beach is restored. The scope also applies to the finder map, Nearby results and attribute match counts. A scope chosen with the radios is saved in preview storage and reapplied at startup. Name search, favourites and recents retain their national reach, and selecting a beach outside the current scope still synchronizes the selectors. The production Beaches tile order is preserved.

The Dashboard banner shows one compact IPMA summary per hazard and severity for the selected warning area. The dialog retains every current or upcoming published interval, its description and local times. A different severity or hazard gets a separate summary. The warning presentation is shared across catalogue routes.

The catalogue regression covers mainland grouping, scope synchronization and warning fixtures for three precipitation intervals, a different hazard, a different severity, another area and an expired warning. Headless Edge confirmed the default route hides Browse scope, Azores survives reload, and the compact warning opens a dialog with all three fixture periods. The catalogue suite confirms the separate Mainland coastal and Mainland inland choices, region filtering and saved-scope lookup. The live feed may change between checks. The current review still needs an iPhone layout check of Browse scope and the compact warning when a warning is available. Production catalogue cutover remains subject to explicit approval.

### 5. Preview, cutover, and rollback

Run the catalogue, weather, request-ownership, environment, and dashboard regressions. Use seeded browser state for the upgrade tests and exercise mobile layout, accessibility, translations, grouped map pins and performance at national scale. Review the national preview before making it the default.

Publish immutable versioned assets and switch the catalogue pointer only after validation. Persist a complete last-known-good release. The repo has a web manifest and no service worker registration was found during inspection, so assess and implement the offline catalogue path with browser verification. Test failed fetches, hash failures, mixed asset versions, offline reload and rollback. Rollback must preserve saved preferences and UUIDs.

**Gate:** Approve the default switch only after preview acceptance, saved-state regression tests and a successful rollback drill.

#### National preview acceptance review — 14 December 2026

Reviewed application checkpoint: commit `555ac0c`. The user reported that the preview map looked good and that the split mainland Browse scope worked on iPhone. The final change to the English label, Mainland coastal, is included in this checkpoint. The user had also reported an earlier successful iPhone usability pass of the inland-to-coast transition, Carcavelos sections, evidence and Azores local time. No device timing trace or iPhone review of the revised live IPMA dialog was supplied.

- The catalogue suite passed, including legacy-ID migration, discovery and map scope, filters, favourites, recents, marine request isolation, Dashboard display and preview compatibility.
- The shipped-data comparison found 173 retained UUIDs, 35 unchanged legacy mappings and exact latitude and longitude equality for every shipped representative point. The 963 selectable identities and eleven expected consolidated hydrology gaps retain their existing interpretation.
- Edge 159 passed 10 weather-service, 11 request-ownership and 6 environment checks. Two fresh browser fixtures, one with production legacy slugs and one with production UUIDs, each survived two national preview loads. The configured startup beach, favourites, ordered recents and an Include/Exclude profile resolved correctly. The preview left the seeded production keys intact. Returning to the default route restored the configured beach in the 173-beach catalogue. This tested the current route separation.
- The qualitative device result supports keeping the current map. The desktop measurements and headless drag outlier above remain the comparison baseline. Measured physical-device timings, deployed transfer, offline reload and a live iPhone check of the compact warning remain unverified.

At that checkpoint, remaining data limitations included eleven expected hydrology gaps, provisional Carcavelos section pins, incomplete verified local tidal or named station coverage, and unresolved warning-area assignments in parts of Madeira. The Carcavelos pins were subsequently resolved as recorded below. Existing provider guards and evidence status continue to apply.

#### Protected Carcavelos reconciliation — 14 December 2026

The user approved all three points and explicitly authorized correcting the previously shipped parent pin. No further manual review of these points is required. The v0.98 archive and existing default-route catalogue remain the source and deployment baselines. The preview importer applies the [protected coordinate ledger](../labs/catalogue/protected-representative-points.json) by UUID. The corrected points carry manual verification and protection flags and retain the original coordinate record and source URL. The importer validates the source identity, original pin and APA code before applying the override. Future automated source refreshes must reapply these approved points and report source conflicts for review.

| Canonical identity, west to east | Approved representative point | APA identifier | Food within 500 m | Food from 501 m to 1 km | Mapped surf within 1 km |
| --- | --- | --- | ---: | ---: | ---: |
| Praia Carcavelos Poente | 38.681389, −9.340556 | 9636731676 | 28 | 27 | 21 |
| Praia de Carcavelos | 38.680313, −9.335942 | Parent | 10 | 40 | 21 |
| Praia Carcavelos Nascente | 38.678308, −9.331791 | 8979630472 | 7 | 11 | 21 |

The temporary UI name swap and Carcavelos sorting override are gone. The existing coastal sort orders the canonical identities using the approved longitudes. UUIDs, APA identifiers, legacy mapping, parent and child links, physical counts, identity-specific attributes, visitor evidence and PTCQ8X history links remain intact. The section hydrology gaps remain. Beach details omit parent and section shortcut pills across the catalogue. The picker and map still support selecting each identity. Only the three agreed points differ in the discovery asset. The other 172 shipped pins still match exactly, and the original shipped parent pin is retained as provenance.

The importer rebuilds these three UUIDs' mapped associations from a [bounded establishment snapshot](../labs/catalogue/carcavelos-establishment-snapshot.json) extracted from the cached Geofabrik 10 December source and complete cached SIGTUR response. The snapshot records the source URLs and file hashes. It supports recalculation even without the optional nationwide food extension input. The [snapshot extraction command](../labs/catalogue/build-carcavelos-listing-snapshot.cjs) reproduces the checked-in source slice byte for byte. The counts reflect the named mapped inventory and exclude surf schools already listed as documented services for the same identity. The other listings were compared and remain unchanged. Two complete staging runs against the original ZIP and cached national food snapshot produced identical manifests.

Live Open-Meteo requests used each corrected point with sea-cell selection. Poente and the parent returned model grid 38.708336, −9.374985. Nascente returned 38.708336, −9.2916565. All three returned usable temperature, wave height and model sea level. The inland control issued no marine request. The regression suite checks the protected coordinates, source provenance, unchanged water links, picker order, 1 km distances and marine request ownership. These model grids are observed provider results and are not pinned as application coordinates.

#### Isolated production cutover candidate and rollback rehearsal — 14 December 2026

The candidate was built outside the repository from the application at `2ecd5e0` plus the cutover preparation changes. The tracked root still defaults to the 173-beach catalogue. The rehearsed national asset release ID is `027a6eacbe1a8f6ce62c7cade7d0baaa0a355b2158a629f717da9a8dc70e1b0f`.

- A fresh import from the original ZIP and cached food snapshot reproduced the complete staged manifest, including all three protected Carcavelos points and recalculated associations. The importer keeps their original coordinate records, UUIDs, APA identifiers and PTCQ8X links. Existing catalogue checks passed, including section-aware counts.
- Edge verified all 14 release payloads. These are discovery, water history, and four scope packs each for attribute evidence, nearby listings and the food extension. All 14 were reused warm from the HTTP cache. The candidate shell pins the manifest by hash. Each payload is accepted only when its byte hash matches. The browser test injected same-version wrong bytes for each lazy payload type and verified rejection followed by recovery once the valid bytes were served.
- A missing discovery asset and a wrong manifest both showed a retry and mainland recovery route. Neither changed any seeded production key or started a marine request. A successful retry loaded the configured national-only startup beach.
- The same-origin drill switched the bare URL through national → 173-beach mainland → national. Legacy slugs resolved, and the national-only favourite, recent entry and startup choice survived, including when a mainland beach was selected during rollback. Filter profiles survived. The explicit national preview retained its isolated keys.
- Controlled browser marine responses verified that national inland selections send no marine request and hide the Sea panel, eligible national locations use the sea-cell request, and the mainland fallback retains its coastal provider behavior. Both routes cancel superseded marine requests and discard late responses. A separate live Carcavelos provider check is recorded above.
- Carcavelos retains reciprocal parent and section relationships, corrected picker order and individual identity selection. The shortcut pills are absent.

This rehearsal used loopback Edge with controlled provider responses and HTTP caching. The app has no service worker, and a cold offline launch is unsupported. Verified assets may be reused from the browser cache, but an offline reload of the complete app is not guaranteed. The signed-off scope layout and map do not need a repeat pass. The essential iPhone smoke test on an approved HTTPS deployment is to open the bare URL, confirm a saved beach or favourite resolves, then switch from an inland beach to an eligible coast and confirm Sea reappears. Open water history or Beach evidence once to exercise a signed lazy payload in Safari.

#### Exact release and rollback procedure

Reproduce the candidate from reviewed source and the original v0.98 ZIP. Use a new directory outside the repository for each generated output.

```powershell
Expand-Archive -LiteralPath $zip -DestinationPath $extracted
node ./labs/catalogue/build-production-v098.cjs $extracted $stage --food-snapshots $cachedSources
node ./labs/catalogue/build-cutover-candidate.cjs $stage $candidate
node ./tests/catalogue-app-check.js
node ./tests/catalogue-cutover-browser.cjs $candidate $edgeExecutable
```

1. After explicit publication approval, record the then-current working Pages revision and preserve its root HTML and mainland data. Stage the reviewed application support files and the generated `data/releases/<release-id>/` directory as an additive deployment, keeping the tracked root HTML on the existing default. Confirm the full immutable directory is available over HTTPS and its manifest and payload hashes match the candidate. Keep the generated mainland-default `rollback.html` in the release record.
2. After the additive deployment succeeds, replace the published root `index.html` with the generated candidate `index.html` in a dedicated default-switch commit. Confirm the bare URL loads the 963 identities and `?catalogue=mainland` loads 173. Confirm `?catalogue=national` still isolates preview writes. Verify related payload integrity, Carcavelos and inland marine behavior, then run the short iPhone smoke test.
3. If startup, asset integrity, saved state or marine applicability fails, publish the tested candidate `rollback.html` as root `index.html`. Keep the compatible application scripts, data releases and browser storage intact. Verify the bare URL serves 173 identities and that a mainland selection works. Once cleared for restoration, republish the same tested national-default shell or a newly rehearsed one. National-only UUIDs resolve again without a storage reset.
4. Keep automated maintenance publication disabled under its separate approval gate.

#### Production default switch — 14 December 2026

The user approved the switch. The additive release commit `e1ec75e` left the mainland default in place. GitHub Pages served the expected manifest and all 14 payload hashes before the national-default shell was committed. The release files are preserved byte for byte in Git. For rollback, the tested shell is identical to the national shell with `data-catalogue-default="mainland"` in place of `data-catalogue-default="national"`. Keep `data-catalogue-release` and the matching assets in place. The automatic maintenance publication gate remains separate.

#### Beach Attributes display expansion

The dashboard displays existing catalogue evidence for surface, other awards, specific accessibility features, and amenities. It shows a row only when it has a value. Surface wording follows the recorded categories and marks mapped observations provisional. The discovery importer includes compact surface summaries for 210 identities. Full evidence and source links remain in the disclosure. Gold Quality, Zero Pollution and Accessible Beach awards display recorded years. The new rows use the existing evidence and do not change discovery filter behavior. The updated catalogue is packaged as a separate hash-pinned release for local review.

#### Revised marine relevance policy

The catalogue generator derives offshore forecast eligibility from geographic scope. Mainland coastal and transitional locations, the Azores, and Madeira are eligible. This includes independently selectable sections, sheltered locations, coastal pools and sites with sparse hydrology. All 166 mainland inland identities remain excluded under the inland request guard. There are no excluded coastal identities. Regulatory category, local tidal influence, consolidated hydrology, local provider evidence and provenance retain their original values. The previous hydrology policy is retained as source evidence alongside the generated operational eligibility field.

| Catalogue scope | Previous eligibility | Revised eligibility | Newly eligible |
| --- | ---: | ---: | ---: |
| Mainland coastal and transitional | 406 | 649 | 243 |
| Mainland inland | 0 | 0 | 0 |
| Azores | 78 | 88 | 10 |
| Madeira | 56 | 60 | 4 |
| Total | 540 | 797 | 257 |

The full Sea panel uses the offshore model at eligible sites. A short Offshore forecast label distinguishes this product from verified local conditions. The sea-level series and its high and low turning points use the model datum. Requests continue to prefer sea cells. Missing or malformed provider responses affect only the current forecast. They do not change eligibility.

The [one-time grid audit](../labs/catalogue/marine-grid-audit-v098.json) checked all 257 newly eligible identities and two previously reviewed Carcavelos sections using batched provider requests. All 259 returned coordinates and the requested variables. The [audit command](../labs/catalogue/audit-marine-grids.cjs) uses Natural Earth 1:10m land polygons. It screens the straight line between beach and grid for a continuous land crossing of at least 2 km, after allowing for the first 750 m near the shoreline, and flags distances above 25 km. It found 80 possible land barriers, 73 in mainland coastal and transitional and seven in the Azores. This is a geometric screen with a generalized shoreline. A flagged grid is a potentially poor local reference, especially around islands and peninsulas.

| Validation site | Grid latitude, longitude | Grid assessment |
| --- | --- | --- |
| Poças Sul dos Mosteiros | 37.875, −25.791656 | Possible land barrier |
| Poças de São Roque | 38.375, −28.291656 | Possible land barrier |
| Poças do Gomes – Doca do Cavacas | 32.625, −16.958328 | No concern detected in screening |
| Praia de Albarquel | 38.458336, −8.874985 | Possible land barrier |
| Praia Amoreira – Rio | 37.375, −8.874985 | No concern detected in screening |
| Praia Furnas Rio | 37.708336, −8.7916565 | No concern detected in screening |
| Praia Carcavelos Poente | 38.708336, −9.374985 | Possible land barrier |
| Praia Carcavelos Nascente | 38.708336, −9.2916565 | Possible land barrier |

The runtime validates returned coordinates, flags a distant grid, and shows the land-barrier warning when the provider returns a grid matching the checked observation for that beach. The audit is a dated snapshot. A different nearby grid requires another targeted geography check. The app does not fetch coastline geometry or make recurring validation requests. Rebuilding the catalogue twice with the approved coordinate ledger and audit data reproduced the staged manifest. The complete candidate retains the immutable release mechanism and the existing inland guard, cancellation and late-response checks. Automated maintenance publication remains disabled.

### 6. Periodic maintenance

Implement two independent controls per source. Scheduled acquisition, validation and dry-run reporting start disabled and can be enabled first for qualified adapters with read-only acquisition permissions. Run discovery, acquisition, fingerprinting, parsing, reconciliation, validation and staging on the registry cadence. Check complete ArcGIS pagination and PDF year and code coverage. Archive raw evidence by hash outside the public payload, preserve annual histories, and reapply the UUID, alias and protected-coordinate ledger on every rebuild. Keep live advisories on a separate refresh path.

Use the handoff thresholds initially as review triggers: row drop above 5%, changes to more than 10% of records, or coordinate movement above 150 m. Protected pins require review regardless of distance. Queue ambiguous identities and source conflicts with evidence and reproducible diffs. Deduplicate notifications, retry transient failures and continue unrelated safe updates. Separate acquisition and publication permissions, serialize publication, and retain at least two accepted releases.

**Gate:** The maintenance vectors, repeatability and failure scenarios pass. Enable scheduled dry runs after fixture tests, complete live acquisition and licence review. Keep production publication disabled independently. Review first diffs, repeated complete dry runs and rollback for each adapter before seeking approval for unattended publishing, then enable publication progressively by source. Routine success stays quiet and the maintainer handles actionable exceptions. The ZIP references raw snapshots that it does not contain. Obtain those when the affected source needs baseline verification. The packaged v0.98 data supports the application integration independently.
