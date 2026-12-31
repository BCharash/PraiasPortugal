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

The operator has demonstrated scheduled acquisition, decoding, compression, D1 storage and authenticated frame retrieval on **`praias-clouds`**. The steps below test the versioned grid against that same live storage. Use the existing Worker project and source for the deployed version. The wrapper delegates the original `fetch` and `scheduled` handlers.

#### 1. Prepare a protected Worker version

From the PraiasPortugal repository in PowerShell, run the following. Enter the absolute path and current entry module of the existing **cloud** Worker project. The entry can be `src/index.js`, for example. The command creates an entry beside the existing one and leaves the original source intact.

```powershell
node --version
npx wrangler --version
$praiasRepo = (Get-Location).Path
$cloudProject = (Resolve-Path -LiteralPath (Read-Host 'Existing praias-clouds project path')).Path
$originalMain = (Resolve-Path -LiteralPath (Join-Path $cloudProject (Read-Host 'Current Worker main path relative to project'))).Path
$mainFolder = Split-Path -Parent $originalMain
$originalFile = Split-Path -Leaf $originalMain
$protectedMain = Join-Path $mainFolder 'protected-grid-entry.mjs'
if (Test-Path -LiteralPath $protectedMain) { throw 'Review the existing protected-grid-entry.mjs before continuing.' }
foreach ($relative in @('labs/knmi-worker-interface.mjs','labs/knmi-readonly-grid.mjs','src/js/knmiSatelliteGrid.mjs')) {
    $target = Join-Path (Join-Path $mainFolder 'praias-grid') $relative
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
    Copy-Item -LiteralPath (Join-Path $praiasRepo $relative) -Destination $target
}
$module = @"
import existingWorker from "./$originalFile";
import {withKnmiWorkerGrid} from "./praias-grid/labs/knmi-worker-interface.mjs";
export default withKnmiWorkerGrid(existingWorker);
"@
[IO.File]::WriteAllText($protectedMain,$module)
Push-Location -LiteralPath $cloudProject
try { npx wrangler deployments list --name praias-clouds } finally { Pop-Location }
```

