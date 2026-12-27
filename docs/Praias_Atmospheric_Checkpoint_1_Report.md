# Praias Atmospheric Checkpoint 1

Implemented against the production baseline at `25c0e94f70393ca5610a870bb5a06f90a254a5a5`. Numerical checks passed. Browser visual acceptance is pending. Checkpoint 2 awaits explicit approval.

## What changed

- The existing Atmospheric engine lazily loads the Lab 7C manifest and one versioned 1,106,028-byte payload. The payload retains the source Float32 RGB values for clear, haze and dust-mid. The other three profiles remain in the research NPZ. Build inputs are hash-pinned, and the loader checks the schema, byte count, CRC32 and radiance values. Secure contexts also verify SHA-256. A successful load stays resident. If an asset fails, the E3 backdrop is used with a diagnostic reason. After fixing the asset or connection, switch away from Atmospheric and back to retry.
- The sampler uses bilinear angular and log-linear solar interpolation, the existing projection over the south-facing 250° sector, and the actual solar azimuth. It wraps relative azimuth and uses the nearest supported view centre at the horizon and zenith. The sky fades into the existing night palette by −18°. The LUT contains no display adjustments. The canvas uses provisional fixed exposure `0.0003`, luminance compression, sRGB encoding and a night underlay. Deep twilight is dark at this fixed exposure. The reviewed lab adaptation curve and controls belong to Checkpoint 2.
- Automatic mode uses the existing visibility-derived proxy and bounds the clear–haze display blend to AOD550 `0.06–0.30`. This is an approximate colour blend between two aerosol compositions. The diagnostics show requested and effective AOD, the proxy source, whether the blend crosses compositions, and the unsupported flag. Controlled tests can select dust-mid at `0.50`. The available radiance represents a ground-observer sky. Cloud and fog effects continue through the existing scene.
- The solar canvas still receives the E3 gas emission and existing cloud transmission. Cloud lighting keeps its existing inputs. The dashboard keeps its shared background and can sample the new backdrop through the existing contrast interface. The app still offers Classic, Enhanced and Atmospheric.

## Manual review in Live Server

1. Open `index.html?dev&skyProfile=clear`, select **Atmospheric**, and pick **Praia de Santa Rita Sul**. Turn off sky animation for repeatable captures. Open the celestial simulator. Set its date to **2026-06-21** and enter the following four-digit Lisbon times for the requested elevations.

   | Elevation | Time | Elevation | Time |
   |---:|:---|---:|:---|
   | +74° | 1353 | 0° | 2102 |
   | +45° | 1659 | −3° | 2120 |
   | +26.53° | 1835 | −6° | 2139 |
   | +10° | 2004 | −9° | 2159 |
   | +5° | 2032 | −12° | 2220 |
   | | | −18° | 2307 |

2. Compare the sky toward and away from the sun, the night handoff and stars, and dashboard legibility. Repeat with `skyProfile=haze` and `skyProfile=dust-mid` in the URL. Try **Show clouds** on and off, scrub in both directions, and switch through Classic and Enhanced. Use **Export Sky diagnostics JSON** in the simulator for any scene you capture. The export includes actual solar geometry, physical RGB and luminance samples, display pixels, the asset state and the solar-disk diagnostics.
3. For an out-of-range check, open `index.html?dev&skyAod=0.02` during daylight. The export should show requested AOD `0.02`, effective AOD `0.06` and `unsupported: true`. Automatic operation uses `?dev` without either override. Restore your original settings after the review.

## Verification and limits

- Rebuilding the manifest and payload produced byte-identical assets. A modified source metadata input was rejected. The JavaScript test checked 276,507 exact-node RGB channels, 1,152 off-grid comparison channels against the lab interpolation, both angular boundaries, forward and reverse scrubbing for all three profiles, canvas and contrast samples, the night handoff, cache reuse, unchanged frames, disk emission equality, and missing/corrupt asset recovery.
- All 30 state and weather contract checks passed in a JavaScript harness. The contrast, dashboard location, celestial details and coastline regression scripts passed. The catalogue and beach-filter scripts stopped in their shared test fixture because it does not supply `document.currentScript` to the existing Leaflet loader. Both passed after supplying that browser property in the in-memory harness. The loader and both regression scripts match the production baseline.
- In the canvas-stub replay at a fixed 70° maximum view elevation and solar azimuth 226°, clear-profile mean physical Y at +26.53° was 4,866 in the source scale. Mean linear display Y of the quantized backdrop was 0.500. At −6° the corresponding values were 2.92 and 0.00461. These are separate physical and rendered metrics. The desktop VM paint loop took approximately 9 ms median and 12 ms p95 without browser compositing. Actual-browser screenshots, visual dashboard and engine checks, and iPhone performance remain unverified because automated Chromium startup is blocked in this environment.

## Files and rollback

- The asset builder and outputs are `tools/build_atmospheric_reference.py` and `assets/atmospheric/`. `.gitattributes` preserves their byte conventions.
- The rendering and export changes are in `src/js/atmosphericSkyLut.js`, `src/js/atmosphericSky.js`, `src/js/liveSky.js`, `src/js/conditions.js`, `src/js/liveSkyAppearanceReview.js` and `index.html`.
- Verification uses `tests/atmospheric-reference-check.cjs`, `tests/atmospheric_sky_check.py`, `tests/atmospheric_twilight_check.py` and `tests/sky-preview-check.py`. The browser fixtures retain the E3 colour and iPhone replay expectations by simulating an asset failure. The twilight fixture waits for Lab 7C.
- Roll back by restoring the changed production files and script release URLs from the approved production baseline and removing the newly added loader and assets. The preceding Checkpoint 0 report can be retained. No deployment, commit, GPU research or new LUT coverage was performed.
