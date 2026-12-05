# PraiasPortugal — Beach discovery, routing and Atmora integration

## Catalogue and tide-planning dependency

Before finalizing tidal coverage, complete the intended beach list and verify stable IDs, coordinates and area relationships. See the [detailed tide production plan](Tide_Production_Implementation_Plan.md). Keep routing access/parking coordinates distinct from beach coordinates and offshore tidal-model samples. Tidal settings and source assignments belong in a separate reviewed mapping; users never choose a tidal station. This does not authorize catalogue or routing changes.

**Engineering handoff for Codex | 5 December 2026**

**Expanded planning follow-up:** See [Beach finder, Atmora map and cloud-loading plan](Beach_Finder_Atmora_and_Cloud_Loading_Plan.md) for the user's subsequent interface requirements, review of both current checkouts, automatic layer behavior, and satellite-loading discussion. Where priorities differ, that follow-up supersedes this initial proposal (in particular, five recent beaches are now part of the proposed first milestone). Both documents are planning material, not authorization to implement.

## 1. Objective and existing architecture

Expand Praias de Portugal toward national beach coverage without making its dropdowns unwieldy. Preserve existing region → area → beach selection and favourites. Recently viewed beaches are optional and low priority. The user intends to incorporate Atmora, which already has a baseline map with cloud and rain overlays and an as-yet untested lightning layer. Reuse that map for beach discovery rather than introducing a second mapping engine. The current source code of both applications must be inspected before implementation; this document is a proposal, not a description of changes already made.

The current catalogue contains 35 beaches: 6 in Oeste (Torres Vedras) and 29 in Lisboa (12 Oeiras, 17 Cascais). Five areas are Santa Rita, Porto Novo, Santa Cruz, Oeiras and Cascais. Beach records contain `id`, `name`, `region`, `municipality`, `district`, `latitude`, `longitude`. Area records contain `id`, `name`, `region`, `municipality`, `district`, `beaches` (beach IDs). Preserve IDs, schema and favourite associations. No catalogue or application files were modified in this investigation.

## 2. Diagnostic and measured results

A standalone dependency-free HTML diagnostic (`PraiasPortugal-routing-diagnostic.html`, also distributed as ZIP) embeds all 35 beaches. It supports preset/manual/current-location origins, radius filtering, batch routing, sortable results, snap-distance flags, navigation links and JSON export. It uses the public OSRM Table endpoint, without an API key.

Source reports: `Pasted text(20261204-190559).txt` (Windows, 4 Dec) and `PraiasPortugal-routing-report.json` (iPhone, 5 Dec). Exact mobile origin omitted here for privacy.

| Metric | Windows Chrome | iPhone Edge |
|---|---:|---:|
| Destinations | 35 | 35 |
| Successful routes | 35 | 35 |
| Batch requests | 1 | 1 |
| HTTP / OSRM status | 200 / Ok | 200 / Ok |
| Measured request time | 223 ms | 421 ms |
| Secure context | Yes | Yes |
| Destination snaps >200 m | 0 | 0 |
| Mean road/direct ratio minus 1 (unweighted) | 33.2% | 33.8% |

Windows used Lisbon preset; mobile used a different Lisbon origin. The mobile report does not explicitly record whether the current-location button was used. Do not treat the two latency samples as a controlled device benchmark or SLA. Routing is performed remotely, not on the device. Both reports have identical destination snaps: mean 48.9 m, median 40.0 m, 33 within 100 m, 2 between 100 and 200 m. Largest: Santa Rita Sul 134.8 m, Dafundo 126.4 m, Guincho 92.1 m, Cruz Quebrada 87.9 m, Cresmina 82.7 m. The 200 m review threshold is provisional; short snaps do not prove legal or convenient parking/access.

Examples from Windows report:

| Beach | Direct km | Road km | Drive min |
|---|---:|---:|---:|
| Algés | 8.48 | 12.39 | 12.68 |
| Cruz Quebrada | 10.11 | 13.54 | 12.92 |
| Caxias | 11.99 | 21.58 | 20.61 |
| Paço de Arcos | 14.12 | 19.26 | 17.10 |
| Carcavelos | 17.66 | 23.57 | 19.80 |
| Física | 50.75 | 67.36 | 59.93 |

