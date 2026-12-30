# Experimental shared cloud model — integration preparation
Status: proposed interface, not production-ready implementation. Continue CP5B.4 and CP8 science in parallel.

## First implementation slice
- Inspect current production interfaces before changing anything. Preserve Classic, Enhanced, Atmospheric defaults and existing sunset baseline. Add opt-in experimental cloud model under Atmospheric/dev; do not silently enable.
- Build pure shared cloud evidence module, with forecast-only adapter first. Inputs: UTC valid time, forecast issue time if known, lat/lon, layer bounds, coverage fraction, wind east/north, conditional optical-depth estimate and provenance. Distinguish unknown from zero. Do not equate coverage with opacity.
- Optional satellite adapter: raw coordinates, reversible corrected coordinates, observation time, mask, cloud-top altitude, COT, validity per field. Preserve lower forecast layers when higher satellite cloud is present. Do not assign retrieved column COT independently to every layer. Keep satellite motion and forecast wind alternatives; no fixed blend coefficients yet.
- Outputs: occupancy, conditional optical depth or uncertainty range, layer geometry, motion, source age, confidence flags. Separate direct-beam extinction from scattered radiance. Use existing solar geometry and atmospheric renderer; avoid double counting gas extinction. Near horizon use actual path length through finite cloud geometry, not unbounded secant.
- Sunset and Live Sky consume the same evidence snapshot; keep current outputs alongside experimental results. Export inputs, provenance, ray intersections, transmission ranges and fallback reason. No required Cloudflare or external process; satellite failure must leave forecast-only mode functional.

## Acceptance gates
Deterministic fixtures: clear sky, opaque low bank, thin high cloud, overlapping layers, missing COT, stale satellite, missing satellite, horizon path, reversible parallax, unchanged default behavior. Compare existing and experimental outputs on iPhone. Save prospective sunset predictions before observation. No production default switch before review.

## Open science
Layer overlap and hidden-layer inference; conditional optical priors and phase; slant-path geometry; cloud scattering/illumination; independent prospective validation; motion uncertainty; satellite delivery. B5C16 overlap bounds are illustrative only, not a calibrated model. Do not treat this specification as authorization to close these questions or deploy.

## Phase 1 implementation handoff — 29 December 2026

Local build **2026-12-29.1**. Phase 1 is an opt-in comparison and export path. The default engine selection, cloud paint, sunset indicators and existing saved forecast records retain their existing behavior.

### Activate and collect

1. Serve the checkout with the usual local preview server and open it with `?dev`.
2. In Live Sky settings, choose **Atmospheric**, leave Live Sky and its clouds enabled, and open **Advanced settings**. Enable **Experimental shared cloud evidence**. Use **Export cloud diagnostics (JSON)** to download a capture of the currently displayed scene. For field comparisons, record the same location and display time with the switch off and on. Coverage passes through the evidence adapter into the current renderer. The experimental transmission is available in the export while visual attenuation still uses the established renderer.
3. On the dashboard, open the Sun details, expand **Sunset prediction** and **Developer research and observations**, and enable **Include experimental cloud diagnostics in export**. Select the original or latest forecast as needed, then use **Export sunset data and traces (JSON)**. Export before observing sunset and record the selected forecast ID, location and observation time alongside the existing outdoor observations. Later re-export the same selected revision for a reproducibility check. Both switches reset when the page reloads.
4. Save paired captures in the field. Include cloud-free cases, low banks, thin high cloud and forecast support gaps. Check scroll and animation responsiveness, time scrubbing, export completion and file size on the physical iPhone. Use the existing observation form for field reports.

### Evidence and optics contract

