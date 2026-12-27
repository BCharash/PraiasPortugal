# Praias Atmospheric Checkpoint 2

The owner approved Checkpoint 1 following manual review. Checkpoint 2 is implemented against `c909458`. Desktop and iPhone visual acceptance of the new defaults is pending. Checkpoint 3 awaits explicit authorization.

## Adaptation and controls

The supplied lab uses the log-interpolated A target curve and multiplies it by `exp(k × clamp(5 − solar elevation, 0, 12))`. The lab uses `k = 0.065` for B and `0.130` for C. The provisional default uses their midpoint, `0.0975`, through −6°, smoothsteps toward `0.065` between −6° and −12°, and retains `0.065` below −12°. These coefficients describe the research display curve.

| Solar elevation | Lab B target | Provisional target | Lab C target |
|---:|---:|---:|---:|
| +5° | 36.600% | 36.600% | 36.600% |
| 0° | 29.065% | 34.193% | 40.226% |
| −3° | 17.157% | 22.251% | 28.858% |
| −6° | 6.950% | 9.937% | 14.208% |
| −9° | 2.128% | 2.587% | 4.643% |
| −12° | 0.611% | 0.611% | 1.332% |
| −18° | 0.022% | 0.022% | 0.048% |

These are reference-scene linear display luminance targets before the night handoff. The exposure solve uses a fixed 100×36 grid over the lab’s rectangular south-facing 250° by 90° view. The visible backdrop uses the same exposure with Praias’s production projection and can have a different mean. Luminance compression, saturation and neutral-axis gamut compression happen before sRGB encoding. The night palette takes over by −18°. The whole-scene night blend can finish sooner when the adapted sky approaches the night palette’s mean, avoiding a dip and subsequent brightening. High twilight compensation is capped at the +5° target before the overall brightness multiplier, so extreme settings can flatten the curve near sunset and the provisional default remains unchanged.

Atmospheric settings are available in English and European Portuguese at 100% by default. Overall brightness ranges from 50–200%, both twilight controls range from 0–200%, and saturation ranges from 70–130%. Both twilight controls at zero give curve A at 100% brightness. **Restore research defaults** resets those four values. Adjustments use cached radiance samples and refresh only the display, solar compositing and contrast. The dashboard gradient uses displayed backdrop row averages and the existing tile and contrast paths. The original LUT, cloud optics, gas disk emission, celestial geometry and prediction are preserved.

## Verification

- The supplied lab’s target and exposure formulas matched in 156 B/C comparisons across 13 elevations, three profiles and two bearings per scene. Compared with the lab’s 750×270 reference, the production grid had a maximum relative exposure difference of 0.139% and a maximum mean display luminance difference of 0.023 percentage points over those scenes.
- Automated checks covered settings validation, storage and reload, default restoration, visibility for all three engines, control changes without resampling the LUT or altering radiance and gas emission, shared dashboard gradient parsing, gamut luminance preservation, daylight and twilight continuity, night handoff, forward/reverse scrubbing and the prior LUT and fallback regressions. All 30 state and weather contract checks passed. Contrast, dashboard location, celestial details, catalogue, beach filter and coastline regression checks passed. The catalogue and filter runs used the existing in-memory `document.currentScript` fixture correction.
- The desktop canvas-stub replay took about 27 ms median and 36 ms p95 for changed scenes. This measurement excludes browser compositing. Chromium startup remains blocked in this environment, so actual-browser screenshots, tile legibility and iPhone frame timing still need visual review. The JSON export reports the achieved reference mean, pre-night and final backdrop display means, physical luminance, exposure, saturation, gamut compression and LUT version. Those metrics describe the software output, while iPhone screen brightness and viewing conditions depend on the device.

## Live Server acceptance

1. On desktop, open `index.html?dev&skyProfile=clear`, select **Atmospheric**, and click **Restore research defaults**. Select **Praia de Santa Rita Sul** and simulator date **2026-06-21**. Enter **2102**, **2120**, **2139**, **2159**, **2220** and **2307** to review sunset, early and late twilight, and the night handoff. Use **Export Sky diagnostics JSON** in the simulator for any scene you want to compare. The full daylight times are in the [Checkpoint 1 report](Praias_Atmospheric_Checkpoint_1_Report.md).
2. Scrub back through those times. At **2120** and **2220**, adjust each twilight control and try the saturation and overall brightness sliders. Check the sky, solar disk, dashboard background and text together. Reload to verify persistence, restore the defaults, and switch through Classic and Enhanced to confirm the Atmospheric controls are hidden.
3. On the iPhone 12 Pro Max, open the same Live Server page in Safari using the desktop’s LAN address and Live Server port on the same Wi-Fi network. Repeat the sunset and late-twilight checks, scrub through the forecast with clouds visible, and share the diagnostics JSON for any scene that looks too bright, too dark or grey, or where scrubbing slows.

## Changed files

- `src/js/atmosphericDisplay.js` and `src/js/atmosphericSky.js` implement the display model and night transition.
- `src/js/liveSky.js` and `src/js/liveSkyAppearanceReview.js` connect dashboard contrast, the slider repaint path and diagnostics.
- `src/js/app.js`, `index.html` and `src/css/live-sky.css` provide the controls, storage integration and versioned script and stylesheet URLs.
- `tests/atmospheric-display-check.cjs` and `tests/atmospheric-reference-check.cjs` cover settings, lab parity and renderer regressions. This report and the cumulative handoff record checkpoint status.