Caxias is fifth closest by direct distance but outside the first ten by driving time. This establishes the usefulness of road-based ranking. Distances are along OSRM's calculated fastest route, not necessarily the shortest road route; duration excludes live traffic and walking/parking time. Actual journey accuracy remains unverified.

## 3. Routing API contract

Tested endpoint pattern:

```text
https://router.project-osrm.org/table/v1/driving/{originLon},{originLat};{dest1Lon},{dest1Lat};...?sources=0&destinations=1;2;...&annotations=distance,duration
```

Coordinates are longitude,latitude (not latitude,longitude). One source and N destinations yields a 1×N matrix for `distances` (metres) and `durations` (seconds). Map matrix columns to the exact ordered input beach IDs, not names or sorted UI rows. `sources` and `destinations` waypoint arrays provide snapped `location`, `distance` (metres), and road `name`. Convert units for display only. Preserve null/unreachable values; never coerce null to zero. Validate HTTP success, JSON `code === 'Ok'`, matrix dimensions and finite nonnegative numbers. Handle partial results and malformed responses. Do not enable estimated fallback speeds and label them as real routes.

Documentation reference: https://project-osrm.org/docs/v5.24.0/api/#table-service (reference for implementation; production policy not verified in this investigation).

## 4. Proposed integration architecture

Inspect latest Atmora and PraiasPortugal repositories first. Identify map library, initialization lifecycle, panes/layers, weather animation, selection handlers, catalogue loader, favourite persistence, settings, service worker and cache versioning. Reuse the existing map engine. Avoid duplicating map instances or introducing Leaflet/MapLibre unless the current implementation actually requires it. If Atmora remains standalone, consider a shared versioned module rather than divergent copies; exact packaging depends on existing repositories.

Suggested responsibilities (names illustrative, not mandated):

- Map controller: map lifecycle, viewport, layer registration, selection, geolocation marker.
- Atmora weather layers: clouds, rain, lightning (validate separately), opacity, animation and timestamps.
- Beach layer: catalogue markers, clustering at low zoom, favourite styling, selected beach highlighting. Keep markers above weather overlays and preserve pointer interaction.
- Proximity controller: origin, candidate selection, distance computation, request lifecycle, sorting/filtering and shared result state.
- Routing provider adapter: OSRM request construction, validation, unit normalization, error handling; replaceable with another provider without changing UI.
- Existing beach selection: one canonical action used by dropdowns, favourites, map markers and nearby list; do not duplicate selection logic.

A normalized result might contain `beachId`, `directKm`, `roadKm`, `driveMinutes`, `snapMeters`, `snappedLocation`, `status`, `provider`, `computedAt`. Store routing results separately from static beach catalogue. Optional access coordinates can be added later only where verified necessary; retain original beach coordinates for weather and map display.

## 5. User experience

Use one map with independent beach, favourite, cloud, rain, lightning and location layers. Presets may include beach exploration, nearby beaches, weather, combined. Preserve zoom and centre when changing layers. Beach markers should open existing beach conditions. Provide a distance-sorted list synchronized with markers. On mobile keep map/list controls compact and avoid interfering with page scrolling.

Nearby search origins: current location (explicit permission), selected beach, chosen map point; optionally map centre. 'Within map view' is a separate viewport filter, not a distance metric. Offer driving time (proposed default), driving distance, direct distance. Suggested initial limit 30 minutes or 30 km, adjustable; defaults require user confirmation. Display approximate driving time and distance, and a navigation link to external maps. Avoid displaying unnecessary decimals. Allow sorting and narrowing filters without network requests. Expanding beyond previously evaluated candidates may require another request. Do not claim the list is exhaustive if candidates were truncated.

Geolocation: request only on explicit action; use HTTPS, handle denied/unavailable/timeout states and offer manual/map origin. No continuous location tracking needed. Disclose that routing sends origin and destination coordinates to a third party. Avoid logging precise origins or storing them persistently by default.

## 6. Efficient candidate selection and request lifecycle

