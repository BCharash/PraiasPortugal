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
