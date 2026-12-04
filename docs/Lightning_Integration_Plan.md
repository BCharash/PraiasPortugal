# Lightning integration — Praias de Portugal and Atmora


## Start here — Windows conversation handoff (4 December 2026)

### Current request and authorization boundary
The user is moving from a MacBook to a Windows desktop and requested this document update so a new Codex conversation can resume with the right context. The latest lightning work was **review and staged planning only**. No lightning service, diagnostic lab, Settings controls, production tile, Atmora import or overlay has been implemented or tested. This document records intended work; its imperative wording is not authorization to execute all stages automatically. Follow the user's next request before starting implementation.

The original phrase “remove and comment” was interpreted as “review and comment.” The file was retained. Later discussion superseded the original fixed-radius design.

### Latest user requirements — supersede the original brief
- Show a lightning tile when there is detected lightning within a radius selected in **Settings**.
- Center the radius on the **selected beach**, including events offshore.
- Place the tile **immediately above the sky panel** (the sun/moon graphic), not below it among the Air/Sea cards.
- In a later, separately reviewable stage, import **Atmora** into Praias de Portugal and show lightning as a radar-map overlay.
- Prepare the data architecture so the tile and future overlay can reuse acquisition and processing rather than polling independently.
- A fixed 20 km radius is **no longer** a requirement. It is only a suggested default for the selectable radius.

### Proposed choices — not yet approved settings/specifications
- Radius choices: **10, 20, 30, 50 and 100 km**, default **20 km**.
- A Lightning enabled/disabled Settings control; its default has not been agreed.
- Qualifying event window: **preceding 30 minutes**. “Any lightning” needs a defined time window; do not silently treat this suggestion as a user decision.
- Compact tile summary: **Lightning · count · within X km**. Expand on touch/click for nearest event, latest event and source freshness, following the dashboard's existing disclosure pattern.
- A 60-minute histogram is optional expanded detail, not required for the first useful tile. Its window differs from the proposed 30-minute count and must be labelled separately.
- When observations are fresh and complete and no events qualify, hide the tile. Surface unavailable/unsupported coverage in refresh Details; never equate a failed check with zero. If an already visible tile's retained observations become stale, mark them explicitly until they expire. Keep uncertain/partial counts labelled.
- No active tile is a summary of available observations, **not an all-clear indication**.

### Repository and application checkpoint

**Follow-up after the initial handoff:** see [all dashboard changes on 4 December](Changes_2026-12-04.md). The current local follow-up build is **2026-12-04.34**, including the selected Swell/Wind waves visibility fix, smaller circled wind/wave arrowheads without shafts, restored wave degrees, 16-point compass checks, rendered-row regression tests and the unboxed refresh area with stationary Details and smaller report text. Build 34 also retains completed moonset/sunset labels until the next corresponding rise, independently of animation paths. HEAD at the start of that follow-up was `5f99837` (the committed Windows handoff); the fix and daily record have not been committed by Codex. The original build-29 checkpoint below remains historical context, not a reason to downgrade the Windows checkout. Lightning remains planning-only.

Verified locally at the initial handoff (before the build-30 follow-up):
- Repository: `PraiasPortugal`; branch: `main`.
- HEAD before this documentation edit: **`ccc896d` — `refinements to dashboard`**. Earlier commits include `ea7d0d0` (expandable panes/adaptive columns/text sizing/PWA status area) and `7312457` (dashboard/cloud-sun/forecast controls).
- Displayed build: **2026-12-04.29** in `index.html`. Do not increment it for this documentation-only handoff.
- Working tree was clean before editing this file. The latest dashboard work is committed locally. Whether those commits are pushed or deployed was **not checked**; verify on Windows rather than assuming.
- Mac checkout: `/Users/williamcharash/Documents/GitHub/PraiasPortugal`. The separate Atmora source was located at `/Users/williamcharash/Documents/GitHub/ipma-radar`. Locate the actual Windows checkouts; do not reuse Mac absolute paths. Atmora is a display name; do not rename repositories or URLs as part of this work.

