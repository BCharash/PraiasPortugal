# Shared atmospheric architecture: assessment and incremental roadmap

Date: 19 December 2026. Status: architectural proposal for review; no production implementation or deployment authorised by this assessment.

## Recommendation

Extend the existing application-owned environment with an optional, versioned atmospheric snapshot. Keep the current weather pipeline, ephemeris and renderer as the baseline. Add a small shared atmospheric service that assembles accepted model/observation inputs and computes reusable spatial and temporal views. LiveSky, Predictions, sunset prospects and an eventual weather map consume these views; none owns a separate provider connection or prediction engine.

The eventual map should offer independently selectable **Satellite**, **Radar** and **Lightning** overlays, including useful combinations, centred initially on the selected beach. Observed maps can be delivered before validated prediction layers. Map display and quantitative atmospheric analysis share source identities, acquisition and caches wherever compatible, while retaining their distinct representation needs.

Start with already acquired local hourly weather. Add directional native-layer samples next, then constrained vertical profiles. Investigate satellite access alongside that work and validate radar independently. Integrate each capability when it passes its own evidence and performance gates. Neither satellite nor radar should become a prerequisite for the existing dashboard or sky.

Use a shared data envelope and lifecycle, with distinct model, satellite and radar payloads. A single uniform cloud/rain grid would lose information and add expensive resampling. A full atmospheric simulator, general plugin framework, new rendering engine and mandatory backend are unnecessary.

## Evidence and current architecture

This assessment reads the current checkout and the following handoffs:

- [LiveSky atmospheric model and sunset prospects, Revision 4](Praias_LiveSky_Atmospheric_Model_and_Sunset_Prospects.md), especially the later source audit, experiment results and satellite research sections. These qualify the earlier proposed scores and phases.
- [Radar nowcasting handoff through v1.5](Praias_de_Portugal_Radar_Nowcasting_Handoff_v1_5.md), including its encoding, publication delay, verification and Atmora integration caveats.
- [Weather service contract](weather-service-contract.md), checked against current source where relevant.

The engine is already a useful collection of separated modules, rather than one monolithic atmospheric model:

| Existing module | Verified responsibility | Extension decision |
|---|---|---|
| `weatherService.js` | Best Match current/hourly/daily weather plus optional `ecmwf_ifs` cloud and condition-code override; complete current group and timestamp validation; three-second secondary deadline | Preserve current semantics. Reuse accepted local arrays; add remote providers separately. Never copy the local five-day history request to every remote point. |
| `weatherRequests.js` | Same-beach in-flight joining, bounded 20-entry memory cache, cancellation, generation ownership, ten-second timeout, backoff | Reuse the ownership pattern. Its one active beach/request and current-weather validity rules cannot directly manage concurrent regional datasets. |
| `weatherScheduler.js`, `dataManager.js` | One weather wake-up, freshness/retry coordination, subscriptions and application lifecycle | Keep ownership here. Add a small atmospheric coordinator subordinate to this lifecycle, with independent product deadlines. |
| `weatherState.js` | Location validation; current weather stale at 15 minutes, expired at 60 minutes; null differs from zero | Keep unchanged for current weather. Forecasts and observations need separate availability policies. A future valid time is legitimate for a forecast, whereas this validator rejects future current-weather times. |
| `app.js` | `getApplicationEnvironment`, `publishApplicationEnvironment`, `subscribeApplicationEnvironment`; publishes beach, accepted weather, status and clock | Add an optional atmospheric reference and revision. Subscribing/reading must remain free of I/O. |
| `environmentContext.js`, `weatherTime.js` | Selected-location civil clock, UTC offsets and UTC-backed civil date adapter for solar mathematics | Reuse at the boundary. All new data joins use UTC instants; do not reinterpret a civil `Date` container as a real instant. |
| `celestialService.js`, `celestialFormatter.js` | Solar/lunar geometry, horizon events, celestial paths and angular projection | Authoritative astronomy remains here. Reuse existing transforms and geometric/apparent conventions. |
| `liveSky.js` | Shared-environment consumer, 24-hour preview, `skyForecastWeather`, star visibility, settings and adaptive foreground contrast | Share atmospheric time selection outside the controller while preserving preview interaction, astronomy and options. |
| `skyBackground.js` | Shared `createSkyBackground` factory, solar-elevation palette, seeded tier clouds, decks, rain/snow and mobile cloud tiles | Add optional `atmosphericScene` in update options. An absent/unsupported scene retains existing behaviour. Preserve mobile tile reuse and all baseline rendering paths. |
| `weatherFormatter.js`, `dashboardCharts.js`, `coastalConditions.js` | Timeline conventions, forecast graphs and derived coastal/fog diagnostics | Reuse time handling and chart presentation where compatible; keep risk rules as domain evaluators, not provider logic. |
| `airQualityService.js` | Existing AQ/PM/dust acquisition | Reuse accepted context when available. It currently does not supply AOD or a directional aerosol field; do not infer them from dust or surface humidity. |
| `lightning.js` | Existing lightning snapshot acquisition, validation, deduplication, refresh/backoff, age handling and beach radius/time-window summaries | Adapt the accepted event snapshot for map consumption. Preserve current dashboard behaviour and settings; do not create a second lightning poller for the map. |
| `beachMap.js` | Lazy Leaflet asset loading and existing beach-finder map | Reuse asset-loading and location conventions where practical. Keep weather-map state separate from beach-finder and origin-picking interactions; review external Atmora overlays/playback before choosing reusable rendering code. |
| `labs/sky-live-preview-adapter.js` and existing sky fixtures | Real shared-environment consumption with temporary settings isolated from production storage | Use for renderer comparison; do not promote the lab's separate weather controller into a second production owner. |

