# Sky preview checkpoints

## Current dashboard checks

- `node tests/celestial-details-check.js` checks the Sun and Moon calculation and formatting paths, including event dates, settings, and orbital endpoints.
- `python3 tests/sky-preview-check.py --dashboard-only` includes the dashboard fixture checks for pressure, cloud-source captions, and responsive controls. Run both commands from the repository root.

The [6 December change record](../docs/Changes_2026-12-06.md) distinguishes focused automated checks from remaining iPhone acceptance.

## Tide production proposal — planning only

The [detailed production plan](../docs/Tide_Production_Implementation_Plan.md) records accepted pilot timing performance, catalogue prerequisites, automatic station assignments, supported corrections and proposed precomputed delivery. The harmonic pilot is complete; no production mapping, generator workflow or replacement tide service is implemented. Next preparation checkpoint is catalogue review, not production integration.

Tide research is separate: [accuracy audit and measured checkpoint](../docs/Tide_Prediction_Accuracy.md) documents `tide-accuracy-audit.py`, an isolated comparison of the actual production tide calculation with official reference-port predictions. It does not change Dashboard data or add a tide provider.

[Harmonic dataset assessment](../docs/Tidal_Harmonic_Dataset_Assessment.md) documents the next pilot. `tides/ticon4-pilot-constants.json` contains four attributed gauge-record subsets for research only; nothing in the application loads this file. No harmonic engine or production mapping is implemented.

The isolated harmonic pilot has since been executed: [results and replay instructions](../docs/Tidal_Harmonic_Pilot_Results.md). `tides/harmonic-pilot.py` uses a temporary scientific Python environment and cached IH references; it is not loaded by the application. Production mapping and a replacement tide service remain unimplemented.

## Main-app development — 12 November 2026

The user authorized integrating this branch into local **main**. Open `index.html`
(the normal root URL) and check **Live sky** on Dashboard. Settings provides
animation, speed, opacity and cloud style. All four Lisbon clock/sunrise/sunset
fixes are retained. The sky is a saved opt-in choice; unchecking restores the
original appearance. Implementation: `a1f9dbd`. See [main integration](../docs/main-live-sky.md).

Earlier lab-only/global-approval boundaries below are historical and are superseded
by this explicit authorization for main-app development. No push/deployment is
implied. Formal live-provider and physical-device acceptance remain unclaimed.
The two preview pages remain comparisons; their loader removes main-app sky
controls/controller before installing its own adapter, preventing duplicate skies.

The accepted interim fixture sky now also has an opt-in live-data preview.
Checkpoints 6A–6F provide the shared data, refresh and clock foundations plus
preview integration. The normal app background and opaque cards are unchanged.

## Current handoff

Updated 8 November 2026. This is the authoritative guide for the sky experiment.
6F is complete; see [the live preview guide](../docs/sky-live-preview.md) for files,
request ownership, checks, limits and rollback. The renderer is shared under src/,
but only the two preview entries load it. Global activation remains deferred.
A new **Cloud rendering** control in both previews compares **Revised composite**
(default) with **Previous patches**. The revised candidate closes up dense low/mid
cloud while preserving independent coverage/motion and the sparse/high-cloud cases.
In the fixture preview, choose **Reported showers · 96/77/90/23** to see the user's
reference at a calculated 4.2° sun angle. Uncheck Animate sky for a still comparison.
See [the comparison checkpoint](../docs/cloud-composite-comparison.md). This visual
candidate is awaiting user review; the previous Mac acceptance applies to the
baseline, not this new treatment. The normal app remains unchanged.

12 November visual follow-up: clouds now have individual drift speeds, phases
and distances inside each tier; sheet openings also drift independently. Revised
mode varies each cloud's outline, width, depth and translucency within its type,
including coverage below the dense-sheet threshold. Previous patches retains the
older outlines. Reset reloads preview-injected renderer/styles with fresh URLs
so cached preview assets do not hide changes. This candidate has **not** been run
through lab/browser tests, at the user's request; visual review is pending.

12 November follow-up: cloud drift is four times faster in previews (high/mid/low
80/60/40 seconds per pass). Expand Sky inputs for **Animation** (running, paused,
system Reduce Motion, or no cloud data) and **Rendering** (including when coverage
is too low for dense sheets; revised individual shapes still differ). These lines update when the
controls change. This small follow-up received a diff/whitespace check only;
visual testing is left to the user as requested. Normal app appearance is unchanged.