Recent dashboard behavior to preserve:
- Continuous 15–24 px body-size slider with integer px display, stable desktop positioning, lightweight preview while dragging and persistence/redraw when dragging finishes.
- Air/Sea card columns adapt to section width and text size. Cards in a given grid row stretch to the height of the tallest card, including expanded states.
- Cloud Cover, AQI, Surf and Tide use touch/click disclosures. Selected extra readings are controlled in Settings; panes with no available selected extras do not expand.
- Visible Tide label. Refresh time and Details use white text on a solid dark background with no text shadows. The user is a **protanope**: preserve strong contrast and readable labels, not red/green-only cues.
- Cloud layers and sun information occupy separate columns within the expanded cloud pane where space permits. Sunshine is displayed only once: in the summary when it fits, otherwise in expanded details. UV includes current index, risk level, daily peak and clear-sky peak, using the same values as the top gauge.
- Existing IPMA warning banner appears only for warnings and opens full details. Lightning observations must remain distinct from official warnings.
- The Home Screen PWA had a top-edge fade absent in Safari. Build 27 changed to an opaque `black` status-bar style and removed `viewport-fit=cover`. Actual removal of the fade has **not** been confirmed on the iPhone. Do not report it fixed or mix speculative PWA experiments into lightning work.

Validation already performed during this Mac conversation:
- Weather-service, request and environment/timezone contracts passed.
- `python3 tests/sky-preview-check.py --dashboard-only` passed, including 16 width/font combinations, tile heights, disclosure behavior, sunshine placement and UV consistency.
- `python3 tests/sky-preview-check.py --live-only` passed.
- These are Chrome browser/viewport checks, not physical iPhone acceptance or Windows test results.
- The runner defaults to a Mac Chrome path and supports `CHROME_BIN`. Inspect/configure it for the Windows installation; check other platform-specific paths before running. Do not assume the script has already been validated on Windows.

Useful integration points to inspect rather than replace:
- `index.html`: dashboard markup and `conditionsWidget` sky panel; insert the future tile immediately before this panel.
- `src/js/dashboard.js`: dashboard updates, readings and refresh report.
- `src/js/dashboardPreferences.js`: grouped reading settings and disclosure behavior.
- `src/js/app.js`: persistent settings, translations and `subscribeApplicationEnvironment`.
- `src/js/environmentContext.js`: selected beach and existing Lisbon-clock boundary. Keep lightning instants in UTC; do not assume the current Lisbon display clock already supports Azores local time.
- `src/js/weatherRequests.js`, `src/js/weatherScheduler.js`, `src/js/dataManager.js`: ownership, cancellation, freshness and scheduling patterns. Lightning needs its own measured cadence; do not reuse weather freshness thresholds blindly.
- `src/css/dashboard.css`: card layout, responsive rules and refresh contrast.
- `tests/dashboard-cleanup-check.py`, `tests/sky-preview-check.py`: existing regression checks.
- Inspect the current `ipma-radar` source and its status/handoff documents before designing the later Atmora import. The embedding mechanism has not been selected.

### Review findings recorded so far
During the 4 December review, IPMA's public lightning page was opened and described:
- A rolling **24-hour** display history, observations grouped into **five-minute** intervals and times in **UTC**.
- Geographic bounds approximately **29.6166–44.8569°N, 22.4857°W–1.9073°E**. These published bounds exclude the Azores; do not assume island-wide coverage. Mainland/Madeira and adjacent ocean coverage still need operational validation.
- Informational rather than official-use status.

Source: https://www.ipma.pt/en/otempo/obs.dea/

These are published visualization descriptions, **not** validation of a raw event endpoint, browser access, licensing, real coverage or publication latency. No Network inspection, sanitized HAR, live event ingestion or repeated polling experiment has been completed. Determine whether five-minute groups retain precise event timestamps; do not promise minute-level event ages from group timestamps alone.

### Transfer and resume on Windows
1. Transfer this updated Markdown file, or commit and push it and then fetch/pull it into the Windows checkout. This handoff edit does not itself commit, push or synchronize files between machines.
2. In the Windows checkout, inspect `git status`, the branch and recent commits before pulling over any local work. Verify the dashboard checkpoint/build above; do not reset or discard unrelated changes to match this note.
3. Have the new Codex conversation read this file before planning or editing. Locate the separate Atmora/ipma-radar checkout if work reaches that stage.
4. Begin at source investigation, not production implementation. Record evidence and remaining blockers in this document as that investigation progresses when requested.

### Suggested prompt for the new Windows conversation
> Read `docs/Lightning_Integration_Plan.md`, especially the Windows handoff and staged sequence. Inspect the current Git status and build before doing anything. Summarize the current checkpoint, the confirmed lightning requirements and the still-proposed defaults. We have not implemented lightning yet. Begin with a read-only IPMA data-source investigation and report what can be verified; do not modify production code or import Atmora yet. Keep the existing dashboard refinements intact.

