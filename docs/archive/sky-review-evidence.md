# Sky renderer review evidence

These records describe the checkpoint at the time of each review. See the [current documentation](../README.md) for running behaviour and the [design journal](../design-journal.md#decision-index) for decisions.

## Sky preview acceptance record

Review date: 8 November 2026. Reviewed implementation: `ee8be74` plus the
night-star visibility correction recorded with this review checkpoint.
Branch: `preview/sky-background`.

**Status: local technical review completed; interim Mac appearance accepted.**
The user confirmed that only a Mac browser is available for this review.
Physical iPhone/Safari acceptance is deferred. No live integration, global
activation, deployment or publishing is approved by this record.

The current operating guide and architecture remain in [README.md](../../labs/README.md).
The toolbar still says Checkpoint 4: checkpoint 5 reviews that implementation,
rather than adding another background feature.

### Environment and reproducible evidence

- Google Chrome `156.0.8078.81`, isolated temporary profile on the Mac.
- Desktop viewport emulation at 1280×900, 768×1024, 390×844 and 320×740;
  device scale factor 1. These are desktop layout checks, not physical mobile tests.
- Three views × four text sizes × four widths = 48 measured layout combinations.
- 22 stills at fixed weather/time and animation phases, including Clear day,
  Mixed clouds, Near-overcast, Rain, Heavy snow, Dusk and Clear night. The mixed
  fixture covers all three views; clear-day captures compare 0/30/100% opacity.
- The existing regression suite also covers all 36 weather fixtures, freshness
  scenarios, intensity/code mapping, pause/reduced motion and request lifecycle.

From the repository root:

```sh
python3 tests/sky-preview-check.py --review-dir /private/tmp/praias-sky-review-2026-11-08
```

Open `/private/tmp/praias-sky-review-2026-11-08/index.html` for the gallery.
`measurements.json` alongside it contains browser metadata, per-view measurements
and matching normal-app baseline measurements. These artifacts are temporary and
can be regenerated; the findings below are the durable record.

### Technical findings

The final checks passed for independent cover and movement, first usable
appearance, five-second later transitions, actual SVG star visibility, exclusive
rain/snow, irregular snow fields, opacity controls, pause/reduced motion, weather
age boundaries, invalid inputs and placeholders. Timeout, cancellation, older
model data, wrong-location responses, a transport ignoring cancellation and
destroy/reset safety also passed. Normal app preferences, startup and navigation
remained isolated from the preview.

All 48 measured layouts retained one viewport-fixed sky during page scrolling.
A visible control could receive programmatic focus in each view. This is a
limited focus check; it does not establish complete keyboard navigation or
accessibility acceptance. The outer lab shell fit every tested width.

#### Existing navigation overflow

The preview's content widths match the unchanged normal app in every measured
combination. No additional horizontal overflow was introduced. Widths in pixels:

| Viewport | Small text | Normal text | Large text | Extra-large text |
| --- | ---: | ---: | ---: | ---: |
| 1280 | 1280 | 1280 | 1280 | 1280 |
| 768 | 768 | 768 | 768 | 768 |
| 390 | 390 | 394 | 408 | 421 |
| 320 | 381 | 394 | 408 | 421 |

This inherited navigation layout remains an open finding. It is not fixed as
part of acceptance review and must not be described as a fully fitting mobile UI.

#### Corrected SVG star visibility

The initial night capture had no stars. A stronger test reproduced the problem:
the SVG retained its `hidden` attribute even when its JavaScript `.hidden`
property said false. The earlier check inspected that property and missed the
rendered state.

The lab renderer now uses `toggleAttribute("hidden", ...)`. The regression check
asserts both the actual attribute and computed display state. Known clear nights
show stars; daytime, overcast and missing-weather cases retain the correct
visibility rules. This is a scoped behavior correction, with no cloud restyle or
production-file change.

### Visual findings and limits

Representative desktop/mobile-width captures were inspected for composition,
cloud edges, transparency, snow placement and readability. The prior three-row
placement and small snow-dot grid are absent from those captures. No obvious
straight internal SVG blur cutoff was observed in the inspected stills; outer
viewport clipping is intentional. This is a visual observation, not proof for
every size, animated phase or browser engine.

Clouds still have repeated procedural shapes and flattened bases. The softer
reference treatment remains an interim artistic baseline. Passing tests does not
establish realism or subjective visual acceptance.

Bright skies and bright clouds make low-opacity panels more demanding to read.
Text shadows are prominent. The 0% setting is useful for inspecting the sky; it
is not an accepted default readability design. The current 30% lab default also
needs user review, and the 100% comparison remains available. No quantitative
contrast/WCAG certification is claimed.

Motion tests sample direction, phase, duration and transitions deterministically.
The still gallery freezes animation phases for consistent comparison.
The user accepted the interim Mac appearance and short motion review described
below. This does not extend the automated evidence to other browsers or devices.
Safari on Mac was not tested by this Chrome
run; physical iPhone/Safari and Windows were not tested.

### User acceptance checklist

Use Live Server on `labs/sky-preview.html`, on the Mac at a comfortable normal
browser zoom. Review these items and record a decision before live integration:

- [x] Clear day, Mixed clouds and Near-overcast: overall composition, overlap,
  repetition and cloud edges are acceptable as an interim design.
- [x] Rain and Heavy snow: density and movement are acceptable; snow no longer
  reads as a geometric dot grid.
- [ ] Dusk and Clear night: colours, text and night stars are acceptable.
- [ ] Dashboard, Beaches and Settings remain readable at the chosen panel
  opacity, including small secondary text, coloured metrics, inputs and credits.
- [ ] A 20–30-second motion check, Animate sky, Show sky, reset and a system
  reduced-motion check behave acceptably. Try keyboard-only navigation as well.
- [ ] Existing narrow-width navigation overflow is acknowledged, or a separate
  fix is requested. Do not silently count it as passed mobile layout acceptance.

Mac visual decision: **interim appearance accepted on 8 November 2026**.

The user's exact response was: "Accept this interim appearance on Mac".
The review question covered Clear day, Mixed clouds, Near-overcast, Rain and
Heavy snow at 30% panel opacity, including a short motion check. Additional
unchecked checklist items above have not been inferred from that response.

Physical iPhone/Safari decision: **deferred; device unavailable for this review**.
Global readiness decision: **not approved**.

Preserve this accepted interim Mac checkpoint. Address further requested fixes
as separate reversible lab increments.
Any live-data integration needs its own explicit approval, lifecycle audit and
implementation checkpoints. Global activation remains a later decision.

## Dense-cloud comparison — reported 96% overcast case

8 November 2026. Branch: `preview/sky-background`.
Implementation: `0be01fb`.
Starting checkpoint: `685f510` (6F plus sky-input readout and launch instructions).
This is a preview-only visual candidate, awaiting user review. 6G provider
verification and global activation remain deferred.

### See it

Refresh either preview through Live Server:

- `labs/sky-live-preview.html`: current real weather drives the revised renderer.
- `labs/sky-preview.html`: select **Reported showers · 96/77/90/23** under Fixed
  weather to reproduce the user's reference independently of changing live data.

Both toolbars have **Cloud rendering**: **Revised composite** (default) and
**Previous patches** (the accepted interim baseline). Switching redraws the same
weather immediately and makes no request. Uncheck Animate sky to compare stills;
keep panel opacity fixed, initially 30%. Show sky still compares the normal app
background, separately from the two cloud treatments. Expand Sky inputs to see
the active rendering, coverage, effect, solar elevation and colour treatment.

The fixed case is total 96%, low 77%, mid 90%, high 23%, WMO 80 (light rain
showers). Its November 7 Lisbon time is 17:03, giving a solar elevation rounded to
4.2 degrees at Santa Rita. The solar angle is calculated using the shared clock
and beach coordinates, not overridden. Other beaches can produce slightly
different angles. This is a synthetic reproduction of the reported conditions,
not a saved provider response or a compass-specific reconstruction.

### Change

`src/js/skyBackground.js` now blends dense low/mid patches into independent
continuous cloud sheets above 60% tier coverage, reaching the full sheet treatment
at 90%. Each sheet has a different stable pattern of soft irregular openings
that shrink with its own tier coverage, with subtle static texture. Its existing
CSS drift wrapper carries both sheet and patches, preserving independent movement
and stable nodes. Coverage is neither summed across tiers nor forced to match a
particular measured screen fraction. High cloud retains the accepted thin veils.

Clear, mixed and single-tier cases at 60% or below keep their original patch
opacity/treatment. High-only scenes are unchanged. For revised low-sun overcast
precipitation, the existing golden-hour branch now chooses a neutral rain-grey
palette rather than the previous blue/slate gradient. The baseline selector keeps
both the old patch rendering and old palette branch.

No horizontal low/mid/high bands were introduced. This is an illustrative
composite from the ground without a specified bearing. Dense low and mid cloud
overlap spatially; the method does not locate individual real clouds in the sky.

`src/css/sky-background.css` adds sheet/opening transitions to the existing
five-second update contract. First data, changed location, missing/expired weather
and manual rendering comparisons apply immediately. Pause and reduced motion
still apply. Rain/snow, provider attribution and the existing manager/solar owners
are retained; no requests, timers or stored preferences were added.

The fixture/live adapters expose the renderer comparison to their toolbar and
refresh the readout after switching. Both use the same renderer. The normal entry
still loads no sky renderer/styles; its appearance and cards are unchanged.

### Verification and checkpoint

Passed: `python3 tests/sky-preview-check.py --screenshot /private/tmp/praias-cloud-composite.png`.
Every provider response is mocked. Tests cover all 37 fixtures, independent tier
values, original clear/mixed/high-cloud treatments, dense sheet activation and
immediate expiry removal, identical-data/no-request comparison in fixture and live
previews, motion/reduced motion, preferences and normal-app isolation. The existing
three-timezone/DST, request owner, lifecycle and display checks remain included.

The command writes matched baseline/revised screenshots at 1280px and 390px:
`-reported-baseline-1280.png`, `-reported-revised-1280.png`, and their 390px variants.
The comparison uses paused drift and the same weather. Desktop/narrow revised
stills and the desktop baseline were inspected. Screenshots are temporary
review artifacts, not committed app assets. User visual acceptance remains open;
Chrome screenshots do not establish physical iPhone/Safari performance of the new
SVG masks/textures.

Reversal: select Previous patches immediately, or revert the separate visual
implementation commit to remove this candidate while retaining earlier checkpoints.
No ipma-radar edits, live-provider testing, deployment or push are part of this work.

### 12 November manual-review follow-up

Per user instruction, no lab/browser testing was run for this follow-up. Each
cloud now has a separate animated inner wrapper with deterministic per-cloud
speed, phase and horizontal/vertical travel, independent of coverage scaling.
Dense sheet openings also get individual drift. Existing pause and reduced-motion
rules apply to these new animations.

Revised mode displays per-cloud variations of the type's outline, proportions,
rotation and translucency at every nonzero coverage. Baseline retains the older
outlines. The 60% threshold now governs only dense sheets, rather than whether
any visible shape differences exist. The readout description is updated. Reset
cache-busts injected preview assets; normal app assets/entry are unchanged.

Earlier test results above predate this follow-up. User visual testing is pending.

## Sky rendering review and cross-computer handoff

Reviewed 7 December 2026. Repository: PraiasPortugal, branch `main`.
Baseline inspected: `9deee47c90e2e7a9cb7895c012089718c60a74b1`
(`changed dashboard appearance`). The working tree was clean before this document.

### Status and authorization

The user requested an algorithm review with **no code yet**, then asked for this
Markdown handoff to continue in another Codex session on another computer.
No rendering changes were made for this review. Saving this document does not
authorize implementing the suggestions below. Confirm the user's desired next
step before editing the renderer. The proposed first trial remains a proposal.

The findings come from the current source and existing project documentation.
No new visual comparison, performance profiling or physical iPhone test was run
for this review. Distinguish algorithm observations from visual hypotheses and
measured device performance.

### Current renderer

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

### Improvement opportunities

#### 1. Give phone cloud layers slightly different speeds

**Observed:** All three phone layers use the same duration, so they move together
like one picture rather than separate layers.

**Suggestion:** Give tiers modestly different speed multipliers and initial
offsets. Continue moving all tiers rightward and keep the existing user speed
control as the common multiplier. Do not silently introduce wind-driven direction
or pretend surface wind describes wind at every cloud altitude.

**Expected benefit:** More apparent depth while retaining three moving layers.
Exact multipliers should be selected through a visual comparison.

#### 2. Reduce recognizable repetition

**Observed:** Phone image tiles repeat in both directions. Edge-crossing shapes
are wrapped to prevent cut-offs, but the same cloud formations recur.

**Suggestion:** Try more varied tile composition and independent tier offsets
before increasing tile sizes. Larger or alternate tiles are possible later.

**Expected benefit:** A less patterned sky. Larger textures or extra variants
would need an iPhone memory and smoothness check; they are not automatically
better for performance.

#### 3. Make palette changes more gradual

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

#### 4. Smooth phone weather updates

**Observed:** Desktop patches have five-second opacity/shape transitions. Phone
tiles are cached snapshots replaced when inputs change; they do not automatically
inherit those SVG transitions.

**Suggestion:** Trial a short old/new tile crossfade on genuine weather changes.
Preserve immediate first appearance and immediate beach changes. Keep normal
motion speed independent of weather-transition duration.

**Expected benefit:** Less abrupt updates. Crossfading temporarily adds image
layers and texture memory, so measure before adopting it on iPhone. This is a
later step, not necessary for the first trial.

#### 5. Improve shapes and illumination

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

#### 6. Make coverage visually more convincing

**Observed:** Coverage controls patch count and growth, then Composite introduces
the low/mid decks between 60% and 90%. Overlap, shapes and cropping mean that
50% model coverage need not look halfway cloudy in the displayed view.

**Suggestion:** Compare fixed coverage examples and tune patch/deck transitions
so their visual progression is intuitive. Keep independent tier inputs; do not
force them to add up to total coverage or claim that painted pixels measure the
real sky's cloud fraction.

**Expected benefit:** Better agreement between the numerical reading and the
illustration without implying a satellite reconstruction.

### Recommended sequence — not implemented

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

### Validation for a future implementation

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

### Files and documents to read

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

- [Main-app live sky](../Praias_de_Portugal_Astronomical_Sky_View.md#live-sky-weather-renderer), including the dated presentation updates.
- [Dense-cloud comparison](#dense-cloud-comparison--reported-96-overcast-case) for the deck rationale.
- [Sky preview guide](../../labs/README.md#lab-entry-points) and [existing acceptance notes](#sky-preview-acceptance-record).
- [Weather service contract](../weather-service-contract.md).
- [Celestial popovers handoff](../Praias_de_Portugal_Astronomical_Sky_View.md#sun-and-moon).

Older documents contain historical ranges and pending-review notes. Current code
and newer dated notes take precedence. At this review baseline, animation speed
is 0–2 (default 0.2), panel opacity defaults to 45%, graph opacity is separate and
defaults to 85%, and the adaptive dark-ink cutoff is 5.0.

### Resume on the other computer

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