- `src/js/experimentalCloud.js` normalizes coverage to fractions. The regional CP8/CP5B adapter accepts the existing percentage fields. Local model readings carry their available timestamp and source; sunset uses the captured per-field evidence with original time brackets and receipt metadata. Local coverage can feed Live Sky by itself. Directional extinction requires spatially supported columns; the local forecast reading has no assumed offshore footprint.
- A snapshot carries location, UTC valid and capture times, column support, occupancy, representative base/top in km, conditional vertical optical-depth bounds with explicit wavelength, phase, east/north motion in km/s, provenance and uncertainty flags. Existing CP5B height bands and spherical ray splitter supply the provisional layer geometry. Live Sky can sample the existing regional profile for motion. Some fields will be null with the current feeds.
- The diagnostic traces the geometric Sun centre for a common Live Sky/sunset comparison. Existing sunset disk output retains finite-disk weighting and horizon visibility in the same export. The ray API also accepts a different origin, altitude, azimuth, elevation, finite endpoint distance and domain for later observer-to-cloud and Sun-to-cloud work. An Earth-blocked ray returns zero transmission. A cloud-free supported ray returns one. Geometrical gaps or occupied layers with missing optics leave the lower transmission bound at zero. Known optical depths are scaled by finite path length divided by representative thickness under a uniform occupied-layer assumption. For partial occupancy the interval permits both an empty ray and a fully intersected segment. No B5C16 overlap law, visual opacity mapping, or optical priors were installed.
- The illumination interface keeps direct clear-air input, the cloud transmission interval, and diffuse input distinct. The experimental diagnostic leaves scattered radiance unresolved. The existing CP5B E3 and CP8 lighting paths continue to supply their current outputs alongside it.
- `satellite(pixel, policy)` accepts normalized optional retrievals with explicitly valid fields, source timestamps, mask, cloud-top height, column optical depth, phase and motion. The caller supplies age policy and an optional method-labelled east/north displacement. Switch placement between `raw` and `corrected` to reproduce either coordinate. Missing or stale retrievals provide a reason, and forecast layers and winds remain available. Retrieval depth stays at column scope. For offline trials call `diagnose(inputs, solar, {satellitePixel, satellitePolicy})`. Live delivery and retrieval blending remain future integration work.
- The Live Sky JSON contains the contemporaneous renderer inputs/status and the experimental evidence, intersections, transmission interval and illumination. The existing sunset schema 5 export has an opt-in `experimentalCloud` member keyed to the selected record ID. It is generated from that record's saved timeline at download time, so enabling the experiment never rewrites an original or uses a later weather feed for a saved forecast. Earlier records can have missing inputs. Compare experimental versions by the exported model version.

### Remaining science and validation

Continue the last open research checkpoint. Use the existing matched forecast and satellite archives for prospective holdout design and field-level validation. Resolve layer overlap and hidden layers, retrieval and forecast optical-depth semantics, cloud base and thickness, wavelength and phase, foreground versus upstream slant paths, near-horizon spatial support, and separation of direct attenuation from cloud scattering. Establish provider-specific geolocation and parallax semantics before selecting corrected placement. Validate motion and optical evolution by height and lead, then compare paired forecasts against independent outdoor observations. Physical iPhone performance, visual comparisons and calibration are open acceptance gates. Phase 1 adds no provider request, scheduled job, field collection service or deployment step.

## Phase 2A application handoff — 29 December 2026

Local build **2026-12-29.2**. The steps below supersede the Phase 1 Live Sky activation wording above. The three engine choices and default rendering are preserved. Phase 2A adds integration contracts for externally developed results.

### Activate and compare

1. Open the local app with `?dev`. Select **Atmospheric**, enable its clouds, and open **Advanced settings → Cloud rendering comparison**.
2. Select **Experimental rendering** or **Established rendering** in place. The status shows whether experimental rendering inputs were applied. With no registered algorithm, the established cloud paint is used in both modes. The experimental mode enables **Export cloud diagnostics (JSON)**. The export records the renderer inputs, applied override names, endpoint status, per-observation validation, and the forecast-based optical ray.
3. For sunset, open **Sun details → Sunset prediction → Developer research and observations → Compare established and experimental cloud evidence**. Select a timeline sample. The comparison shows the established visible-disk range and the experimental geometric-centre range, model path coverage, the supported path length with unavailable optics, source and fallback reasons. A below-horizon centre can be blocked while some of the disk is visible. The optional JSON member is still enabled with **Include experimental cloud diagnostics in export**. Both views use the selected saved forecast revision. The comparison performs no new satellite lookup against historical or prospective records.

