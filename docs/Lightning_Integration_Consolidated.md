# Lightning integration — consolidated engineering handoff

**Praias de Portugal and Atmora | Updated 29 December 2026 | Status: revision 3 — protected IPMA diagnostic operational; LusoMeteo maintenance in progress; EUMETSAT browser proof of concept tested; production migration pending**

## Executive summary and precedence

**Start with section 13 (29 December continuation checkpoint).** It supersedes earlier implementation sequencing: direct IPMA experimental integration first, EUMETSAT complementary development second; public release gates remain in force.

Direct IPMA retrieval through a Cloudflare Worker backed by D1 is the preferred candidate to replace direct browser retrieval through LusoMeteo. The Worker has been deployed and tested by Bill, including actual empty IPMA snapshots. The existing app has not been migrated to direct IPMA. Bill reports that Codex is implementing the LusoMeteo origin/minute bucket maintenance described in section 8; completion and deployment have not been verified. EUMETSAT is a complementary satellite imagery candidate, not an interchangeable strike feed. No scheduled triggers, email services, paid subscriptions or public Worker data route have been enabled. Keep the existing app working until acceptance and cutover are explicitly approved. The historical integration plan is reproduced in full in Appendix A; this update supersedes its older provider preference, dashboard-only polling policy and provisional freshness thresholds, but not its UI and safety requirements.

### Decisions and constraints

- Free services only; conserve Cloudflare and Codex allowance. No need to contact LusoMeteo unless essential. No provider email sent.
- On-demand global retrieval, at most once per 60 seconds, not continuous scheduled polling. All foreground app pages should participate, not just the dashboard. No iOS background monitoring promise.
- One shared IPMA/LusoMeteo event dataset for all beaches and both apps; geographic and time filters are local. Region changes do not require new acquisition of that same feed. EUMETSAT raster requests are separately keyed by geographic extent, resolution and time.
- Keep diagnostic access protected; never embed the diagnostic secret in a public PWA or repository. No production deployment until coverage, event semantics and reuse conditions are addressed.
- Manual daily Windows capture instead of email alerts or cron. The user explicitly preferred not to consume additional free-tier resources.

## 1. Source investigation and evidence

### LusoMeteo browser caching and CORS

Endpoint: https://lusometeo.com/wp-json/luso-meteo/v1/descargas . Static alternative: https://lusometeo.com/wp-content/uploads/lm-descargas/latest.json . The latter did not provide usable CORS in earlier checks. The WordPress endpoint returned HTTP 200 but browser access could fail because cached Access-Control-Allow-Origin corresponded to a different origin (GitHub Pages `https://bcharash.github.io` versus local Live Server `http://127.0.0.1:5500`). Vary: Origin and public cache headers were observed, but did not guarantee correct behavior. LiteSpeed cache hits and misses were observed. A fixed origin-specific query parameter could avoid the immediate CORS conflict but still return stale content. A cache-control hint of 86400 seconds was observed on one miss; it does not prove a full day of actual caching.

Unique timestamp query parameters with fetch no-store restored fresh responses. A shared time-bucket parameter per origin was then tested as a less wasteful alternative. Origins refer to scheme/host/port, not geographic regions. The entire returned dataset is retrieved, then filtered locally.

| Lab | Cycles | Fixed URL mean source age | Unique URL mean age | Bucket URL mean age |
|---|---:|---:|---:|---:|
| 120-second interval | 12 | 69.49 min | 3.48 min | 3.49 min |
| 60-second interval | 19 | 93.23 min | 3.55 min | 3.56 min |

Earlier session analysis reported 36 and 57 successful requests respectively; unique and bucket timestamps agreed in all 31 paired cycles. In the first lab average response times were approximately 126/456/226 ms (fixed/unique/bucket); second lab approximately 124/425/252 ms. Fixed URL returned one distinct timestamp per run, unique/bucket five each. All samples were empty. These figures are historical session results, not a fresh recomputation of browser logs in this handoff. Actual shared cache reuse and production browser bucket behavior were not proven. Do not equate cache-busting with increased provider publication frequency.

### Direct IPMA versus LusoMeteo paired comparison

Source: `lightning-comparison-20261215-161118(6).json`, final cumulative report, recomputed for this handoff. Do not sum intermediate cumulative uploads. Windows PowerShell, alternating provider order, 60-second cycles, 15 Dec 2026 16:11–16:36 UTC. Stopped after 26 paired cycles (52 requests), all successful, all zero events. IPMA endpoint `https://www.ipma.pt/pt/otempo/obs.dea/`; LusoMeteo used origin-specific minute bucket. No continuous comparison running now.

| Metric | Direct IPMA | LusoMeteo |
|---|---:|---:|
| Successful requests | 26/26 | 26/26 |
| Mean source age | 79.84 s | 195.81 s |
| Minimum source age | 17.53 s | 17.96 s |
| Maximum source age | 138.03 s | 378.37 s |
| Distinct publication timestamps | 14 | 6 |
| Mean request elapsed time | 137.08 ms | 563.46 ms |
| Nonempty snapshots | 0 | 0 |

Direct IPMA was on average 115.98 seconds fresher (59.2% lower source age) and 75.7% faster in this test. These are publication ages, not measured strike-to-publication latency. IPMA publication appeared roughly two-minute cadence, LusoMeteo skipped some intermediate snapshots. The result supports a one-minute on-demand interval but is not a storm-load or coverage test.

## 2. IPMA legal, coverage and retention investigation

Official viewer: https://www.ipma.pt/pt/otempo/obs.dea/ . English counterpart: https://www.ipma.pt/en/otempo/obs.dea/ (verify current page before citing in app). IPMA legal notice and 2025 lightning annual report were consulted in earlier conversation; exact resolved URLs for those two documents are not retained in this handoff. Locate them via https://www.ipma.pt/ before release and record dated copies/links. Do not treat this summary as a fresh legal review.

Earlier review found free personal/public noncommercial use permitted subject to attribution, nonoffensive use, IPMA logo and link when incorporating website information into web pages. Automated polling frequency and redistribution of this particular embedded feed are not explicitly established. Confirm current conditions and any relevant endpoint restrictions before routine production access. Do not bypass blocks or rate limits. If unclear, seek clarification or retain manual use. Provide attribution in expanded dashboard details and Atmora layer information, with official logo/link as required.

Viewer documentation describes preceding 24 hours, UTC observation reference, cloud-to-ground and intercloud discharges. Portuguese and English descriptions differed: Portuguese bounds 31.50–42.50 N, 19.50–5.50 W, 10-minute integration; English bounds 29.62–44.86 N, 22.49 W–1.91 E, 5-minute integration. These are published descriptions, not verified feed limits. Neither rectangle includes the Azores. Earlier review of the 2025 annual report found 5 mainland, 3 Madeira, 3 Azores and 6 supplementary Spanish detectors; reported detection efficiency 95% cloud-to-ground and 50% intracloud. Network presence is not proof of public feed coverage. Regional selector may use additional data; investigate its network requests and scripts without circumventing access controls. A separate historical observations page was identified (today updated hourly, yesterday, older data requiring registration): https://www.ipma.pt/pt/otempo/obs.dea/index_dados.jsp . Also investigate https://www.ipma.pt/pt/otempo/obs.dea/index-flash.jsp (earlier review indicated five-minute groupings). These are candidate viewer routes from earlier research, not verified machine-readable feeds; no nonempty sample obtained. No verified separate Azores feed yet.