Both previews now include a **Sky inputs** disclosure below the weather-status
row. Its summary shows low/mid/high cover; expand it for total cover, weather code
and effect, actual solar elevation, selected palette, source and freshness/age.
Values come from the renderer's normalized inputs, so invalid coverage is shown
as unknown and finite values reflect clamping. Cloud tiers overlap; percentages
are not added. Wind does not drive the decorative drift.

Checkpoint 5's local technical review is recorded in [ACCEPTANCE.md](ACCEPTANCE.md).
The user accepted the interim Mac appearance on 8 November 2026 at 30% panel
opacity, including the requested short motion review. Physical iPhone/Safari is deferred because
the user has only a Mac browser available. The user authorized the isolated live preview through
6F; agent-run live-provider verification and global activation remain later approvals.

The remaining sequence is in [the live integration plan](../docs/sky-live-integration-plan.md).
6F is complete. Continue with 6G only after approval. All automated checks used
mocked provider responses; no live weather calls have been used for verification.
After the user confirmed the normal app worked, a pre-existing temperature-graphic
bug was corrected: its low/high labels now follow Celsius/Fahrenheit preferences.
This small display follow-up is separate from 6B; refresh behavior is unchanged.

- Development branch after integration: `main`; retained checkpoint branch: `preview/sky-background`.
- Checkpoint 4 foundation commit: `8aa12bd`; irregular snow follow-up: `ee8be74`.
  Retain the subsequent acceptance-review star-visibility correction and checks
  at the current branch HEAD when resuming.
- Normal application baseline: `476d190922870a39bc76cc91c68e9c9ba0bc20a7`.
- Normal app: `index.html`; fixtures: `labs/sky-preview.html`; live preview: `labs/sky-live-preview.html`.
- Live preview integration is opt-in only. No global activation, live-provider verification, deployment or push was performed.
- All implementation commits are local save points. No manual commit is needed
  before resuming from the documented checkpoint.

The original read-only investigation covered repository rules, layout, navigation,
weather service/formatter, data manager, `background.js`, and celestial services.
The reference implementation and handoff were read from
`/Users/williamcharash/Documents/GitHub/ipma-radar/docs/sky-header-architecture.md`,
with its `skyTheme.js`, SVG markup, CSS and browser checks. **ipma-radar was not
modified.** Its softer artwork remains an interim baseline, not an accepted final
realism design. The user's selected-beach requirement supersedes the reference's
startup-GPS location policy.

## Saved checkpoints

| Checkpoint | Commit | Completed work |
| --- | --- | --- |
| 1 — fixture shell | `52ad242` | Actual app markup and scripts in an isolated frame; five initial fixtures; navigation, beach selection, settings and storage isolation. |
| 2 — static sky | `9eec0ce` | Full-screen sky, host solar calculation, independent cloud tiers, 17 fixtures, original-background comparison and provider/licence credits. Also handles Live Server's injected reload script. |
| 2 follow-up — transparency | `b77d714` | Adjustable 0–100% panel backgrounds, default 30%; text and graphics remain fully visible. |
| 3 — motion | `d556b3d` | Independent drift, five-second coverage updates, immediate initial/beach display, pause/resume and reduced motion. |
| 3 follow-up — placement | `6eef2aa` | Removed the repeated three-row vertical layout that made every cloud type look like three horizontal bands; retained artwork, coverage and motion. |
| 4 — precipitation and freshness | `8aa12bd` | Rain/snow intensity, explicit status and expiry, missing/offline data, refresh success/failure, timeout and late-response protection; 36 weather fixtures and 13 data scenarios. |
| 6A — weather service contract | `fd6722a` | Requested identity, valid/fetch instants, safe response/query normalization and optional cancellation; shared pure helpers and deterministic compatibility checks. |
| 6B — request ownership | `b7806a7` | Identity-keyed memory, duplicate joining, supersession/generation guards, timeout and retry isolation; display reads bound results. |
| 6C — safe display | `bac0b4f` | Independent weather/marine publication, unavailable readings and settings without refetch. |
| 6D — refresh/lifecycle | `55f3577` | One weather scheduler, cadence/retries, freshness notifications and hidden/history resume handling. |
| 6E — shared location/clock | `1d52a93` | Selected-beach/Lisbon clock boundary, immutable model times and cross-zone celestial/date checks. |
| 6F — opt-in live sky preview | `cfa1be8` | Shared accepted artwork and actual app environment subscription; temporary-preference live entry, no global activation. |
| 6F follow-up — appearance inputs | `0ba97d1` | Collapsible readout of normalized cloud coverage, condition/effect, solar elevation/palette and freshness in both previews. |
| Dense-cloud visual candidate | `0be01fb` | Revised composite plus previous-patches selector; reported 96/77/90/23 fixture at 4.2°, awaiting visual review. |