There is no dedicated `Predictions` atmospheric service in the inspected source. Treat Predictions as a consumer contract, initially serving existing forecast charts, condition summaries and future prediction UI. This does not require inventing a new page.

The documented standalone `sunset-lab`, its captured model fixtures, radar v1.5 prototype, Paris replay binary and standalone Atmora `ipma-radar` source are absent from this checkout. Reported experimental timings/results are handoff evidence, not tests reproduced in this assessment. Recover those artifacts before changing their algorithms; source review here cannot certify their implementation.

Important evidence boundaries:

- ICON pressure-level fields were obtained in the handoff experiment; equivalent fields were missing from the tested ECMWF endpoint. Production ECMWF cloud selection remains intact. ICON and ECMWF disagree substantially in that capture; ICON is a profile candidate, not an established replacement.
- Native mid-cloud cover can be high while the sampled pressure levels show zero. Sparse pressure samples cannot establish a clear continuous column.
- Satellite access is a feasibility proposal, not a demonstrated operational numerical feed.
- Radar regional acquisition worked on an iPhone in the handoff. The four five-minute verification tests share one Paris event. Global motion beat persistence there and slightly beat local motion; this establishes neither Portuguese surface-rain skill nor a validated 30–60-minute product.

## Shared service and boundaries

```mermaid
flowchart TD
    M[Existing dataManager lifecycle] --> W[Existing local weather pipeline]
    M --> A[Atmospheric coordinator: demand, budget, cancellation]
    W --> S[Accepted input store and revision IDs]
    A --> P[Remote model / satellite / radar adapters]
    P --> S
    X[Existing lightning owner via snapshot adapter] --> S
    S --> D[Pure field, time selection and derived-result cache]
    E[Existing ephemeris and projection] --> D
    D --> V[Versioned atmospheric snapshot and selectors]
    V --> L[LiveSky renderer adapter]
    V --> F[Predictions and forecast charts]
    V --> U[Sunset evaluator]
    V --> G[Weather map: satellite / radar / lightning]
    U --> C[Cached event diagnostics and prospects]
```

Begin with three new logical units, splitting files only when implementation warrants it:

1. **Atmospheric coordinator/store:** accepted immutable input references, product-specific status, single-flight requests, demand union, scheduling and bounded caches. Reuses local weather through an adapter; never calls `getCurrentWeather` independently.
2. **Atmospheric field and geometry:** pure UTC time selection, directional/vertical sampling, constrained reconstruction and path diagnostics. A worker may execute heavier jobs using this same code.
3. **Domain evaluators/adapters:** LiveSky projection adapter, precipitation prediction and sunset evaluation. They consume the same cached field and diagnostics. Presentation settings remain outside physical computations.

Keep provider-specific decoding near each adapter. Share projection conventions, masks, timing, cache ownership and job execution; cloud motion and precipitation motion may share a later numerical primitive after profiling, but must retain distinct thresholds, masks, validity and validation. Radar motion is not automatically cloud-layer wind.

The application requests capability according to visible product demand, for example local-only, horizon, solar corridor, precipitation or selected map layers/viewport/history. Simultaneous consumer demand is unioned: one acquisition for overlapping inputs, one geometry result for an identical query. `subscribe` only observes. Hiding one consumer releases its demand without cancelling work still required by another. Existing lightning acquisition remains with its current owner initially; the atmospheric coordinator observes its accepted snapshots rather than adding a parallel schedule. A later ownership consolidation, if needed, must preserve its existing lifecycle and freshness semantics.

Regional data can survive beach changes; derived beach-specific results cannot. Capture a selection/job generation and input revision IDs. A late regional response may enter the cache if still valid, but cannot update the wrong beach or replace a newer scene. Errors in one adapter do not block publication of other usable inputs. Avoid a combined `Promise.all` success requirement.

## Proposed contracts

Names below describe interfaces, not an instruction to create a class hierarchy. Read and derive calls are synchronous/pure over available inputs; acquisition is an explicit asynchronous operation owned by the coordinator.

```js
// Application/coordinator boundary; illustrative signatures only.
acquireAtmosphere({ region, intervalUtc, capabilities, priority }, { signal });
getAtmosphericSnapshot({ beach, asOfMs });          // no I/O
selectAtmosphere(snapshot, { validTimeMs, observer, sector }); // no I/O
getAtmosphericSeries(snapshot, { startMs, endMs, stepMs, observer });
evaluateSunset(fieldView, { event, physicalConfig });
subscribeAtmosphere(listener);                    // no I/O
selectMapLayers(snapshot, { viewport, validTimeMs, layers, historyWindowMs }); // no I/O
```

