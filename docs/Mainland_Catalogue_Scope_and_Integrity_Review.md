# Mainland catalogue scope and integrity review

5 December 2026 · Breakpoint 1A · For review

The current catalogue is internally consistent and geographically narrow. It contains **35 beaches across five areas**, all in Oeste and Lisboa. This first breakpoint proposes release boundaries and records which questions need source evidence. See the [staged delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md#1-audit-coverage-and-design-beach-identity).

## Proposed first-release scope

| Category | Treatment |
|---|---|
| Official mainland coastal and transitional bathing waters | Use the official records as the baseline. Account for each in-scope source record in the reconciliation. Publish the distinct physical beaches or meaningful named sections they identify. Multiple records can refer to the same beach. |
| Named mainland beaches outside the official baseline | Include when the name, location, and distinct identity can be verified. Retain the evidence and distinguish verified unofficial status from an unresolved official match. Amenity completeness is unnecessary for basic discovery. |
| Estuary and coastal lagoon beaches | Include official transitional records in the baseline. Review other named sites using the same evidence standard as unofficial coastal beaches. Carry the actual water body into tide qualification. |
| Beaches with incomplete forecasts, access, or tides | Include in basic discovery once identity and location are verified. Show the missing capability where relevant. A beach can appear in the map and direct-distance results while its route, attributes, or local tide remain unqualified. |
| Inland waters, Madeira, and the Açores | Defer from the first catalogue release. Keep room for later geography and local timezones. Island harmonic predictions are outside the first tide release. |
| Unresolved records | Keep in the reconciliation report until identity or representative location is good enough for discovery. A missing amenity, unverified driving access, or unsupported tidal assignment alone does not move a verified beach out of the catalogue. |

Use the existing test beaches as the first crosswalk and quality-control sample. The initial replacement can issue new permanent beach IDs and reset test favourites. Carry forward verified physical identities, including meaningful separate beach sections, after source matching.

## Existing catalogue checks

The audit used the checked-in [beaches JSON](../data/beaches.json) and [areas JSON](../data/areas.json). It checked record counts, identifier uniqueness, memberships, geographic fields, and coordinate proximity.

| Browse area | Municipality | Region | Beaches |
|---|---|---|---:|
| Santa Rita | Torres Vedras | Oeste | 2 |
| Porto Novo | Torres Vedras | Oeste | 1 |
| Santa Cruz | Torres Vedras | Oeste | 3 |
| Oeiras | Oeiras | Lisboa | 12 |
| Cascais | Cascais | Lisboa | 17 |
| **Total** | | | **35** |

- All beach and area IDs are unique. Each beach appears in exactly one area. Every area membership points to an existing beach, and the region, municipality, and district agree in both files.
- Every beach has a nonblank ID, name, region, municipality, and district. Names remain distinct after case and accent normalization.
- All 35 coordinate pairs are finite, in valid latitude and longitude ranges, and unique. Their bounding box is **38.675978–39.177510° N** and **9.476661–9.230929° W**. This confirms the small geographic footprint. Confirm whether each point represents a real shoreline or beach location during source reconciliation.
- The records have no explicit official source ID, coordinate provenance, designated access point, or tidal water body. Treat their current coordinates as candidate beach points. Review driving access and tide assignments separately.

## First identity review cases

Distances below are straight-line distances between the current JSON coordinates. They are review cues for comparing names, geography, and official records.

| Pair | Point separation | What to check |
|---|---:|---|
| Praia de São Bruno and Praia de Caxias | 19 m | Compare local names, official records, and candidate shoreline points. The existing coordinates alone cannot establish one identity or two. |
| Praia da Duquesa and Praia da Conceição | 157 m | Check whether source records distinguish physical beaches, named sections, or monitoring locations. |
| Praia da Conceição and Praia da Rainha | 192 m | Verify each representative point and whether any source describes a wider bathing-water area. |
| Praia de Santa Rita Norte and Praia de Santa Rita Sul | 402 m | Check how official names and monitoring points relate to the two locally named sections. |

## Review decision and next breakpoint

The decision at **1A** is the proposed mainland coastal-and-transitional scope, including verified unofficial beaches and independently tracked feature coverage. At **1B**, inspect the official GIS, bathing-water lists, and InfoÁgua. Verify the exact in-scope count, how official codes carry across years, and whether source records describe a beach, a section, or a monitoring point. Produce a source inventory and a sample reconciliation before designing the complete registry.