### Application API for research deliverables

Use the developer-page API `configureExperimentalCloud({satelliteEndpoint, algorithm})`. Either property can be supplied independently. Set a property to `null` to clear it. Configuration is session-only. Without developer mode the call returns false. The endpoint and algorithm are optional and independent of each other.

**Processed satellite producer.** Supply the endpoint URL, explicit `maxAgeMs`, `refreshMs`, and optional `placement: "raw" | "corrected"`. Use HTTPS, or HTTP on loopback for local fixtures. The app adds `lat` and `lon` query parameters for the selected location. Respond with CORS permission for the app origin on a cross-origin endpoint. The app sends no credentials and declines redirects. It makes requests only with experimental Atmospheric clouds active, deduplicates in-flight requests and checks the refresh interval on ordinary scene updates. Switching off, relocating, or disabling the endpoint abandons pending requests.

Return a JSON object with `schemaVersion: 1`, `location: {latitude, longitude}` echoing the requested coordinates, and `observations` with at most 256 records. Keep the response below 256 KiB for ASCII JSON. Each observation can supply the fields below.

| Field | Contract |
|---|---|
| `position`, `observedAtMs`, `mask` | Raw latitude/longitude, UTC epoch milliseconds, and `"clear"` or `"cloudy"` |
| `topKm`, `opticalDepth`, `phase` | Cloud-top altitude in km, conditional column optical depth `{lower, upper, wavelengthNm}`, optional phase |
| `motion` | Optional `{eastKmPerSecond, northKmPerSecond, source}` |
| `validity` | Explicit boolean bits `mask`, `top`, `opticalDepth`, `phase`, `motion` |
| `parallax`, `provenance` | Optional `{eastKm, northKm, method}` and producer-supplied source/product/retrieval metadata |

The application stamps receipt time locally. The existing offline satellite decoder validates per-field evidence, capture/display freshness, and the corrected coordinate. Failed delivery, invalid envelope or stale/invalid observations produce forecast-only evidence. The result retains forecast layers and winds alongside any observations. Satellite column optical depth is neither assigned to forecast layers nor used to fill the forecast ray implicitly. The research producer supplies its retrieval semantics, validity mapping, correction convention and age policy.

**Rendering algorithm producer.** Supply a synchronous function `({evidence, solar, baseline}) => overrides`. The app passes a normalized cloud evidence snapshot, solar altitude/azimuth in degrees, and the existing weather, wind and directional inputs. Treat inputs as read-only. Return only the overrides supported by the validated algorithm. Missing, invalid and failed outputs use established inputs.

| Override | Contract |
|---|---|
| `directional` | CP8 horizon plan as returned by `directionalSky.derive()`, with at most 256 samples. Supply `mode`, `kind`, `provider`, `product`, `validTimeMs`, `solar`, `knownAt(eastKm,northKm)`, and samples with bearing, distanceKm, top/base elevation, top/base km, cover, footprintKm and angularWidth. Angles are degrees and cover is a fraction. The existing horizon planner handles temporal revisions. |
| `wind` | CP8 profile with `at(latitude, longitude, heightKm)` returning `{e,n,source}` in km/s. Invalid samples fall back to forecast wind. |
| `opacityScale` | Optional unit-interval multiplier by `low`, `mid`, or `high` for current sprite opacity. |
| `solarTransmission` | Optional unit-interval cloud-only transmission for the visible solar disk. It substitutes for the silhouette attenuation term and preserves the existing gas scattering and exposure path. |
| `illumination` | Optional per-layer `{directScale, diffuseScale}` unit-interval factors on the existing cloud-light calculation. Omitted factors retain the established value. |

