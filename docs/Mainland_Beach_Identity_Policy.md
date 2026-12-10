# Mainland beach identity policy

5 December 2026 · Breakpoint 1C · For review

Assign one permanent internal UUID to each verified, independently selectable beach or named beach section. Assign it once in the maintained registry when the identity is accepted. A beach keeps that UUID when its name, location point, browse area, official designation, access, or tide assignment changes. The regular catalogue now maps all 35 legacy slugs to UUIDs and preserves favourites, startup choices and last selection. Future renames and point corrections retain the registry ID.

## What receives an identity

| Entity | Identity and relationship |
|---|---|
| Selectable beach or section | An internal UUID, preferred Portuguese name, aliases, evidence, and a representative point when verified. A named section can have its own UUID if it is independently identifiable on the ground and useful as a separate place to visit or navigate to. |
| Beach group or broader shoreline name | A grouping or search alias. It can return several sections. Give it a selectable beach ID only when it represents a distinct useful destination. Avoid publishing a broad entry and its sections as duplicate results for the same visit. |
| Official bathing water | Source namespace plus official code, with year-specific observations and any reviewed code changes. Several waters can link to one beach and one water can cover several sections. Record whether each link refers to the whole beach, a named section, or shared coverage. |
| Water-quality sampling point | The location where water is collected for testing. Keep its own source identity when available, and store its coordinate role and provenance. Several waters or beaches may share the same sampling point. |
| Access point, tide source, and attribute evidence | Separate records linked to the beach as appropriate. An entrance change, new tide station, or annual award updates that relationship while beach identity persists. An external beach record can be attached by a reviewed source link. |

Store names and geographic fields as editable facts. Use case- and accent-insensitive matching for discovery and candidate search while preserving the original Portuguese spelling. Never derive the UUID from a name, slug, coordinates, municipal code, or official bathing-water code. An ArcGIS object ID or InfoÁgua page ID can locate a record in that source and remains distinct from the permanent beach ID.

## How an import resolves a record

1. **Keep the source observation.** Record the publisher and dataset, raw source ID, year or version, original name, any coordinates or geometry, coordinate role, and reference. Retain the raw printed value when a correction is proposed.
2. **Reuse an accepted link.** Look up the source key, its scope, and applicable dates. A reviewed link can point to more than one section. Reuse it if the incoming record remains consistent with the accepted identity. Flag unexpected changes in municipality, water body, geometry, or naming scope for review. A familiar code can still have changed meaning.
3. **Propose candidates for unmatched records.** Compare names and aliases within the relevant municipality or locality, then compare appropriate shoreline geography, known sections, and independent source evidence. Review neighbouring municipalities when a beach crosses a boundary. Proximity helps find candidates. A single distance threshold cannot determine identity, and water-quality sampling points should be compared in their documented role.
4. **Review the relationship.** Resolve whether the record identifies an existing beach, a broader group, one or more sections, a water-quality sampling point, or a new independently selectable place. A conflict stays pending with its evidence and candidate IDs. Avoid assigning the only plausible-looking code to every nearby beach.
5. **Record and replay the decision.** Store the accepted links or reason for deferral, evidence references, decision date, reviewer, link scope, and any source-year limits. Allocate a UUID only for an accepted new place. A repeated import reuses the recorded decision and must not allocate another UUID. A reviewed manual decision takes precedence over a later automated candidate match. Contradictory new evidence opens a review case.

The versioned registry is an input to catalogue generation. A fresh generation reads it alongside the source snapshots and reviewed decisions. Pending observations can be retained before they qualify for public discovery. A verified unofficial beach can keep its identity with official status reported as unknown while a match is being reviewed.

## Changes and history

| Change | Registry treatment |
|---|---|
| Rename, spelling correction, or better representative point | Keep the UUID. Retain useful former names as aliases. Record the change and source. If the new coordinate refers to a different role, keep it under that role. |
| New official code, corrections to a printed code, or a later addition to the annual list | Keep the beach UUID. Record the source change, affected dates, and evidence. Resolve any code conflict in the source crosswalk. |
| Official designation disappears | Retain the verified beach. End or update the annual designation, and review the reason for omission where relevant. |
| Two IDs confirmed to refer to the same selectable beach | Retain the best-supported existing UUID. Retire the duplicate as a redirect to it. Review source links and derived records before moving them. Preserve the old ID and the reason for the redirect. |
| A broad or mistaken record needs splitting | Create IDs for the independently selectable successors where needed. Keep the existing ID active only when evidence shows that it still designates one specific continuing place. Otherwise retire it and retain the set of successors. A saved selection against an ambiguous predecessor should offer a choice or show that the place needs reselection. Review source links, access points, and tide mappings individually. |
| Confirmed disappearance or invalid identity | Retire the record and record the reason. Keep the UUID reserved. Record a successor only where the evidence supports one. |

An unambiguous redirect can resolve to its current live beach. Split and retired records with ambiguous or absent successors require an explicit outcome in the finder. Historical decisions remain attributable to their original IDs. Redirects must have one live destination and no cycles.

## Worked cases and review queue

These are proposed treatments based on the [1B sample reconciliation](archive/catalogue-baseline.md#sample-reconciliation). UUIDs and mappings in the live catalogue are unchanged.

| Case | Expected outcome under the policy | Review still needed |
|---|---|---|
| Santa Rita Norte and Santa Rita Sul | Two beach identities and two bathing-water codes. A sampling-point link may be shared, with applicability and source dates recorded. | Verify the current sampling arrangement and a representative point for each section. |
| Praia Grande de Caxias, Golfinhos, and São Bruno | Keep three named-site candidates. Attach Caxias bathing-water code and water-quality sampling point using documented scope. Preserve the generic test Caxias identity as an unresolved crosswalk until its intent is clear. | Check shoreline boundaries and representative points. Confirm whether generic Caxias belongs as an alias, a group, or one specific beach. Review the coverage of the official bathing-water code. |
| Grande do Guincho, Guincho Norte and Sul | One published bathing-water entry can cover the two named sections. Keep both the raw `PTCV7` and the proposed `PTCV7Q` source crosswalk. A correction applies to that observation or source record and leaves the beach UUIDs intact. | Confirm the code with the publisher’s GIS or another authoritative record. Verify whether the test pin represents the wider shoreline or one section, and which sections should be selectable. |
| Duquesa, Conceição and Rainha | Keep separate identities. A short point separation does not override distinct names and official records. Match Rainha with the Cascais locality context. | Verify representative beach points and distinguish them from water-quality sampling coordinates. |
| A beach is renamed or its map pin is corrected | Existing source and geographic evidence keep the same UUID. Search can still find the accepted old name. Historic links remain attached. | Review only if the change also suggests a different physical site or coordinate role. |

## Acceptance before catalogue generation

- Reimporting the same inputs produces the same UUIDs and links. Source-row ordering, spelling changes, and accepted coordinate corrections do not create new beaches.
- A missing annual record changes designation coverage. It does not silently delete a verified beach.
- Tests cover one water linked to two sections, two waters sharing a water-quality sampling point, similarly named separate beaches, a corrected raw code, and a reused code with a changed scope.
- Every accepted link identifies its source, validity and scope. Every unresolved link has a reason and a next evidence check. Pending cases do not silently become official matches.
- Published IDs are unique. Retired IDs cannot be reallocated. Redirect targets resolve cleanly, and an ambiguous split cannot silently move saved selections or scientific assignments.

**Review decision:** Approve the permanent registry IDs, the separate source-link model, and the change rules above. At **1D**, draft the required fields and example records for beach geography, representative points, routing access, tidal setting, and source evidence.