The embedded `var data` GeoJSON may or may not contain the full 24 hours. Viewer playback integration is not publication cadence. UTC documentation supports the provisional interpretation of timezone-less `update_date`, but confirm field-specific semantics and summer/DST behavior. No empty snapshot proves geographic coverage or safety.

## 3. Cloudflare deployment and database

Account free tier; Worker `praias-lightning`; D1 database `praias-environment`; binding `DB`; runtime secret `DIAGNOSTIC_KEY` (value deliberately omitted). Worker URL is the user's deployed workers.dev URL, not recorded here. No custom domain needed. Database location/jurisdiction not confirmed. No cron triggers. Current Worker is live but idle unless an authorized GET arrives. The secret is configured under Settings > Runtime Variables and Secrets; Secret checked. Do not store value in Git, documentation or frontend. Rotate if exposed.

```sql
CREATE TABLE IF NOT EXISTS lightning_snapshot (
 id INTEGER PRIMARY KEY CHECK (id = 1),
 source_updated_utc TEXT,
 retrieved_utc TEXT,
 snapshot_json TEXT,
 last_attempt_ms INTEGER NOT NULL DEFAULT 0,
 lease_until_ms INTEGER NOT NULL DEFAULT 0,
 lease_token TEXT,
 last_error TEXT,
 retry_after_ms INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO lightning_snapshot (id) VALUES (1);
```

Single permanent row. Source publication and retrieval times separate. Lease and last attempt stored in D1, not Worker memory. Conditional atomic UPDATE claims acquisition only when lease expired, retry deadline passed and last attempt at least 60 seconds ago. UUID lease token fences final writes; lease 15 seconds. Only winner contacts provider; other callers immediately receive retained snapshot, possibly with refresh_in_progress=true. Five-second fetch/body timeout via AbortController. Failure releases owned lease, records error, retains prior snapshot and original timestamps; minimum backoff 120 seconds, honors larger Retry-After for 429/503. Older publication timestamps rejected; equal timestamps accepted without resetting source age. No scheduled polling. Primary database consistency required; review read-replica/session settings if enabled later.

Core claim SQL (parameter order token, now+15000, now, now, now, now-60000):

```sql
UPDATE lightning_snapshot
SET lease_token=?, lease_until_ms=?, last_attempt_ms=?
WHERE id=1 AND lease_until_ms<=? AND retry_after_ms<=?
AND last_attempt_ms<=?;
```

Check `.run().meta.changes`. On success UPDATE source_updated_utc, retrieved_utc, snapshot_json, clear lease/error/retry WHERE id=1 AND lease_token=?. On failure clear lease, set error and retry deadline with same token predicate. Read state after write. If claim fails return cached state; missing row is an error. This is a description of deployed logic, not a separately verified export of the dashboard source. Export the exact deployed Worker before editing; retain a rollback version.

### Current diagnostic response contract

Top level: success, mode (`live`), action (`refreshed`, `cached`, `refresh_failed`, `lease_lost`), freshness (`current` <=180 s, `delayed` >180–300 s, `stale` >300 s, `unavailable` without valid snapshot), source_age_seconds, source_updated_utc, retrieved_utc, last_attempt_utc, refresh_in_seconds, refresh_in_progress, last_error, snapshot. Countdown is ceil(max(last_attempt+60000,retry_after,lease_until)-now), floored at zero. Freshness independent of transport success; success=true can accompany refresh_failed when state is available. Client must inspect action/error/freshness, not success alone. Thresholds provisional.

Nested snapshot: schema `praias-ipma-lightning-v1`, provider `IPMA`, simulated false, source_timestamp_raw, source_updated_utc, retrieved_utc, http_status, elapsed_ms, response_bytes, last_modified, reported_event_count, event_count, rejected_event_count, events. Events currently contain longitude, latitude, time and original properties. No normalized event identity or interpretation yet.

Extraction regex: `^\s*var data = (\{[^\r\n]*\});\s*$` with multiline flag. JSON parse; require FeatureCollection, features array, update_date. Convert timestamp to ISO UTC (append Z if no offset); reject invalid or >60 seconds future. Validate Point coordinates, finite numeric values, lon +/-180, lat +/-90 and non-null properties.time. Any rejected event rejects entire candidate snapshot. This is deliberately conservative but untested with real strikes; time field presence alone does not validate its meaning. No explicit response size cap, progressive backoff or event deduplication yet. Last-Modified is HTTP metadata, not publication time. Simulated snapshots excluded from live responses. Simulation row was reset before live deployment.

### Diagnostic access and commands

Unauthorized browser Visit returns HTTP 401 JSON Unauthorized. Missing secret returns 500; non-GET after authorization returns 405. No CORS/public route implemented. PowerShell from any directory:

```powershell
$url = Read-Host "Enter your Worker URL"
$key = Read-Host "Enter your diagnostic secret"
Invoke-RestMethod -Uri $url -Headers @{Authorization="Bearer $key"} | ConvertTo-Json -Depth 10
```

Secret entered locally; no need to share it. Avoid repeated tests now. To inspect stored row without upstream retrieval use D1 console `SELECT * FROM lightning_snapshot WHERE id=1;`. Do not reset row while a request is active. Current deployment should remain unchanged until capture analysis.

## 4. Verified Cloudflare test results (15 December, UTC)

| Test | Observed result |
|---|---|
| Initial direct Worker connectivity | HTTP 200, 37140 bytes; empty GeoJSON |
| Extraction diagnostic | 16:26:01.325 source, age 46.776 s, 156 ms, zero events/rejections |
| D1 binding | Authorized count 0 before initialization; unauthorized rejected |
| Initialization | id=1, NULL snapshot/timestamps, zero controls |
| First simulated persistent snapshot | 16:50:41.650, age 0.096 s, countdown 60 |
| Cache boundary | ages 54.584, 56.723, 58.859 s; countdown 6,4,2; unchanged timestamps |
| Five concurrent requests | 1 refreshed, 4 cached, same 16:52:31.002 source and attempt |
| Forced failure | 16:54:05 attempt; prior snapshot preserved; error recorded; countdown 120; lock released |
| Backoff across redeploy | 16:55:13 cached age163.098 countdown52; 16:55:43 delayed age193.31 countdown21 |
| Recovery | 16:56:13 refreshed, error cleared; 16:56:43 cached; 16:57:14 refreshed |
| Slow concurrent retrieval | 16:58:45.917 attempt, 16:58:51.011 source; 1 refresh, 4 cached with in-progress true and old source; 5.094 s elapsed, countdown55 |
| First live persistent retrieval | 17:00:01.940 source; 17:00:51.317 retrieval; age49.527 s; HTTP200; 303 ms; 37140 bytes; 0 events/rejections |
| Live cache | 17:01:22 cached age81.069 countdown28; 17:01:57 refreshed age116.412 countdown60; 17:02:32 cached age151.599 countdown25; same publication timestamp |