## Objective
Add a beach-specific lightning dashboard to Praias de Portugal and a symbolic, time-synchronized lightning overlay to Atmora (the IPMA radar app intended for integration into Praias). Share one data acquisition and processing module. This is an implementation brief for Codex, not a validated data integration.

## Mainland source diagnostics

The [local PowerShell probe](../labs/lightning-probe.ps1) reads the GeoJSON snapshot embedded in IPMA's public Portuguese viewer. It records when the request completed, the provider's update timestamp, the reported number of features and the events first seen in that run. It is separate from the dashboard. The viewer's ten-minute playback steps do not determine the update frequency of the embedded snapshot.

Run one observation from the repository root with `powershell -NoProfile -File labs/lightning-probe.ps1`. For a supervised ten-minute sample, use `powershell -NoProfile -File labs/lightning-probe.ps1 -Samples 6 -IntervalSeconds 120 -LogPath lightning-probe.jsonl`. A run can be stopped with Ctrl+C. Keep the log local. Replay saved viewer HTML in chronological order with `-SnapshotFiles` from PowerShell.

An empty snapshot is different from a failed request, but the probe does not establish coverage for a beach. The first snapshot is a baseline. Later first-seen event ages include the time until the next sample, so they bound the lag observed by this probe. Offline replay does not estimate publication latency. Deduplication uses time, coordinates and amplitude as a provisional key. The diagnostic does not establish permission to reuse the data or browser access for the published app.

## Dashboard sample in build 2026-12-04.35

The conditional panel now sits below Refresh and Details and above Current Conditions. The Lightning settings persist a radius of 10, 20, 30, 50 or 100 km and a lookback of 15, 30 or 60 minutes. The defaults are 20 km and 30 minutes. The radius is inclusive. A detection stops counting once its age reaches the selected lookback, even without a refresh.

Open `/?dev`, choose a beach and select **Load lightning sample**. The four sample detections stay at their original coordinates when switching beaches, so the count changes relative to the newly selected beach. The panel shows the count and window, with the nearest and most recent detections in its disclosure. **Clear sample** removes the sample. Live data remains unavailable and Refresh Details reports that independently of the sample. No provider polling or Atmora overlay is part of this build.

## Local IPMA connection in build 2026-12-04.36

Start Live Server and open its localhost address with `/?dev`. In a PowerShell terminal at the repository root, run `powershell -NoProfile -File labs/lightning-probe.ps1 -PublishLocal -Samples 60`. It reads IPMA once every two minutes for about two hours. Ctrl+C stops it. Use `-PublishLocal` on its own for a single check.

Open **Refresh → Details** and look for the IPMA lightning update time. The dashboard reads the collector's ignored local JSON file every 30 seconds while visible. A fresh empty snapshot keeps the panel hidden. Qualifying actual detections show automatically, and the sample controls remain available for testing. The local test treats snapshots older than six minutes as stale. Only localhost dev mode reads this file. Keep the generated data out of Git and exclude `**/lightning-local-current.json` from Live Server's reload watcher.

## Luso Meteo browser connection in build 2026-12-04.37