Checkpoint 0 preserved the baseline before implementation by recording its commit
and creating the preview branch. Through Mac visual acceptance, normal app files
were unchanged. In 6A, only its weather service and pure-helper script loading
changed; the default background and cards remain unchanged. 6B adds weather caching and
request ownership. 6C adds independent safe display; 6D now adds managed weather refresh/lifecycle.

To inspect history without changing files:

```sh
git status --short --branch
git log --oneline -8
git show --stat 8aa12bd
git diff 476d190 ff92eb3 -- index.html src data manifest.json
git diff 0976be3 HEAD -- index.html src
```

The first diff confirms the isolated visual checkpoints changed no production
files. The second shows the shared data/display/clock/publication changes and sky assets;
the default body background and card stylesheet remain unchanged.

## File responsibilities and current data flow

| File | Responsibility |
| --- | --- |
| `labs/sky-preview.html` | Full-screen shell, weather/scenario selectors, age advance, reset, Show sky, Animate sky and opacity controls. |
| `labs/sky-preview.js` | Coordinates fixture toolbar and frame loading through the shared preview loader. |
| `labs/preview-frame.js` | Loads actual app markup for both entries, inserts explicit preview assets, removes embedded Live Server reload client, and replaces old preview frames. |
| `labs/sky-live-preview.html`, `labs/sky-live-preview.js` | Live-data preview shell with comparison, motion and opacity controls; no fixture selectors. |
| `labs/sky-live-preview-adapter.js` | Temporary preferences and subscription to application-published environment; no service or clock replacement and no weather scheduling. |
| `docs/cloud-composite-comparison.md` | Dense-cloud visual candidate, reported fixture, baseline comparison and review boundary. |
| `docs/sky-live-preview.md` | Completed 6F implementation, run instructions, test evidence and deferred 6G boundary. |
| `labs/sky-preview.css` | Styles only the outer toolbar and frame. |
| `labs/sky-fixtures.js` | Synthetic weather/marine results, metadata envelopes, 37 weather fixtures (including the reported overcast case) and 13 data scenarios. |
| `labs/sky-weather-state.js` | Lab request simulation; delegates pure condition/freshness rules to the shared production helper. No provider calls. |
| `src/js/weatherTime.js`, `src/js/weatherState.js` | Pure timestamp conversion and shared condition/freshness rules; no requests, DOM or timers. |
| `src/js/weatherRequests.js` | Data-manager-owned weather cache, cancellation, generation, timeout and per-location retry; no DOM or refresh loop. |
| `src/js/environmentContext.js` | Shared selected-beach/Lisbon clock boundary and timezone-independent civil arithmetic for celestial consumers. |
| `docs/environment-context.md` | Completed 6E interface, DST/timezone checks, compatibility limits and resume boundary. |
| `src/js/weatherScheduler.js` | Data-manager-owned single weather wake-up, cadence, freshness boundaries and lifecycle reconciliation. |
| `docs/weather-refresh-lifecycle.md` | Completed 6D timing, wiring, deterministic tests and stop boundary. |
| `docs/weather-display.md` | Completed 6C behavior, regression evidence, limits and rollback boundary. |
| `docs/weather-request-ownership.md` | Implemented 6B request behavior and compatibility, updated for completed 6C/6D consumers. |
| `docs/weather-service-contract.md` | Implemented 6A service interface, metadata, compatibility checks and remaining limits. |
| `labs/sky-preview-adapter.js` | Replaces services and storage inside the frame, freezes its clock, coordinates fixture state, updates sky/status/cards and owns simulated requests and cleanup. |
| `src/js/skyBackground.js` | Instance-scoped SVG sky, palette selection, independent patch coverage, solar-service reuse, update/visibility/motion methods and cleanup. |
| `src/css/sky-background.css` | Shared decorative artwork, drift/transitions, precipitation and reduced motion; no panel opacity changes. |
| `labs/sky-inputs.js` | Shared preview-only, collapsible readout of actual renderer inputs; no requests or timers. |
| `labs/sky-background.css` | Preview-only panel transparency, contrast support and status styles. |
| `tests/sky-preview-check.py`, `tests/sky_live_preview_check.py` | Isolated Chrome verification of normal app and both previews, using mocked providers, temporary profiles and optional screenshots. |
| `labs/ACCEPTANCE.md` | Checkpoint 5 evidence, interim Mac acceptance, inherited layout findings and deferred device review. |
| `docs/sky-live-integration-plan.md` | Fresh source audit and proposed 6A–6G implementation checkpoints, estimates, checks and stop points. |
| `docs/file-map.md` | Repository navigation entry pointing to this guide. |