Use a terminal with Node.js 22 or later and Wrangler 4.36 or later for the rate-limit binding. [Node.js downloads](https://nodejs.org/en/download) · [Cloudflare rate limiter requirements](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

Record the active cloud version ID. In the existing Wrangler configuration for that Worker, merge these settings for the environment in use. Set `main` to the new entry relative to the project. The example uses a `src/` entry directory. Replace the namespace placeholder with an unused positive-integer string in this Cloudflare account. Preserve the existing D1 resource ID, project settings, routes, compatibility date and cron configuration.

```jsonc
{
  "main": "src/protected-grid-entry.mjs",
  "vars": {
    "PUBLIC_ENABLED": "false",
    "PUBLIC_GRID_ENABLED": "false",
    "GRID_DIAGNOSTIC_ENABLED": "true",
    "GRID_ALLOWED_ORIGINS": "https://bcharash.github.io",
    "GRID_MAX_AGE_MS": "2700000"
  },
  "ratelimits": [
    {
      "name": "GRID_LIMITER",
      "namespace_id": "REPLACE_WITH_UNUSED_POSITIVE_INTEGER",
      "simple": { "limit": 30, "period": 60 }
    }
  ]
}
```

For TOML, merge the strings into `[vars]` and add a `[[ratelimits]]` block with its `[ratelimits.simple]` table. Reuse the current **`DB` D1 binding**, existing `synchronized_frame` and lock tables, and existing server-side **`DIAGNOSTIC_KEY`** and **`KNMI_KEY`** secrets. No migration, new database, secret rotation, route change or cron change is needed. The 45-minute age ceiling and 30 checks per minute are for this protected acceptance procedure. Cloudflare's limiter is approximate and per Cloudflare location. [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/) · [Cloudflare rate limiter](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

#### 2. Upload the version and run protected verification

Use the existing project credentials and its production binding configuration. If that project uses a named Wrangler environment, add its existing `--env` argument to both commands. Confirm the dry run resolves to `praias-clouds` with the original D1 binding and both public flags off. Upload a **Version URL** without promoting the version to active traffic. Version URLs address a specific Worker version and can use existing D1. The HTTP routes still enforce the diagnostic secret. If this account has Version URLs disabled or the upload cannot use the existing bindings, pause before making any active deployment. [Cloudflare Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) · [Wrangler Worker commands](https://developers.cloudflare.com/workers/wrangler/commands/workers/)

```powershell
Push-Location -LiteralPath $cloudProject
try {
    npx wrangler deploy --name praias-clouds --dry-run
    if ($LASTEXITCODE -ne 0) { throw 'Dry run failed.' }
    npx wrangler versions upload --name praias-clouds
    if ($LASTEXITCODE -ne 0) { throw 'Version upload failed.' }
} finally { Pop-Location }
```

Run the verifier from the PraiasPortugal repository. Paste the uploaded Version URL and type the existing **cloud** diagnostic key into the masked prompt. The token exists only in this operator process and its verifier child process. The verifier makes only GET requests, follows no redirects and reports summary data.

```powershell
$cloudVersionUrl = Read-Host 'Protected praias-clouds Version URL from Wrangler'
$cloudKey = Read-Host 'Existing cloud DIAGNOSTIC_KEY' -AsSecureString
try {
    $env:PRAIAS_GRID_DIAGNOSTIC_TOKEN = [Net.NetworkCredential]::new('', $cloudKey).Password
    node tools/check-knmi-worker.mjs $cloudVersionUrl 'https://bcharash.github.io' 2700000
    if ($LASTEXITCODE -ne 0) { throw 'Protected grid verification did not pass.' }
} finally {
    Remove-Item Env:PRAIAS_GRID_DIAGNOSTIC_TOKEN -ErrorAction SilentlyContinue
    $cloudKey.Dispose()
}
```

Accept when Wrangler still lists the original active deployment and the checker reports `anonymousReadsDenied: true`, `protectedBodiesMatch: true`, grid `b5c173-regional-v1`, encoding `praias-b5c173-planar-gzip-v1`, a timestamp within the ceiling, and a nonzero valid cloud-mask count. The checker validates 240 × 300 centres, orientation, descriptors, timestamp and grid headers, raw gzip and independent sentinel masks. A frame rollover requires another run. Share only the summary. Separately verify from the current acquisition source or redacted acquisition metadata that the WCS coverage IDs, axes and scale factors match. The compact wire layout itself cannot establish original NetCDF field metadata or optical wavelength.

The KNMI MTG-CPP catalogue identifies KNMI and CC BY 4.0. For the listed dataset, redistribution requires appropriate credit, the source and licence links, a description of changes and retention of supplied notices. The versioned manifest names the regional subset, quantization and transport processing. Confirm the exact WCS coverage matches that catalogue source. [KNMI MTG-CPP catalogue](https://dataplatform.knmi.nl/dataset/mtg-cpp-products-1-0) · [Creative Commons BY 4.0](https://creativecommons.org/licenses/by/4.0/)

#### 3. Rollback and lightning

Uploading a version leaves existing traffic and cron on the active version. To close protected verification, stop using its Version URL, remove the temporary diagnostic configuration from your local Worker project, and disable Version URLs for this Worker if they were enabled solely for this check. Cloudflare's Worker-level Version URL setting can also affect other diagnostic URLs. If the uploaded version was accidentally promoted, restore the recorded active version from the existing cloud project with `npx wrangler rollback <previous-version-id> --name praias-clouds`. Keep D1 and the existing trigger unchanged. [Cloudflare version rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

For **`praias-lightning`**, review the configured cron under **Settings → Trigger Events → View events** and inspect two genuine scheduled invocations in Cron Events or Workers Logs. Return the cron expression, UTC timestamps, outcome and evidence of at least one successful refresh without a manual request. A duplicate-suppression outcome corroborates the guard when paired with a scheduled refresh. A handler in source and a manually successful acquisition do not establish unattended operation. Do not send event payloads, keys or diagnostic URLs. LusoMeteo remains the app default and IPMA publication requires a separate decision and reuse confirmation. [Cloudflare cron event history](https://developers.cloudflare.com/workers/configuration/cron-triggers/#view-past-events)

After the protected satellite interface is accepted, start with replayed occupancy and cloud-top geometry at fixed raw coordinates. Validate directional placements and unknown masks at Santa Rita Sul and Praia da Física before adding motion, optical transport or a prospective revision from satellite evidence. Cloud integration proceeds independently of lightning acceptance.

On the Windows maintenance PC, portable Node.js 22.24.0 and Wrangler 4.177.0 were prepared under ignored `research-local/cloud-tools/`. Wrangler reported no authenticated Cloudflare session. The current Worker returned HTTP 401 to anonymous reads of `/frame` and `/grid/v1/manifest`. Those status checks establish anonymous denial only. Protected bytes and the versioned interface still require the operator's authenticated Cloudflare session and acceptance check.

### Live acceptance and occupancy checkpoint, 30 December 2026

The authenticated existing `praias-clouds` HTTP route returned observation 16:20 UTC, with 116,126 gzip bytes, 72,000 valid mask cells and 66,346 valid height cells. The anonymous read was denied. An authenticated read of the current D1 row matched the observation timestamp and compressed size. The deployed Worker source confirmed the expected cell-centre axes, encoding and quantization. Its cron is every five minutes. It has no versioned grid routes, and Version URLs are disabled. The live test covers the legacy protected route and the stored production frame. The versioned interface was exercised with the live bytes locally and remains off in Cloudflare.

The wrapper bundled successfully in a Wrangler dry run against the exact deployed Worker module, with both public flags off and the existing D1 binding. No version was uploaded. To repeat the existing protected HTTP check without staging the wrapper, use `node tools/check-knmi-worker.mjs --legacy <https-worker-url> 2700000` with the diagnostic token confined to the local process.

Build 2026-12-30.4 adds opt-in Phase 2B access to raw indexed occupancy, retrieved height, cloud-mask-confirmed cloud top, and observer-relative raw bearing and elevation. The diagnostic export includes the observer's nearest satellite cell. Bounded regional sampling reports the known-cell count, cloudy-cell count and fraction, and how many cloudy cells have a top. Unknown and stale observations are excluded from the known denominator. Height retains independent validity. The geometry uses raw geolocation, with no parallax correction or inferred cloud base. Forecast columns and their lower layers are preserved. These diagnostics do not feed optical attenuation, replace any renderer's trained values, or alter saved sunset records.

The protected 16:20 live frame replay returned 136 cloudy cells out of 144 known near Santa Rita Sul and 142 out of 144 near Praia da Física, in separate boxes of ±0.1° from each location. The respective nearest mask-confirmed cloud tops were 2,580 m and 2,330 m. Both locations reused the same three-request fixture feed and decoded frame. These counts describe the sampled boxes in one observation, not cloud cover across the visible sky. The complete 57-frame replay and synthetic tests of missing masks, missing heights, geometry and forecast fallback passed. Next validate bounded directional reconstruction on multiple fresh events before integrating with the renderer or prospective sunset forecasts.

### Atmospheric local reconstruction checkpoint

Build 2026-12-30.5 uses Phase 2B KNMI cloud mask and height to place a bounded set of directional sprites in the existing Atmospheric Experimental Rendering mode. The indexed feed supplies raw coordinates and independently fresh mask/height fields. It reuses the established spherical projection, solar-sector allocation, low-horizon quota and 1 km display-depth assumption. That depth is a visualization convention. It retains nearby forecast cloud layers, including lower layers beneath satellite tops, and reserves directional anchors for the forecast outside replacements. Clear or unknown retrievals do not delete broad forecast layers. Only same-height, spatially overlapping remote forecast anchors are replaced. Raw placement is the default working assumption. Parallax remains reversible through the separate research geometry and no correction is implied by this renderer.

Build 2026-12-30.6 exposes **Atmospheric cloud rendering → Standard / Reconstructed** in ordinary Settings. Standard is the default. Reconstructed uses the existing experimental path and reports forecast-only fallback when usable satellite data is absent. The protected Worker has no public grid route configured. The setting is persisted independently of location and does not affect Classic or Enhanced.

To compare the captures, serve the repository on localhost, open `index.html?dev`, choose Santa Rita Sul or Praia da Física and enable Atmospheric with clouds visible. Under **Advanced settings → Local satellite replay**, choose **30 December 16:20 UTC** or **27 December 11:00 UTC**. Switch between Standard and Reconstructed using the ordinary radio buttons. The replay caption shows the record time, and both modes share a stationary scene with the same observer, background weather and solar time. Select **Off** to return to the live scene. The preset manifests are under the ignored `research-local/knmi-live-preview/` and `research-local/knmi/replay/` directories.

A mocked-provider Edge run at Santa Rita Sul rendered the archived KNMI frame with the published ICON base, allocating 22 satellite and 8 forecast anchors, and restored the established renderer when switched back. The tested view painted 12 directional sprites. A forecast-unavailable replay painted 30 satellite sprites. Grid validity, stale-field fallback, lower-layer retention, caching and the 57-frame replay passed. No GPU tables were regenerated.

Live observed anchors now use the B5C15.7 forecast-wind sampling height, 500 m below retrieved top, when a vertical and spatial profile supports it. The diagnostic export reports supported anchors and active motion. Historical replay remains stationary. Edge checked persistence, all eight translated interfaces, 390 px layout and a frozen comparison. The physical iPhone check remains open.

Next replay successive frames with the existing B5C15 motion research and compare by height to the forecast wind baseline. Apply satellite-derived motion only with demonstrated support. Keep the optical and sunset paths separate pending their own tests.

### Live delivery and Developer Mode checkpoint

The [cloud geometry audit and PWA replay checkpoint](2026-12-31-cloud-geometry-audit.md) documents Build 2026-12-31.3, the measured separation of forecast and satellite geometry, and the on-demand replay and import paths that supersede the localhost-only workflow in Build 2026-12-31.2.

Build 2026-12-31.1 uses the versioned mainland manifest automatically when Atmospheric Reconstructed is active in the live scene. The live feed holds one regional binary in memory and shares it between observers inside its extent. Standard, Classic and Enhanced use their existing forecast paths. The feed checks at five-minute intervals while in use. Dashboard Refresh can recheck the published manifest, with a 15-second minimum interval. The transport reads the synchronized D1 frame and cannot initiate KNMI acquisition. The app rejects mismatched binary timestamps and identities and applies the existing independent field validity and 45-minute freshness policy. Forecast fallback remains available without the service.

The Worker adapter applies exact-origin CORS, the existing 30-request-per-minute per-origin limiter binding, bounded D1 reads and freshness-bounded public cache headers. The definition has a one-hour cache and the manifest and timestamp-bound binary have ceilings of 15 seconds and five minutes. Protected diagnostic responses and errors are uncached. The wrapper forces the legacy raw frame route to require authentication. The deployed-source snapshot uses WCS dataset `mtg_cpp_products` with `cloud_area_fraction`, `height_at_cloud_top` and `atmosphere_optical_thickness_due_to_cloud`. The app and manifest link the KNMI catalogue and CC BY 4.0. The manifest credits the MTG-FCI/EUMETSAT lineage and NWC SAF GEO mask and cloud-top retrieval, and describes the regional subset, quantization and transport processing. Confirm the deployment’s current source and any supplied notices during protected acceptance.

Dashboard Refresh Details distinguishes live geometry, replay, availability, out-of-coverage, stale data and transport failure. It reports observation and retrieval times, age and the forecast baseline time for historical replays. Disabled or unreachable satellite delivery leaves the forecast renderer available.

Developer Mode is opt-in in ordinary Settings, persists locally, and keeps the existing `?dev` entry point. The collapsible dashboard entry contains time controls and research export. Group switches control access to the existing tools, including local replay, sunset diagnostics, cloud exposure matching and on-demand weather and performance export. Disabling Developer Mode resets experimental state and returns to live time. Cloud exposure matching is the initial explicit parameter with a numeric input, established range, automatic reset and export. Photos, observational assessments, and additional optical and performance instrumentation remain future work. The two controlled replay fixtures still require the local development origin.

Run `node tests/knmi-grid-replay.mjs` with the extracted KNMI fixtures for the 57-frame round-trip and route checks. Run `node tests/dashboard-location-browser.cjs <chromium-executable> --knmi-live` for mode-switch reuse, independent panel expansion, simulator contrast and persistent Developer Mode. Use `--knmi-replay` for the two synchronized recordings, `--knmi-production` for local app assets under the approved browser origin with the real Cloudflare grid, and `--knmi-published` for the published app and real grid.

On 31 December 2026, authenticated Wrangler read the production D1 mainland row at 09:20 UTC. The 117,855-byte gzip frame contained 72,000 valid cloud-mask cells, 60,473 valid cloud-top cells and 72,000 valid optical-thickness cells. The protected staged wrapper returned the same bytes from that authenticated D1 snapshot and rejected anonymous requests. The acquisition source matched the active production module. Wrangler uploaded and promoted Worker version `2ee55616-7931-4ead-9590-648abb5d23fe` to 100%. The previous version is `09fa84ce-ec0e-4a89-acf6-49399d33f154`. The promotion preserved the D1 binding, both Worker secrets, the five-minute cloud schedule and the disabled Version URLs. No trigger deployment was run. The lightning Worker kept its one-minute schedule.

The deployed public grid returned the same 09:20 UTC observation and decoded fields with the approved app origin, raw gzip body and grid/timestamp headers. It denied public writes and an unapproved origin. Anonymous legacy frame, diagnostic and acquisition requests each returned HTTP 401. The configured limiter is 30 requests per origin per minute at each Cloudflare location. Production traffic usage and physical iPhone results remain to be measured.

Headless Edge verified the real Worker response with ordinary Reconstructed at Santa Rita Sul. Refresh Details showed the KNMI observation and retrieval times, age and mainland coverage. Standard displayed the observation as available while using forecast clouds. Blocking only the satellite endpoint exercised forecast fallback. Ponta Delgada was reported outside acquired coverage without a grid request. Build 2026-12-31.2 gives each developer group its own disclosure and keeps export and reset actions in the dashboard panel. The simulator uses explicit foreground and native control colours for its light surface.

For physical iPhone 12 Pro Max review after approval, open the installed PWA on a mainland observer. Switch between Standard and Reconstructed and inspect Refresh Details for fresh live observations, UTC times, and forecast fallback. Check an island location and airplane mode. Enable Developer Mode from Settings, reopen the PWA, step across midnight, jump to an evening twilight event and return to live time. Disable Developer Mode during playback and verify that playback ends and the selected cloud mode is retained. Review motion, tap targets, text contrast and language switching on the phone.

Build 2026-12-30.7 fixes the comparison at Santa Rita Sul and Praia da Física. Both replay presets use a recorded 30 December 16:20 UTC Open-Meteo cloud, visibility and humidity baseline and CAMS aerosol sample. The 27 December preset deliberately uses that same reference forecast with its own archived observation clock. The paired fixture records its archive provenance and does not consult the live forecast while replay is active. Unsupported replay locations lack a valid baseline in both modes.

The original Santa Rita Sul failure reproduced with providers unavailable. The hourly lookup returned an object with missing layer values. Standard fell back to Classic and Reconstructed could supply a directional plan from satellite alone. The fixed browser check keeps Atmospheric in both modes, verifies unchanged finite solar coordinates and restores the normal Cloud data unavailable fallback when replay ends. Run `node tests/dashboard-location-browser.cjs <chromium-executable> --knmi-replay` with the captured fixture under `research-local/knmi-live-preview/`.

Build 2026-12-30.8 locks the celestial simulator to the selected observation during replay and restores its controls on exit. Changing the capture clears the cloud scenes, rendered sprite caches and solar cloud mask. The loader rejects a manifest whose observation time differs from the selected replay time. Both modes use the archive reference forecast and CAMS sample described above. Cloud animation stays frozen.

Edge exercised 27 December → 30 December → 27 December at Santa Rita Sul. Solar elevation and azimuth were 23.42°/155.48° and 9.14°/229.80°, respectively, with exact agreement between modes for each capture. In a 160 × 90 sample of the cloud canvas, an alpha difference of at least 8 out of 255 affected 0.75% of pixels on 27 December and 1.48% on 30 December when enabling reconstruction. Across dates the difference was 0% in Standard and 2.03% in Reconstructed. Returning to the first capture reproduced the same sampled cloud fields. These are viewport measurements at this observer, with frozen motion and a shared forecast baseline.

Across the full KNMI grid, cloud occupancy was 87.39% and 92.15%, and 20.46% of cells changed occupancy between captures. Median valid cloud tops among cloudy pixels were 13.45 km and 3.06 km. The satellite fields differ materially even though both are broadly cloudy and the shared procedural forecast dominates the rendered view. After physical review, resume the B5C15 height-dependent motion comparison described above.