The producer owns the geometry, blending, transport, optical and illumination algorithms. The browser applies supplied results through the current horizon projection, motion, sprite and atmospheric scattering paths. Keep frame-independent calculation bounded. The app runs the supplied function when scene inputs update.

### Optical replay and verification

`experimentalCloud.diagnose(inputs, solar, {wavelengthNm})` forwards a positive explicit wavelength. With no selection it forwards the one wavelength present in the eligible forecast columns, if unique. Mixed wavelengths need an explicit selection. Mismatches remain unresolved and no spectral conversion is performed. The two Santa Rita Sul export fixtures preserve the required captured fields. They replay the same instant, with an unsupported centre ray and no retrieved layer depth. Positive-depth tests add labelled synthetic supported evidence and also check explicit wavelength mismatch and mixed-wavelength selection.

Deterministic fixtures passed for Phase 1 optics, both Santa Rita Sul replays, wavelength propagation, renderer override validation, endpoint failure and malformed or stale inputs, reversible placement, and forecast-only fallback. Edge passed the default sunset contract (59 checks), developer sunset contract (61 checks), Atmospheric state contract, and Live Sky in-place switching, JSON export, mock processed delivery and rendering override/fallback checks. No external service was called. Physical iPhone and real endpoint comparisons remain field acceptance tests.

## Phase 2B regional gridded satellite handoff — 29 December 2026

Local build **2026-12-29.3**. The regional interface is additional to the Phase 2A JSON point endpoint. Both can run concurrently in experimental Atmospheric mode. The 256-sample renderer plan budget is still applied after the research algorithm selects a plan. The evidence grid has its own limits.

### Activate and register a decoder

Open the local app with `?dev`, choose **Atmospheric**, then **Advanced settings → Cloud rendering comparison → Experimental rendering**. Register the regional feed in the developer console. This example assumes the research decoder is already loaded by the test harness.

```js
configureExperimentalCloud({
  satelliteGrid: {
    manifestUrl: "/regional/manifest.json",
    decoders: {"research-encoding-v1": researchDecoder},
    maxAgeMs: 120000,
    refreshMs: 60000,
    fieldMaxAgeMs: {opticalThickness: 60000}
  }
});
```

These example intervals are test settings. The research producer supplies its freshness policy. Set `satelliteGrid: null` to clear the regional cache and disable its requests. `satelliteEndpoint` continues to configure the JSON point endpoint independently. Use HTTPS or loopback HTTP. Cross-origin resources require CORS. Requests use no credentials and disallow redirects. The manifest request carries no beach coordinates and requires HTTP cache revalidation. Serve the decoder payload as binary bytes. If applying HTTP content encoding, the decoder receives the bytes after the browser removes that HTTP encoding.

Register one decoder function per exact encoding identifier used in the manifest. Each decoder can return directly or asynchronously so a supplied implementation can use a worker. It receives:

- `resource` — `"observation"` or `"geometry"`
- `bytes` — bounded `Uint8Array` with pre-decompression data. Respect `byteOffset` and `byteLength`.
- `definition` — parsed regional definition below.
- `observation` — manifest observation metadata for the frame, or `null` for geometry.
- `signal` — abort signal. Stop work promptly on cancellation, including delegated worker work.

Return `{fields: {fieldName: {values, validity}}}`. Provide row-major typed arrays with exactly `width * height` values. The type must match the definition. For `per-cell` validity, supply a same-length `Uint8Array` of 0 or 1. For `all-valid`, omit validity or supply `null`. Valid values must be finite. Values under invalid cells are ignored. Return only declared fields belonging to the requested resource. A field can be omitted entirely. Transfer ownership of the returned storage to the evidence layer and do not mutate it after returning. Shared backing buffers are counted once within each resource. This contract specifies decoded data, leaving compression, quantization, packing, and byte order to the registered encoding.

### Manifest and definition contracts