The app still starts through its real controller and data manager. The frame's
substituted weather service builds a snapshot with requested beach ID/coordinates,
condition-time and fetched-at milliseconds. The lab state controller validates
that snapshot before publishing weather to the sky and cards. Unavailable states
pass null weather to the production unavailable-state renderer, which clears
obsolete readings and markers while preserving selected-beach solar context. Marine/tide cards remain separate synthetic
fixtures. Only local JSON and app assets are fetched; no live weather or GPS is used.

The sky is mounted outside the three view containers, so navigation does not
remount it. Coverage updates reuse existing SVG patch nodes. CSS moves a separate
wrapper per tier, keeping movement independent from patch growth. All DOM queries
for sky artwork are scoped to the instance; SVG definition IDs are prefixed.

The original 17 weather fixtures are Clear day, Mixed clouds, Rain, Snow, Clear
night, Near-overcast, Dusk, Cloud data missing, and Low/Mid/High at 20/60/95% each.
There are now 19 additional fixtures: precipitation/fog/unknown-code cases, rain
with missing temperature, and invalid cloud values (negative, string and over-100).
Clear day also covers 0%. Missing cloud values stay unknown; finite percentages
are clamped independently to 0–100. All beaches share the selected synthetic
scenario; choosing a beach changes its geographic/solar context, not the fixture's
invented weather measurements.

## Open the live preview

Right-click **`labs/sky-live-preview.html`** in VS Code and choose **Open with Live
Server**. This entry uses real weather services when opened normally. It seeds
saved app choices into temporary frame-local preferences; changes stay in the
preview. With no saved beach, choose one in Beaches. Open `index.html` to return
to the unchanged normal background. See [the live guide](../docs/sky-live-preview.md).
Agent-run provider verification remains deferred to 6G.

The instructions below apply to the original fixed-fixture preview, which is
still available for repeatable appearance and failure-scenario comparisons.

## Open the preview

In VS Code, right-click `labs/sky-preview.html` and select **Open with Live Server**.
Keep PraiasPortugal open as the workspace folder. Refresh the preview after changes.
The status-bar **Go Live** button follows the active editor. If `README.md` is
active, Live Server opens the workspace root (the ordinary app), not this preview.
Activate the desired HTML tab first, or right-click its file in Explorer and use
**Open with Live Server**. The browser path should end in `/labs/sky-preview.html`
for fixtures or `/labs/sky-live-preview.html` for real weather.
The outer lab handles Live Server reloads; its injected reload client is removed
from the embedded app to avoid an invalid WebSocket URL inside the frame.

Alternatively, from the repository root:

```sh
python3 -m http.server 8766 --bind 127.0.0.1
```

Open <http://127.0.0.1:8766/labs/sky-preview.html>.
The normal application remains at <http://127.0.0.1:8766/index.html>.
Stop the server with Control-C.

The lab fetches the current `index.html`, adds a base URL and preview adapters,
then loads it into a full-height frame. It uses the existing markup, CSS,
controller, navigation, data manager, celestial calculations and formatters.
There is no copied dashboard or production preview flag.

## Checkpoint 4 review

1. Confirm the toolbar says **Checkpoint 4**. Set weather to Rain and data scenario
   to Fresh. Rain streaks should appear; Snow should show slower round dots instead.
   Rain and snow must never show together.
2. Compare light/heavy rain, drizzle, freezing rain, snow grains/showers and
   thunderstorms. Fog and unknown codes must not create precipitation. Thunderstorm
   with hail has an explicit label and rain artwork; no lightning/hailstones are simulated.
3. Choose Stale (20 min): retain matching weather with a visible stale label.
   Choose Expired (60 min): clouds/precipitation disappear immediately, weather
   values become placeholders, and the solar palette remains.
4. Test Offline startup, Missing condition time, Future condition time, Wrong
   location and New fetch, old model time. These must not manufacture fresh
   weather or clear-night stars. Missing temperature alone must not suppress rain/clouds.
5. Stale → refresh succeeds retains stale weather while a simulated response takes
   1.2 seconds, then becomes fresh. Stale → refresh fails retains stale weather
   and reports failure. Delayed first weather starts unavailable and shows its
   first valid clouds immediately when the response arrives.