These demonstrate observed storage, throttling, nonblocking cache access and simulated failure recovery. Not a comprehensive stress test; actual IPMA timeout, HTTP429/503, dense storms, expired leases and nonempty parser behavior remain untested. PowerShell jobs approximate concurrency. No app migration or physical iPhone test in this session.

## 5. Daily Windows capture utility

Artifact `IPMA-Daily-Lightning-Check.zip` contains Check-IPMA.cmd, Check-IPMA.ps1, README.txt. Extract to permanent writable folder, double-click CMD once a day, press key to close. One direct IPMA request per launch, 20-second timeout, no Cloudflare, no Codex, no scheduler or email. First live run succeeded: source 17:08:01.8631590Z, age119.3 s, zero features. No all-clear. Daily checks reasonable for diagnostic purposes if full 24-hour retention confirmed; may miss events if retention shorter or checks separated by more than 24 hours.

Actual script inspected for this handoff: creates `captures` beside script only when nonempty OR source age >300 seconds OR age < -60 seconds; parse failures with available HTML attempt to save `error-<timestamp>.html` there. Timestamped LIVE/REPLAY subfolders contain source.html (decoded response), snapshot.json (original extracted JSON), metadata.json (mode, URL, retrieval time, raw source timestamp, count, age). Replay supported via `-ReplayFile`; never treat replay as live. The CMD wrapper pauses after execution. ZIP a complete timestamped folder and send for analysis. No need to create folder manually. Capture saving of nonempty events has not yet been observed on Windows.

## 6. Next steps — ordered, with release gates

### A. Await genuine capture; work offline where possible

1. Bill runs daily utility; if nonempty or unusual response, ZIP folder and provide it. Preserve raw files unmodified. Do not schedule monitoring. If needed, use official historical page to obtain legitimate sample without registration bypass.
2. Inspect complete GeoJSON schema, feature properties and types, coordinate order, event timestamp units/timezone, IDs, amplitude units, polarity, classification, stroke versus flash semantics. Compare viewer map and actual coordinates; verify earliest/latest event times and whether rolling retention really spans 24 hours. One sample cannot establish complete coverage; collect multiple storms/regions. Record regional selector behavior and actual endpoints. Establish whether Madeira/Azores are present, separate or unsupported. Unknown is not zero.
3. Create sanitized replay fixtures: real nonempty, empty, duplicate, malformed, out-of-order, dense, missing optional fields, DST/time boundaries. Compare parser to raw counts. Dedup only with documented ID or tested fingerprint; do not merge distinct strokes by arbitrary rounding. Normalize UTC event timestamps separately from source publication. Determine actual lag using first-seen observations; distinguish polling delay. Revisit freshness thresholds based on storm evidence.
4. Verify current IPMA legal notice, attribution/logo and permitted automated retrieval/redistribution; retain source links and date. Resolve if necessary before public release. No automated cron while unresolved.

### B. Harden Worker before production