The producer serves separate resources. References may be relative to the manifest URL. Use immutable, versioned URLs for definition, geometry, and compressed observation assets. Change the observation ID and binary URL when its contents change. Change the geometry or definition URL when it changes.

```json
{
  "schemaVersion": 1,
  "definitionUrl": "definition-v1.json",
  "geometry": {"url": "geometry-v1.bin", "encoding": "research-encoding-v1"},
  "observation": {
    "id": "scene-001",
    "url": "scene-001.bin",
    "encoding": "research-encoding-v1",
    "observedAtMs": 1798560000000,
    "fieldObservedAtMs": {"opticalThickness": 1798559940000},
    "provenance": {"provider": "research fixture"}
  }
}
```

`geometry`, `fieldObservedAtMs`, and `provenance` are optional. Times are UTC epoch milliseconds. Unspecified dynamic field times inherit the observation time. The app stamps receipt time locally on accepted decode. Static geometry is versioned by URL and has no age policy. If a viewing field changes with every scene, declare that field as an observation field.

```json
{
  "schemaVersion": 1,
  "id": "regional-grid-v1",
  "width": 300,
  "height": 240,
  "extent": {"south": 36, "north": 42, "west": -12, "east": -6},
  "orientation": {"rows": "north-to-south", "columns": "west-to-east"},
  "fields": {
    "cloudMask": {"resource": "observation", "type": "uint8", "units": "1", "validity": "per-cell"},
    "cloudTop": {"resource": "observation", "type": "float32", "units": "m", "validity": "per-cell"},
    "opticalThickness": {"resource": "observation", "type": "float32", "units": "1", "validity": "per-cell"},
    "viewingZenith": {"resource": "geometry", "type": "float32", "units": "deg", "validity": "all-valid"}
  }
}
```

The example dimensions are illustrative. Extents are WGS84 latitude/longitude in degrees, inclusive first and last cell centres on regularly spaced axes. Rows may run `north-to-south` or `south-to-north`; columns may run `west-to-east` or `east-to-west`. Extents must have increasing south/north and west/east bounds. For antimeridian coverage, publish separate domains. Supported scalar types are `uint8`, `int8`, `uint16`, `int16`, `uint32`, `int32`, `float32`, and `float64`. The app preserves declared units. Cloud interpretation and conversions belong to the supplied decoder/algorithm. The definition requires `cloudMask`; the decoded mask must contain at least one valid cell and be fresh for the view to be usable. The standard `cloudMask`, `cloudTop`, and `opticalThickness` observation fields have independent validity. Additional fields such as phase, motion components and provenance-related data may be declared by the producer.

### Evidence access, caching and limits

The existing experimental renderer callback receives `evidence.satelliteGrid` alongside the forecast columns, winds, and JSON point observations. Use `grid.usable` and `grid.fieldStatus` to choose usable data. A stale or missing optical field leaves the mask and altitude available if they independently qualify. A field is rejected if its observation is ahead of the display or capture time, its frame was received after capture, or its age against the later of display and capture exceeds its own or the default age limit.

- `grid.identity` is a stable object for the cached decoded frame. Use it for algorithm caching and check the current field freshness before reusing a result.
- `grid.index(row, column)` and `grid.cellAt({latitude, longitude})` return row-major cell indices or `-1` for invalid/out-of-domain lookups. The geographical lookup uses the nearest centre.
- `grid.position(index)` returns the raw satellite coordinate. `grid.coordinates(index, {placement, eastKm, northKm})` returns the raw and caller-displaced coordinates and the selected coordinate. Omit placement or select `"raw"` to revert. The original arrays and raw coordinates remain intact. Geometry and parallax derivation belong to the research algorithm.
- `grid.field(name)` returns the available field's definition, read-only-by-contract typed `values` and optional `validity` arrays, and valid cell count. `grid.value(name, index)` returns a valid scalar or `null`. Stale, absent and wholly invalid fields have no data accessor for that view. Per-field status includes time, age, reason and valid-cell count.
- `grid.subset({south,north,west,east}, maxCells?)` returns the size and a lazy iterator of raw cell indices whose centres lie in the window. Oversized windows throw; tile them or use indexed access to read a larger region. No cell objects, masks or values are copied.
- Live Sky JSON contains grid identity, metadata, freshness, memory size and transport status. It omits the typed arrays. Export coordinates and numerical analysis through the supplied algorithm or preserve the original binary asset for offline replay. Current optical ray and sunset scoring still use their established forecast paths.

