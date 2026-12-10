# Mainland beach catalogue data contract

5 December 2026 · Breakpoint 1D · For review

Each beach has one core discovery record. Driving entrances, official bathing-water designations, water-quality sampling points, attributes, and tide assignments link to it independently. This lets a verified beach appear in search and on the map while other data is still being checked. The current generated catalogue implements the core identity, area and representative-point roles. The linked attribute, access and tide records below describe the expansion contract. The [identity policy](Mainland_Beach_Identity_Policy.md) defines how registry IDs and source links persist across releases.

## Core discovery record

| Field | Requirement | Use |
|---|---|---|
| `beachId` | Permanent registry UUID assigned once an identity is accepted. | Canonical selection, recents, favourites, and joins to other records. |
| `preferredName`, `aliases` | Preferred Portuguese name required. Aliases optional and source-backed or reviewed. | Display the original spelling. Build accent- and case-insensitive search keys from the names. |
| `placeKind`, `groupId` | Identify a selectable beach or named section. Group or parent shoreline reference optional. | Group map results and disambiguate names. A grouping can surface sections without creating an extra beach result. |
| `areaId`, `municipality`, `timeZone` | Required for release. The area links to one browse region. Store administrative geography separately. | Region → area → beach browsing, result labels, and evaluation at the beach's local date and time. Mainland records use `Europe/Lisbon`. |
| `representativePoint` | Verified latitude and longitude in WGS84, with a source and recorded role. Keep unverified points in the audit inventory until reviewed. | Map pin, straight-line distance, and beach location context. |
| `identityReview` | Status and reference to the registry decision and its evidence. | Explain splits, merges, and unresolved entries during maintenance. Generate public discovery records only from accepted identities with verified points. |
| `shorelineGeometry` | Optional sourced boundary, shoreline segment, or beach footprint. | Map outlines and proximity checks. Preserve the representative point independently. |
| `waterBody` | Structured type and named water body or coastal segment when supported. Allow unknown. | Search by water setting and identify tide candidates. Use the actual setting, which can differ from a regulatory bathing-water category. |

Use explicit named `latitude` and `longitude` fields in stored point records. Convert to longitude–latitude order when required by GeoJSON or a routing interface. Record the original coordinate reference system for acquired data and the transformation, if any. Distinguish an official point’s published role from the app’s selected representative pin.

## Data linked to the beach

| Record | Proposed fields and constraints |
|---|---|
| **Source link** | Publisher, dataset, external record type, raw ID, source version or year, URL, relationship scope, applicability dates, and review decision. Keep conflicts and reviewed crosswalks traceable to the original values. |
| **Annual bathing-water designation** | Official bathing-water code, designation year, published category, dates, named sections, supervised designation or limited-use status where stated, and evidence. Keep the bathing-water record distinct from its links to beaches. A season or supervision designation does not establish exact hours or current staffing. |
| **Water-quality sampling point** | Source site ID when available, coordinate and coordinate role, source, applicable bathing-water records, and validity evidence. This is the location where the water was sampled. Results and dates attach to that sampling evidence. Multiple beaches can share the same point where the source documents that relationship. |
| **Access point** | Internal entrance ID, access mode, point, optional label, evidence, verification date, and any documented access constraints. A beach can have several entrances. A walking entrance is unsuitable as a vehicle route target unless verified for that role. |
| **Visitor attribute** | Attribute definition ID, typed value, units where relevant, evidence status, source, verification date, validity or schedule when known, and scope. Scope can be the beach, a named section, or a specific entrance. Store the date of the evidence independently of the dates it covers. |
| **Tide assignment** | Beach ID, water-body or coastal segment, method and review status, reference or qualified local source, applicable correction if supported, and evidence. Keep station or model sample coordinates with the scientific data. Maintain method and coverage independently of beach publication. |
| **Routes, forecasts, samples and alerts** | Keep time-varying results in their own records with the source, observation or forecast time, expiry or coverage, and appropriate beach, origin, access, or sampling reference. Discovery data can remain visible when a current result is unavailable. |

### Attribute evidence and filter results

An attribute definition describes its type, allowed values or units, and whether it applies to a whole beach, section, specific access point, season, or visit time. A resolved assertion can have a verified value, including an explicit `false`. A missing value, conflict, stale assertion, and not-applicable status remain distinguishable. Store source assertions separately from the result accepted for filtering.

