# Lightning integration — Praias de Portugal and Atmora


## Current status — 4 December 2026

**Implemented in build `2026-12-04.37`.** The normal dashboard reads Luso Meteo directly. Localhost `/?dev` can read IPMA through the Windows collector and still has sample controls. The public GitHub Pages deployment and a recent mainland strike in the browser have yet to be verified. No paid service, hosted collector, or outbound email was used.

- The Lightning panel sits below Refresh and Details and above Current Conditions. The selected beach is the centre of the search, including offshore detections. Settings offer 10, 20, 30, 50 and 100 km and lookbacks of 15, 30 and 60 minutes. The defaults are 20 km and 30 minutes.
- The panel appears collapsed with a count when detections qualify. Its disclosure shows nearest and most recent detections separately. Events age out locally between network responses.
- The live dashboard checks Luso Meteo every two minutes while visible, on dashboard entry subject to the same interval, and on manual refresh. Fetches pause in hidden tabs and on other pages. Browser requests do not include credentials. Refresh Details distinguishes a fresh source timestamp, stale data and an unavailable check.
- Mainland Portugal is the first scope. Azores coverage and a possible separate source remain open. Atmora import and the synchronized overlay remain future work. Keep lightning observations separate from official IPMA warning banners.

The original Mac-to-Windows handoff predates the implementation. For the dashboard changes through build 34, including the unboxed refresh strip and retained moonset/sunset labels, see [4 December dashboard changes](archive/dashboard-checkpoints.md#dashboard-changes--4-december-2026). The separate Atmora checkout was called `ipma-radar` on the Mac; its current Windows location was not verified. The iPhone Home Screen top fade remains a device acceptance item.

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

## Source evidence and alternatives

| Route | What we verified | What remains |
| --- | --- | --- |
| **Luso Meteo JSON** | The public map declares both [a static snapshot](https://lusometeo.com/wp-content/uploads/lm-descargas/latest.json) and [a WordPress JSON endpoint](https://lusometeo.com/wp-json/luso-meteo/v1/descargas). The WordPress endpoint returned JSON without credentials and explicitly allowed `https://bcharash.github.io` in the response headers. The static file did not return that permission header in the same check. Data identifies IPMA's public map as the upstream source. The map code defines event IDs, UTC Unix seconds, latitude, longitude, amplitude and cloud classification. The app uses IDs to deduplicate and converts Unix seconds to milliseconds. | The endpoint was about 55 minutes out of date at the 17:05 UTC check. Its general [sharing terms](https://lusometeo.com/termos-legais/) call for attribution. No specific allowance, rate limit or pricing for routine third-party polling was found. This is the lowest-complexity browser integration tested so far. |
| **IPMA map through our own collector** | The [Portuguese lightning viewer](https://www.ipma.pt/pt/otempo/obs.dea/) embeds a GeoJSON collection and its `update_date` in the page itself. Its map code uses individual coordinates and event times to the second. An ordinary browser request from GitHub Pages cannot read that page because the response omits cross-origin permission. The Windows probe can read it. At 16:53 UTC the IPMA snapshot was about one minute old and contained zero events. | A deployed collector would make one shared fetch for all visitors and publish a small JSON snapshot. [IPMA site terms](https://www.ipma.pt/pt/siteinfo/index.html?page=index.xml) permit non-profit public reuse with source credit and call for the IPMA logo and a link on pages using the information. Specific recurring collection terms, limits and event publication latency remain unverified. |
| **Vercel Hobby for a shared collector** | The free plan's built-in scheduler allows only daily jobs. A function invoked when visitors open or refresh the dashboard could cache a result for two minutes and provide its own browser-readable JSON. One open tab polling every two minutes makes about 30 requests per hour. A single shared cache would target at most 720 upstream checks per day. | No function was built or deployed. A preview should verify caching across visitors and locations, quota use, failure handling and timing. [Vercel scheduling limits](https://vercel.com/i/event-driven-architecture) |
| **Cloudflare Workers Free for a scheduled collector** | A Worker with a Cron Trigger and KV could fetch every two minutes independently of visitors. One write per check is 720 per day, within the published free KV allowance of 1,000 writes per day. GitHub Pages could still host the dashboard. | No Worker was deployed. Test parsing within free execution limits and confirm the upstream collection policy before activation. [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) · [KV pricing and allowances](https://developers.cloudflare.com/kv/platform/pricing/) |
| **EUMETSAT Meteosat-12 flash files** | The [Lightning Flashes catalogue](https://api.eumetsat.int/data/browse/collections/EO%3AEUM%3ADAT%3A0691?format=html) lists individual satellite flashes under a `NoConditions` data policy. Three recent catalogue products each covered ten minutes. The latest one listed at about 16:53 UTC ended at 16:50 UTC. | Authenticated downloads and NetCDF processing are separate from GitHub Pages. A real mainland sample, observed publication delay and end-to-end availability remain to be tested. Satellite flashes and IPMA ground-network discharges are different measures. [Data Store access](https://user.eumetsat.int/resources/user-guides/frequently-asked-questions-for-data-store) |
| **LibreWXR public feed** | The [JSON interface](https://github.com/JoshuaKimsey/LibreWXR#lightning-librewxr-extension) returned browser-readable GeoJSON without credentials. A mainland Portugal and nearby Atlantic query returned no detections. An active comparison area returned individual Meteosat flashes. At about 16:53 UTC, [its health endpoint](https://api.librewxr.net/health) marked Meteosat-12 stale and listed a last file ending at 16:30 UTC, two files behind the EUMETSAT catalogue. | Browser access is viable. The observed European lag was too long for the 15-minute dashboard window. Recheck using the satellite-specific health record during mainland activity before choosing it. |
| **EUMETView image layer for Atmora** | EUMETView offers a [five-minute accumulations map layer](https://view.eumetsat.int/productviewer/productDetails/mtg_fd%3Ali_afa). It could be displayed over radar in the same way as other imagery. | Test layer availability, usable timestamps and synchronization in Atmora. The map imagery alone lacks the individual coordinates and times needed for the beach-radius count. |

Other sources checked were [AEMET OpenData](https://opendata.aemet.es/dist/), whose public lightning product is a map, [KNMI's restricted Western Europe feed](https://dataplatform.knmi.nl/dataset/lightning-detection-nl23-1-0), and [Blitzortung](https://forum.blitzortung.org/mybb/showthread.php?tid=4284), which provides public maps but does not offer a general-purpose public lightning API. [Vaisala Xweather](https://www.xweather.com/docs/weather-api/endpoints/lightning) and [EUCLID](https://www.euclid.org/services/) offer data services. A paid subscription is outside the project's current scope.

The [older IPMA test viewer](https://www.ipma.pt/pt/otempo/teste/index-dea2.jsp) referenced a [separate JSON file](https://www.ipma.pt/resources.www/transf/dea/dea.json). It returned an empty payload and a January 2022 Last-Modified date. The current viewer runs a ten-minute animation even though the English page describes five-minute groupings. The probe observed the embedded timestamp advancing more frequently than the animation. Distinguish viewer step, timestamp advancement and measured age of a real detection.

For offline testing, an [IPMA Lisbon storm report](https://www.ipma.pt/resources.www/docs/publicacoes.site/rel_dmc_cheias18022008_v1.0.pdf#page=45) documents an individual discharge with UTC time, coordinates and amplitude. A reconstructed snapshot containing that record was used to test the probe. The [Perdigão research archive](https://data.ucar.edu/dataset/portugal-lightning-detection-network-ldn-data) lists a larger JSON dataset. Its order endpoint returned HTTP 401 during the investigation. Historical records can verify format and filtering. Measuring publication lag needs archived first-seen observations or a probe running during live activity.

## 1. Data-source verification for future providers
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
The implemented dashboard code is in [lightning.js](../src/js/lightning.js). It uses the selected beach coordinates, an inclusive Haversine distance and the selected lookback, then recomputes when the beach, settings or snapshot changes. The remaining ideas below include a compass bearing, an optional histogram and an Atmora link.

Current metrics and optional extensions:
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
- Tile appears below Refresh and Details and above Current Conditions only for qualifying detections. Events ageing out remove it without waiting for another response. Refresh Details distinguishes stale and failed checks from fresh snapshots.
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

## 7. Verification and remaining stages

1. **Completed in Windows.** The PowerShell probe read real IPMA snapshots and atomically replaced the local file. Offline replay checked an empty snapshot, the historical point, a duplicate, and an unavailable response. Live Server served build .36 and its real snapshot. The user confirmed the local update timestamp appeared.
2. **Checked for the direct browser integration.** Automated JavaScript checks exercised provider selection, request throttling, paused polling when hidden or away from the dashboard, empty and qualifying samples, duplicate IDs, stale timestamps and collector failure. Earlier sample checks covered all radius boundaries, Settings persistence, changing beach and timed expiry. HTTP checks established the GitHub Pages origin response header. Real public browser operation during a mainland strike and physical iPhone acceptance remain open.
3. **Production acceptance.** Test the deployed dashboard on desktop and iPhone and observe a mainland storm. Compare first-seen time and feed freshness, verify Refresh Details, check attribution and distinguish stale or partial coverage from a valid empty response. If Luso Meteo stays stale, choose an alternative from the source table.
4. **Atmora import and overlay.** Review the separate checkout first. Choose between a direct imagery layer and a georeferenced feed with a shared service. Verify playback against the radar frame timestamp, maintain the required observation history, and preserve map zoom and controls.

## Decisions and open questions
**Confirmed scope:** conditional panel under Refresh and Details, adjustable radius and lookback around the selected beach, mainland first, and a later Atmora overlay. Prefer a simple, free approach and investigate public options before contacting providers.

**Still proposed:** display toggle, optional histogram, map age bands, shared event retention for radar playback and the Atmora embedding approach.

**Still open for public use:** Luso Meteo's policy for routine polling and any applicable attribution for IPMA's underlying data, observed latency for actual mainland detections, offshore coverage and a deployed browser test. The app already distinguishes a fresh response from a failed or stale one. A fresh empty response cannot establish full coverage or an all-clear.

## Scheduled Worker client contract, 30 December 2026

The existing experimental IPMA client parser accepts the supplied public envelope offline. It carries source publication, retrieval, browser receipt and event times separately, reports unknown coverage, and treats an unavailable snapshot distinctly from a valid empty snapshot. The current experimental parser accepts event times with explicit UTC or numeric offsets. Other event time representations remain gated on verification against real nonempty events. LusoMeteo remains the default. The URL builder still sends the browser origin and minute slot. How the provider applies those parameters remains unverified.

Run `node tests/lightning-worker-contract.cjs` for timestamp conversion, coverage, empty and unavailable snapshots, malformed input, and origin/minute regression checks. Successful live acquisition and duplicate-request suppression are operator-reported. Actual lightning cron status, real nonempty event semantics, coverage and permitted redistribution remain open. The public endpoint is still unconfigured in the frontend.

### Observer and release follow-through

The dashboard computes nearest detection, distance, bearing and radius filtering from its accepted observer on every lightning redraw. All location modes reuse the same foreground snapshot and poller. The published IPMA lightning information page describes its information use and access conditions. It does not settle permission to redistribute the separate live feature feed. Unattended acquisition and real nonempty live semantics still require authorized operational evidence. LusoMeteo remains the default. [IPMA lightning information](https://www.ipma.pt/pt/otempo/obs.dea/index_dados.jsp)

The current Worker source reads the IPMA public lightning observation web page. The IPMA API site publishes noncommercial-use terms for information on that site. Neither source clearly grants automated extraction, cache retention and redistribution of the strike feature feed used by the Worker. Seek explicit IPMA confirmation for refresh cadence, permitted retention and public display of event times and coordinates, any IPMA/AEMET coverage restrictions, and the required attribution. There is no basis to treat the KNMI licence as applying to IPMA. [IPMA API terms](https://api.ipma.pt/) · [IPMA lightning observation source](https://www.ipma.pt/pt/otempo/obs.dea/)

### Unattended acquisition confirmed, 30 December 2026

Authenticated Worker configuration showed `praias-lightning` running `*/1 * * * *`. Wrangler Tail observed two genuine scheduled invocations with outcome `ok`: 16:45:01 UTC reported `cached`, and 16:46:01 UTC reported `refreshed`. No manual refresh was triggered for this check. Public access remains off and LusoMeteo remains the app default. Nonempty event semantics, coverage and redistribution permission remain separate acceptance gates.

### Praias client integration, 2 January 2027

Recovered the latest local consolidated handoff, Lightning_Integration_Consolidated (4).md, and checked its experimental envelope against the scheduled Worker source. A GET to the deployed public route with the GitHub Pages Origin header returned HTTP 404, a 37-byte JSON error, and no CORS allow-origin header. The public contract is covered by local fixtures. Live IPMA event format and public CORS still need verification against a successful response. A direct Luso Meteo GET from the same origin returned HTTP 200, the matching CORS header, and a fresh 279-byte empty IPMA snapshot. [Cloudflare public route](https://praias-lightning.devbillec.workers.dev/lightning)

Praias now attempts Cloudflare first. Luso Meteo runs independently when Cloudflare is delayed, stale or unavailable, and remains selectable by itself. Each feed keeps its own last usable snapshot and retry schedule. The client checks publication age locally, limits each request to five seconds and 2 MB, and uses one foreground refresh loop with a one-minute minimum per remote feed. Repeated primary failures back off to 32 minutes while fallback checks continue independently. Cloudflare event identity uses exact UTC instant and coordinates because the public schema has no event ID. The proximity calculation stays local and reusable, with no background alert behavior.
