# Sky rendering review and cross-computer handoff

Reviewed 7 December 2026. Repository: PraiasPortugal, branch `main`.
Baseline inspected: `9deee47c90e2e7a9cb7895c012089718c60a74b1`
(`changed dashboard appearance`). The working tree was clean before this document.

## Status and authorization

The user requested an algorithm review with **no code yet**, then asked for this
Markdown handoff to continue in another Codex session on another computer.
No rendering changes were made for this review. Saving this document does not
authorize implementing the suggestions below. Confirm the user's desired next
step before editing the renderer. The proposed first trial remains a proposal.

The findings come from the current source and existing project documentation.
No new visual comparison, performance profiling or physical iPhone test was run
for this review. Distinguish algorithm observations from visual hypotheses and
measured device performance.

## Current renderer

- Desktop animates individual SVG clouds with CSS. Each tier has 24 reusable
  patches with stable seeded placement and variation.
- iPhone/narrow layouts use three cached SVG image tiles, one each for high,
  mid and low cloud. HTML layers move with `translate3d`, avoiding individual
  animated SVG blur/mask work on the phone.
- Phone mode is selected at renderer width ≤600px, or ≤1100px with a coarse
  pointer. Phone tiles are sized to approximately 1.4 times the renderer width,
  preserve their aspect ratio, and repeat horizontally and vertically.
- All three phone tiers currently share the same animation duration. Desktop
  clouds have per-cloud speed variation.
- Independent low/mid/high coverage values drive cloud layers. Total coverage
  helps select the sky palette. Coverage is not summed across tiers.
- Composite style blends low/mid patches into textured cloud decks from 60%
  through 90% tier coverage. Individual patches retains separate shapes.
- Solar elevation drives day/twilight/night colors. The Sun and Moon themselves
  belong to the separate celestial renderer, not this cloud renderer.
- Current clouds and weather codes prefer ECMWF via Open-Meteo, with a labelled
  Best Match fallback. The renderer consumes published weather and does not
  request weather or own a refresh timer.

The desktop/phone split is a sensible foundation. Preserve the cached phone
approach initially; visual improvement does not require replacing the renderer.

## Improvement opportunities

### 1. Give phone cloud layers slightly different speeds

**Observed:** All three phone layers use the same duration, so they move together
like one picture rather than separate layers.

**Suggestion:** Give tiers modestly different speed multipliers and initial
offsets. Continue moving all tiers rightward and keep the existing user speed
control as the common multiplier. Do not silently introduce wind-driven direction
or pretend surface wind describes wind at every cloud altitude.

**Expected benefit:** More apparent depth while retaining three moving layers.
Exact multipliers should be selected through a visual comparison.

### 2. Reduce recognizable repetition

**Observed:** Phone image tiles repeat in both directions. Edge-crossing shapes
are wrapped to prevent cut-offs, but the same cloud formations recur.

**Suggestion:** Try more varied tile composition and independent tier offsets
before increasing tile sizes. Larger or alternate tiles are possible later.

**Expected benefit:** A less patterned sky. Larger textures or extra variants
would need an iPhone memory and smoothness check; they are not automatically
better for performance.

### 3. Make palette changes more gradual

**Observed:** Several palette branches select whole preset gradients rather than
blending them. In broad daylight, the clear/overcast branch switches above
approximately 68% total cloud: `(total - 50) / 45 > 0.4`. There are also branch
boundaries around solar elevation and precipitation. Clear low-sun colors already
interpolate between elevation palettes, so this is not a request to discard that
existing interpolation.

**Suggestion:** Blend clear and overcast treatments across a range, and inspect
continuity at the day/twilight/night boundaries. Consider different visual
influence from low/mid coverage versus thin high cloud instead of using total
coverage alone for much of the background treatment.

**Expected benefit:** Fewer abrupt color changes and a more plausible distinction
between high cloud and a low overcast. The inputs do not establish optical cloud
thickness; avoid presenting an artistic weighting as a measured physical property.
Recheck adaptive text contrast with every palette change.

### 4. Smooth phone weather updates

**Observed:** Desktop patches have five-second opacity/shape transitions. Phone
tiles are cached snapshots replaced when inputs change; they do not automatically
inherit those SVG transitions.

**Suggestion:** Trial a short old/new tile crossfade on genuine weather changes.
Preserve immediate first appearance and immediate beach changes. Keep normal
motion speed independent of weather-transition duration.

**Expected benefit:** Less abrupt updates. Crossfading temporarily adds image
layers and texture memory, so measure before adopting it on iPhone. This is a
later step, not necessary for the first trial.

### 5. Improve shapes and illumination

**Observed:** A limited set of base paths is varied with scaling, rotation and
coordinate distortion. Lighting largely uses a shared cloud color selected by
solar elevation, plus existing gradients and subtle low-cloud underside shading.
Sun direction is not used to shape directional cloud illumination.

**Suggestion:** Add deliberately designed shape variations rather than simply
increasing distortion or blur. Explore restrained sun-facing highlights and shaded
undersides while preserving distinct high, mid and low cloud character.

**Expected benefit:** More organic forms and depth. This requires visual trials;
more filters, stronger blur or greater geometric distortion are not guaranteed
improvements. Reuse existing celestial inputs if directional lighting is pursued;
do not introduce a competing astronomical clock or change Sun/Moon geometry.