All consumers asking for the same observer, valid time, input revisions and physical configuration obtain the same cached field view. A sunrise/sunset evaluator may need more spatial coverage than general rendering; missing extra coverage is explicit rather than triggering a hidden fetch.

### Input envelope

| Field | Required meaning |
|---|---|
| `schemaVersion`, `id`, `revision` | Stable immutable input identity; revisions distinguish genuinely changed content. |
| `kind` | `model`, `satelliteObservation`, `radarObservation`, `lightningObservation` or `derivedNowcast`. |
| `provider`, `product`, `model`, `productVersion` | Source identity; nullable only where genuinely unknown. |
| `requestedGeometry`, `returnedGrid` | Requested coordinates/region distinct from actual source coordinates, elevation, CRS, transform, pixel-centre convention and resolution. |
| `validTimeMs` or `validInterval` | UTC instant or interval represented by values; interval start/end and aggregation semantics for accumulations/averages. |
| `observedAtMs`, `publishedAtMs`, `fetchedAtMs`, `issuedAtMs` | Separate clocks; unknown publication/run times stay null. Multi-scan products may retain scan start/end or per-pixel time metadata. |
| `fields`, `units`, `masks`, `qualityFlags` | Product-specific values and explicit state; quality remains provider-specific, not probability. |
| `availability`, `coverage`, `missingReasons` | Partial/stale/outside coverage/unsupported/error states at product and field level. |
| `sourceRefs`, `processing` | Input frame/run IDs; derivation version, resampling, parallax correction status and assumptions. |
| `attribution`, `licence` | Source credits and required derived-product disclosure. |

Store typed arrays plus compact masks for rasters; do not flatten everything into per-pixel objects or JSON. JSON exports need explicit state for NaN/undetect. Preserve raw fixtures outside the normal client working set for reproducibility.

For lightning retain an event collection with source event IDs where available, WGS84 positions, event times, source-update/check/retrieval times and known spatial/temporal coverage. Preserve upstream IDs in a future adapter where the existing normalized snapshot omits them. An empty usable collection means no detections in the supplied coverage/window; an unavailable feed does not. Image products instead retain their georeferencing, frame time, source revision and display URL/blob reference.

### Derived field view and consumer results

An `AtmosphericSnapshot` contains `schemaVersion`, `revision`, beach/observer identity, `asOfMs`, accepted input references and independent product statuses. A selected `AtmosphericView` adds:

- UTC `validTimeMs`; local meteorology, native low/mid/high cover and optional pressure-level profiles with geopotential heights AMSL;
- directional samples/cells with azimuth, range, base/top bounds, occupancy constraints, height source and unresolved portions;
- satellite mask/top height/temperature, optional phase/optical thickness, quality and unresolved lower layers;
- precipitation value/state, units, observed/derived/model source, neighbourhood support and supported lead range;
- cached illumination/view-path diagnostics, coverage, assumptions, confidence reasons and field-level provenance references.

A rendered `AtmosphericScene` is a compact projection of that view, not another authoritative dataset: bounded cloud instances/bands, palette/illumination hints, precipitation effect hints and source revision IDs. Retain the field view for scoring; procedural texture gaps must not become evidence of solar visibility.

Predictions returns a series of the same view semantics, including source changes at individual timestamps. Sunset results contain separate disk, colour and afterglow diagnostics, event/window times, confidence, reasons and provenance. Quality indices remain experimental until validated; missing required components do not silently become zero or cause weight renormalisation. Model disagreement is a reason for uncertainty, not a probability.

## Directional and vertical atmosphere

Use existing azimuth conventions and the actual displayed sky bounds. The documented 55°–305° seven-bearing fan and 25/100 km rings are an initial illustrative display experiment, not resolution sufficient for a narrow solar gap. Keep local-only rendering available outside sampled bounds. Handle north wrapping and site-specific sunrise/sunset bearings for mainland Portugal, Madeira and the Azores.

Maintain a sparse native-layer fan for general rendering and a separate event-centred corridor for solar diagnostics. Their sampling plan shares identical requested points where compatible; provider-returned cells can only be deduplicated after checking model, elevation and selection semantics. The handoff's 19-point corridor is an experiment, not a mandatory grid per beach/date/frame. Plan once for the requested interval, reuse nearby cells and refine only where coverage or gradients justify it. Use returned positions in geometry.

Retain native layer cover as a constraint alongside pressure cover/height. Where profiles are unavailable use height ranges labelled as assumptions; do not claim a unique base, top, thickness or optical depth. Constrain below-surface levels, sparse vertical gaps and inconsistent profiles explicitly. Keep ICON and ECMWF analyses separate; a deliberately selected contextual visibility source must be labelled per field.

Reuse spherical observer-to-cloud, observer-to-Sun and cloud-to-Sun geometry from the lab when recovered and verified. Separate geometric Earth blocking, terrain availability, finite solar disc and refraction sensitivity. The existing astronomical event times and apparent positions remain authoritative; an uncertain atmospheric obstruction may affect visibility prospects without changing astronomical sunset. Never apply refraction twice.