For an active condition, **Include** requires confirmed true and **Exclude** requires confirmed false. **Indifferent** leaves the candidate in scope regardless of that condition. Show uncertain results only when that mode is selected, and indicate which evidence is missing or unresolved. For example, a confirmed parking area with unknown accessible-space provision supports “has parking.” A seasonal lifeguard designation can support the seasonal filter while a search for a staffed beach at a particular hour still has insufficient evidence.

### Driving and tide behaviour

- **Driving** uses a verified vehicle access point. An initial routing trial can use one reviewed default per beach, with other verified entrances retained for later selection. If no suitable default exists, keep direct distance available and mark driving access unverified. When a chosen entrance is unavailable, the route result should identify that entrance and the outcome.
- **Tides** can use qualified local predictions, a documented reference correction, a named reference estimate, or an unqualified status. A water-body classification identifies candidates. Publishing a tide requires its own scientific assignment and validation. A named reference estimate should identify the reference and method. [Technical tide plan](Tide_Production_Implementation_Plan.md)

## Worked records

These are sample audit views. Existing JSON points are marked as candidates, and the sample does not allocate IDs or change the app. The two illustrative cases show how the contract handles inputs that have yet to be verified. [Existing beach points](../data/beaches.json) · [Source checks](archive/catalogue-baseline.md#mainland-catalogue-source-inspection)

| Record | Discovery and geography | Access and search evidence | Tidal and sampling evidence |
|---|---|---|---|
| **Santa Rita Sul** · Named open-coast section | Santa Rita area, Torres Vedras, Oeste, `Europe/Lisbon`. Existing candidate point 39.17118° N, 9.35859° W, pending shoreline review. | `PTCW2K` is the 2026 designation. A dated profile reports access and facilities. Review current applicability and the vehicle entrance before using those facts for driving or visit-time filters. | The published Sul profile describes sampling at Norte for the grouped waters. Store the point under its documented role and verify that the arrangement still applies. Tide assignment remains unqualified. |
| **Caxias** · Transitional water and unresolved beach scope | Oeiras area and municipality, Lisboa, `Europe/Lisbon`. Review the generic test name against Praia Grande de Caxias, Golfinhos, and São Bruno before choosing a public beach pin. | `PTCQ9L` is the official Caxias bathing-water code. Verify which facilities and entrances serve each named site before applying those facts to a section. | The published point 38.698020° N, 9.273829° W is a sampling location. Review the Tagus entrance water body separately for tides and leave local prediction status unqualified. |
| **Illustrative beach with two entrances** | A verified beach has one representative shoreline pin and a single permanent UUID. The two entrances do not create duplicate beach results. | Entrance A has verified vehicle access and parking. Entrance B is reached by a footpath. Driving uses A. Accessible parking remains unknown unless there is evidence for it at A. | A station, local model sample, or bathing-water sampling point retains its own location and evidence independently of either entrance. |
| **Illustrative named unofficial beach** | A local source confirms a distinct name and shoreline location. Publish once identity, point, and browse geography are accepted. Use verified unofficial status only if supported. Otherwise retain official status as unknown. | The beach can appear in name, map, and direct-distance results. Parking and other facilities remain unknown until evidenced. | A missing sampling or tide link leaves those capabilities unavailable. Record the water body if known so the site can enter a later tide review. |

## Acceptance before drafting the mainland inventory

- Validate unique beach IDs, exactly one primary browse area per beach, consistent area-to-region links, and valid geographic and timezone fields.
- Reject invalid point coordinates. Flag uncertain point roles, suspect shoreline locations, and unverified access separately. Preserve local names and accepted aliases.
- Verify that many-to-many official and sampling relationships retain scope, provenance, and effective dates. Check summer designations and site facilities independently.
- Check that a beach can become eligible for discovery, routing, attribute search, and tides at different points in the review process. Never promote a monitoring pin into a route destination by default.
- For each draft beach, expose the source links, remaining uncertainty, and the evidence still needed. Keep unresolved physical identities outside public discovery until reviewed.

The [1E draft inventory](archive/catalogue-baseline.md#mainland-catalogue-draft-inventory) applied this contract to the first mainland scope review. The [current handoff](Mainland_Catalogue_Expansion_and_Attributes.md#where-beach-information-will-live) records the live catalogue and the proposed attribute, access and tide files for later implementation.
