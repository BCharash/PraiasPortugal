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