Extend the renderer with a bounded non-repeating distant-cloud layer using existing azimuth/elevation projection. Retain local seeded morphology, mobile cached textures, rain/snow, baseline/revised choices and celestial layers. Blend overlapping local and remote representations through a documented ownership/coverage rule rather than adding the same cloud fraction twice. Use consistent depth ordering. First preserve the dashboard's existing gradient and contrast model; directional illumination belongs in the LiveSky pane until separately assessed. Animation speed, opacity, cloud toggles and text settings never change physical prospects.

## Satellite properties and fusion

Investigate a compact numerical regional cloud product. A WMS image can serve map comparison but cannot substitute for numerical mask/height/optical-thickness values. KNMI documents a WCS route for numerical data; actual supported variables, metadata, access, CORS, latency and quota remain feasibility gates.

Keep model and satellite evidence separately available. Align actual valid times and source resolution before applying any correction. Check geostationary parallax and existing provider correction before shifting pixels. Use categorical-safe sampling for masks/phase and suitable masked aggregation/interpolation for continuous fields; cloud fraction may be derived by spatial aggregation, not interpolation of class labels.

Recent reliable observations can constrain cloud location/top and optical properties near now. They do not expose hidden low clouds or uniquely determine cloud base, slant transmission or an under-deck solar path. Optical thickness is a column property, not native cloud fraction. Model-constrained alternative vertical placements should produce bounds/uncertainty when the interpretation matters.

KNMI's product description limits most optical/microphysical retrievals, including optical thickness, to daylight with solar zenith angle below 84°. Mask/top and phase have different availability. This is particularly consequential near sunset: absent optical thickness must not imply a transparent cloud. Track field-specific quality/age and any use of an earlier daylight retrieval. The retrieval also uses model inputs, so agreement is not necessarily independent confirmation. [KNMI product description](https://msgcpp.knmi.nl/product-description.html)

Treat cloud motion as a separate optional derived product using actual consecutive frame times. Correction influence decays with observation age, motion uncertainty and extrapolation horizon. Test 0–30, 30–60 and 60–120-minute bands without promising those horizons. Beyond validated support return model-only information; do not carry a frozen satellite cloud map into tomorrow's sunset.

## Radar precipitation and nowcasting

Keep radar in the same store and consumer interfaces, with its native projection and mask semantics. Use CIRRUS/DBZH for the initial motion baseline and NIMBUS/RATE for a separately timestamped surface-rate context, as proposed in the handoff. These roles can evolve only after comparative validation.

- Preserve numerical reflectivity, including zero and negative dBZ; TIFF NaN undetect and `-9999000` nodata remain distinct. Undetect means below detection, not a guarantee of dry ground. A display threshold is a presentation choice, not a missing mask or prediction threshold.
- Decode cropped numerical windows using verified WGS84-to-native projection and row/pixel conventions. Include an upstream halo appropriate to lead time and motion; a beach-only crop cannot predict incoming echoes from outside it. Masks must advect with the field; trajectories leaving valid support become unknown.
- Establish persistence and global translation before a more complex local/hybrid method. On weak/no echo do not fabricate motion. Persistence may retain an observed state with uncertainty; insufficient coverage must remain unknown. Growth/decay, coastal effects and convection limit simple advection.
- Compute extrapolation from observation time: an observation eight minutes old needs 23 minutes of extrapolation to answer “in 15 minutes”. Show the input age, forecast valid time and actual extrapolation lead.
- Use independent product-quality semantics. A finite quality value is not proof of valid rainfall or a calibrated confidence. Do not blanket-discard DBZH undetect because its quality is missing.
- Reflectivity-derived rain rate requires an explicit uncertain conversion and provenance. Do not relabel an echo threshold as surface rain probability. Onset/cessation windows and probabilities need separate location-specific verification and calibration.

Use actual frame intervals, reject incompatible grids and distinguish repeated latest scenes from new observations. Discover inventory incrementally across UTC midnight and pagination. Avoid downloading the full day on each refresh. Fetch the newest frame first and keep a timestamped previous frame visible during refresh.

Coverage must be verified for wet Portuguese events, offshore approaches and island alternatives. Missing Atlantic coverage cannot become a dry forecast. The handoff's backup endpoint, hosted-origin behaviour and coastline registration remain unresolved. An observed radar map can ship independently of a derived forecast, after its own validation; the external Atmora implementation should be reviewed before deciding what code to reuse.

## Eventual map with selectable satellite, radar and lightning

Provide a Map entry from the Dashboard or LiveSky, initially centred on the selected beach, with pan/zoom, recenter, a beach marker and independent Satellite/Radar/Lightning toggles. Allow overlays together, with controlled opacity and explicit legends so cloud, rain and lightning remain distinguishable. Use labels/symbols as well as accessible colours. Persist layer choices separately from existing sky and lightning radius/window settings; changing a map display filter must not change dashboard summaries or prediction inputs.

