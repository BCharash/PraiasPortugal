# Beach finder, Atmora map and cloud-loading plan

## Scope and dependencies

The [mainland delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md) governs catalogue scope, the replacement of test IDs, finder modes, shared attribute filters, and delivery order. This document supplies the interaction design, Atmora integration boundary, and imagery-loading investigation.

5 December 2026. Planning and source review only. No application changes, performance fixes, provider substitutions, commits or deployments are authorized by this document.

## Purpose and relationship to existing plans

This records the user's expanded beach-discovery request and the subsequent discussion of Atmora cloud imagery and loading speed. Read alongside [PraiasPortugal routing integration](PraiasPortugal_Routing_Integration.md) and [Lightning integration](Lightning_Integration_Plan.md). Preserve the routing handoff's validation, privacy, batching, failure handling and stable-ID requirements.

The initial routing handoff described recents as optional and low priority. The expanded direction includes last viewed/five recent beaches as a prominent selection method. Interface details and defaults below remain proposals for review, rather than settled implementation requirements.

## User direction

- Greatly expand and simplify beach selection when the Beaches tab opens.
- Offer recent/last viewed, favorites, nearest, driving-distance discovery on a map, existing region/area browsing, and a map of all catalogued beaches.
- Incorporate all existing Atmora functionality, with a Dashboard map symbol opening the map.
- Provide independent map checkboxes for beaches, clouds, rain/snow or precipitation, and lightning. Preselect relevant layers using rain probability, nearby lightning and other appropriate conditions.
- Address slow cloud-image loading. The user recalls the previous investigation indicating that the imagery server was the bottleneck.
- Plan and document first; no code yet.

## Evidence and limits

Reviewed current local source in PraiasPortugal and the Atmora checkout at `/Users/williamcharash/Documents/GitHub/ipma-radar`. The repository folder remains `ipma-radar`; the displayed application name is Atmora.

PraiasPortugal currently has region/area/beach controls and favorites in `index.html`, `src/js/app.js` and `src/js/browse.js`. Selected-beach persistence exists. The five-entry recent list, general name search, discovery map and driving browser described here are proposed additions. Use the permanent registry IDs for saved selections after the test-catalogue transition.

PraiasPortugal now has `src/js/lightning.js` and a conditional Dashboard panel. This is newer than portions of the original routing handoff. Its provider is Luso Meteo's IPMA-derived snapshot endpoint; deployed storm behavior, observed latency and provider usage terms remain acceptance questions described in the lightning plan. Current polling is gated on the Dashboard being active.

Atmora uses Leaflet as the primary map, with an optional MapLibre-backed basemap integration. Relevant modules include `radarMap.js`, `radarService.js`, `radarPlayback.js`, `radarControls.js`, `radarLocation.js`, `mapFeatures.js`, `satellite.js`, `satelliteCache.js`, `satelliteDetail.js`, `satelliteCoverage.js` and `geoColourMap.js`. The reviewed source does not establish an existing functional lightning map overlay.

This review inspected source; it did not measure live image-loading latency or reproduce the user's earlier performance investigation. Treat the user's recalled server-side finding as the working diagnosis, not a newly measured result. Do not frame the problem as browser inefficiency alone.

Prior Atmora documentation, `docs/satellite-services.md` (6 November 2026 and follow-up), independently records that regional EUMETView WMS images can incur server rendering and transfer costs, and that High sequence staging does not improve provider rendering latency. That document also records earlier cloud-mask and alternative-service investigations. Historical provider findings require fresh verification before selecting a new production source.

## Proposed beach finder

Show a compact Find a beach panel on the Beaches tab. Keep partial-name, case-insensitive, accent-insensitive search available across discovery choices. Include municipality/area in results to distinguish similar names.

