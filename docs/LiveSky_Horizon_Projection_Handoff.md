# LiveSky horizon projection handoff

22 December 2026

## What prompted this change

In Enhanced, the dashboard reported that regional horizon clouds were drawn, but they appeared elevated above the visible horizon. The archived replay exposed two causes. The production dashboard projects celestial altitude linearly. Revision 7's lab panorama used a square-root-style vertical projection, which pulled low-elevation clouds up in the production scene. At the same time, the 30-representative budget favored nearby cells strongly enough that the first reviewed satellite scan could paint no low-elevation representatives even though its geographic plan contained them.

## Implementation

- **Placement.** Enhanced now converts the top and base elevations of directional clouds with the dashboard's existing getSkyPixelsPerDegree scale. The calculation uses the celestial graphic's measured height and the shared horizon inset, removes extra height reserved for planets, and converts the CSS altitude distance to a fraction of the canvas height. The canvas bottom aligns with the drawn horizon. At zero apparent elevation the projected position is on that line. A below-horizon base clips to zero, there is a one-canvas-pixel minimum for a visible sliver, and a cloud with its top at or below zero is omitted.
- **Selection.** The existing 30 representative limit and general/solar bearing split remain. Within each bearing group, the selector first reserves up to roughly 40% of its slots, rounded up, for candidates with an apparent top within 5° of the horizon. The remaining selection still distributes representatives by bearing and fills available slots from supported candidates. The actual seasonal sunrise and sunset bearings still control the finer sectors within 12°. These changes cannot create cloud evidence where the input has gaps.
- **Scope.** Classic and Enhanced's local cloud placement are unchanged. The change is to the displayed portion and selection of regional directional clouds. Acquisition, physical cloud coordinates, wind interpolation, sunset diagnostic formulas and visibility estimates are outside this change. A nearby cloud, or a distant high cloud, can still appear higher in the sky if its altitude and distance justify it.

## File map

| File | Role |
|---|---|
| src/js/enhancedSkyClouds.js | Production projection of distant cloud sprites, with the same pixels-per-degree scale as the celestial graphic |
| src/js/cloud-rendering-v7/motionScene.js | Carries top and base elevations from moving cloud positions and discards fully occulted clouds |
| src/js/directionalSky.js | Allocates low-elevation representatives within the existing panorama and solar-sector budgets |
| index.html | Updates release identifiers for the changed runtime scripts |
| tests/directional-sky-replay.js | Observes the directional items passed to the actual canvas draw call and asserts placement |

## Verification

The Edge suite passed with the captured production ICON bundle, 8 archived satellite scans and 6 archived ICON wind columns. The replay verifies that supported clouds no more than 5° high are selected and drawn in the bottom 12% of the sky on the production altitude scale. It also checks that a cloud partly hidden by Earth remains anchored to the horizon. The complete suite includes all 37 sky fixtures, seasonal bearings, archive reconciliation, renderer switching, forecast scrub and request-count checks.

Reproduce on this workstation using Edge and the handoff's extracted Mini LiveSky and Atmospheric Research Master fixtures. The final fixture is a frozen published ICON bundle. Its old timestamp is intentional; the test uses its recorded receipt time.

```powershell
$env:CHROME_BIN = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
$env:PYTHONUTF8 = '1'
& 'C:/Users/billc/Anaconda3/python.exe' -B tests/sky-preview-check.py --directional-fixture '<Mini LiveSky Lab>/fixture.js' --wind-fixture '<Research Master>/directional-nowcast-research/wind_icon.raw' --regional-bundle '<captured bundle>/mainland-portugal-v1.json'
```

In the app, select Enhanced and inspect Sky View with fresh regional inputs. For a useful visual comparison, use Santa Rita Sul at a matched date, forecast time and viewport with low clouds supported in the western sector. Expand Cloud cover to confirm the source and valid time. The displayed count includes directional clouds across the full visible panorama and is not a count of exclusively low clouds or clouds on the exact solar ray.

## Release status and follow-up

This patch is in the local working tree. No commit, push or deployment was made for this change. Browser validation does not establish phone performance or visual accuracy against a measured sky. Physical iPhone 12 Pro Max comparison and a matched photo or webcam comparison remain open. The operational 25-point ICON grid can miss an offshore bank. Missing low-cloud evidence should remain a gap. The higher-resolution Santa Rita Sul research capture remains separate from the operational renderer.