| Layer | Display representation | Shared data and interpretation |
|---|---|---|
| Satellite | Georeferenced cloud/satellite imagery; quantitative cloud products may offer later diagnostic views | Reuse accepted frame identity/time and region. Provider-rendered imagery can be a separately cached companion product; never analyse its colours as numerical cloud properties. |
| Radar | Georeferenced precipitation raster with units, legend and explicit missing coverage | Render from shared numerical regional frames when feasible. Keep observed frames and derived forecast frames visibly distinct; display thresholds leave analysis values/masks intact. |
| Lightning | Bounded event markers or a lightweight canvas overlay, differentiated by age | Read the existing accepted event snapshot, filter by map viewport and selected time window, and retain source attribution. Do not equate no displayed detections with no thunderstorm risk. |

Use a small map-layer descriptor rather than another atmospheric engine: `id`, `sourceRefs`, representation type, bounds/CRS, frame/event times, available history, legend/units, opacity, attribution and product status. `selectMapLayers` returns these descriptors and references from the shared store. The map controller explicitly registers layer/viewport demand with the coordinator; its drawing callbacks only render cached descriptors. Image fetches still go through the shared acquisition/cache boundary.

Offer latest observations first, then bounded playback/scrubbing as data permits. A common selected UTC time must show each layer's actual frame time and age; different satellite/radar cadences must not be presented as simultaneous scans. Choose a preceding frame within a documented tolerance, or show the layer as unavailable at that time. Lightning playback selects events within the displayed window ending at that time, excluding future events. Do not imply archived lightning history exists beyond what the feed/local retention supplies. Forecast playback must not carry observed lightning markers into future times as predictions. Keep map time local to the map initially; linking it to LiveSky/Predictions can be an explicit later control.

Lazy-load the map and selected overlays only on opening. Reuse Leaflet assets and evaluate Atmora's existing map/playback adapters before building equivalents; keep the beach finder intact. Debounce viewport changes, quantize demand to shared regions/tiles, bound zoom/resolution and prefetch only a small playback buffer. Toggle-off releases map-only demand; dashboard lightning demand can continue. Retain the previous timestamped frame until a replacement is ready. Avoid one DOM marker per detection at large counts; benchmark canvas/clustering and bounded history on the iPhone 12 Pro Max. Base-map tiles are a separate display cache/budget with provider attribution and permitted caching behaviour.

Each overlay fails independently. Show stale/missing coverage and per-layer source/time without hiding usable other layers. An observed map release requires georegistration, attribution, hosted-origin, layer-combination and phone-performance checks, but does not depend on sunset score calibration or precipitation nowcast skill. The eventual all-three-layer release remains the target even if individual layers arrive in stages.

## Time-dependent prediction and provenance

Move the atmospheric part of `skyForecastWeather` behind a shared selector incrementally, with parity fixtures first. Its current civil-hour lookup is useful existing behaviour, not a complete temporal field interface. Preserve daily temperature/UV handling and sunshine-duration end-of-hour semantics during that transition.

New provider adapters should prefer UTC output. Use `environmentContext` to format the selected location and feed the existing ephemeris adapter. Test Lisbon and Azores offsets, midnight and DST transitions; a forecast-wide offset is not a universal rule for joining new multi-day data.

| Time regime | Initial selection policy |
|---|---|
| Current | Accepted local model weather; independently attach usable observed satellite/radar evidence. Label model output as model output. |
| Short lead | Validated cloud/echo extrapolation where supported, with field-specific uncertainty; otherwise model or explicit unknown. |
| Hours to days | Available model forecasts, calculated event geometry and model provenance. Recent observations do not remain authoritative indefinitely. |
| Historical/replay | Archived input with correct valid time; never use current observations to populate a past sky. |

Select by field and supported horizon. Do not blend dBZ with hourly millimetres or average a probability with a deterministic echo value. Precipitation accumulations preserve interval totals; average radiation and sunshine duration preserve their intervals. Interpolate compatible instantaneous continuous values only between supported samples, with maximum-gap checks. Wind direction needs vector/circular treatment; categorical codes are not linearly interpolated. No extrapolation across large missing spatial or temporal regions.

Initially prefer an explicit, explainable source switch over unvalidated smooth fusion. Any later blend needs compatible units/time support, overlap validation, stated weights and preserved input references. Rendering may crossfade visually without reporting that crossfade as a meteorological estimate. A five-minute output timeline is a query resolution, not evidence that an hourly model resolved five-minute weather.

Separate refresh age, observation age, model run age and forecast lead. Local current weather retains its current 15/60-minute policy. Forecast inputs can remain usable for future valid times under a separate product/run policy; newly downloading an old run does not make it newer. Unknown issue time stays unknown, and an identical forecast response can update “checked at” without falsely increasing the model revision.

For every derived result record input IDs, availability as of issuance, algorithm/configuration version, target valid time, supported horizon, coverage and assumptions. Cache keys include these versions. Retrospective scoring must only use data actually available at prediction issuance; model run time alone does not establish availability. Retain forecast/observation pairs so skill can be assessed by lead and event without future-data leakage.

## API economy, caching and asynchronous work

### Cache layers and ownership