| Choice | Behavior |
| --- | --- |
| Recent | Five unique recently viewed beaches, latest first; first entry represents last viewed. |
| Favorites | Saved beaches with accessible add/remove controls. |
| Nearest | Direct-distance results from an explicitly chosen origin. |
| Driving | Road-distance or estimated driving-time results synchronized with the map. |
| Region and area | Preserve region → area → beach browsing. |
| Map | Browse catalogued beaches and optionally search the visible area with the shared name and attribute filters. |

Proposed initial view: Recent, with Favorites immediately accessible. For an empty history, show a useful starting choice rather than an empty panel. A marker preview does not count as a visit; record recency when the user explicitly opens the beach's information. Reopening an existing recent beach moves it to the front without duplication. Validate stored IDs against the catalogue and handle unavailable browser storage gracefully.

Use one canonical beach-selection action across all methods. It coordinates selected beach, geographic controls, favorites, recents and the existing environmental display path. Passive exploration must not issue weather requests for every marker.

## One map and navigation

- Dashboard map symbol: accessible Map label; opens centered on the selected beach.
- Beaches Map/Driving choices: open the same map component in discovery context.
- Desktop: map and synchronized results alongside each other. Phone: compact Map/List switch and a small marker preview.
- Marker preview: beach name and area, favorite control, View beach and navigation actions. Inspecting a marker does not silently change the Dashboard beach.
- Preserve viewport, filters, origin, results and return context when inspecting a beach and returning. Avoid resetting zoom on weather updates or layer changes.
- Cluster markers as the catalogue grows. Keep selected/favorite markers distinguishable by shape, border and labels as well as color, including for protanopia.
- All beaches means all catalogued beaches; national coverage is a separate expansion project.

## Atmora integration boundary

Preserve existing Atmora radar/satellite products, playback, history, opacity, thresholds, location controls, range/features, timestamps, quality handling and existing options. Inventory these controls before implementation so simplified presentation does not accidentally remove functionality.

Adapt existing modules into one PraiasPortugal map view and retain standalone Atmora operation. Both applications currently use global scripts and automatic startup, so copying their entry scripts together risks name collisions, duplicate initialization and competing application state. Establish an explicit initialization/context interface first. Atmora currently attempts location acquisition during startup; embedded operation should request it only after an explicit location action.

Prefer one integrated runtime and shared services over an iframe with independent polling and storage. Packaging/shared-source decisions remain to be established; do not introduce a second map engine or backend without demonstrated need. Load map resources when useful rather than delaying the normal Dashboard for a full weather movie.

Everyday layer controls: Beaches, Clouds, Precipitation, Lightning. Put satellite product selection, playback history, quality/progress, opacity and other Atmora controls in an expandable panel. This is a presentation proposal, not removal of existing functionality.

Current radar does not establish a verified rain-versus-snow classification. Use Precipitation until a source supports the distinction. Satellite cloud imagery and the illustrative live-sky background are different features and must remain distinct.

## Automatic layer defaults

Propose an Automatic layers setting, initially enabled. Exact thresholds and forecast windows require agreement and source validation.

| Layer | Proposed initial rule |
| --- | --- |
| Beaches | Enabled when opened for beach discovery. Dashboard opening behavior remains to be finalized. |
| Clouds | Enable for sufficient cloud cover using an agreed threshold. |
| Precipitation | Enable for relevant near-term rain probability or supported current precipitation evidence. |
| Lightning | Enable for fresh detections within the selected beach radius and lookback, reusing existing settings. |

Evaluate defaults on opening or explicit restoration of automatic settings. Preserve manual checkbox changes during exploration; refreshes must not repeatedly reverse them. Define longer-term persistence during interface review. Explain automatic choices briefly, for example Enabled automatically: rain expected in the next hour.

Initially use the selected beach as the weather reference and label it. Panning alone must not silently change this reference or trigger forecasts for all visible beaches. Missing, stale, unsupported and valid empty observations are different states. Unchecked lightning is not an all-clear indication.

Share the existing lightning observations between Dashboard and map. Extend lifecycle ownership so the active map can refresh without a second poller. Historical playback needs adequate retained event history and filtering against each frame's actual timestamp; the current live snapshot alone is not proof of that capability.