6. Refresh times out (10 sec) retains a matching stale snapshot and reports timeout
   after ten real seconds. Switching weather, scenario or beach supersedes it.
7. Late response from another beach deliberately starts a transport that ignores
   cancellation. Its 1.2-second response must not overwrite the selected beach.
8. With Fresh selected, press **Age +15 min** once: weather becomes stale. Four
   presses from age zero reach 60 minutes and remove effects. This advances the
   injected weather-evaluation clock only; solar/fixture time stays fixed. Selecting
   a fixture or data scenario resets the age offset.
9. Reset retains the chosen weather, data scenario, motion and opacity controls,
   but resets app settings/beach/favorites. Test resetting during a delayed or
   timed-out request: old timers and callbacks must not update the new frame.

The visible weather-status row persists across Dashboard, Beaches and Settings.
Freshness uses the older of condition and fetch age: fresh below 15 minutes,
stale from 15 to under 60 minutes, expired at 60 minutes. Matching requested
coordinates are checked independently of any provider grid coordinates. The
reference's one-minute future-clock tolerance is retained; larger future times
are invalid. Newer requests cannot replace accepted weather with an older model time.

The lab simulation clock and scenario ages remain controlled by fixtures. The
embedded actual app now includes the 6D scheduler; explicit scenario/fixture
replacement clears its weather history and scheduled selection. The timeout is real, while boundary/race tests use injected
scheduling to avoid waiting ten seconds. This establishes a reusable contract,
with production scheduling separately verified in 6D; no new persistent cache was added.

### Cloud and layout checks retained from checkpoint 3

1. Confirm the toolbar says **Checkpoint 4**, with **Show sky** and **Animate sky** checked.
2. Start with Mixed clouds. Check the combined cloud composition behind Dashboard,
   Beaches and Settings. Panels now default to 30% opacity so the sky is visible
   through them. **Panel opacity** ranges from 0% (fully transparent) to 100%
   (opaque). Text and graphics stay fully visible, with shadows for contrast.
3. Uncheck **Show sky** to compare with the original app background using
   the same beach, weather and settings. The comparison does not reset the app
   or request weather. Recheck it to restore the sky.
   The original-background comparison also restores the original opaque panels.
   Reset preserves the toolbar's opacity setting; reopening the lab defaults to 30%.
4. Compare Clear day, the individual Low/Mid/High 20/60/95% fixtures, Near-overcast,
   Dusk and Clear night. Zero coverage is represented by Clear day. Cloud data
   missing must show neither clouds nor stars, even at night.
5. Change beach, navigate between views and scroll Settings. The background must
   stay fixed to the viewport and continue to represent the selected beach.
6. Review desktop and narrow mobile sizes. Check text readability, cloud edges,
   overlap and repetition. Visual acceptance remains yours; passing technical
   checks does not establish natural-looking clouds.
7. Select Mixed clouds and watch for 20–30 seconds. High and mid layers initially
   move right at different speeds; low initially moves left. Movement is deliberately
   slow and decorative, with independent phases and smooth reversals at the limits.
8. Switch Low clouds 20% to Low clouds 95%. Additional patches should appear
   gently over five seconds; existing patches and drift should stay stable.
9. Uncheck **Animate sky** to pause drift at its current position and apply fixture
   changes immediately. Recheck it to resume. Reset retains this toolbar choice.
   The operating system's reduced-motion setting always disables drift and transitions,
   even if the checkbox is checked. Stars remain static.
10. Reset the preview with clouds selected: the first cloud state should appear
    immediately. Selecting another beach also commits its sky immediately so the
    previous beach's conditions do not linger during a transition.

The renderer reuses the reference's soft artwork, tier opacity, 24-patch growth,
independent activation seeds, shared illumination and 8/7/5 blur. Patches use
stable, tier-specific vertical positions across a 900-unit scene, rather than
three repeated rows. The earlier row layout made each type look like three
horizontal bands; the follow-up changes placement only. The SVGs crop to fill
the viewport while keeping shape proportions. This adapts the full-screen canvas; it does
not stretch the original shallow banner vertically. On narrow screens, cropping
means some patches fall outside the visible region. Percentages remain patch
budgets rather than literal fractions of cloudy pixels.

Solar elevation uses the host's `calculateSolarPosition()` and the fixture's
selected beach and civil time. The sky is a separate, decorative background;
the existing detailed Conditions graphic is unchanged. Stars are static and
illustrative. No additional moon artwork is introduced. Open-Meteo and licence
links are visible in the footer, explicitly labelled as future live-data credits;
the displayed data are synthetic fixtures.