1. Compute Haversine distances locally for catalogue records; validate coordinates. This is inexpensive even for hundreds of beaches.
2. For a road-distance limit, use a conservative direct-distance prefilter with margin for road snapping (the exact lower bound applies to route endpoints, not necessarily original beach coordinates). For driving time use a generous geographical prefilter; a fixed nearest-N list can miss faster routes. Clearly label incomplete searches or expand candidates adaptively. Separate islands/road networks when appropriate, without assuming all ferry connections are impossible.
3. Batch only relevant candidates using the provider's documented coordinate, URL-length and rate limits. Current 35 destinations plus origin succeeded. Do not infer national-scale limits from this test. If needed, split into bounded sequential batches, merge by ID and avoid parallel request bursts.
4. Fetch on explicit nearby search or meaningful origin/candidate change, not map pan/zoom, weather animation, or every slider movement. Use AbortController, timeout and request generation IDs to prevent stale responses overwriting current results. Deduplicate identical in-flight requests.
5. Keep results in memory for the session, keyed by origin, destination IDs/coordinates, provider/profile and catalogue version. Reuse for sorting, narrowing filters and marker updates. A short TTL and movement threshold can be evaluated later; no fixed values approved. Do not reuse stale results as if calculated for a new origin.
6. On network failure, timeout, 429, 5xx or unreachable destination, retain direct distances and clearly label routing unavailable; do not silently substitute air distance for road distance. Respect Retry-After, avoid aggressive retries, and expose explicit retry. Keep existing favourites, weather and beach selection functional.

## 7. Production provider decision — unresolved

The public OSRM demo endpoint proved technical feasibility, not permission for production use or guaranteed uptime. Before committing, verify current operator usage policy, attribution, request limits, CORS, availability, geographic coverage (mainland, Madeira, Azores), privacy terms and commercial/noncommercial restrictions. Alternatives include OpenRouteService, hosted OSRM, Valhalla, Mapbox and Google Routes. Compare matrix support, cost, key requirements and traffic support. Public client-side API keys are visible; do not embed private secrets in GitHub Pages. A backend is not required for the demonstrated prototype, but may be necessary for production credentials or quotas. No provider pricing or current terms were independently verified here. Keep provider replaceable; do not automatically fail over to another service without considering privacy, terms and costs.

## 8. Implementation sequence and acceptance criteria

- Phase A: inspect current code and propose minimal shared-map integration; preserve existing workflows. Complete/validate existing catalogue areas separately; national expansion is not required to implement routing.
- Phase B: incorporate Atmora map and weather layers, verify map lifecycle and lightning independently; add beach/favourite markers and selection synchronization.
- Phase C: implement local direct-distance search and origin controls; verify denied geolocation and offline catalogue behavior.
- Phase D: implement provider adapter and batch routing behind an explicit action; use fixture/mock tests before live requests. Validate units, ordering, null values, malformed data, timeout, cancellation, stale responses, cache invalidation and no extra calls on sort/filter.
- Phase E: validate Windows, MacBook, iPhone browser and installed PWA. Repeat with Santa Cruz/rural origin, identical preset across devices, several real navigation comparisons, restricted access and disconnected islands. Test larger candidate sets within approved provider limits. Verify map and weather remain responsive.
- Phase F: expand catalogue geographically, preserving IDs; test clustering and selector usability with hundreds of beaches. Consider weather-based beach discovery and driving-time isochrones only after core functionality is stable.

Acceptance: existing selection/favourites unchanged; one map; no routing on passive map interaction; correct ID-to-matrix association; clear distinction between direct/road/time; no silent incorrect fallback; successful cross-platform testing; documented production provider decision. Actual road access and travel time remain unverified. Do not treat the 223/421 ms samples as performance guarantees.

## 9. Instructions for Codex

Start by reviewing the latest repositories and this handoff. Report existing relevant modules, dependencies and integration points, proposed files to change, risks and incremental test plan before editing. Preserve current architecture where possible. Do not rewrite the map engine, change beach IDs, alter favourite storage, or add a backend without demonstrated need and approval. Implement in small reversible changes with tests. The diagnostic is a proof of concept, not production code. No application source changes have been made as part of this investigation.
