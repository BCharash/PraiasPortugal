# Lightning integration — Praias de Portugal and Atmora

## Objective
Add a beach-specific lightning dashboard to Praias de Portugal and a symbolic, time-synchronized lightning overlay to Atmora (the IPMA radar app intended for integration into Praias). Share one data acquisition and processing module. This is an implementation brief for Codex, not a validated data integration.

## 1. Data-source investigation (blocking prerequisite)
IPMA operates atmospheric electrical discharge (DEA) observations. Investigate these candidate pages:
- https://www.ipma.pt/en/otempo/obs.dea/
- https://www.ipma.pt/pt/otempo/teste/index-dea2.jsp
- https://api.ipma.pt/

The earlier discussion identified five-minute observation groupings and a rolling history, but the raw endpoint, actual publication latency, CORS, redistribution rights and regional coverage have not been independently validated in this handoff. Do not invent an endpoint or assume that public visualization implies permission to reuse its data.

Open the IPMA page in Chrome/Edge DevTools, Network tab, preserve log, disable cache and reload. Inspect Fetch/XHR, scripts, map layers and other requests (including JSON, GeoJSON, CSV, KML, XML and image tiles). Export a sanitized HAR if necessary; remove credentials or sensitive headers before sharing. Identify whether individual georeferenced events are available rather than only rendered imagery. Record request URLs, parameters, schema, timestamp semantics, coverage, history, update cadence, caching headers and terms of use. Verify access from the actual deployed GitHub Pages origins and Safari on iPhone. A successful command-line request does not prove browser CORS compatibility. Do not bypass access restrictions. If no permitted feed exists, contact IPMA for access and licensing; consider an authorized backend only if necessary. Do not use a third-party public CORS proxy. LightningMaps/Blitzortung is not a default substitute: verify its licensing and warning-use restrictions first.

### Diagnostic lab before production integration
Build a standalone HTML Lightning Data Lab, separate from both production apps. Test real requests, response status, content type, parsing, CORS, source timestamps, publication lag, duplicate handling, empty versus unavailable responses, regional coverage (mainland, Madeira, Azores and adjacent Atlantic), and repeated polling. Provide selectable beach coordinates/radius, a table of events, a map overlay and a downloadable sanitized diagnostic JSON. Use clearly marked synthetic fixtures for deterministic tests; never present them as live data. Observe several publication cycles and ideally a thunderstorm period. Do not proceed to production until access and semantics are verified.

## 2. Shared architecture
Inspect the latest repositories before modifying files; follow their existing module, map, radar, settings and service-worker conventions. Proposed module name: `lightningService.js`. Keep provider-specific parsing separate from provider-neutral event processing. If apps are separate deployments, share versioned source or a common package rather than relying on cross-origin storage. When Atmora is embedded in Praias, reuse one service instance and polling loop where architecture permits.