## Driving discovery

Offer current location, selected beach and a map-picked point as origins. Identify the active origin visibly. Keep Nearest (direct distance) distinct from Driving (road distance/time).

Show approximate kilometres and minutes in synchronized results and marker previews, with adjustable limits and sorting. Avoid drawing every road route simultaneously; request and show the selected result's route. Matrix results provide distance/time, not the road geometry needed to draw that route; geometry requires a separate route request.

Retain the original handoff's candidate-completeness qualifications, bounded batches, cancellation, stale-response protection, session caching and explicit failure states. Sorting/narrowing existing results should not issue new requests. Disclose third-party coordinate transmission when relevant and avoid persisting precise origins by default.

The OSRM diagnostic establishes feasibility, not a final production provider. The project demo guidance reviewed on 5 December states reasonable noncommercial use, at most one request per second and no uptime/latency/data-update guarantees. Recheck operator terms, matrix limits, coverage and attribution before production selection:

- [OSRM API: Table and Route services](https://project-osrm.org/docs/v5.24.0/api/)
- [OSRM demo-server guidance](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server)

## Cloud transparency: meaning and current behavior

Atmora requests full-scene GeoColour, visible or infrared satellite imagery, containing surface information as well as clouds. Its opacity control fades the complete image. Thus fading land and sea also fades the clouds.

A cloud-only transparent overlay instead leaves cloud-free ground/water transparent while rendering cloud pixels above the ordinary road map. This can improve beach/road readability. It requires a suitable cloud product or correctly aligned classification/mask; setting WMS `transparent=true` does not identify and remove clear ground/water from GeoColour imagery.

Cloud transparency is a presentation/product question, separate from delivery speed. It is not inherently faster. Producing imagery plus a mask could add requests and processing. Preserve existing satellite views while investigating any additional cloud-only option.

The earlier Atmora service review retrieved a categorical Cloud Mask sample, but did not establish a production photographic cloud-only sequence. A categorical cloud mask is not photographic cloud texture. Avoid crude brightness thresholds that can confuse clouds, land, snow and nighttime scenes. Verify observation alignment, projection, classification semantics, licensing and visual acceptance in an isolated experiment before adopting a derived overlay.

## Cloud-loading diagnosis and improvement plan

**Working diagnosis:** the user's prior investigation indicated the imagery server was the main bottleneck. Current-source review is consistent with server-rendered, area/time-specific WMS requests being material, but did not independently quantify their contribution. Client scheduling improvements can reduce requests and expose useful imagery sooner; they cannot eliminate remote server processing or guarantee faster first uncached responses.

Current code already implements:

- Memory and persistent compressed-image caches keyed by image URL/time/geometry.
- Low-resolution previews with a maximum dimension of 256 pixels.
- Four concurrent image workers and newest-first request ordering.
- A later higher-resolution pass, typically maximum dimension 512 on phones and 768 on larger maps; these are requested image sizes, not native satellite resolution.
- GeoColour background cache warming in ordinary Map view, potentially covering low and high history.
- Retained previous imagery, expanded-coverage staging and quality switches designed to preserve playback consistency.

The low-resolution history pass precedes high-resolution refinement. High preparation completes before a sequence quality switch; it can retain Low fallbacks for unavailable High frames. Therefore Current, complete history and detailed animation are separate milestones. Do not claim that a full history is required before any preview can appear.

Example workload only: three hours at ten-minute spacing gives 19 timestamps, potentially 19 Low plus 19 High image requests before cache reuse. Actual cadence depends on product metadata. Changed bounds, resolution or product create different cache keys; moving beyond reusable coverage can require a replacement sequence.

Proposed improvements, in priority order:

1. **Measure against the server-side diagnosis.** Separate metadata time, image time-to-first-byte/download/decode where observable, cache hits, first visible image, first sharp image and full-history readiness. Compare matching product/time/bounds across cold and warm runs. Do not conflate upstream observation age with request latency. Browser cross-origin timing fields may be restricted; use available Network tooling and report limits.
2. **Prioritize the displayed observation.** Fetch the latest image for a live view, or the selected historical time for playback, before speculative history. Prioritize a sharper version of the displayed observation without breaking movie consistency.
3. **Separate Current from Animate.** For beach discovery, propose a current-image-first mode; load the movie on animation request or controlled idle preload. Full Atmora playback remains available. This behavior change needs interface agreement.
4. **Reduce background load.** Warm the latest useful image before full Low/High history. Avoid competing speculative downloads when the user switches products or needs a current image. Check cancellation and in-flight deduplication rather than assuming existing caching covers unfinished requests.
5. **Improve reuse.** Evaluate stable regional bounds, spatial reuse or provider-supported cached tile delivery. Balance cache reuse against overfetch and blur at higher zoom. Tiled/preprocessed delivery is a candidate, not an established capability of the current source, and does not guarantee faster response.
6. **Show retained cached imagery immediately where appropriate.** Clearly label its observation time and update status, then refresh. Never silently present old imagery as current.
7. **Consider another delivery service if server latency remains dominant.** Compare the same area, real observation times, quality, history, terms, attribution, cost/key requirements and iPhone performance. Do not assume a commercial weather-app subscription includes API access. A backend/CDN or provider change is a separate decision, not a presumed requirement.
8. **Clarify progress.** Distinguish current image ready, loading history and improving detail. This improves understanding but must not be reported as a network-speed improvement.

Keep the existing appearance as the first performance reference. Do not bundle loading changes with a new cloud product or rendering style; that would obscure whether speed and visual quality improved independently. Increasing concurrency alone is not the recommended first response to an upstream bottleneck.

[EUMETSAT EUMETView documentation](https://user.eumetsat.int/data-access/eumetview/resources) describes the source service. Existing implementation details were verified from the local Atmora source; no new performance benchmark is claimed.

## Incremental delivery and acceptance

| Stage | Concrete review point |
| --- | --- |
| Prerequisite | Mainland catalogue audit and initial catalogue generation follow the [mainland delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md). |
| 1. Interface review | Desktop/phone layouts, selection behavior, marker previews, automatic defaults and Current/Animate interaction. |
| 2. Beach finder | Five recents, search, favorites and region/area browsing through one canonical selection action. |
| 3. Shared map | Atmora lifecycle boundary, Dashboard entry, markers, preview selection, return-state preservation. |
| 4. Weather integration | Existing Atmora controls/playback, shared lightning ownership, source timestamps and automatic defaults. |
| 5. Proximity/routing | Origin choices and local direct distances, then approved routing adapter, distance/time results and selected-route geometry. |
| 6. Coverage and performance | Verify coordinate/access coverage, marker clustering and larger candidate sets before expanding. |

Cloud-loading measurement can precede map integration as a separate read-only investigation. Any subsequent implementation should be an isolated, reversible change with a measured comparison, retaining existing visuals and playback as reference.

Likely PraiasPortugal touchpoints: `index.html`, `src/js/app.js`, `src/js/browse.js`, preferences, layout/styles and `src/js/lightning.js`, plus focused beach-finder, map, proximity and routing modules. Adapt relevant Atmora modules behind the agreed integration boundary rather than copying both app entry points. Exact file choices follow the design review.

Acceptance includes stable registry IDs across catalogue refreshes, working selection and favourites, no weather fetch per marker, no duplicate pollers, no routing on passive pan/sort, honest freshness/error states, preserved playback timing and viewport, large-text usability, keyboard/touch controls and cues that work without red/green discrimination. Test desktop browsers and physical iPhone browser/installed PWA separately. Automated viewport checks do not establish device performance or visual acceptance.

Still to decide: finder initial presentation; automatic cloud/rain thresholds and forecast window; manual-layer persistence; driving default limit/sort; Current/Animate preload policy; production routing provider; shared-module packaging; cloud-only source feasibility. These open decisions do not authorize implementation.
