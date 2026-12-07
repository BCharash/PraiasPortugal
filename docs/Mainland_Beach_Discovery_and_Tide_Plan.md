# Mainland beach discovery and tide plan

5 December 2026 · Planning only

Build a mainland-first beach catalogue that supports several ways to find the same beach, a common set of attribute filters, and qualified tide information where available. Start with mainland coastal and transitional bathing waters, then add verified named unofficial beaches. Madeira and the Açores can be added later. Island harmonics are outside the first release and can be deferred where qualification is difficult.

This plan governs scope, sequencing, and review breakpoints. The [documentation index](README.md) points to the source audit, routing diagnostics, map and imagery design, and technical tide plan. See the [1A scope review](Mainland_Catalogue_Scope_and_Integrity_Review.md), [1B source inspection](Mainland_Catalogue_Source_Inspection.md), [1C identity policy](Mainland_Beach_Identity_Policy.md), [1D data contract](Mainland_Beach_Catalogue_Data_Contract.md), and [1E draft inventory](Mainland_Catalogue_Draft_Inventory.md).

The current handoff records the six-beach Ericeira integration, the remaining Mafra and Sintra review, and the planned JSON datasets. [Current handoff](Mainland_Catalogue_Expansion_and_Attributes.md)

## Review checkpoint 2C before app integration

**5 December 2026 checkpoint.** The 2A pilot was committed at `1b0aa7d` and the 2B reconciliation at `6371b09`. At that checkpoint the app read the original test catalogue.