5. Export exact deployed code and version, preserve rollback. Add explicit routes `/diagnostic` (secret) and `/lightning` (production design pending). Diagnostic can expose raw fields; app route only normalized necessary data and metadata. No secret in public JS. CORS allow exact GitHub origin and explicitly configured localhost/127.0.0.1 dev ports; handle OPTIONS without upstream request; Vary: Origin where applicable. CORS is not authentication. Bill explicitly chose a bounded public data endpoint to share the app with friends. Keep the diagnostic route secret-protected. Choose abuse protection before enabling public access; the public route is not yet implemented. Global D1 lease protects upstream but not Worker/D1 quotas. Do not assume Origin/Referer or client token embedded in app prevents abuse. Keep diagnostics restricted.
6. Add bounded response reading and serialized snapshot size limits; D1 per-row/value limits and Worker CPU limits must be checked against current official docs and actual storm data. Consider normalized bounded history or separate storage if full 24h snapshots too large. Do not silently truncate without completeness metadata. Progressive backoff with cap/jitter and Retry-After, special handling for persistent 403/429; no retry loops. Test lease expiry and stale writer fencing, database errors, same/older timestamps, malformed stored JSON, timeout during body read. Validate event timestamps, explicit coverage/retention metadata, schema version. Clamp or label future source ages; do not mark invalid future data current. Ensure simulation cannot contaminate production. Consider GET side effects, restrict routes, prevent service worker caching live responses. Log minimal diagnostics without secrets.
7. Verify free-tier limits from current Cloudflare documentation (https://developers.cloudflare.com/workers/platform/limits/ and https://developers.cloudflare.com/d1/platform/limits/). Earlier planning estimates 100k Worker requests/day, 10ms CPU, D1 5m reads/100k writes/day and 5GB storage were not freshly verified. At one upstream attempt/minute theoretical maximum 1440/day while continuously active; actual on-demand lower. Each client request can still incur Worker/D1 operations. No cron, email, paid service or extra quota use without approval.

### C. Integrate app only after gates A/B

8. Review current repository, `src/js/lightning.js`, service worker, settings, dashboard and Atmora checkout. Existing code observed in earlier review: 120s dashboard-only polling, 5s timeout, concurrent guard, credentials omit, LusoMeteo fixed URL, 6min stale rule, local dev file/sample mode; failure currently replaces snapshot with error. Preserve existing behavior until feature-flagged replacement. Do not assume repository has not changed since December 4. Shared service interface in Appendix A; use one poller per running app, parent bridge if Atmora iframe or shared module if same runtime. All foreground pages, pause hidden, resume if overdue, one request per interval, respect server countdown/backoff, no additional fetch on beach/radius/region changes for same feed. Retain last valid data with explicit stale/error state. Separate source age, retrieval age, latest event age, coverage. No fallback initially unless deliberately designed and attributed; keep old provider as rollback, not automatic double polling.
9. Normalize events to stable ID, timestampUtc, latitude, longitude, optional type/polarity/peakCurrentKa only if verified. Retain raw diagnostic data server-side or local capture, not necessarily in browser. Filter Haversine inclusive radius and selected lookback, nearest/latest independently, local expiry even without refresh. Preserve defaults 20km/30min, options 10/20/30/50/100km and 15/30/60min. Conditional tile below Refresh and Details above Current Conditions. Hide fresh empty tile; show coverage uncertainty in Refresh Details, stale retained events clearly labeled. No all-clear or safety claim. Keep official IPMA warnings separate.
10. Atmora overlay: actual geographic coordinates, high-contrast bolt glyphs, age opacity bands, optional radius ring, independent toggle, tooltips, efficient batching for dense data. Playback uses radar frame timestamp and `(asOf-trail, asOf]`, never future events, explicit incomplete history, preserve zoom/frame/toggle. No assumption 24h history until verified. See Appendix A for detailed requirements.
11. Test local Live Server, GitHub Pages actual browser, desktop Chrome/Edge/Safari, physical iPhone Safari and home-screen PWA. Verify CORS both origins, no duplicate acquisition, foreground resume, offline/429/timeout, stale source with successful retrieval, coverage unknown, radius boundaries, expiry, nearest/latest, DST, dense events, radar playback, no regression. Compare actual storm with official viewer. Feature flag and rollback to existing behavior; obtain user approval before production cutover.

### D. Deferred optional alerts

Email/Telegram/web push and Cloudflare Cron were discussed but explicitly deferred to conserve free-tier resources. No email account or provider configured. If revisited, separate reusable notification module, user opt-in, dedup/cooldown, persistent capture, stop after successful diagnostic notification, no guarantee of safety alerts. Hourly monitoring only if retention supports it and provider permits. Daily manual utility is current choice.

## 7. Handoff inventory and current status

Files available in this session: original Lightning_Integration_Plan.md, lightning.js, lightning-probe.ps1, lightning-comparison.ps1, lightning-comparison-lab.zip, final cumulative comparison JSON, browser cache lab ZIPs/reports, IPMA-Daily-Lightning-Check.zip. Preserve local raw captures and logs; do not commit secrets or generated snapshots. The exact deployed Worker source must be exported from Cloudflare; this document does not claim to have accessed the account or changed it. No Codex work required until actual app integration. Current IPMA blockers are real nonempty event evidence, coverage/reuse and public-route hardening. The access policy decision is now public data access with protected diagnostics. See sections 8–12 for subsequent evidence and priorities. The following appendix preserves the original plan verbatim for context; older status and proposals are historical and must not override this update.

## 8. Subsequent decisions — maintain LusoMeteo and prepare public IPMA access

Bill wants to share Praias with friends. Do not require friends to enter a secret or place a shared secret in the frontend. The existing Worker remains protected and unchanged. Public `/lightning` and protected `/diagnostic` are proposed separate routes. CORS is not authentication. Use a global D1 acquisition lease, bounded responses, native rate limiting if available on the free plan, and a short (proposed 10–15 seconds) edge cache for public state only if freshness and cache isolation can be demonstrated. Edge caching may reduce D1 operations but does not necessarily reduce Worker invocation counts. Verify current limits, geographic rate-limit behavior, cache semantics and legal reuse before release. Never cache diagnostic responses publicly. No scheduled triggers or new infrastructure have been enabled.

For planning, client requests/day approximately equal active clients × foreground hours × 60 at one-minute intervals (20 clients × 12 hours = 14,400 requests/day). This is an illustrative workload, not measured traffic or a guarantee of free-tier compliance. Upstream attempts remain globally bounded by the lease; public abuse can still exhaust quotas. Handle 429/503 and quota exhaustion without uncontrolled retries. Preserve rollback and explicit stale/unavailable states.

### Immediate LusoMeteo maintenance (Codex task reported in progress)

Keep LusoMeteo operational until direct IPMA acceptance. Bill corrected the earlier proposal to leave LusoMeteo untouched: it needs the origin-specific time-bucket URL to avoid observed stale responses and CORS cache contamination.

```js
const bucket = Math.floor(Date.now() / 60000);
const url = new URL("https://lusometeo.com/wp-json/luso-meteo/v1/descargas");
url.searchParams.set("client", window.location.origin);
url.searchParams.set("slot", String(bucket));
```

Same origin/minute must yield identical URL; different origins distinct. No random cache buster or beach/region parameter. Fetch with `cache: "no-store"`, `credentials: "omit"`, no unnecessary custom headers, bypass stale service-worker caching. One shared snapshot and one foreground poller per runtime, 60-second interval across all foreground pages, pause hidden, resume if overdue, five-second timeout, prevent overlap, throttle manual refresh. No extra request on navigation, beach, radius or lookback changes. Retain last valid snapshot and its original timestamps on failure; track last attempt/error separately. Honor Retry-After and backoff. Distinguish source publication, provider retrieval, app retrieval and event timestamps. Provisional LusoMeteo freshness: <=8 min current, >8–12 min delayed, >12 min stale, no valid snapshot unavailable. These differ from direct IPMA's provisional 3/5-minute thresholds. Preserve local sample/dev controls and local event expiry. No unrelated refactor, dependency, Worker change or deployment requested. Test mocked cases first, then actual local and production browser origins, iPhone, failure recovery and regressions. Codex completion, exact repository changes and release status remain unknown.

## 9. EUMETSAT investigation — four standalone browser laboratories

All tests below were performed on 15 December 2026 using standalone HTML opened with `file://`. No Cloudflare, Codex or paid service was needed. This establishes access in the tested desktop browser, not necessarily GitHub Pages or iPhone Safari. Reports are cumulative within a session; use the final report rather than summing intermediate exports. No live storm over Portugal has yet been confirmed by these tests.

### 9.1 Endpoint and discovery (v1 and v2)

Service: `https://view.eumetsat.int/geoserver/ows`; product page: https://view.eumetsat.int/productviewer/productDetails/mtg_fd%3Ali_afa . WMS 1.3.0 layer `mtg_fd:li_afa`, title LI Accumulated Flash Area - MTG-I - 0 degree; style `mtg_li_afa`; queryable=1. CRS:84 uses longitude, latitude order. EPSG:4326 also advertised; WMS 1.3 axis order differs, so do not substitute blindly. Advertised geographic rectangle -70 to +70 degrees in both axes includes mainland, Madeira and Azores; this is not proof of actual detection coverage, sensitivity or quality throughout that rectangle. Layer abstract describes optical flash footprint accumulation, uniform emission representation and nominal FCI 2 km grid; actual effective resolution and geolocation uncertainty vary, particularly away from nadir. Do not equate optical flashes with ground-network discharges.

Initial v1 regional tests: mainland [-10,36,-6,42.5], Madeira [-18,31,-15,34], Azores [-32,36,-24,41], 512×512 transparent PNG. HTTP 200, 5617 bytes each, no active alpha pixels; elapsed 330/335/832 ms. Empty imagery does not establish coverage. WMS capabilities parser initially misclassified XML as an exception; v2 retained raw XML and corrected root exception handling. WMS discovery HTTP 200, 282238 bytes, 200 ms; 116 named entries, sole identified lightning layer above. WCS 2.0.1 HTTP 200, 560807 bytes, 598 ms; WFS 2.0.0 HTTP 200, 119440 bytes, 70 ms. No matching lightning coverage/feature type identified in those returned documents; WCS keyword on WMS layer is not proof of a usable numeric coverage endpoint. Do not treat absence in discovery as proof that no other data access exists.

WMS time dimension at discovery: `2025-05-30T15:00:00.000Z/2026-12-15T17:25:00.000Z/PT5M`, default `2026-12-15T17:25:00Z`, nearestValue=1. At discovery 17:37:59 UTC this was about 13 minutes old. This single metadata observation is not a measured publication-latency distribution and is not directly comparable with IPMA/LusoMeteo publication age. Advertised historical interval is about 18.5 months, not verified complete archive availability.

Positive control: Africa bbox [10,-8,35,8], 512×512, default time, HTTP200, 375 ms, 23759 bytes, 7421 active pixels (2.83%). Explicit 17:25 later reproduced size and active count. No need to wait for a Portuguese storm to test basic mechanics.

Example GetMap parameters:

```text
service=WMS&version=1.3.0&request=GetMap&layers=mtg_fd%3Ali_afa&styles=&crs=CRS%3A84&bbox=10,-8,35,8&width=512&height=512&format=image%2Fpng&transparent=true&time=2026-12-15T17:25:00.000Z
```

Use URLSearchParams to encode values. Preserve exact request bounds, dimensions and timestamps in diagnostics. Do not infer frame identity solely from HTTP success.

### 9.2 Focused temporal and numerical tests (v3)

Final report `eumetsat-lightning-report-v3 (1).json`, started 17:40:55 UTC. Earlier partial report contained only first two tests; final report includes all ten attempted requests.

| Request | Result | Elapsed | Active pixels |
|---|---|---:|---:|
| 17:25 explicit | HTTP200 PNG 23759 bytes | 1794 ms | 7421 |
| 17:20 explicit | HTTP200 PNG 24153 bytes | 1012 ms | 8010 |
| Previous day | AbortError / timeout | — | unknown |
| 17:23 off-grid | HTTP200 PNG 24153 bytes | 929 ms | 8010 |
| 2020-01-01 outside range | HTTP200 XML 465 bytes, InvalidDimensionValue | 184 ms | unavailable |
| Default latest | HTTP200 PNG 22591 bytes | 3069 ms | 6784 |
| Pale yellow GetFeatureInfo | HTTP200 JSON, RGB 254/249/189 | 842 ms | n/a |
| Deep red GetFeatureInfo | HTTP200 JSON, RGB 177/0/38 | 492 ms | n/a |
| Transparent GetFeatureInfo | HTTP200 JSON, RGB 0/0/0 | 804 ms | n/a |
| Legend | HTTP200 PNG 6324 bytes | 375 ms | n/a |

Decoded RGBA comparison: 17:20 versus 17:25 differs at 8560 of 262144 pixels; 17:23 versus 17:20 differs at zero pixels; default versus 17:25 differs at 8242. Thus off-grid 17:23 silently returned the 17:20 raster even though 17:25 is closer. Do not infer a universal floor rule from one test. Request advertised five-minute timestamps; even on-grid missing observations could be substituted. Test missing/on-grid and future timestamps and investigate actual returned observation identity. Out-of-range XML error must be parsed even with HTTP200; no nearest match found. Previous-day timeout is inconclusive, not proof archive unavailable. Default frame time is not independently known.

GetFeatureInfo returned rendered RGB bands only, geometry null, not original flash counts. Deep-red image RGB 177/1/38 versus returned 177/0/38 demonstrates small color differences. Transparent RGB zero does not establish scientific zero versus no data. JSON timeStamp around 17:41:38–39 is response metadata, not observation time. No reason to issue routine per-pixel GetFeatureInfo requests. Original scientific data access remains open.

All successful GetMap responses, including default latest, advertised `Cache-Control: max-age=604800, must-revalidate` (seven days). This is a cache policy, not proof of actual stale default reuse. Never use a stable default latest URL as the production live acquisition strategy. Discover latest time from fresh metadata, request explicit time, cache immutable historical frames where appropriate; consider corrections/revalidation. Avoid arbitrary off-grid requests and avoid random cache busting of historical imagery. Fresh metadata behavior remains untested.

Legend URL: `https://view.eumetsat.int/geoserver/ows?service=WMS&version=1.3.0&request=GetLegendGraphic&format=image%2Fpng&width=640&height=80&layer=mtg_fd%3Ali_afa`. Legend embedded as base64 in final report. Earlier session inspection described accumulated flash area count per five minutes; use the actual legend, not the illustrative reconstructed gradient from chat. Do not assume a linear mapping of RGB or palette position to counts, or treat a saturated color as an exact count. Exact numeric mapping remains unvalidated. Original scientific data preferable.

### 9.3 Practical proximity laboratory (v4)

Artifact `EUMETSAT-Lightning-Proximity-Lab.zip` contains standalone HTML. Territory presets Africa/mainland/Madeira/Azores; editable reference coordinates or image click; radius 10/20/30/50/100 km; window 5/15/30/60 min; local 240 km or regional view; explicit UTC or latest advertised; 60-second historical request timeout; JSON export. Original legend and 487 sampled RGB palette entries included according to implementation handoff. Reports relative palette position and RGB matching error, not calibrated counts. Composite uses provisional color-based maximum selection, not scientific accumulation. No coastline basemap. Syntax and ZIP integrity checked during creation; desktop execution now demonstrated by report.

Final report `eumetsat-proximity-report.json`, started 17:45:43 UTC. Three runs, five image retrievals, all HTTP200 PNG. Total reported payload sizes 81789 bytes (81.789 kB), mean elapsed 362.6 ms. These are reported image bytes, not measured network transfer including headers; cache reuse may have contributed to timings. Four unique URL requests (one repeated). No metadata discovery performed in this report.

| Run / frame | View | Elapsed ms | Bytes | Active pixels |
|---|---|---:|---:|---:|
| 1 / 17:25 | Local | 472 | 14476 | 50296 |
| 2 / 17:25 | Local | 431 | 14476 | 50296 |
| 2 / 17:20 | Local | 152 | 14889 | 56004 |
| 2 / 17:15 | Local | 335 | 14189 | 42759 |
| 3 / 17:25 | Regional | 423 | 23759 | 7421 |

Local bbox [17.730638275225477,-2.249136690647482,19.88936172477452,-0.09086330935251796]; reference lat -1.17, lon 18.81. Same local 17:25 hash repeated; regional hash matches v3. Local rendered pixel spacing about 0.47 × 0.47 km versus regional 5.43 × 3.47 km (about 86 times more rendered pixels per unit area). This is oversampling of the source grid, not a gain in native instrument resolution. Local active image fractions 16.31%, 21.36%, 19.19% for 17:15/20/25. These are spatial rendered coverage fractions, not flash counts or directly comparable across different extents.

Final regional analysis: radius 50 km fully within image, 1/1 frames successful, 7421 active composite pixels, 240 within radius. Nearest active rendered pixel center 0.439143 km, bearing 118.344 degrees (ESE), lat -1.171875, lon 18.8134765625. Peak palette position 0.909465, RGB error 1.414214. Rendered pixel dimensions 5.4283 × 3.4748 km. Distance is a calculation to pixel center, not a strike location or sub-kilometre scientific accuracy. Relative palette position is not a probability, percentage of maximum flash count or hazard level. The report retains retrievals for all runs but only the final analysis object; local versus regional proximity and 15-minute composite output cannot be compared from this report. Correct this flaw before next testing.

## 10. Proposed complementary architecture and display semantics

Keep three distinct provider paths: existing LusoMeteo event feed (maintenance/rollback); direct IPMA event feed (candidate replacement after gates); EUMETSAT satellite raster (independent supplementary layer). Do not combine counts or deduplicate satellite pixels against ground-network events. Do not imply agreement between sources is required for safety. Atmora can have independent event-marker and satellite accumulated-flash-area toggles with source attribution, legend and timestamps. Praias can optionally show satellite-detected electrical activity separately from the IPMA discharge count, subject to acceptance. No production integration authorized by these diagnostic results alone.

Raster frame contract proposed: provider, layer, requestedTimeUtc, verifiedObservationTimeUtc (nullable), retrievalTimeUtc, bounds, CRS, width, height, image/hash, availability, coverageQuality (unknown until established), error and substitution status. Cache by layer/style/CRS/bounds/dimensions/explicit time; reuse frames across playback and rolling composites; bounded memory/IndexedDB only after device testing. Use one metadata refresh loop per runtime, no background polling; retrieve new imagery only when a new advertised timestamp appears or viewport needs a different raster. Local analysis radius changes should reuse an image if coverage sufficient. Beach changes outside cached bounds require new imagery, unlike the global event feed. Consider fixed regional tiles or snapped local extents to reduce arbitrary cache keys; not yet designed or tested. No extra Cloudflare service assumed for WMS.

Pixel center formula for CRS:84: lon = west + (i+0.5)*(east-west)/width; lat = north - (j+0.5)*(north-south)/height. Use Haversine distance and initial bearing; distinguish nearest center from nearest pixel footprint. Validate map projection/reprojection and antimeridian handling where applicable. Effective uncertainty must include source grid, satellite viewing geometry, cloud-top/parallax and rendering/resampling, not just output pixel size. If location lies within rendered activity or uncertainty dominates distance, show 'Electrical activity overhead or nearby'; avoid precise bearing in that case. Round distances conservatively, validate synthetic boundaries, never present an exact ground-strike distance. Do not use pixel count as flash count. Relative intensity only after palette validation; use explicit source legend and qualitative labels if justified. Transparent areas may mean no detection or no data; never an all-clear.

Rolling 15/30/60-minute view uses 3/6/12 distinct five-minute frames if timestamps represent those intervals (confirm interval start/end semantics). Composite may show union of detected areas or maximum rendered intensity, explicitly labelled; do not sum overlapping pixels or frame values as unique flashes. Preserve individual frame identity and report missing/substituted frames. Playback must not include observations later than the radar frame; use explicit time alignment and coverage indicators. Latest satellite time may lag IPMA and radar; display independently. Keep official warnings separate and retain safety language in Appendix A. No predictive alerts from unvalidated imagery.

## 11. Remaining investigations — prioritized independent work

1. **Historical Portuguese positive controls.** Find documented storms since 30 May 2025 with UTC dates/times, location and trustworthy source evidence; prioritize western Azores (Flores/Corvo), central (Faial/Pico/Terceira), eastern (São Miguel/Santa Maria), Madeira and mainland. No specific storm date has yet been verified for this experiment. Request a small number of explicit five-minute frames around documented activity, with longer timeout and exact bounds; compare against official observations where available. Do not infer detection efficiency from one storm. Record archive timeouts, missing/substituted frames and region-specific uncertainty. Avoid large blind archive scans.
2. **Original scientific data.** Investigate EUMETSAT Data Store Lightning Flashes (LFL; catalogue link in Appendix A) and Accumulated Flash Area (AFA), plus filtered events if relevant. Verify exact collection identifiers, current data policy, account/authentication requirements, permitted automated reuse, file size, packaging cadence, publication latency, geographic subsetting, CORS and browser-compatible NetCDF/HDF5 decoding. Earlier catalogue observations suggest ten-minute files; not independently validated in this revision. Obtain one permitted sample and inspect schema, units, time/coordinates, quality flags, fill values and flash identity. Determine whether direct browser access is feasible without exposing credentials; if not, evaluate free alternatives without deploying a backend or paid service. Do not assume WCS/WFS availability from WMS keywords. If original flash data are practical, reassess Praias architecture before investing in palette inversion.
3. **Lightweight live metadata.** Investigate layer-specific capabilities or other documented time inventory endpoint; avoid repeatedly downloading full 282 kB capabilities. Verify response freshness/cache headers, latest advertised frame, exact actual time identity, interval semantics, publication latency distribution and gap behavior. Test several supervised publication cycles with minimal requests, no scheduled monitoring. Conditional requests only if supported; use explicit historical timestamps for imagery. If no lightweight endpoint exists, evaluate infrequent capabilities refresh aligned with publication cadence and permitted usage. No claim that a suitable endpoint has been found yet.
4. **Next proximity lab revision.** Retain immutable analysis per run and settings (reference, radius, window, bounds, dimensions, frame times, composite statistics, nearest footprint/center, uncertainty, palette errors, completeness). Add separate retrieval/analysis controls, cache reuse, compare same time and reference at different extents/resolutions, synthetic geometry tests, verified historical presets, fresh metadata test and longer archive timeout. Capture processing elapsed time and supported memory diagnostics (browser memory APIs may be unavailable, particularly Safari). Keep requests finite, sequential, cancelable, no auto-polling; stop on throttling and honor Retry-After. Export full cumulative report with explicit completion state. Do not re-run completed experiments unnecessarily. Verify palette against actual legend and original data if available. Include transparent/no-data tests, not only positive control.
5. **Device and production-origin acceptance.** Test desktop Live Server, actual GitHub Pages origin, physical iPhone Safari and installed PWA. Check fetch/CORS, canvas readback, image decoding, crypto hash availability, memory for 12 frames, CPU/processing time, responsiveness, offline/stale handling, foreground resume, no duplicate requests, map alignment and accessibility. file:// desktop success is not sufficient. No production deployment until coverage, reuse, latency and display semantics are accepted.
6. **Parallel IPMA path.** Continue daily Windows manual capture (one request per launch). Analyze first genuine nonempty sample before changing parser or opening public Worker route. Verify historical/alternate regional viewers and legal reuse. Keep existing LusoMeteo functioning and verify Codex maintenance independently. No automatic fallback or simultaneous redundant polling without explicit design.
7. **Deferred adjacent Atmora research.** Cloud-top height, atmospheric instability, satellite precipitation (especially offshore and island radar gaps), high-resolution infrared, fire radiative power and sea surface temperature are candidate products only. Verify actual layer identifiers, semantics, latency, coverage and reuse before proposing integration. No additional product retrieval tests conducted here.

## 12. Updated evidence inventory and release status

Artifacts: `EUMETSAT-Lightning-Lab.html/.zip`, `EUMETSAT-Lightning-Lab-v2.html/.zip`, `EUMETSAT-Lightning-Lab-v3.html/.zip`, `EUMETSAT-Lightning-Proximity-Lab.html/.zip`. Reports: `eumetsat-lightning-report (2).json` (v1 final), `eumetsat-lightning-report-v2 (1).json` (v2 final with raw capabilities), `eumetsat-lightning-report-v3 (1).json` (v3 final with legend), `eumetsat-proximity-report.json` (v4 three runs). Retain raw reports locally; intermediate cumulative files are not independent samples. Earlier IPMA/LusoMeteo artifacts listed in section 7 remain relevant. No secrets included. This revision uses existing diagnostic evidence, not fresh external research or a new live test.

| Workstream | Status |
|---|---|
| Existing LusoMeteo | Origin/minute bucket maintenance reported underway in Codex; completion unverified |
| Direct IPMA Worker | Protected live empty-snapshot tests passed; unchanged |
| Public Worker data route | User-approved design direction; not implemented |
| Real IPMA event capture | Pending |
| EUMETSAT WMS browser imagery | Positive African control, explicit consecutive frames and pixel processing demonstrated |
| EUMETSAT numerical WMS | RGB only through tested GetFeatureInfo; no original numeric grid |
| EUMETSAT archive | Same-day frames retrieved; previous-day timeout; long archive not verified |
| EUMETSAT proximity | Functional pixel-center calculation; scientific uncertainty and per-run reporting unresolved |
| Portuguese satellite coverage | Advertised bounds include territories; positive regional detection unverified |
| Latest metadata and latency | One advertised default observed; robust live discovery and cadence unresolved |
| Original satellite data | Research pending |
| iPhone / production browser | Acceptance pending |
| Alerts / cron | Deferred; no additional quota use |

Recommended immediate order: historical Portuguese storm evidence, original scientific data access, lightweight metadata discovery; then targeted v5 laboratory and iPhone acceptance. These are proposed tasks, not completed research. No changes to Praias, Atmora, Cloudflare or external services were made while preparing this revision. Appendix A below is preserved verbatim and is historical; current decisions and evidence in sections 1–12 take precedence.

---

## 13. Continuation checkpoint — 29 December 2026 (latest precedence)

### Read this first in the next conversation

The project has moved from source discovery to preparation for experimental integration. Do not repeat the connectivity experiments or rebuild the Cloudflare infrastructure. Prioritize direct IPMA through the existing Worker, then complementary EUMETSAT imagery. Earlier sections retain the detailed evidence and original plan; this checkpoint supersedes their sequencing where they require all validation before any development. Experimental development is not approval for public release or default-provider cutover. No fresh live checks or repository inspection were performed on 29 December; the last documented operational evidence is from 15 December. Confirm any intervening changes with Bill or the actual repository/deployment before editing.

### Current state at a glance

| Component | Completed | Next action |
|---|---|---|
| LusoMeteo | Existing browser integration; origin/minute bucket tested | Verify Codex maintenance completion and actual deployed behavior; keep as default and rollback |
| Direct IPMA | 26 paired requests per provider; direct source age 79.84 s vs 195.81 s; all empty | Obtain real nonempty sample and compare semantics/coverage |
| Cloudflare | Existing protected Worker `praias-lightning`, D1 `praias-environment`, binding `DB`; persistent snapshot, global lease, throttling and simulated recovery tested | Export deployed source; prepare hardened public route, keep protected diagnostics |
| EUMETSAT | Four labs; direct browser WMS, positive African imagery, explicit frames, RGB analysis, geographic proximity proof of concept | Develop independent experimental service; solve live timestamp discovery and validate Portuguese coverage |
| Praias/Atmora | Existing lightning dashboard via LusoMeteo; proposed satellite and direct-IPMA integration | Inspect latest source before changes; no new integration confirmed |

### A. Direct IPMA: first implementation priority

1. Ask Bill for the latest Praias source ZIP and exact deployed Worker source (not credentials). Inspect the current lightning service, service worker, settings, dashboard and Atmora bridge. Verify whether the LusoMeteo Codex change was completed. Do not infer completion from the earlier instruction. Keep its origin-specific minute bucket (`client=window.location.origin`, `slot=Math.floor(Date.now()/60000)`) and one foreground poller if implemented correctly.
2. Prepare a versioned Worker revision with `/diagnostic` protected by the existing `DIAGNOSTIC_KEY` and `/lightning` as the eventual public normalized data route. Bill explicitly wants friends to use the PWA without a secret. Do not embed a token in frontend code. Keep the existing D1 lease, single global snapshot, 60-second minimum attempt interval, 15-second lease, five-second upstream timeout, retained last valid snapshot and Retry-After-aware backoff. Preserve a rollback copy. Do not deploy or open the route until Bill approves and reuse conditions are resolved.
3. Design bounded public access: exact production/dev CORS origins, OPTIONS without upstream acquisition, request rate limiting and global upstream protection; CORS is not authentication. Evaluate current free-tier limits, CPU and D1 payload size against dense data. Rate limiting and short edge caching are proposed, not deployed; cache hits do not necessarily eliminate Worker invocations. Avoid unbounded per-client state, background cron and unnecessary paid services. Protect against malformed/oversized snapshots, stale writers and persistent provider failures. Preserve timestamps and completeness; never silently truncate.
4. Develop and test the provider adapter offline against synthetic fixtures and existing empty snapshots. Mark synthetic data explicitly. Add opt-in experimental provider selection and a temporary comparison mode (LusoMeteo versus direct IPMA), not simultaneous polling by default. Keep existing radius/lookback and nearest/latest metrics. Compare publication time, event time, counts, geographic coverage and matched events only once real observations exist. Do not assert the two feeds are identical simply because both derive from IPMA.
5. Continue the manual Windows capture utility when convenient, or obtain legitimate historical nonempty samples. Validate raw event timestamps, IDs, classification, polarity/amplitude, retention, duplicates, malformed fields, mainland/Madeira/Azores coverage and actual event lag. The 116-second mean improvement is source publication age, not proven strike delivery improvement. All earlier paired samples were empty. Verify reuse/attribution and recurring access conditions. Only after these gates, public route approval and desktop/iPhone acceptance should direct IPMA become the default. Keep LusoMeteo as rollback.

### B. EUMETSAT: independent complementary development

Do not wait for a thunderstorm to write an experimental module. Do not replace individual discharge counts with raster pixel counts. Atmora can display a transparent accumulated-flash-area overlay; Praias can separately show approximate nearby electrical activity. Default disabled until accepted. No additional Worker is assumed for direct WMS; browser access was demonstrated from desktop file://, not yet production origin or iPhone.

- Use the existing tested endpoint `https://view.eumetsat.int/geoserver/ows`, WMS 1.3.0, layer `mtg_fd:li_afa`, CRS:84, transparent PNG, explicit five-minute UTC TIME. Default latest URL has seven-day cache headers and unverified observation identity. Off-grid time silently returned an earlier frame. Never label requested time as independently verified observation time. Resolve lightweight metadata discovery, freshness, interval semantics and gaps before enabling live mode. Historical explicit mode can be developed first.
- Cache immutable historical frames by layer/style/CRS/bounds/dimensions/time; bound memory and reuse across compatible Praias/Atmora views. One new frame per new advertised observation, not repeated full downloads. A 30-minute composite needs six distinct five-minute frames initially; preserve missing/substituted-frame status. Radius changes within cached bounds require no fetch; beach changes outside bounds may require a new raster. Pause hidden, cancel obsolete requests, avoid overlapping acquisition. Use local imagery for proximity and regional imagery for map overview, subject to device testing.
- Preserve distinct source semantics: IPMA ground-network discharges versus satellite optical accumulated flash area. Use approximate nearest rendered footprint/center, uncertainty from native grid, viewing geometry, parallax and resampling; show overhead/nearby rather than spurious sub-kilometre precision. Relative palette intensity remains experimental, no exact count. Composite union or max intensity only, never sum pixels as unique flashes. Transparent/empty is not proof of no lightning or coverage. Keep official warnings separate.
- Correct v4 export defect: retain complete immutable analysis per run, not just final run. Compare local/regional distances using identical reference/time; record actual processing time, coverage, frame identity, palette error and composite completeness. Reuse prior reports rather than rerun discovery. Test documented Portuguese storms (Azores first, then Madeira/mainland), archive retrieval, latest metadata, production CORS and physical iPhone Safari/PWA. Investigate original LFL/AFA scientific data in parallel; no exposed credentials or assumption that WCS offers numerical data. Scientific data investigation is not a prerequisite for experimental imagery development.

### C. Acceptance and release gates

Offline development can begin now; public deployment and default-provider migration remain gated. Verify current provider reuse terms and attribution, actual nonempty IPMA parsing and region coverage, public Worker security/quota behavior, source freshness and failure handling, foreground resume, stale/offline states, no duplicate requests, inclusive radius boundaries, independent nearest/latest events, Atmora playback excluding future observations, and no regression to existing dashboard. Satellite live mode additionally needs reliable time discovery and explicit uncertainty. Do not promise safety, all-clear, or background alerts. Preserve user approval before production changes. No cron, email monitoring, paid services or unnecessary Codex usage.

### D. Suggested first prompt for a new conversation

> Resume Praias de Portugal / Atmora lightning integration from this cumulative handoff. Use section 13 as the current checkpoint and earlier sections as evidence. Prioritize direct IPMA through the existing Cloudflare Worker and D1, retaining LusoMeteo as default/rollback until validated. Verify the current repository and deployed Worker source before editing; ask me for these if unavailable, never ask for the secret. Prepare a bounded public route and experimental provider adapter, with offline tests and explicit release gates. Then prepare the independent EUMETSAT WMS service for optional satellite activity and Atmora playback. Reuse completed research, minimize context and credit use, use free services only, avoid unnecessary live requests, no cron or production deployment without approval. Update this cumulative handoff after each material checkpoint.

### E. Files to bring forward

This handoff includes the full previous revision and historical Appendix A. Keep the final cumulative comparison JSON `lightning-comparison-20261215-161118(6).json`, `IPMA-Daily-Lightning-Check.zip`, final v2/v3 EUMETSAT reports (filenames in section 12), `eumetsat-proximity-report.json`, and `EUMETSAT-Lightning-Proximity-Lab.zip` available if detailed replay is needed. The current conversation has these artifacts; a new conversation may require reattachment. The latest Praias repository and exact deployed Worker source are not included in this document. Do not share credentials. No code, external services or deployment changed in preparing this checkpoint.

---

# Appendix A — Original integration plan (historical, preserved verbatim)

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


## 30 December 2026 — offline Worker checkpoint
Exact deployed Worker source supplied by Bill in conversation; inspected against documented lease and D1 design. Experimental replacement in `Praias_Lightning_Worker_Lab.zip` preserves schema and protected root, adds protected /diagnostic and disabled-by-default /lightning, exact-origin CORS, required public limiter binding, bounded upstream body (2 MB) and serialized snapshot (1 MB), corrupt JSON handling and sanitized public fields. Node 22: 14 offline assertions passed (parser, freshness, bounds and route guards). No D1 integration/concurrency or real upstream tests in this revision; fixed backoff retained, progressive backoff pending. Public raw event time and coverage remain unvalidated. No deployment, live request or new quota verification. Next: mocked D1 acquisition/failure tests, verify limiter configuration and actual CPU, recover KNMI real fixture and Phase 2B contract. Preserve LusoMeteo and release gates.

## 30 December — offline lifecycle checkpoint
Node 22: original 14 assertions and 12 new lifecycle checks passed. `lifecycle.mjs` mocks D1 conditional updates and upstream fetch, with controlled clock and blocked concurrent retrieval. Five concurrent requests produced one upstream call; four cached responses indicated active lease. Minimum interval, 429 Retry-After (240 s), backoff, malformed and older source rejection, retained snapshot, recovery and stale-writer fencing passed. Mock SQL behavior is not independent validation of actual D1 execution. No deployment, network requests or schema changes. Progressive backoff, real storm validation, actual Worker CPU and public rate-limiter configuration remain pending. KNMI decoding benchmark not performed; original representative files and integration contract needed. Next: test isolated Worker with actual D1 semantics before production change.

## 30 December — progressive backoff continuation
Experimental Worker now persists failure streak in existing last_error prefix `[failures=N]` (no migration). Base delays 120, 240, 480, 960, 1800 seconds, capped positive jitter up to 10%, larger valid Retry-After wins; successful publication resets streak. Existing lease fencing and public-disabled default preserved. Node 22.16.0: 14 parser/route assertions, 14 mock lifecycle checks, 9 policy assertions passed (37 total). Actual D1, Cloudflare CPU, storm coverage, reuse and public limiter remain release gates. No deployment or live weather request.

## 30 December — independent follow-up checkpoint
Re-ran current 37 JS lightning checks successfully. Added eight local SQLite checks using exact SQL extracted from Worker, including eight independent concurrent connections (one winner), token fencing for success/failure, 60-second boundary, retained snapshot and retry deadline. Local SQLite is not actual D1. Removed obsolete duplicate Worker files from ZIP and corrected README. No Worker deployment or schema changes. KNMI adapter replay rerun: 57 frames, 4,104,000 cells, median 4.79 ms/max 25.23 ms Node wall time, four negative tests. Audited all 174 original HDF5 files (57 each mask/height/COT, three zenith); each scientific field float32, shape 1×300×240, one gzip chunk, no shuffle or Fletcher32. A restricted decoder is plausible but must parse metadata, not fixed offsets; no HDF5 WASM library found locally. Browser compact replay harness prepared; Chromium local HTTP blocked by administrator, no browser timing. Actual original HDF5 browser/Worker benchmark still pending. No new external requests, paid resources or Codex. Both ZIPs rebuilt and integrity checked. Next: permitted isolated Worker runtime benchmark, actual D1, browser HDF5 library and provider release gates.

## 30 December — subsequent satellite-only checkpoint
No changes to lightning implementation or release gates in this checkpoint. KNMI restricted decompression experiment completed independently; see Praias_Data_Services_Handoff.md. Lightning offline checks remain previously reported, not rerun here.