The feed keeps one regional observation, one definition and one independently cached geometry per configuration in memory. An in-domain beach change reuses the same observation and decoded arrays. Refresh checks run on ordinary scene updates after the configured interval, with one request sequence in flight. On an unchanged frame, the app reads the manifest and reuses both binaries. A changed observation downloads and decodes once; a changed definition invalidates the dependent frame and geometry. Disabling experiment mode pauses requests and retains the regional cache for the session. Removing or replacing its configuration clears it. An out-of-domain view gets no grid and downloads no observation binary for that location. On delivery failure any cached fields remain available within their own freshness limits; unavailable data fall back to forecast or the independent JSON feed.

Limits are **250,000 cells**, **16 field definitions**, **64 KiB** per metadata document, **2 MiB** per compressed binary resource, **16 MiB** for one accepted observation and geometry's summed retained backing storage, and **16,384 cells** per subset. The request sequence times out after **10 seconds**. The decoded budget is checked after the supplied decoder returns. The research decoder must enforce its own temporary-memory and decompression bounds and honour aborts. A replacement can overlap the prior frame's storage while decoding. No per-frame decompression, validation scan, or full-grid object expansion occurs in the app.

### Verification and what research supplies

The deterministic 72,000-cell synthetic gzip fixture used **71,327 compressed observation bytes** and **728 compressed geometry bytes**. Counting unique decoded backing buffers measured **864,000 bytes** for the three observation fields and their validity arrays, **288,000 bytes** for cached viewing geometry, **1,152,000 bytes** combined. A desktop Node/Electron run measured about **11 ms** for the first in-domain load after test transport initialization, **3.8 ms** median for eight changed-frame refreshes using memory-backed responses, and **1.0 ms** median for the injected observation decoder. These figures measure this fixture and desktop runtime, with network latency, external decoder working memory and physical iPhone performance still to measure.

The tests cover all 72,000 cells reaching the research interface, variable dimensions and opposite axis orientation, independent validity/freshness, reversible coordinates, spatial windows, same-domain reuse, skipped unchanged decode, separately cached geometry, safety limits, endpoint/decoder failure, and forecast-only fallback. Existing point observation and optical fixtures continue to pass. The independent research conversation supplies the finalized encoding identifiers and byte specification, bounded production decoder and worker if needed, representative assets, metadata and freshness policy, validated viewing geometry and correction inputs, and the geographical reconstruction, optical, motion and blending algorithms.

Edge passed the default sunset contract (59 checks), developer sunset contract (61 checks), Atmospheric state contract, and Live Sky integration with a 72,000-cell injected decoder. The browser check exercised JSON point coexistence, same-domain reuse across a beach change, metadata-only exports, mode switching, and forecast-only fallback when both satellite feeds were cleared.

## Real B5C173 replay and binary response binding, 30 December 2026

`src/js/knmiSatelliteGrid.mjs` adapts the supplied Phase 2B decoder. The replay definition and scheduled source both specify 240 columns by 300 rows, west to east and north to south, with cell centres `-12+(column+.5)/60` and `42-(row+.5)/60`. The byte layout is 72,000 mask bytes and two little-endian uint16 planes, with 10 m per cloud-top count and 0.01 optical thickness per count. The fields retain independent sentinel masks. There is no viewing geometry in the frame and the optical wavelength remains unknown. This comparison covers supplied source and replay bytes. It does not establish the running Worker's live byte contract.