- Use the [2B baseline report](inventory/mainland-baseline-report.json) and its reconciliation tables as the first comparison snapshot. All 364 Annex I codes matched the source layers after the documented Guincho crosswalk. The 454 linked APA beach records remain review candidates. The 171 source points that coincide with water-quality sampling locations need independent destination evidence.
- The raw APA responses were downloaded into the local temp directory under `praias-catalogue-2b`. Keep that snapshot if available. The [lab instructions](../labs/catalogue/README.md#mainland-baseline-reconciliation) list the queries and how to rebuild. A refreshed download is a new comparison input, with its own date and fingerprints.
- The [2C maintenance report](inventory/mainland-maintenance-report.json) compares the verified baseline against an identical copy. The controlled comparison tests renames, annual dates and omissions, GIS point corrections, a new source site, a section move, and a code conflict. Permanent pilot IDs and reviewed map points survive a repeat build. [Reproduction and scope](../labs/catalogue/README.md#mainland-maintenance-and-change-report)
- The [integration review](Mainland_Catalogue_Integration_Review.md) identifies four beaches for an opt-in app preview and records what would block a live replacement. The 2B reconciliation still supplies the unresolved coverage and destination-point evidence.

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

The [2A pilot](../labs/catalogue/README.md) verified stable identity and review output. The [2B mainland baseline reconciliation](Mainland_Catalogue_Baseline_Reconciliation.md) documents the official GIS joins and remaining review cases. The **2C** maintenance workflow is ready for review at the integration breakpoint.

**Integration breakpoint:** Approve the mainland catalogue and its change report before switching the app to it.

## 3. Deliver the basic finder

The regular app uses the 45-beach mainland catalogue. All 35 original choices map to permanent UUIDs, including saved selections and favourites. Basic finder work can proceed alongside additional municipal batches. [Catalogue switch](Mainland_Catalogue_Integration_Review.md#regular-catalogue-switch) · [Ericeira integration](Mainland_Catalogue_Integration_Review.md#ericeira-batch)

- **3A. Unify selection.** Every finder mode opens the same beach and updates the same Dashboard selection. A passive marker preview leaves the selection and recents alone.
- **3B. Add recents and favourites.** Keep five unique recently opened beaches, newest first. Make favourites easy to add, remove, and open across finder views.
- **3C. Add name and geographic search.** Match partial names and aliases regardless of accents or case. Show area or municipality to distinguish similar names. Keep region → area → beach browsing.

**Review breakpoint:** On desktop and iPhone, verify that each path opens the same beach, recents and favourites behave consistently, and returning restores the finder context. [Finder interaction and navigation design](Beach_Finder_Atmora_and_Cloud_Loading_Plan.md)

## 4. Add map browsing and map search

- **4A. Browse the map.** Pan and zoom across catalogue coverage. Cluster markers where useful and offer previews with name, area, and key details. Preserve viewport, selection context, and filters on return.
- **4B. Search the visible map.** Provide an explicit **Search this area** action. Apply the same name and attribute filters as the list and keep markers and results synchronized.
- **4C. Add Atmora layers.** Use the same map for beach discovery and cloud, precipitation, and lightning overlays. Review layer controls and imagery loading after the basic map works.

**Review breakpoint:** Confirm readable markers, synchronized list and map results, and responsive panning. Beach previews and map movement should not trigger a forecast for every beach. [Shared map and cloud-loading plan](Beach_Finder_Atmora_and_Cloud_Loading_Plan.md)

## 5. Add Near me and driving search

- **5A. Direct distance.** Use current location, a place picked on the map, or the selected beach as the origin. Offer a limit in kilometres and calculate straight-line distances locally from the catalogue.
- **5B. Road distance and driving time.** Qualify a provider and verify access points in a pilot area. Offer distinct limits for road kilometres and estimated driving time. Distinguish reachable destinations, unavailable routes, and unverified access. Request route geometry for the selected result.
- **5C. Check result coverage and failures.** A beach farther away by direct distance can be faster to drive to. Use defensible candidate bounds, disclose partial results, and keep direct distances available when routing fails. Protect precise origins and explain when the provider receives coordinates.

**Review breakpoint:** Compare urban, rural, river-crossing, and peninsula origins. Check origin changes, denied location permission, route errors, and access accuracy on desktop and iPhone. [Routing diagnostics, provider decision, and request design](PraiasPortugal_Routing_Integration.md)

## 6. Build the attribute search engine

**6A. Define attributes and evidence.** Start with official bathing status, water type, seasonal supervision, awards, accessible facilities, and parking. Add other amenities, access difficulty, physical characteristics, use restrictions, and recreation where the evidence supports them. Store source, verification date, validity, and scope. Distinguish an award, a physical facility, and a service operating at the planned time.

**6B. Apply three choices to each filter.** Each filter acts on a condition such as “has accessible parking,” “surface is sand,” or “parking is within 250 m.”

| Filter | Condition confirmed true | Condition confirmed false | Unknown |
|---|---|---|---|
| **Include** | Match | No match | No match |
| **Indifferent** | Match | Match | Match |
| **Exclude** | No match | Match | No match |

Include requires the condition. Exclude requires evidence that the condition is false. Missing, stale, and unresolved evidence stay distinguishable. An optional **Show uncertain matches** mode can surface those candidates with the reason clearly labelled. Active requirements combine across attributes. Multiple included values in the same category can be alternatives. Numeric conditions specify units and bounds.

**6C. Reuse filters in every finder mode.** Apply them to recents, favourites, names, map results, nearby results, and geographic browsing. Show active constraints and result counts. Offer a quick reset and add saved profiles after the basic controls are usable on iPhone.

**6D. Add visit-time and dynamic criteria.** Evaluate annual and seasonal designations, operating schedules, and restrictions at the planned local date and time. Add weather, swell, and tide criteria for a narrowed candidate set when coverage is available. Label missing, stale, out-of-coverage, and estimated results. Tide criteria depend on the appropriate qualification in Step 7.

**Review breakpoint:** Test searches such as “within 35 minutes’ drive, sandy, with accessible parking, and exclude beaches where dogs are restricted on the visit date.” Verify confirmed matches and the treatment of unknown evidence. [Attribute registry and source coverage](PraiasPortugal_National_Beach_Catalogue_Attribute_Audit_and_Architecture.md)

## 7. Qualify and deliver mainland harmonic tides

- **7A. Qualify references in parallel with catalogue work.** Start with Cascais and Peniche. Compare high- and low-water timing with official predictions and assess observations separately where suitable data are available. Review absolute heights and their vertical datum separately.
- **7B. Review assignments by beach and water body.** Start with the existing Cascais/Estoril and Santa Rita-area beaches. Review the Tagus entrance separately. Assign a qualified local prediction, documented station correction, named reference estimate, or unsupported status. Share predictions among beaches that use the same reference. A station's geographic proximity alone cannot qualify a transfer.
- **7C. Trial delivery, presentation, and search.** Pilot versioned precomputed predictions and a tide panel that identifies the source and method. Validate coverage, offline behaviour, and fallbacks before enabling tide-based filters. Qualify the lunar timing separately before presenting a lunitidal interval. Defer island harmonics where qualification is difficult.

**Review breakpoint:** Approve the mainland assignments, prototype prediction files, and sample panel disclosures before production integration. Beaches with unqualified tides remain available in discovery. [Technical tide plan](Tide_Production_Implementation_Plan.md) · [Measured harmonic pilot](Tidal_Harmonic_Pilot_Results.md)

## 8. Validate the complete search experience

Run the same searches on desktop, physical iPhone, and the installed PWA. Check large text, map performance with the full catalogue, incomplete source data, return navigation, offline behaviour, and the annual update process.

**Release breakpoint:** Start from any finder mode, narrow the list with the same filters, open a beach with clear source information, and return to the same results and map position. Record any deferred geography, attributes, routes, and tide coverage.
