# Praias Atmospheric Checkpoint 3

The owner approved Checkpoint 2 following initial visual testing. Checkpoint 3 is implemented against `64a2c64` and awaits visual acceptance. Checkpoint 4 awaits explicit authorization.

## Adaptive contrast rollback

The owner abandoned the adaptive marker experiments. Production and test changes from those experiments and the interrupted follow-up were reversed to the accepted solar rendering in `78b3b95`. The transparent 2 CSS pixel obscured outline, physical disk canvas, trajectory cutout and sunset playback suppression remain in place.

The original diagnostic export, `praias-sky-2026-12-27T14-36-14.818Z.json`, remains on the Desktop. At Santa Rita Sul at simulated 17:14:32, it recorded solar elevation +0.221009°, forecast cloud cover 93%, rendered disk transmission 1.0, gas disk luminance 0.000059354, and no painted disk. Near-sun backdrop display luminance was 0.74917. Source inspection established that the legacy disk uses an extraterrestrial-solar-normalized transmission table and a separate display gain applied to remaining backdrop headroom. The Lab 7C backdrop uses its own radiance scale and scene exposure. The export does not contain the original cloud canvas or layer inputs, so its transmission result does not establish physical cloud occultation. No physical correction was made. Checkpoint 3 remains open.

## Matched disk and sky highlights

After visual acceptance of the standalone solar lab, the app now uses its embedded transmitted direct-solar values. The lab's three embedded sky arrays matched the production Lab 7C asset byte for byte. The signed disk RGB values are stored separately as Float32 and interpolated across the supplied 0.05° grid. The renderer uses the same profile or approximate profile blend as the sky. It maps the sum of direct and circumsolar radiance through the existing scene exposure, as in lab panels B and C. The lab assumes matched absolute units. Its comparison normalization is only used in panel A and is excluded from production.

The existing geometry and horizon clip still govern visibility. The lab has no refracted rays or finite-disk transmission model. When the current projection shows a disk below geometric 0°, its transmission uses the 0° endpoint. At cloud edges the existing rendered alpha attenuates the direct component and the disk is composited over the rendered backing. That preserves clear and fully obscured endpoints and approximates partial cover. It leaves cloud scattering and illumination physics unchanged.

The closed Atmospheric **Advanced settings** section contains the five persisted controls and their reset. Sky highlight compression defaults to 20%. It uses the lab's quadratic shoulder above linear display luminance 0.45, after the exposure solve and before gamut mapping. The dashboard samples the compressed backdrop. At 0% the shoulder is disabled. The matched disk and cloud lighting are outside the shoulder.

Numerical checks passed for the supplied clear and haze values, elevation interpolation and endpoint handling, the 0%, 20% and 100% shoulder, stable disk emission as compression changes, settings storage and reset, and forward/reverse scrubbing. Chromium passed clear, partial and fully obscured mask cases at DPR 1–3 and sunset playback suppression. For visual acceptance, revisit the Santa Rita Sul dusk scene in Live Server and compare 0% with 20% before trying 100%. Actual iPhone Safari acceptance remains open.

## Solar marker and trajectory

- The existing 32×32 disk canvas still supplies the visible sun with the same projected size, position, gas extinction, cloud transmission and horizon clipping. Backdrop repainting now invalidates the disk’s background sample so it uses the current sky colours. Atmospheric suppresses the previously faint SVG rays and keeps the existing glow hidden.
- The position marker uses a 1 CSS pixel outline in the visible and partially obscured cases and a 2 CSS pixel outline when nearly fully obscured. It enters the obscured state at mean visual transmission of 1/255 or less and returns to the thin outline above 3/255. The narrow hysteresis band avoids flicker near an opaque cloud edge. The obscured marker has a transparent interior. The parked marker keeps its existing projected position and opacity.
- A solar-only SVG mask shares the marker’s projected centre and radius. It composes with the existing return-track mask and covers the outline plus a one CSS pixel antialias guard. Hiding the position marker removes the cutout when the canvas disk is also absent. The moon, planets, stars, clouds and sky remain outside this mask.
- The baseline had no explicit trajectory suppression in the simulator’s **Play sunset** handler. Atmospheric now hides the trajectory for that event and restores it when playback finishes or is cancelled. Classic, Enhanced, and the sky view with Atmospheric daylight and twilight rendering switched off keep their previous presentation.

## Verification

- Real Chromium screenshot comparisons passed for clear, partial and fully obscured test scenes at DPR 1, 2 and 3. All nine cases had zero changed trajectory pixels inside the marker and outline and zero changed trajectory pixels beyond the antialias guard. The unmasked control exposed 153–1,142 trajectory pixels inside the outline across those cases. The fixture hid only the emission canvas during pixel comparison so that the bright disk could not conceal a mask defect.
- Production Chromium checks passed for forward and reverse simulator scrubbing, the parked state, emulated portrait and landscape geometry, Sun and marker visibility settings, engine switching, and sunset playback suppression and restoration. The cloud fixture verified clear, partial, fully obscured and near-opaque hysteresis states. The exposed side of the partial disk matched the clear disk’s colour.
- State and weather contracts, contrast, celestial details, adaptation and LUT numerical tests passed. The isolated Lab 7C twilight replay passed with a maximum one-level RGB delta across 0° and zero across −12° in its sampled frames. The wider Chromium run passed engine persistence and fallback, forecast scrubbing and acquisition parity, and the existing cloud-light assertions. It stopped in the legacy optical review because the low-afternoon fixture expected an E3 backdrop canvas. The same failure reproduced with the Checkpoint 2 production files served from Git. Actual iPhone Safari verification remains open.

## Manual acceptance

1. Open `index.html?dev` with Live Server and select **Atmospheric**. For a clear view, temporarily turn **Show clouds** off. On **Praia de Santa Rita Sul**, choose simulator date **2026-06-21** and time **1659**. Step forward and back, then resize the window or rotate the iPhone. Check that the arc stops cleanly at the disk while remaining visible outside it.
2. Turn clouds back on and scrub to a partly or fully covered sun when the forecast offers one. Check that the exposed portion still renders as a bright disk and that a fully obscured sun has the thicker outline with cloud detail visible inside. Toggle **Show faint Sun position marker** and use **Export Sky diagnostics JSON** if you capture a discrepancy.
3. Use **Play sunset**. Check that the path disappears for playback and returns afterward. Compare briefly with Classic or Enhanced to confirm their marker and path presentation.

Production changes are in `src/js/celestialFormatter.js`, `src/js/atmosphericSolarDisk.js`, `src/js/atmosphericSky.js`, `src/js/liveSky.js`, `src/js/conditions.js`, `src/css/live-sky.css` and the matching release URLs in `index.html`. The new browser regression is `tests/atmospheric_solar_mask_check.py`, invoked through `tests/sky-preview-check.py --solar-mask-review-dir`. The mask adds no network requests or per-frame geometry recalculation. The LUT, adaptation settings, cloud-light and sunset prediction code remain at the approved baseline.
