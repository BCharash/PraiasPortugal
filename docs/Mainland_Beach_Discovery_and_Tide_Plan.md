# Mainland beach discovery and tide plan

The default catalogue includes the reviewed 116-pin batch. It has 173 beaches and keeps all 35 legacy choices. The next finder milestone is the basic finder. [Catalogue handoff](Mainland_Catalogue_Expansion_and_Attributes.md#resume-here)

The delivery scope starts with mainland coastal and transitional bathing waters and verified named unofficial beaches. Finder modes and shared filters extend the same registry. Madeira, the Açores and harder-to-qualify tide coverage are later work. [Identity policy](Mainland_Beach_Identity_Policy.md) · [Data contract](Mainland_Beach_Catalogue_Data_Contract.md) · [Baseline evidence](archive/catalogue-baseline.md)

## 1. Audit coverage and design beach identity

The original test catalogue contained 35 beaches in five areas. The regular app now resolves those saved IDs to permanent UUIDs, which must survive future catalogue updates.

| Breakpoint | Work | Review deliverable |
|---|---|---|
| **1A. Define release scope** | Check current IDs, area membership, names and coordinates. Define the mainland coastal and transitional baseline, how named unofficial beaches enter it, and which records can appear with incomplete environmental coverage. Defer inland waters and island harmonics. | Scope statement, existing catalogue integrity report, and included, deferred, and unresolved categories. |
| **1B. Inspect sources** | Sample official GIS and bathing-water lists. Reconcile official codes across sources and years. Determine whether records describe a physical beach, section, or monitoring point. Check InfoÁgua access, coverage, validity dates, and reuse conditions. | Source inventory and worked joins showing what can be verified in bulk and what needs individual review. |
| **1C. Review the ID policy** | Test renamed beaches, corrected coordinates, multiple source records for one beach, closely spaced distinct beaches, and documented merges or splits. Review São Bruno and Caxias as a proximity case. | Proposed identity registry and matching policy with worked examples and an ambiguity queue. |
| **1D. Review the data contract** | Define the required geography, representative beach point, optional access points and geometry, tidal setting, and source evidence. Work through open-coast, estuary, multiple-entrance, and sparsely documented unofficial beach examples. | Sample records demonstrating what discovery, driving, attribute search, and tides each need. |
| **1E. Review the draft mainland inventory** | Reconcile the official records in scope, carry forward valid test beaches, and count coverage by geography and water type. Report uncertain identities, missing or suspect beach coordinates, missing access points, and unknown tidal settings. | Draft beach list and exception report. Every in-scope official record resolves to a proposed beach or section, or has an explicit unresolved status. |

### Identity and coordinate rules

- Give each physical beach a permanent opaque internal ID. Assign a UUID once in a versioned identity registry and reuse it on subsequent imports. Keep names, aliases, area membership, coordinates, and official status as editable fields.
- Link source records by source namespace and external ID. A beach can have several monitoring records, sections, designations, or access points. An annual source omission does not retire the beach. Use authoritative IDs and prior reviewed matches first. Consider names, aliases, geography, proximity, and geometry for new matches. Queue ambiguous cases for review.
- Preserve merge and split history. A confirmed duplicate can redirect to a surviving ID. A split records its successors and leaves ambiguous links for review. Retired IDs are never reassigned.
- Give each coordinate an explicit role. The representative beach point supports display, name results, and straight-line distance. Routing targets a verified vehicle access point when available. Tide stations and offshore model samples have independent coordinates. Keep provenance for each.
- Keep visitor facts, annual awards, restrictions, routes, forecast data, and tide assignments attached by beach ID. Support a beach-local timezone before adding location-dependent scheduling or event times outside the mainland.

Review coverage and identity exceptions at **1E** before generating data for app use. Missing amenities, routing access, or tide assignments need not delay verified beach discovery. [Catalogue sources, attributes, and acquisition details](PraiasPortugal_National_Beach_Catalogue_Attribute_Audit_and_Architecture.md)

## 2. Generate and maintain the catalogue

- **2A. Generate a pilot.** Include existing beaches and new mainland cases. Verify repeatable IDs, stable relationships, and updates to corrected names and coordinates.
- **2B. Generate the mainland baseline.** Validate identities, source links, coordinate roles, browse hierarchy, and coverage. Keep raw source snapshots and manual decisions separate from generated output. Publish versions and coverage counts with the generated data.
- **2C. Establish maintenance.** Produce a change report for new and renamed beaches, coordinate changes, annual designations, conflicts, and records needing review. Repeat an import to verify that source changes and reviewed overrides are reproducible.

The [2A pilot](../labs/catalogue/README.md) verified stable identity and review output. The [2B mainland baseline reconciliation](archive/catalogue-baseline.md#mainland-catalogue-baseline-reconciliation) documents the official GIS joins and remaining review cases. The **2C** maintenance workflow is ready for review at the integration breakpoint.

**Integration breakpoint:** Approve the mainland catalogue and its change report before switching the app to it.

## 3. Deliver the basic finder

The regular app uses the 173-beach mainland catalogue. All 35 original choices map to permanent UUIDs, including saved selections and favourites. Basic finder work can proceed alongside the mainland-wide batch review. [Catalogue switch](Mainland_Catalogue_Integration_Review.md#regular-catalogue-switch) · [Mainland-wide review](../labs/catalogue/README.md#mainland-wide-review)

- **3A. Unify selection.** Every finder mode opens the same beach and updates the same Dashboard selection. A passive marker preview leaves the selection and recents alone.
- **3B. Recents and favourites.** Beaches keeps six unique explicitly opened beaches on the device, newest first. Opening a recent beach moves it to the top. Favourites can be added, removed and opened from the Beaches tab.
- **3C. Name search and geographic browsing.** The Beaches tab matches partial names and reviewed aliases regardless of accents or case. Search results show the browse area and select the beach in place through the same flow as geographic browsing and favourites. Region → area → beach browsing remains available.

**Review breakpoint:** On desktop and iPhone, verify that each path opens the same beach, recents and favourites behave consistently, and returning restores the finder context. [Finder interaction and navigation design](#shared-map-and-atmora)

## 4. Add map browsing and map search

- **4A. Browse the map.** **Find on map** in Beaches pans and zooms across live catalogue coverage. Pins preview the beach name and area. **Select beach** updates the Region, Area and Beach controls and the selected beach details in place. Reopening the finder keeps the viewport for the session. Review pin density and the need for clustering on desktop and iPhone.
- **4B. Search the visible map.** Provide an explicit **Search this area** action. Apply the same name and attribute filters as the list and keep markers and results synchronized.
- **4C. Add Atmora layers.** Use the same map for beach discovery and cloud, precipitation, and lightning overlays. Review layer controls and imagery loading after the basic map works.

**Review breakpoint:** Confirm readable markers, synchronized list and map results, and responsive panning. Beach previews and map movement should not trigger a forecast for every beach. [Shared map and cloud-loading plan](#shared-map-and-atmora)

## 5. Add nearby and driving search

- **5A. Direct distance.** Nearby uses current location, a point picked on the map or the selected beach as the origin. It calculates straight-line distances locally to all catalogue pins and ranks results within a radius in kilometres. Check geolocation and map picking on desktop and iPhone.
- **5B. Road distance and driving time.** Qualify a provider and verify access points in a pilot area. Offer distinct limits for road kilometres and estimated driving time. Distinguish reachable destinations, unavailable routes, and unverified access. Request route geometry for the selected result.
- **5C. Check result coverage and failures.** A beach farther away by direct distance can be faster to drive to. Use defensible candidate bounds, disclose partial results, and keep direct distances available when routing fails. Protect precise origins and explain when the provider receives coordinates.

**Review breakpoint:** Compare urban, rural, river-crossing, and peninsula origins. Check origin changes, denied location permission, route errors, and access accuracy on desktop and iPhone. [Routing diagnostics, provider decision, and request design](#driving-search-implementation-notes)

## 6. Build the attribute search engine

The pilot applies APA-listed toilets, showers and beach parking, water type, and Blue Flag to Nearby and map pins. APA facility indicators describe the published record. Inactive indicators and facilities with unresolved scope remain unknown for the beach. The combined coastal-or-transitional category remains unknown for either specific water type, and a beach without a matched Blue Flag award remains unknown. A beach with unknown evidence stays eligible for that condition and is marked in the results. [Facility evidence review](inventory/mainland-facility-evidence-review-2026.json)

**6A. Define attributes and evidence.** Start with official bathing status, water type, seasonal supervision, awards, accessible facilities, and parking. Add other amenities, access difficulty, physical characteristics, use restrictions, and recreation where the evidence supports them. Store source, verification date, validity, and scope. Distinguish an award, a physical facility, and a service operating at the planned time.

**6B. Apply three choices to each filter.** Each filter acts on a condition such as “has accessible parking,” “surface is sand,” or “parking is within 250 m.”

| Filter | Condition confirmed true | Condition confirmed false | Unknown |
|---|---|---|---|
| **Include** | Match | No match | Keep and mark unknown |
| **Indifferent** | Match | Match | Match |
| **Exclude** | No match | Match | Keep and mark unknown |

Include keeps confirmed positives and Exclude keeps confirmed negatives. Unknown evidence leaves that condition indifferent for the beach and appears on the result. Missing, stale, and unresolved evidence stay distinguishable. Active requirements combine across attributes. Multiple included values in the same category can be alternatives. Numeric conditions specify units and bounds.

**6C. Reuse filters across finder modes.** Nearby and map pins share the current attribute choices and a reset. Name search covers the full catalogue. Saved profiles restore named attribute filter combinations. The radius belongs to Nearby. Check profile switching and unknown results on desktop and iPhone.

**6D. Add visit-time and dynamic criteria.** Evaluate annual and seasonal designations, operating schedules, and restrictions at the planned local date and time. Add weather, swell, and tide criteria for a narrowed candidate set when coverage is available. Label missing, stale, out-of-coverage, and estimated results. Tide criteria depend on the appropriate qualification in Step 7.

**Review breakpoint:** Test searches such as “within 35 minutes’ drive, sandy, with accessible parking, and exclude beaches where dogs are restricted on the visit date.” Verify confirmed matches and the treatment of unknown evidence. [Attribute registry and source coverage](PraiasPortugal_National_Beach_Catalogue_Attribute_Audit_and_Architecture.md)

## 7. Qualify and deliver mainland harmonic tides

- **7A. Qualify references in parallel with catalogue work.** Start with Cascais and Peniche. Compare high- and low-water timing with official predictions and assess observations separately where suitable data are available. Review absolute heights and their vertical datum separately.
- **7B. Review assignments by beach and water body.** Start with the existing Cascais/Estoril and Santa Rita-area beaches. Review the Tagus entrance separately. Assign a qualified local prediction, documented station correction, named reference estimate, or unsupported status. Share predictions among beaches that use the same reference. A station's geographic proximity alone cannot qualify a transfer.
- **7C. Trial delivery, presentation, and search.** Pilot versioned precomputed predictions and a tide panel that identifies the source and method. Validate coverage, offline behaviour, and fallbacks before enabling tide-based filters. Qualify the lunar timing separately before presenting a lunitidal interval. Defer island harmonics where qualification is difficult.

**Review breakpoint:** Approve the mainland assignments, prototype prediction files, and sample panel disclosures before production integration. Beaches with unqualified tides remain available in discovery. [Technical tide plan](Tide_Production_Implementation_Plan.md) · [Measured harmonic pilot](archive/tide-research.md#isolated-harmonic-tide-pilot--measured-results)

## 8. Validate the complete search experience

Run the same searches on desktop, physical iPhone, and the installed PWA. Check large text, map performance with the full catalogue, incomplete source data, return navigation, offline behaviour, and the annual update process.

**Release breakpoint:** Start from any finder mode, narrow the list with the same filters, open a beach with clear source information, and return to the same results and map position. Record any deferred geography, attributes, routes, and tide coverage.

## Shared map and Atmora

Use the shared map for discovery inside Beaches and reserve the top-level Map tab for Atmora. The Beaches finder starts with beach pins visible. In Atmora, beach pins are off by default and the **Show beaches** checkbox enables them. On desktop keep map and results synchronized side by side. On phones use a compact Map/List switch and a marker preview. Preserve viewport, filters, route origin and selection on return. A marker preview leaves the selected beach alone until **Select beach**. Cluster markers at low zoom and use shape and labels alongside colour.

Preserve Atmora’s products, playback, history, time and quality controls, thresholds, opacity and existing options. Establish an explicit initialization and context interface before sharing global-script modules. Load the map when needed and acquire device location only on explicit action. Keep marker interaction above weather layers and reuse the canonical beach-selection action. Passive map exploration issues no per-beach weather requests.

Candidate layer controls are Beaches, Clouds, Precipitation and Lightning. Evaluate automatic defaults on opening or explicit reset and preserve manual choices through refresh. Candidate rules use discovery context, cloud coverage, relevant precipitation evidence and fresh strikes in the selected lookback/radius. Thresholds remain for review. Panning leaves the weather reference at the labelled selected beach. Current and playback times, age and availability are explicit. Share one lightning owner across views. Playback requires retained event history aligned to radar frame timestamps. [Lightning plan](Lightning_Integration_Plan.md)

### Cloud imagery and loading

The reviewed Atmora baseline uses complete satellite scenes. Image opacity fades land, sea and cloud together. A cloud-only overlay requires a suitable source or an observation-aligned classification mask. WMS transparency and brightness thresholds are insufficient. Keep the full-scene imagery and benchmark any cloud-only candidate separately. [EUMETView source reference](https://user.eumetsat.int/data-access/eumetview/resources)

At the reviewed checkpoint, Atmora had cached image URLs keyed by product, time and bounds, newest-first workers, 256 px previews and later 512 px phone or 768 px larger-map refinement. Separate first current image, first sharp image and full-history readiness. Measure cold/warm availability, metadata, network, decode and cache misses before changing concurrency. Prioritize the displayed frame, load history on demand or controlled idle preload, and label retained old imagery with its observation time. There is no measured server-speed claim.

## Driving search implementation notes

Ask for origin explicitly. Support device location, the selected beach and a map-picked point. Keep direct distance, road distance, and driving time distinct. Use verified vehicle entrances for routing, keeping the representative beach pin for weather and discovery. Send origin and destinations to a routing provider only for an explicit lookup, disclose that transfer and keep precise origins out of persistent settings by default.

Use local direct-distance prefiltering with conservative snapping margins. A fixed nearest-N list can omit faster routes. Batch eligible candidates within the chosen provider’s limits, cache in-session by origin, destinations, provider and catalogue version, and protect against cancelled or stale responses. Sorting existing results is local. Expose incomplete coverage and timeouts explicitly. Route geometry for a selected result requires a separate route request. Review production terms, attribution, CORS, geography, quota and cost before selecting any provider.

### Routing diagnostic and measured results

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

### Tested routing API contract

Tested endpoint pattern:

```text
https://router.project-osrm.org/table/v1/driving/{originLon},{originLat};{dest1Lon},{dest1Lat};...?sources=0&destinations=1;2;...&annotations=distance,duration
```

Coordinates are longitude,latitude (not latitude,longitude). One source and N destinations yields a 1×N matrix for `distances` (metres) and `durations` (seconds). Map matrix columns to the exact ordered input beach IDs, not names or sorted UI rows. `sources` and `destinations` waypoint arrays provide snapped `location`, `distance` (metres), and road `name`. Convert units for display only. Preserve null/unreachable values; never coerce null to zero. Validate HTTP success, JSON `code === 'Ok'`, matrix dimensions and finite nonnegative numbers. Handle partial results and malformed responses. Do not enable estimated fallback speeds and label them as real routes.

Documentation reference: https://project-osrm.org/docs/v5.24.0/api/#table-service (reference for implementation; production policy not verified in this investigation).