Rain/Snow use mutually exclusive CSS patterns, WMO intensity classes and the
reference's subdued palette. Both Animate sky and reduced motion cover
precipitation. Subsequent cloud coverage updates use
five-second opacity/scale transitions; initial display and beach changes are
immediate. Palette selection still uses the reference's solar thresholds.
Independent High/Mid/Low drift uses 320/240/160-second traversals with negative
phases of -117/-83/-41 seconds. Linear alternate animation reverses at the limits.
Drift runs on a separate SVG group from patch growth, preserving stable patch
nodes and ongoing movement during weather updates. The renderer adds no JavaScript
timers or requests. Removing the frame also removes its CSS animations.

Snow visual follow-up: the small repeating dot grid was too geometric,
particularly at heavy intensity. Snow now uses three larger, independently
seeded SVG background fields with irregular positions, varied flake sizes and
opacity, different fall speeds and gentle lateral sway. Light/moderate/heavy
select progressively denser, stable subsets of each field. The patterns are
created once, with no per-flake timers or JavaScript animation loop. Vertical
movement loops over each field's full tile height without a visible reset.
Pause/resume and reduced motion apply to all three fields. This remains
illustrative snow; the user accepted its interim Mac appearance on 8 November 2026.

## Earlier checkpoint 1

Saved as commit `52ad242`: fixture shell with the original background only.
Its original checks remain useful:

1. Confirm the initial Dashboard shows Santa Rita Norte with the Mixed clouds
   fixture.
2. Open Beaches and select Santa Rita Sul or another beach. Return to Dashboard
   and check the selected name. Fixture weather uses that beach's coordinates.
3. Open Settings and change units, language or text size. Navigate between all
   three views. Existing cards and controls should behave as in the app.
4. Switch the lab's weather selector through Clear day, Mixed clouds, Rain,
   Snow and Clear night. Confirm the Dashboard conditions change. All beaches
   intentionally share the same synthetic weather scenario.
5. Press Reset preview. It retains the chosen weather fixture but resets the
   beach, settings and favorites to the lab defaults.
6. Open the normal app. Its saved settings, favorites and beach must be unchanged.

The fixed civil date is 7 November 2026, usually at 12:00, at 22:00 for night and
missing-cloud fixtures, and at 17:45 for dusk.
The frame freezes its own clock to that Lisbon civil time using a matching
UTC winter instant, independent of the reviewer's browser timezone. The parent page and normal app clock are
unchanged. This does not validate cross-timezone live-data handling.

Weather and marine services are replaced **only inside the preview frame** with
normalized fixture results. Beach and area JSON still load from the repository.
External fetches are blocked. No GPS or live weather requests are introduced.
Marine and tide values are synthetic supporting data, not forecasts.

Preview storage is temporary, per frame, and separate from browser storage,
even when the normal app and lab share a server port. Reset/reload discards it.
Removing the frame releases its listeners and timers.

## Verification

On macOS with Google Chrome installed:

```sh
python3 tests/sky-preview-check.py
```

The dependency-free check uses a temporary Chrome profile and a local server.
It exercises real navigation and beach-selection controls, all 37 weather fixtures and the data scenarios,
independent cloud tiers, immediate startup, drift direction/timing, five-second
transition interpolation, stable patch nodes, pause/resume, reduced motion, comparison without state
changes, 0/30/100% panel backgrounds without fading their content, filter bounds,
attribution, unit conversion, desktop/mobile widths,
largest text size, reset and isolation from normal app preferences. It also checks
ordinary app startup/navigation and simulates the Live Server injection markers
to verify that its reload client stays out of the embedded app.
Set `CHROME_BIN` to use another Chrome executable.

For temporary review screenshots:

```sh
python3 tests/sky-preview-check.py --screenshot /private/tmp/praias-sky-review.png
```

This also writes desktop/mobile Dashboard and Settings variants next to the
named PNG. Those screenshots are temporary artifacts, not committed project files.

These checks do not validate live provider responses or physical iPhone/Safari.
The normal app now has 6B request ownership and fresh-memory reuse. Its 6A service
contract, request owner and 6D scheduler are tested with deterministic responses.
Live provider verification remains a later checkpoint.

For the fixed-scene acceptance gallery and all-view/text-size measurements:

```sh
python3 tests/sky-preview-check.py --review-dir /private/tmp/praias-sky-review-2026-11-08
```