### 6. Make coverage visually more convincing

**Observed:** Coverage controls patch count and growth, then Composite introduces
the low/mid decks between 60% and 90%. Overlap, shapes and cropping mean that
50% model coverage need not look halfway cloudy in the displayed view.

**Suggestion:** Compare fixed coverage examples and tune patch/deck transitions
so their visual progression is intuitive. Keep independent tier inputs; do not
force them to add up to total coverage or claim that painted pixels measure the
real sky's cloud fraction.

**Expected benefit:** Better agreement between the numerical reading and the
illustration without implying a satellite reconstruction.

## Recommended sequence — not implemented

1. Establish fixed baseline views on desktop and iPhone before changing anything.
2. Trial different phone layer speeds, preserving the shared rightward direction.
3. Trial less repetitive phone composition using the same cached-layer approach.
4. Trial smoother palette changes, including contrast checks.
5. Let the user compare those small changes on a physical iPhone.
6. Only then consider crossfades, additional shapes and directional lighting.

Keep each trial independently reviewable and reversible. A comparison should use
the same weather, beach, clock, motion phase and panel settings. Do not mix a cloud
source change into a rendering trial. Do not commit or push implementation work
before the user's requested visual acceptance unless separately instructed.

## Validation for a future implementation

- Use fixed clear, single-tier high/mid/low, mixed, near-overcast and precipitation
  cases. Include 0%, 25%, 50%, 75% and 100% coverage per relevant tier.
- Inspect midday, sunrise/sunset, twilight and night, especially palette boundaries.
- Inspect motion over time for repetition, seams, sudden tile replacements and
  consistent rightward travel; a still screenshot cannot establish smoothness.
- Verify speed 0, the default 0.2 and maximum 2, pause and existing system motion
  behavior. Keep the removed Reduce Motion status notice absent.
- Check narrow widths, orientation changes, text sizes and Settings visibility
  combinations. Preserve text contrast, graph legibility and popover hit targets.
- Verify missing/expired weather clears weather-driven effects, while normal
  refresh and beach changes do not leave old-location clouds behind.
- For larger tiles/crossfades, inspect physical iPhone smoothness and memory
  behavior. Do not equate browser emulation or GPU-friendly CSS with measured
  performance on the device.
- Existing commands, run from the repository root:

  ```sh
  python3 tests/sky-preview-check.py --dashboard-only
  python3 tests/sky-preview-check.py --live-only
  ```

  These are existing mocked-provider Chrome checks. Inspect their prerequisites
  on the new computer; the runner defaults to a macOS Chrome path and supports
  `CHROME_BIN`. Local server/browser permissions may be needed. Passing them does
  not replace user visual acceptance or physical iPhone Safari testing.

## Files and documents to read

| File | Responsibility |
|---|---|
| `src/js/skyBackground.js` | Palettes, cloud paths, coverage/decks, tile generation, renderer lifecycle and playback rates. |
| `src/css/sky-background.css` | Cloud/precipitation motion, tier visibility and phone layers. |
| `src/js/liveSky.js` | Published-state subscription, adaptive ink selection, opacity and renderer options. |
| `src/css/live-sky.css` | Main-app sky placement and panel/graph surfaces. |
| `src/js/app.js` | Saved sky preferences, translations, controls and environment publication. |
| `src/js/weatherService.js` | ECMWF cloud override, timestamp matching and Best Match fallback. |
| `src/js/celestialFormatter.js`, `src/js/celestialPopover.js` | Separate Sun/Moon visuals and interactions; preserve their ownership. |
| `labs/sky-preview.html`, `labs/sky-live-preview.html` | Existing fixed-weather and live comparison entry points; inspect current adapters before using. |
| `tests/sky-preview-check.py`, `tests/sky_live_preview_check.py` | Existing browser and integration checks. |

Related documentation:

- [Main-app live sky](main-live-sky.md), including the dated presentation updates.
- [Dense-cloud comparison](cloud-composite-comparison.md) for the deck rationale.
- [Sky preview guide](sky-live-preview.md) and [existing acceptance notes](../labs/ACCEPTANCE.md).
- [Weather service contract](weather-service-contract.md).
- [Celestial popovers handoff](Praias_de_Portugal_Celestial_Popovers_Handoff.md).

Older documents contain historical ranges and pending-review notes. Current code
and newer dated notes take precedence. At this review baseline, animation speed
is 0–2 (default 0.2), panel opacity defaults to 45%, graph opacity is separate and
defaults to 85%, and the adaptive dark-ink cutoff is 5.0.

## Resume on the other computer

Open this file in that checkout, inspect `git status` and recent commits, and
compare its renderer with the baseline above. Paths here are repository-relative;
the previous Mac's absolute paths are not required. This document will need to be
transferred or included in a commit available to the other computer; creating it
locally does not synchronize it automatically.

Suggested resume prompt:

> Read `docs/Sky_Rendering_Review_and_Handoff.md` and inspect the current sky
> renderer. This is a continuation of an algorithm review, not authorization to
> implement every proposal. Explain which small comparison trial you recommend
> first and what would change before editing code. Preserve the cached phone
> rendering approach, current weather sources and celestial behavior.