A versioned read-only manifest can set `observation.responseBinding` to `praias-grid-v1`. Its binary response must include `X-Observed-At-Ms` equal to the manifest timestamp, `X-Praias-Grid-Id` equal to the versioned definition ID, and raw gzip bytes without HTTP content encoding. A matching browser CORS policy must expose the identity headers. The supplied binary-only response lacks the grid identity header and definition/manifest routes. These remain service-side work. The currently accepted frame remains available within its field age limits when a replacement fails validation. Static replay manifests can omit the binding.

For a local replay, serve the repository on localhost, extract the package's `knmi-lab` assets under `research-local/knmi/`, open the app with `?dev` and use the existing Experimental Clouds control. Register the decoder with the existing grid feed:

```js
const {encoding,decoder} = await import("./src/js/knmiSatelliteGrid.mjs");
configureExperimentalCloud({satelliteGrid:{
    manifestUrl:"./research-local/knmi/replay/manifest.json",
    decoders:{[encoding]:decoder},
    maxAgeMs:1200000, refreshMs:300000
}});
```

The example values are local test policy. The historical frame is stale in current mode. Use the offline replay harness to evaluate it at its observation time. Clear the configuration with `configureExperimentalCloud({satelliteGrid:null})`.

`node tests/knmi-grid-replay.mjs` (or pass the extracted lab path) runs 57 real frames and verifies 4,104,000 cells against the original decoder, including hashes of the expanded bytes. It exercises same-domain reuse, format rejection, cancellation, timestamp and grid mismatch, and retained evidence through a failed refresh. Desktop in-memory feed load was about 4 ms median and 45 ms maximum on the measured run. The existing `experimental-satellite-grid-check.cjs` and `experimental-cloud-check.cjs` also passed. Bulk fixtures stay outside Git. Live frame verification, service-side read-only routes, publication policy and device checks remain open.

### Offline read-only service checkpoint

`labs/knmi-readonly-grid.mjs` is a disabled-by-default service adapter for the versioned definition, manifest and frame routes. It takes an explicit origin allowlist, shared limiter, freshness policy and region-scoped storage reads. The manifest refers to the specific observation timestamp. An unavailable matching binary returns a conflict rather than substituting a later observation. The route exposes the observed time and grid identity and returns raw gzip bytes. Replay covered disabled access, disallowed origin, rejected method, rate limiting, stale data and a manifest/frame race as well as binary round-trip.

The adapter remains offline. Production storage wiring, deployed header and byte checks, approved origin and limiter policy, redistribution and attribution, and measured Worker resource use still gate any service activation.

### Worker interface checkpoint

`labs/knmi-worker-interface.mjs` composes the offline read-only route with the scheduled Worker contract. It delegates existing routes and scheduled acquisition to the supplied Worker and reads only the synchronized mainland frame for the manifest's exact observation timestamp. New grid routes are disabled unless explicitly enabled and require the region storage, shared limiter, exact origin allowlist and freshness policy. The D1 mock covered disabled access with zero reads, missing binding, scoped and size-bounded frame reads, and a publication race. The original 57-frame KNMI replay passed again. No Worker or binding was modified.