The normal dashboard reads [Luso Meteo's public JSON endpoint](https://lusometeo.com/wp-json/luso-meteo/v1/descargas) directly. It checks on dashboard entry, every two minutes while the dashboard is visible, and on manual refresh. The selected beach and radius are applied locally. Refresh Details shows the IPMA snapshot time and identifies Luso Meteo. A failed check is reported as unavailable. When either source or collector timestamp is older than six minutes, the dashboard reports stale data and hides the panel until fresh data returns. An empty result carries no safety implication.

The localhost `/?dev` dashboard continues to read the local IPMA collector and supports explicit samples. The Luso Meteo endpoint was reachable from the GitHub Pages origin without credentials. At 17:05 UTC on 4 December it returned an empty snapshot with an IPMA timestamp of 16:10 UTC, which the app treats as stale. Automated checks used sample detections to verify the panel. Luso Meteo's published terms discuss sharing with attribution, but no specific polling terms were found.

## 1. Data-source investigation (blocking prerequisite)
IPMA operates atmospheric electrical discharge (DEA) observations. Investigate these candidate pages:
- https://www.ipma.pt/en/otempo/obs.dea/
- https://www.ipma.pt/pt/otempo/teste/index-dea2.jsp
- https://api.ipma.pt/

The earlier discussion identified five-minute observation groupings and a rolling history, but the raw endpoint, actual publication latency, CORS, redistribution rights and regional coverage have not been independently validated in this handoff. Do not invent an endpoint or assume that public visualization implies permission to reuse its data.

Open the IPMA page in Chrome/Edge DevTools, Network tab, preserve log, disable cache and reload. Inspect Fetch/XHR, scripts, map layers and other requests (including JSON, GeoJSON, CSV, KML, XML and image tiles). Export a sanitized HAR if necessary; remove credentials or sensitive headers before sharing. Identify whether individual georeferenced events are available rather than only rendered imagery. Record request URLs, parameters, schema, timestamp semantics, coverage, history, update cadence, caching headers and terms of use. Verify access from the actual deployed GitHub Pages origins and Safari on iPhone. A successful command-line request does not prove browser CORS compatibility. Do not bypass access restrictions. If no permitted feed exists, report the need to request IPMA access/licensing; do not send messages on the user’s behalf without explicit authorization. Consider an authorized backend only if necessary. Do not use a third-party public CORS proxy. LightningMaps/Blitzortung is not a default substitute: verify its licensing and warning-use restrictions first.

### Diagnostic lab before production integration
Build a standalone HTML Lightning Data Lab, separate from both production apps. Test real requests, response status, content type, parsing, CORS, source timestamps, publication lag, duplicate handling, empty versus unavailable responses, regional coverage (mainland, Madeira, Azores and adjacent Atlantic), and repeated polling. Provide selectable beach coordinates/radius, a table of events, a map overlay and a downloadable sanitized diagnostic JSON. Use clearly marked synthetic fixtures for deterministic tests; never present them as live data. Observe several publication cycles and ideally a thunderstorm period. Do not proceed to production until access and semantics are verified.

## 2. Shared architecture
Inspect the latest repositories before modifying files; follow their existing module, map, radar, settings and service-worker conventions. Proposed module name: `lightningService.js`. Keep provider-specific parsing separate from provider-neutral event processing. If apps are separate deployments, share versioned source or a common package rather than relying on cross-origin storage. When Atmora is embedded in Praias, reuse one service instance and polling loop where architecture permits. Shared source code alone does not share a running service across an iframe boundary; select an explicit parent/service bridge if using iframes, or direct service injection if integrating modules. Decide this before implementing independent pollers.

Proposed normalized event schema (not IPMA's actual schema):
```js
{ id, timestampUtc, latitude, longitude, type, polarity, peakCurrentKa }
```
Only timestamp and valid coordinates are essential; optional fields must remain null when absent. Preserve provider IDs when available; otherwise deduplicate using a documented stable fingerprint, taking care not to merge genuinely distinct events. Normalize longitude/latitude and UTC timestamps, validate ranges and reject malformed events. Distinguish provider-defined discharges/strokes from flashes; do not claim a flash count unless supported by the feed.

Service interface (adapt to existing architecture): `start(region)`, `stop()`, `refresh()`, `getEvents({from,to,bounds})`, `getBeachSummary({lat,lon,radiusKm,asOf,windowMinutes})`, `subscribe(listener)`, `getStatus()`.

Maintain an in-memory time-sorted event cache; optionally persist bounded history in IndexedDB if useful for radar playback and offline display. Track last successful retrieval, last attempt, source coverage interval, source publication timestamp (if available), and latest event timestamp separately. Latest event time is not evidence of feed freshness. Retain up to 24 hours if available and justified; at minimum retain enough history for the radar animation plus the selected lightning trail. Evict old records and avoid unbounded storage.

Poll according to measured publication cadence and permitted request frequency. A provisional 60-second polling interval is acceptable only if permitted; prefer conditional requests (ETag/Last-Modified) when supported, and align to publication boundaries when known. Prevent overlapping requests, abort on region changes, back off on errors/429, honor Retry-After, refresh on foreground return, and stop unnecessary background polling. Do not promise continuous iOS PWA background monitoring. Avoid stale service-worker caching of live feed requests. Publish updates to both interfaces after successful ingestion and as time windows expire, even when no new events arrive.

## 3. Praias de Portugal — Lightning panel
Add a dedicated Lightning / Descargas elétricas panel to the beach weather dashboard. Use the selected beach coordinates, not the nearest meteorological station or user's device location. Place the conditional tile immediately above the sky panel. Use a **Settings-selected radius**, inclusive, using Haversine distance (Earth radius approximately 6371 km). The earlier fixed 20 km requirement is superseded; 20 km is a proposed default only. Include offshore events. Calculate initial bearing and cardinal direction from beach to event. Recompute immediately on beach change and after each feed update; do not refetch the whole feed for every beach.

Proposed defaults (not yet user-approved; radius must be selectable in Settings):
- Primary metric: number of detected discharges within the selected radius during the last 30 minutes.
- Nearest discharge within that same radius and time window: distance in km, direction and age.
- Most recent discharge within that same radius and window: age and optionally distance. Nearest and most recent may differ; label separately.
- Compact histogram: counts in five-minute bins over the last 60 minutes, all within the selected radius. Clearly mark incomplete bins or unavailable coverage.
- Source: IPMA (if validated); show last successful data update and source observation coverage where available. Display local time consistently with the existing app; use UTC internally.
- Optional link/button to open Atmora centered on the selected beach with lightning enabled and the selected-radius ring visible.

Example (synthetic): Lightning · 20 km | 7 discharges / 30 min | nearest 8.4 km SW, 5 min ago | latest 3 min ago | 60-minute histogram | source update 10:40.

### Data states
- Fresh, complete coverage with events: display counts and details.
- Fresh, complete coverage without qualifying events: **hide the tile**. No permanent “no lightning” tile. Detailed observation status can remain available in refresh Details.
- Partial coverage: label incomplete; do not present a definitive zero or complete count.
- Stale data: show last known observations with explicit age/stale label; never imply they are current.
- Unavailable/unsupported region with no retained event tile: report unavailable in refresh Details, not zero. Retained observations, if shown, must be labelled stale/historical. Offline cached data must be marked historical.
- Loading with no retained observations: keep the conditional tile hidden and expose loading state in refresh Details. Do not briefly show a zero or an empty lightning tile.

Determine stale thresholds from actual feed cadence and latency; provisional threshold may be two expected publication intervals plus a measured grace period. A successful HTTP response alone does not establish coverage. If provider semantics cannot establish coverage/freshness, disclose uncertainty rather than inventing it.

## 4. Atmora — symbolic lightning overlay
Use the existing radar map and projection; render lightning at its actual latitude/longitude, not at station coordinates or approximate image pixels. Add independent Lightning toggle and optional selected-radius beach ring toggle. When embedded, accept selected beach coordinates and center/ring state from Praias. Standalone mode should remain functional without a beach selection.

Render compact lightning bolt glyphs (SVG or existing map symbol layer) with high contrast against radar colors. Use bright white/pale yellow with dark outline for newest events, progressively dimmer/less opaque symbols for older events. Do not depend on red/green distinctions; use outline, opacity and optionally size as redundant age cues. Include a legend. Suggested age bands: 0–5, >5–15, >15–30, >30–60 minutes. Default trail 30 minutes; offer 15/30/60-minute history if consistent with existing controls. Clicking/tapping a symbol may show timestamp, age, coordinates, type and optional intensity/polarity if available. Use efficient canvas/WebGL or batched map layers if dense; avoid creating thousands of DOM markers. If clustering is used, make aggregate counts clear.

### Radar playback synchronization
Use the actual timestamp of each radar frame as `asOf`. Render only events in `(asOf - trailDuration, asOf]`; calculate symbol age relative to that frame, never wall-clock time during historical playback. Do not display future events over older frames. Keep historical lightning coverage sufficient for all frames and trail windows. If coverage is incomplete, display a visible notice. When paused, preserve the frame and its corresponding events. In live mode, update on new data; distinguish radar frame time from lightning feed time if they differ. Avoid restarting playback or resetting zoom when lightning updates. Optional live mode may show newer lightning than the latest radar frame only if the differing timestamps are clearly labeled and the user deliberately selects that mode.

## 5. Safety and user experience
This is an observational feature, not a certified lightning warning or all-clear system. No detected discharges does not mean safety; lightning can occur outside the radius, before publication, or be missed. Do not label beaches safe based on counts, use green all-clear badges, or issue predictive alerts from unvalidated observations. Include a concise note: “Lightning observations may be delayed or incomplete. If thunder is heard, leave the beach and seek shelter in a substantial building or enclosed hard-topped vehicle.” Link official IPMA warnings separately. Keep the selected radius a visualization/summary boundary, not a safety threshold.

## 6. Acceptance tests
- For an example selected radius of 20 km, synthetic events at 19.9, 20.0 and 20.1 km: first two included (within numerical tolerance), third excluded. Repeat boundary tests for every supported radius.
- Radius selection persists across reloads; changing radius or beach recomputes from cached events without duplicate network requests.
- Tile appears immediately above the sky panel only for qualifying detected events; verified zero hides it. Events ageing out remove the tile without waiting for another response. Errors/partial data are never treated as verified zero.
- Opening/closing the tile and enabling/disabling the feature preserve the existing dashboard, text sizing, settings and navigation behavior.
- Offshore events included; beach change recomputes distance/bearing without duplicate network calls.
- Time-window boundary, UTC/local time and daylight-saving transitions handled correctly.
- Nearest and latest metrics independently correct; histogram totals consistent with corresponding time windows.
- Duplicate batches, out-of-order observations, corrections if supported, malformed data and missing optional fields handled.
- Fresh empty, partial, stale, offline, timeout, 429 and unsupported-region states distinguished.
- Counts decay as observations age out even without new network responses.
- Radar playback excludes future events and preserves zoom, frame and toggle state.
- Region switch cancels obsolete requests; one poller per active service instance.
- Test GitHub Pages deployment, desktop Chrome/Edge/Safari and iPhone Safari/home-screen PWA; verify mobile layout, accessibility, performance and foreground refresh.
- No regression to existing radar, beach selection, weather panels or caching behavior.

## 7. Staged implementation and deliverables
The user requested a staged plan. The sequence below was proposed, not executed. **Stages 1–5 form the first useful delivery: a validated beach lightning tile. Atmora import and overlay remain separate later stages.**

1. **Validate the IPMA feed in an isolated lab.** Inspect the current source trees and report integration points first. Establish permitted access, georeferenced event data, timestamp precision, publication delay, coverage and browser CORS. Build the diagnostic lab only when requested. Do not proceed to production if the source cannot be validated.
2. **Build the shared lightning service.** Separate provider parsing from event processing. Add deduplication, bounded history, freshness/coverage status, radius calculations and expiry notifications. Keep the service independent of tile/map rendering.
3. **Add Settings controls.** Implement the agreed radius choices and persistence; confirm the proposed choices/defaults and event window before locking them into the UI. Recompute from cache when the beach or radius changes.
4. **Add the conditional tile above the sky panel.** Show count/radius, expandable nearest/latest and source freshness. Hide verified-zero activity, distinguish unavailable data, and update as events expire. Do not add a histogram unless it is useful and agreed.
5. **Validate desktop and iPhone behavior.** Test calculations, offshore events, expiry, partial/stale/offline states, Settings, typography, accessibility and existing dashboard regressions. Distinguish automated browser checks from physical-device acceptance.
6. **Import Atmora.** Separately inspect and integrate radar/navigation/beach selection. Decide embedding versus module integration and connect to the existing lightning service without creating a second acquisition loop. Do not assume this step is already authorized because it appears in the plan.
7. **Add the synchronized lightning overlay.** Render georeferenced events, independent overlay/radius-ring toggles and frame-relative history. Opening Atmora from the tile should carry the selected beach and radius. Test playback, timestamps, pan/zoom and data coverage without disrupting radar state.

Deliver the diagnostic HTML, source documentation, fixtures/tests and modified files following existing repository conventions. For handoff outside the repository, ZIP modified files with original filenames intact. Do not introduce paid services, API credentials, a backend or a new dependency without discussing the need first.

## Decisions and open questions
**Confirmed user requirements:** conditional tile above the sky panel; radius selectable in Settings and centered on the selected beach; later Atmora import and lightning overlay.

**Still proposed:** enable/disable control and its default, radius options 10/20/30/50/100 km and default 20 km, 30-minute qualifying window, compact summary wording, optional 60-minute histogram, age bands, polling interval, retention and persistence strategy. Confirm these before implementing the corresponding controls/behavior; do not restore the superseded fixed-radius design.

**Still blocking production:** actual raw event endpoint, permitted reuse, browser CORS, latency, timestamp/event semantics, coverage and a trustworthy distinction between empty and unavailable data. The public page review is recorded above; no live feed or production lightning code has been tested. The staged plan remains a plan.