This writes 22 stills, a local HTML gallery and JSON measurements for 48 layout
combinations, with matching normal-app baseline measurements. See
[ACCEPTANCE.md](ACCEPTANCE.md) for findings and limits. The checks use Chrome
desktop viewport emulation; they do not establish physical mobile acceptance.

Checkpoint 1 was verified in isolated Chrome on 7 November 2026. All checks
passed. A mobile screenshot was also inspected. The unchanged app has a small
navigation overflow at 390px: content width is 394px at normal text and 421px at
extra-large text. The preview matches those existing widths; it does not add
horizontal overflow. This layout limitation is recorded for later review.

Checkpoint 2 also passed the expanded Chrome checks on 7 November 2026.
Desktop and mobile screenshots of Dashboard and Settings were inspected.
Physical iPhone/Safari rendering and visual acceptance remain open.

Checkpoint 3 passed the expanded Chrome motion and regression checks on
7 November 2026. Physical iPhone/Safari sustained animation performance and
visual motion acceptance remain open.

The transparency and placement follow-ups also passed the existing regression
checks. Desktop/mobile stills were inspected after the placement change. The
motion tests sample animation progress deterministically; they do not constitute
a sustained physical-device performance test.

## Known limitations and unfinished behavior

- Precipitation is decorative code-based artwork, not measured rain/snow rates,
  accumulation or a volumetric simulation. Visual acceptance remains open.
- Age advancement and request scenarios are controlled lab inputs. Offline readiness is not implemented; 6B provides memory caching and 6D provides
  production weather scheduling.
- The live host already returns total/low/mid/high cloud values and numeric
  weather codes. Formatters handle units/translations; the sky must continue to
  consume numeric values instead of parsing their display strings.
- The host data manager now has location-keyed memory, joined requests, cancellation,
  timeout and per-location retries (6B). 6C independently displays weather/marine results and clears unavailable readings. 6D now supplies automatic freshness notifications and weather scheduling.
- Host weather times are civil strings. Unambiguous condition/fetch instants,
  Lisbon DST handling and use from browsers outside Portugal still need live
  integration verification. Do not change the host's existing time format
  without considering its celestial and tide consumers.
- The baseline uses an active patch budget; the revised mode adds dense low/mid
  sheets. Neither promises a measured screen fraction. Cropping,
  overlap, repetition and procedural appearance remain visual limitations.
  Independent atmospheric tiers must not be summed or normalized.
- Movement is decorative, not derived from winds aloft. No pressure-level wind
  requests, viewing-bearing model or new astronomy implementation was added.
- Solar palette thresholds still switch discretely; five-second smoothing
  applies to cloud growth/opacity, not continuous sky-colour interpolation.
- Physical iPhone/Safari, sustained performance, full accessibility acceptance
  and final visual acceptance remain open. Existing mobile navigation overflow
  is measured above and has not been repaired as part of the sky experiment.
- Panel transparency is an evaluation control in the lab, not an approved global
  readability design. Keep the original app available for comparison.

## Remaining steps and stop points

Estimates cover implementation and local verification. They exclude time for
user review, visual redesign and physical-device investigation. Work remains
incremental; finish checks and save a working local commit before stopping at
each checkpoint. A failure must be resolved or its increment reverted before
calling the checkpoint complete.

| Next step | Estimate | Scope and completion criteria |
| --- | --- | --- |
| 5 — preview acceptance | Local technical review complete; interim Mac appearance accepted | See ACCEPTANCE.md for scope. Physical iPhone/Safari deferred. No global activation. |
| 6A — service contract | Complete: `fd6722a` | Metadata, safe normalization and signal support verified with fixed responses; no sky connection or refresh changes. |
| 6B — request ownership | Complete: `b7806a7` | Cached/joined location-bound weather, timeout, cancellation and retries verified. |
| 6C — safe display | Complete | Independent weather/marine display, missing-value cleanup and settings without refetch; see docs/weather-display.md. |
| 6D — refresh/lifecycle | Complete | One managed weather wake-up, retries, freshness boundaries and visibility/history resume; see docs/weather-refresh-lifecycle.md. |
| 6E — shared location/clock | Complete | Selected-beach solar context, exact Lisbon clock, immutable model times, midnight/DST and cross-zone path checks; see docs/environment-context.md. |
| 6F — opt-in live sky preview | Complete | Shared accepted renderer, actual manager/clock subscription and temporary-preference live entry; see docs/sky-live-preview.md. |
| 6G — live Mac verification | Next: 30–60 min | See docs/sky-live-integration-plan.md. Continue one approved checkpoint at a time; default background remains unchanged. |
| Later — global activation | Estimate after integration review | Explicit visual/device acceptance and approval before changing the normal app's background. Preserve a reversible fallback. |