| Cache | Key and reuse | Bound/invalidation |
|---|---|---|
| Accepted local weather | Existing requested beach ID/coordinates | Existing cache and freshness unchanged. |
| Regional model data | Provider/model/version, requested geometry and selection settings, field bundle, UTC interval, known run or response revision | Retain only needed forecast horizon; refresh near useful provider updates, not on animation. Preserve returned coordinates/elevation. |
| Observation frames | Provider/product/version, fixed region/tile, CRS/resolution, actual observation time, fields | Bounded frame ring and byte cap; repeated `latest` response replaces nothing. Display-image and numerical caches remain distinct. |
| Lightning events and map display products | Existing accepted event revision/window; imagery keyed by source/product, region/tile, resolution/style and frame time | Reuse event acquisition across dashboard/map; bound event history and image buffers. Separate presentation variants without repeating compatible upstream acquisition. |
| Derived fields/motion | Input revision IDs, region, algorithm and physical configuration | Compute once per new input pair/configuration; share across beaches within supported region. |
| Beach views/event diagnostics | Above IDs plus observer/height, sector, UTC time/interval and event geometry | Bounded LRU; display preferences invalidate projection/presentation only. |

Single-flight joins use dataset keys, not just beach identity. Union compatible field requests before sending; do not refetch an existing bundle per layer or consumer. Missing unsupported fields are capability failures, not automatic retry opportunities. Use backoff/jitter and provider `Retry-After`, with a daily/hourly/minute budget reservation for in-flight work. Essential current weather has priority over optional profiles/history. Do not let a user force-refresh bypass budget or retry protection.

Use memory first and bounded IndexedDB storage for optional offline regional inputs after measuring benefit. Handle storage denial/eviction and schema mismatch by falling back to memory/local-only mode. Avoid large synchronous localStorage writes. A browser cache shares within that browser/origin; a small cross-tab notification/lock can coordinate tabs if measured necessary. It cannot deduplicate different users' provider requests.

Open-Meteo's current published free limits are 600 calls/minute, 5,000/hour and 10,000/day, for non-commercial use; limits apply by application and IP. Pricing also lists 300,000/month. Larger variable/time requests are weighted, so batching locations reduces HTTP overhead without guaranteeing one quota unit. [Terms](https://open-meteo.com/en/terms) · [Pricing and accounting](https://open-meteo.com/en/pricing)

A conservative planning ledger can retain the handoff heuristic `locations × max(1, variables/10) × max(1, days/14)` per model, clearly labelled an estimate pending provider accounting checks. Its 19-point/21-variable example is approximately 39.9 units per batch: four batches/day cost about 159.6 per distinct uncached corridor, before existing app traffic. Do not adopt four daily batches as a default. First measure current Best Match, ECMWF, marine and AQ usage; add on-demand optional refresh with a small configurable budget. Do not prefetch the beach catalogue or make profiles a per-frame/per-date request.