Proposed normalized event schema (not IPMA's actual schema):
```js
{ id, timestampUtc, latitude, longitude, type, polarity, peakCurrentKa }
```
Only timestamp and valid coordinates are essential; optional fields must remain null when absent. Preserve provider IDs when available; otherwise deduplicate using a documented stable fingerprint, taking care not to merge genuinely distinct events. Normalize longitude/latitude and UTC timestamps, validate ranges and reject malformed events. Distinguish provider-defined discharges/strokes from flashes; do not claim a flash count unless supported by the feed.

Service interface (adapt to existing architecture): `start(region)`, `stop()`, `refresh()`, `getEvents({from,to,bounds})`, `getBeachSummary({lat,lon,radiusKm,asOf,windowMinutes})`, `subscribe(listener)`, `getStatus()`.

Maintain an in-memory time-sorted event cache; optionally persist bounded history in IndexedDB if useful for radar playback and offline display. Track last successful retrieval, last attempt, source coverage interval, source publication timestamp (if available), and latest event timestamp separately. Latest event time is not evidence of feed freshness. Retain up to 24 hours if available and justified; at minimum retain enough history for the radar animation plus the selected lightning trail. Evict old records and avoid unbounded storage.

Poll according to measured publication cadence and permitted request frequency. A provisional 60-second polling interval is acceptable only if permitted; prefer conditional requests (ETag/Last-Modified) when supported, and align to publication boundaries when known. Prevent overlapping requests, abort on region changes, back off on errors/429, honor Retry-After, refresh on foreground return, and stop unnecessary background polling. Do not promise continuous iOS PWA background monitoring. Avoid stale service-worker caching of live feed requests. Publish updates to both interfaces after successful ingestion and as time windows expire, even when no new events arrive.

## 3. Praias de Portugal — Lightning panel
Add a dedicated Lightning / Descargas elétricas panel to the beach weather dashboard. Use the selected beach coordinates, not the nearest meteorological station or user's device location. Fixed radius: **20 km**, inclusive, using Haversine distance (Earth radius approximately 6371 km). Include offshore events. Calculate initial bearing and cardinal direction from beach to event. Recompute immediately on beach change and after each feed update; do not refetch the whole feed for every beach.

Proposed defaults (configurable in code):
- Primary metric: number of detected discharges within 20 km during the last 30 minutes.
- Nearest discharge within that same radius and time window: distance in km, direction and age.
- Most recent discharge within that same radius and window: age and optionally distance. Nearest and most recent may differ; label separately.
- Compact histogram: counts in five-minute bins over the last 60 minutes, all within 20 km. Clearly mark incomplete bins or unavailable coverage.
- Source: IPMA (if validated); show last successful data update and source observation coverage where available. Display local time consistently with the existing app; use UTC internally.
- Optional link/button to open Atmora centered on the selected beach with lightning enabled and the 20 km ring visible.

Example (synthetic): Lightning · 20 km | 7 discharges / 30 min | nearest 8.4 km SW, 5 min ago | latest 3 min ago | 60-minute histogram | source update 10:40.

### Data states
- Fresh, complete coverage with events: display counts and details.
- Fresh, complete coverage without events: “No discharges detected within 20 km in the last 30 min”; nearest/latest shown as em dash.
- Partial coverage: label incomplete; do not present a definitive zero or complete count.
- Stale data: show last known observations with explicit age/stale label; never imply they are current.
- Unavailable/unsupported region: show unavailable, not zero. Offline cached data must be marked historical.
- Loading: neutral placeholder.

Determine stale thresholds from actual feed cadence and latency; provisional threshold may be two expected publication intervals plus a measured grace period. A successful HTTP response alone does not establish coverage. If provider semantics cannot establish coverage/freshness, disclose uncertainty rather than inventing it.

## 4. Atmora — symbolic lightning overlay
Use the existing radar map and projection; render lightning at its actual latitude/longitude, not at station coordinates or approximate image pixels. Add independent Lightning toggle and optional 20 km beach radius toggle. When embedded, accept selected beach coordinates and center/ring state from Praias. Standalone mode should remain functional without a beach selection.

Render compact lightning bolt glyphs (SVG or existing map symbol layer) with high contrast against radar colors. Use bright white/pale yellow with dark outline for newest events, progressively dimmer/less opaque symbols for older events. Do not depend on red/green distinctions; use outline, opacity and optionally size as redundant age cues. Include a legend. Suggested age bands: 0–5, >5–15, >15–30, >30–60 minutes. Default trail 30 minutes; offer 15/30/60-minute history if consistent with existing controls. Clicking/tapping a symbol may show timestamp, age, coordinates, type and optional intensity/polarity if available. Use efficient canvas/WebGL or batched map layers if dense; avoid creating thousands of DOM markers. If clustering is used, make aggregate counts clear.

### Radar playback synchronization
Use the actual timestamp of each radar frame as `asOf`. Render only events in `(asOf - trailDuration, asOf]`; calculate symbol age relative to that frame, never wall-clock time during historical playback. Do not display future events over older frames. Keep historical lightning coverage sufficient for all frames and trail windows. If coverage is incomplete, display a visible notice. When paused, preserve the frame and its corresponding events. In live mode, update on new data; distinguish radar frame time from lightning feed time if they differ. Avoid restarting playback or resetting zoom when lightning updates. Optional live mode may show newer lightning than the latest radar frame only if the differing timestamps are clearly labeled and the user deliberately selects that mode.

## 5. Safety and user experience
This is an observational feature, not a certified lightning warning or all-clear system. No detected discharges does not mean safety; lightning can occur outside the radius, before publication, or be missed. Do not label beaches safe based on counts, use green all-clear badges, or issue predictive alerts from unvalidated observations. Include a concise note: “Lightning observations may be delayed or incomplete. If thunder is heard, leave the beach and seek shelter in a substantial building or enclosed hard-topped vehicle.” Link official IPMA warnings separately. Keep the 20 km radius a visualization/summary boundary, not a safety threshold.

## 6. Acceptance tests
- Synthetic events at 19.9, 20.0 and 20.1 km: first two included (within numerical tolerance), third excluded.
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

## 7. Implementation sequence and deliverables
1. Inspect latest source trees and report integration points; no speculative production changes.
2. Validate permitted IPMA feed using the standalone lab; report evidence, endpoints, schema, CORS, terms, latency and coverage. Stop if blocked.
3. Implement and unit-test shared provider adapter and lightning service.
4. Add Praias panel and validate beach-specific calculations and status handling.
5. Add Atmora overlay and synchronize with radar playback.
6. Connect embedded Atmora to selected beach and shared service where feasible.
7. Run regression tests and document deployment/configuration, known limitations and changed files.

Deliver the diagnostic HTML, source documentation, fixtures/tests and modified files following existing repository conventions. For handoff outside the repository, ZIP modified files with original filenames intact. Do not introduce paid services, API credentials, a backend or a new dependency without discussing the need first.

## Decisions and open questions
The 20 km radius and two-app integration are user requirements. The 30-minute count, 60-minute histogram, age bands, provisional polling and retention are proposed design defaults, not user-approved specifications. Actual feed endpoint, licensing, CORS, latency, event semantics and island/offshore coverage remain blockers. No live feed or production code was tested for this brief.