### Checkpoint 4 completed verification

On 8 November 2026, expanded isolated Chrome checks passed for:

- All 36 weather fixtures; independent/clamped coverage; missing temperature;
  exclusive rain/snow; code mapping and light/moderate/heavy classes.
- Exact 15/60-minute boundaries; invalid, missing and future times; location
  mismatches; old condition and old fetch ages; refusal of older model responses.
- First usable appearance, five-second later updates, stable drift, all-view
  persistence, opacity controls, pause/resume and reduced motion.
- Successful/failed delayed refresh, unavailable placeholders, age advance,
  immediate removal of expired effects and preserved solar colours.
- A 10,000ms timeout, cancellation, superseded and wrong-location responses,
  transports ignoring cancellation, and no writes after controller destruction.
- Repeated frame reset during delayed requests and timeouts, with owned timers
  cleared; real app preferences and ordinary startup/navigation preserved.

Rain, snow and offline mobile stills, plus desktop rain/layout views, were
inspected. This does not replace user visual acceptance or physical iPhone/Safari
performance checks. The known mobile navigation widths remain unchanged.

### Checkpoint 5 review

Review the combined sky first, including single tiers and mixed/near-overcast,
then short motion sequences with the same fixed data and viewport. Check that
all three views, text sizes, controls, credits, scrolling and low/high panel
opacities remain usable. Check expanded SVG blur bounds and the removal of the
earlier three-row appearance at desktop/mobile sizes. Record user visual feedback
separately from technical test results. Physical iPhone/Safari rendering and
sustained animation should be checked before calling the feature ready.

The 8 November local review measured all 48 layout combinations, generated the
fixed-scene gallery and corrected a rendered SVG star-visibility bug. All final
checks passed. The user subsequently accepted the interim Mac appearance at
30% opacity with a short motion review. The inherited
navigation overflow and low-opacity readability questions remain visible in
[ACCEPTANCE.md](ACCEPTANCE.md).

### Later live integration boundaries

Use the selected beach as the location; do not acquire GPS for the sky. Reuse
`weatherService.js` snapshots and `dataManager.js` refresh ownership, with explicit
beach identity, reliable time metadata, timeout/cancellation and late-response
protection. Keep weather scheduling outside the renderer and share the geographic
and temporal context with the existing celestial service. Preserve independent
cover, immediate initial display, gentle later updates, precipitation, expiry,
reduced motion, provider attribution and readable controls. The normal
`background.js` replacement and any new default panel appearance belong only
to that later approved integration.

## Copy-paste resume prompt

For an approved implementation session, use the exact **checkpoint 6G only**
prompt in [the live integration plan](../docs/sky-live-integration-plan.md).
The next checkpoint is 6G. Preserve the completed 6A contract, 6B request owner,
6C safe display, 6D scheduler, 6E clock boundary and 6F isolated live integration, plus accepted fixture appearance; do not repeat those steps or activate the sky globally.

## Durable stop / resume

- Development branch after integration: `main`; retained checkpoint branch: `preview/sky-background`.
- Original app baseline: `476d190922870a39bc76cc91c68e9c9ba0bc20a7`.
- Current stop: checkpoint 6F complete (`cfa1be8`), inputs-readout follow-up `0ba97d1`, dense-cloud candidate `0be01fb`; see docs/sky-live-preview.md; interim Mac appearance
  remains accepted. Live preview is opt-in; the normal app sky is not activated.
- Checkpoint 2's original opaque-panel version is saved as `9eec0ce`. The follow-up
  adds adjustable panel transparency for sky evaluation (`b77d714`), preserved here.
- Live integration planning is complete in `docs/sky-live-integration-plan.md`.
  Next action, after approval: checkpoint 6G only (30–60 minutes). Physical
  iPhone/Safari stays deferred. No later checkpoint or global activation is
  authorized by completing 6F.
- Agent-run live-provider verification and global activation require later approval.

To run the normal app, simply use `index.html`. To remove this experiment,
remove `labs/` and `tests/sky-preview-check.py`, and its file-map entry.
This removes the preview entries, not the shared renderer/assets or accepted
6A–6F shared data/display/clock/publication foundations.
Those shared production modules do not depend on the lab.