KNMI currently documents anonymous WMS at 1 request/s per IP with 1,000/hour shared, and keyed WMS at 20/s with 1,000/hour. These do not establish numerical WCS entitlement/accounting. Anonymous shared quota cannot guarantee service availability. [KNMI WMS documentation](https://developer.dataplatform.knmi.nl/wms)

Use a few stable regional partitions rather than arbitrary satellite/radar requests per beach/user. Partition the mainland and islands according to actual source coverage; do not promise one mainland grid serves all locations. No numerical radar quota is verified here; use conservative conditional/range requests where supported and measure actual transfer/request counts.

A shared regional backend becomes justified if credentials, cross-user quota pressure or measured mobile decoding cost require it. It can fetch once per new scene, retain attribution and return compact public regional products. Evaluate a separate weather service using existing Cloudflare experience only after checking runtime/format limits; do not assume a Worker can decode full-disk NetCDF. Direct public regional browser access remains an option when validated. No backend, key, scheduled collector, paid API or deployment is part of this proposal's implementation.

### iPhone 12 Pro Max

Keep initial sky paint independent of optional I/O. Publish the local baseline immediately; add immutable enhancements asynchronously and atomically. Preserve CSS motion and mobile cached SVG tiles. No decode, motion estimation, corridor acquisition or sunset recomputation occurs in an animation callback.

Compute small field queries synchronously only when measured cheap. Use one lazy worker for raster decoding/motion or longer batched geometry, transferable buffers, bounded queues and superseded-job cancellation/rejection. Transferring a buffer detaches it: designate ownership and transfer reduced results rather than accidentally detaching a still-used cache. Avoid parallel full-size copies, per-pixel objects and compulsory OffscreenCanvas/WebGL dependencies. If workers fail, skip optional heavy processing or process small bounded chunks while preserving baseline rendering.

The handoff retained 28,939,968 bytes (about 27.6 MiB) of radar arrays; peak decode/network/worker/browser memory and actual transferred bytes were not measured. This is a warning to crop and bound working sets, not evidence of a safe phone memory budget. Loading a six-frame continental series would be unsuitable as a default client path.

Measure baseline and enhanced modes on a physical iPhone 12 Pro Max, including portrait/landscape, touch scrubbing, sustained playback, background/foreground, browser-history restore, low bandwidth and memory pressure. Record initial paint, p50/p95 update/job time, main-thread long tasks, dropped frames, request/byte counts and retained/peak memory where available. PC timings and desktop mobile emulation are not phone certification.

Provisional engineering goals: no optional-network delay to baseline paint; no new atmospheric main-thread task above 50 ms; ordinary cached selection/projection within roughly 8 ms; no more than 10% regression in measured interaction/frame timing against the same-device baseline. Establish achievable numerical memory/payload caps from the feasibility probes before choosing production grids. If these goals fail, reduce region/instances/history, lower refresh frequency or disable the enhancement automatically; never sacrifice existing astronomy or controls to retain it. These are proposed gates, not achieved measurements.

Pause new optional acquisition and heavy jobs while hidden. On return, recheck product ages/budgets once, without replaying missed polls. Release unused regions and terminate idle workers on teardown. Respect animation and reduced-motion behaviour independently of data freshness.

## Missing-data and fallback policy

| Condition | Required behaviour |
|---|---|
| Remote clouds absent/stale/outside sampled fan | Existing local sky continues; directional status records fallback. Do not invent clear remote sky. |
| Profile unsupported or vertically incomplete | Native-layer/height-range diagnostic; mark unresolved paths and lower confidence. |
| Satellite absent, nighttime optical retrieval missing or questionable registration | Model-only cloud pathway; omit invalid observational correction. |
| Radar nodata or unsupported beach | Model precipitation with explicit source, or unknown if model absent. Never dry by default. |
| Radar undetect with adequate metadata | Below-detection observation; do not imply no possible drizzle or future rain. |
| Map overlay unavailable or lightning history absent | Show layer-specific status/time/coverage; keep other overlays usable. Never fabricate frames or turn an unavailable lightning feed into a no-detections result. |
| No useful motion or requested lead beyond validation | Persistence only where defensible and labelled, otherwise model/unknown. |
| Required sunset corridor/path unresolved | Component or prospects unavailable/incomplete; local-only illustrative render may continue. |
| Existing local weather expires | Retain astronomical geometry; current measured cloud/rain labels/effects follow existing expiry behaviour. Separately valid future forecast inputs may serve forecast preview with their own status. |
| Beach/time changes during work | Reject stale derived completion for display; query matching cache or fall back immediately. |
| Offline, quota exhaustion or provider failure | Retain still-usable matching cached data with age/source; hard-expired observations stop influencing nowcasts. |

Report product-specific status, rather than a single “atmosphere fresh” badge hiding an old radar frame behind fresh model weather. Preserve confidence separately from aesthetic quality, echo intensity and provider quality flags.

## Incremental implementation roadmap

Each step is independently reviewable and reversible. No production code is changed by this assessment. Subsequent implementation begins only under a separate implementation instruction; deployment/infrastructure choices remain separate decisions.

| Step | Work and deliverable | Acceptance gate and fallback |
|---|---|---|
| 0. Recover evidence and establish baseline | Obtain the documented sunset lab/fixtures, radar v1.5 source/replay and Atmora checkout. Inventory relevant current tests, capture real-phone baseline and existing request usage. Reproduce existing offline results before changing algorithms. | Record absent/unreproduced artifacts honestly. No new acquisition is needed to redo archived experiments once artifacts are recovered. |
| 1. Local-only shared contract | In fixtures/lab first, adapt already accepted weather into versioned atmospheric inputs. Add pure UTC time selection and cached views; compare against `skyForecastWeather`, charts and condition summaries. Design optional environment field without changing existing consumers. | Same local values, missing states, selected-time behaviour and settings; reading/subscribing/three consumers generate zero extra requests. Test timezone/interval semantics. |
| 2. Directional/model geometry | Extend the same recovered sunset lab with native fan/corridor planning, constrained profiles, spherical paths and coverage diagnostics. Reuse captured data; assess full versus reduced pressure subsets offline. | Deterministic curvature, Earth intersection, angular wrap, elevated observer, finite-disc/refraction sensitivity and missing-gap fixtures. Native/profile contradictions remain uncertain. No calibrated score claim. |
| 3. Satellite feasibility, alongside step 2 | Tiny explicit-time regional WMS comparison and numerical subset probe; inspect mask/top/phase/optical variables, actual age, CORS/auth, resolution, parallax, size, decode time and quota. Import into the same sunset lab. | A real numerical response with correct geographic/time/quality interpretation and acceptable cost. If infeasible, retain model-only architecture and document the limitation. No new competing lab. |
| 4. Radar replay and validation | Reproduce v1.5 global/persistence baseline from external replay. Compare modest algorithm improvements with withheld frames and common valid domains. Validate projection independently; then acquire additional wet Portuguese events and coverage cases. | Correct masks/sign/boundaries/cadence, no future-data leakage, performance measurements and multiple independent events/leads. An observed map gate is distinct from nowcast, onset/cessation and probability gates. |
| 5. Production data seam | After lab gates and implementation approval, add the optional coordinator/store through `dataManager` and the application environment. Port local selector with parity; feature-gate new inputs. Keep product refresh independent of current-weather freshness. | Ownership/races, single-flight, budget, cancellation, stale handling, offline and lifecycle tests pass. Default baseline can be restored by disabling the feature; no settings reset. |
| 6. Consumer integration in small releases | First expose sourced atmospheric timeline/diagnostics in Predictions; then optional directional clouds via renderer options and existing live preview; then validated precipitation nowcasts and sunset components. Reuse each input/derived result across consumers. | Physical-phone performance, astronomy, contrast and visual parity checks pass. Same field/time explains render and prospects; decorative motion does not change results. Each feature can be disabled independently. |
| 6a. Observed weather map, independently releasable | Add the lazy map shell and selectable Satellite/Radar/Lightning overlays through shared descriptors/caches. Reuse existing lightning snapshots and review Atmora map/playback code. Deliver validated layers progressively, then combined display and bounded historical playback. | Independent layer toggles/combinations, correct registration, legends/attribution, per-layer actual times, coverage/failure handling and iPhone interaction/memory gates. Opening the map adds no duplicate lightning poller or compatible upstream request. Does not wait for forecast calibration. |
| 6b. Optional forecast map layers | Once validated, expose shared radar/cloud nowcasts as explicitly derived map frames using the same results as Predictions. | Observations and forecasts remain distinct, supported leads are enforced, source masks persist and observed lightning is never presented as predicted strikes. |
| 7. Calibration and optional shared service | Expand sunset observations by disk/colour/afterglow and rain verification by lead/location/event. Evaluate model-only versus satellite-informed versions. Add regional service only if measured quota, key or phone burden warrants it. | Independent-event improvement, source attribution and uncertainty justified. More complex fusion/local motion must beat simpler baselines. No promise of probabilities or 30–60-minute skill before validation. |

The radar handoff asks for offline replay before more phone acquisition tests; the sunset handoff asks to run its existing Phase 1 lab unchanged once and permits satellite feasibility in parallel. Those priorities remain compatible: recover and replay first, investigate access with small probes, then use phone testing for changes that actually need it.

## Validation and release checklist

Use existing weather service/request/environment contract tests, celestial details checks and sky preview/foreground contrast checks as regression anchors. New tests should cover substantive boundaries, not mirror implementation:

- **Ownership:** rapid beach changes, simultaneous consumers, late worker completion, rejected fetch, stale same-location cache, region-sharing across beaches and consumer teardown.
- **Time/provenance:** DST/midnight/islands, forecast lead versus observation age, repeated latest frame, unknown run time, interval accumulations, expired observations and historical data cutoff.
- **Geometry/data:** source-grid displacement, below-terrain pressure levels, optical day/night masks, parallax status, offshore nodata, categorical masks, advection-domain exits and disagreement between native and pressure cloud cover.
- **Rendering preservation:** Sun/Moon contacts and tracks, stars/planets/constellations, day/twilight/night palette, rain/snow/drizzle, all sky toggles/opacities/speeds, baseline/revised choices, text/halo/font preferences and phone textures. Compare enhancement-off screenshots to baseline.
- **Maps:** individual and combined overlays, beach-finder isolation, recenter/pan/zoom, differing frame cadences, missing coverage, lightning age/window filtering, no future-event leakage, legends/attribution, interrupted playback and independent layer failures.
- **Economy/performance:** one acquisition and one expensive computation per identical dataset/query across LiveSky, Predictions, sunset prospects and maps; no duplicate lightning polling; zero requests from scrubbing cached times; no hidden-page polling; bounded arrays/history; real-device responsiveness and memory checks.
- **Forecast skill:** persistence/model-only baselines, withheld times/events and common valid masks; record sample counts, excluded areas, input availability and lead. The Paris replay and the one model snapshot remain development fixtures, not independent validation.

The next concrete deliverable should be the recovered-fixture inventory, baseline measurements and a local-only atmospheric contract prototype in the existing lab. That produces a reviewable shared seam before any provider dependency or renderer change is introduced.

## Current implementation Checkpoint 5A

Checkpoint 5 was approved. **Checkpoint 5A — Cloud illumination consistency** investigates the brightness and normalization of the existing cloud renderer alongside the Lab 7C sky and matched solar disk. The [technical report](Praias_Atmospheric_Checkpoint_5A_Report.md) records the Santa Rita Sul reference and proposes a frozen-sprite shared-exposure experiment for review. Production rendering remains as approved in Checkpoint 5.

## Current implementation Checkpoint 5B

**Checkpoint 5B — Sunset prediction integration** follows owner acceptance of Checkpoint 5A and precedes the release candidate gate.

Reuse the [sunset research baseline](Sunset_Research_Baseline.md), [data and validation plan](Sunset_Research_Data_and_Validation.md) and existing replay diagnostics. Consume shared atmospheric forecast inputs through the approved acquisition and state boundaries, joined by selected location and UTC valid time. Verify source and freshness handling, replay agreement, and independence from sky brightness, twilight compensation, saturation and highlight compression. Keep existing prediction behaviour until a separate 5B implementation and acceptance decision.