The KNMI MTG-CPP catalogue identifies CC BY 4.0, identifies KNMI and the retrieval software, and documents solar-elevation limits for some variables. Retain source attribution and document conversion through the app transport. Verify that the exact WCS retrieval selected by the Worker matches the listed dataset and confirm live field units, coordinate axes and validity before public activation. The catalogue licence does not establish operational API quotas. [KNMI MTG-CPP catalogue](https://dataplatform.knmi.nl/dataset/mtg-cpp-products-1-0) · [KNMI Open Data terms](https://english.knmidata.nl/open-data)

### Protected live acceptance procedure

The operator has already demonstrated KNMI acquisition, decoding, compression, D1 storage, protected retrieval and scheduled cloud acquisition. The application has passed offline replay. These are separate acceptance stages. The following actions require the authorized Worker environment and approval.

1. In the cloud Worker's maintenance project, keep the current scheduled Worker module and compose its existing default export with `withKnmiWorkerGrid(existingWorker)`. Copy `labs/knmi-worker-interface.mjs`, `labs/knmi-readonly-grid.mjs` and `src/js/knmiSatelliteGrid.mjs` with their relative paths. Reuse the current `DB` D1 binding and the existing diagnostic secret. Keep its acquisition schedule, schema and KNMI credential in place. No D1 migration is required.
2. Keep `PUBLIC_ENABLED` and `PUBLIC_GRID_ENABLED` off. For an approved protected verification only, set `GRID_DIAGNOSTIC_ENABLED=true`, set `GRID_ALLOWED_ORIGINS` to the exact HTTPS application origin, and set `GRID_MAX_AGE_MS` to the chosen acceptance age in milliseconds. Add the `GRID_LIMITER` rate-limit binding in its own namespace. Size it for the scoped reads and review the free-tier Worker and D1 metrics. The binding is approximate and Cloudflare-location scoped. [Cloudflare rate-limiter reference](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) · [Worker limits](https://developers.cloudflare.com/workers/platform/limits/)
3. With the existing diagnostic token available only to the local operator process as `PRAIAS_GRID_DIAGNOSTIC_TOKEN`, run `node tools/check-knmi-worker.mjs <https-worker-url> <https-app-origin> <max-age-ms>`. The verifier makes bounded authenticated GETs and reports only timestamps, format, bytes and valid-cell counts. It checks matching raw gzip bytes from the legacy and versioned routes, timestamp and grid headers, orientation, centre extents, field layout and independent masks. A frame rollover requires another run. Remove the token from the local process after verification. Send only the printed summary. Keep secrets out of the frontend, Git and chat. The binary comparison validates the deployed wire format. Independently confirm the source axes, coverage IDs, units, sentinel handling and unknown optical wavelength from acquisition evidence because the compressed body does not carry the original NetCDF metadata.
4. Use the existing Phase 2B application adapter with replay until approval of public access. After that separate decision, enable only the versioned public routes with the same origin, freshness and limiter policy and use the explicit experimental configuration. Confirm within-domain reuse, no repeated binary decode, failure retention within field age limits, and unchanged forecast-only operation. Disable `GRID_DIAGNOSTIC_ENABLED` after verification if protected versioned tests are complete. Disabling the grid route rolls back the interface without changing acquisition.

The MTG-CPP catalogue identifies KNMI and CC BY 4.0. For the listed dataset, redistribution requires appropriate credit, a source and licence link, and an indication of changes, while retaining supplied notices. The manifest now carries source and licence links and identifies the Praias regional subset, quantization and transport processing. Confirm the exact WCS coverage matches the catalogue source and show the attribution wherever the public feed is used. [KNMI MTG-CPP catalogue](https://dataplatform.knmi.nl/dataset/mtg-cpp-products-1-0) · [Creative Commons BY 4.0](https://creativecommons.org/licenses/by/4.0/)

For lightning, separately check the lightning Worker's configured cron and two genuine scheduled invocations in **Settings → Trigger Events → View events** or Workers Logs. Capture UTC invocation times and the outcome that confirms autonomous refresh or deliberate suppression. The supplied source includes a scheduled handler. The operator has demonstrated live IPMA acquisition and duplicate suppression. Those observations do not establish that cron is configured or advancing snapshots unattended. Keep the public flag off and LusoMeteo as default. [Cloudflare cron event history](https://developers.cloudflare.com/workers/configuration/cron-triggers/#view-past-events)

Once the protected satellite checks pass, begin with replayed occupancy and cloud-top geometry at fixed raw coordinates. Validate directional placements and unknown masks at Santa Rita Sul and Praia da Física before adding motion, optical transport or any prospective revision from satellite evidence. Cloud integration proceeds independently of lightning acceptance.
