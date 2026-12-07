# Mainland catalogue expansion and beach attributes

7 December 2026 · Handoff after the regular catalogue switch

## What is live in the regular app

The regular app reads [mainland-catalogue.json](../data/mainland-catalogue.json). It contains **39 selectable beaches**, including counterparts for **all 35 original choices**. Saved selections, startup beaches and favourites migrate from legacy slugs to permanent UUIDs. The Beaches picker keeps region → area → beach browsing. [Catalogue switch](Mainland_Catalogue_Integration_Review.md#regular-catalogue-switch)

The [reviewed registry](../labs/catalogue/pilot-registry.json) is the source for catalogue edits. The builder generates the app catalogue and the separate review report. The original `areas.json` and `beaches.json` supply the sky lab fixtures; the original beach list also serves as the migration coverage check. The `?catalogue=preview` URL now reads the same generated catalogue with separate selection and favourite storage. Review future candidate batches in standalone output before regenerating the default app file. [Build and verification commands](../labs/catalogue/README.md)

The 2026 mainland baseline reconciles **364 bathing-water designations** with **454 linked APA beach-site records**, including distinct sections and records with shared sampling locations. These are source records, so the final number of selectable beaches will be determined by the identity review. The shoreline comparison found 42 unique name-and-polygon agreements and another 36 spatial agreements at sampling points. These results prioritize review. A matching polygon alone cannot establish the role of a point. [Baseline reconciliation](Mainland_Catalogue_Baseline_Reconciliation.md) · [Shoreline results](inventory/mainland-shoreline-comparison-summary.json)

## Next checkpoint · Test a municipal batch workflow

Begin with the official mainland coastal and transitional inventory. Use the existing Cascais and Oeiras cases as controls and select one additional municipality with a usable bulk map or destination dataset. Evaluate the source and build the batch outside the live app data.

| Breakpoint | Work | What we review |
|---|---|---|
| **A. Select and capture sources** | Find a municipal open-data layer, beach plan or visitor map that labels places and provides points or geometry. Record the publisher, scope, snapshot date, coordinate system and reuse terms. Match it against the fixed Annex and APA snapshot. | Source coverage, data roles and whether the same method can be reused in other municipalities. |
| **B. Match identities and pins** | Join by prior reviewed source links, normalized names and aliases, municipality and named section. Use geometry to corroborate a match and check the representative point. Flag duplicate claims, sampling points, different labels, area pins and competing section boundaries. | Counts by outcome and a shortlist of supported destinations and unresolved cases. Review a small sample of clear matches and the exceptions where evidence conflicts. |
| **C. Generate and replay the batch** | Register the supported new places, reuse existing UUIDs and retain reviewed corrections. Generate a standalone candidate file and change report. Replay unchanged and changed inputs, including a rename, coordinate correction and annual omission. | Stable IDs, repeatable output and a review queue. The original 35 choices and their saved IDs remain resolvable. |
| **D. Integrate the accepted batch** | Regenerate the default catalogue after review. Test browse, selection, favourites and Dashboard location on desktop and iPhone. Check a small sample of the new pins. | Accepted additions, outstanding gaps and the next municipality or group of municipalities. |

Keep published sampling locations, representative beach pins and vehicle entrances in their own roles. A Google Maps label on a road can locate a beach frontage. It becomes a vehicle entrance only with evidence for that use. Keep the locally confirmed Santa Rita Sul pin when the automated comparison disagrees, with the disagreement and supporting landmark in the review record. [Identity policy](Mainland_Beach_Identity_Policy.md) · [Santa Rita Sul and Praia do Centro evidence](Mainland_Catalogue_Integration_Review.md#santa-rita-sul-local-review)

## Expand to mainland coverage in batches

After the first municipal batch, repeat the workflow across the in-scope mainland sources. Group exceptions by cause so the same fix can resolve multiple places. For example, a confirmed alias rule can fix a batch of name mismatches, and a reviewed coastline plan can distinguish several adjoining beaches.

Track coverage by municipality and source year. Report official designations in scope and accounted for, distinct accepted beaches or sections, deferred identities, missing representative points, and reviewed unofficial beaches. Preserve which source records contributed to each beach and the reason for each deferred case. A yearly omission enters the change report for review while the permanent identity and its history persist.

Once the official coastal and transitional inventory has been accounted for, expand named unofficial coverage using municipal maps, tourism directories and other attributable place evidence. Review distinct identity and destination location through the same gate. There is no single inventory that measures every unofficial beach, so record the municipalities and sources searched. Inland sites and islands remain outside the first mainland release. Island harmonic tides can be deferred.

The user’s role is to spot-check a manageable batch and resolve specific local disagreements where the evidence falls short. The workflow should do the joins, comparisons, repeat builds and reporting automatically.

## Where beach information will live

Only the core catalogue exists as live app data today. The additional JSON outputs below are planned. Use permanent `beachId` references and generate each file from reviewed records, with a matching catalogue version where files are loaded together.

| Dataset | Contents |
|---|---|
| **Core catalogue** | Permanent IDs, preferred names and supported aliases, browse hierarchy, municipality, representative destination point and its provenance. Retain the current legacy ID crosswalk for saved choices. |
| **Attribute definitions and values** | Shared definitions for filter names, types, units and allowed scopes. Beach facts hold a typed value, source, verification date, validity or schedule when known, and scope. Store raw source assertions and review decisions in the maintenance inputs. Generate the resolved facts used by the app. |
| **Access points** | A beach can have multiple walking, cycling, parking or vehicle entrances. Store the access mode, pin, source, restrictions and review status per entrance. Driving search uses a verified vehicle target. |
| **Tide assignments and predictions** | The beach’s water body, qualified station or harmonic source, method, reference datum, applicable correction and coverage. Predictions can be shared where multiple beaches have the same qualified assignment. |
| **Annual designations and environmental results** | Bathing-water codes, named sections, designation dates and evidence stay linked to physical beaches. Keep time-varying weather, warnings, water-quality samples, routes and tide results in their own data flows. |

Start the attribute pilot with bathing designation, water setting, lifeguard season, accessible facilities and parking. Expand systematically to beach surface and shape, swimming and recreation, public transport, walking difficulty and stairs, toilets and showers, food and drink, rentals, shade, dog rules and other seasonal restrictions. Record attributes at the scope the source supports. An accessible entrance may serve one sector, and a seasonal award or lifeguard designation alone cannot establish service at a particular hour.

For each filter condition, **Include** requires confirmed true, **Exclude** requires confirmed false, and **Indifferent** allows either value or unknown. A beach with confirmed showers passes “include showers”; one with confirmed absence passes “exclude showers.” Missing, stale, disputed and inapplicable evidence remain distinguishable. Use the same filter logic across finder modes. [Data contract](Mainland_Beach_Catalogue_Data_Contract.md) · [Attribute search plan](Mainland_Beach_Discovery_and_Tide_Plan.md#6-build-the-attribute-search-engine)

## Finder and tide checkpoints after the catalogue switch

1. **Basic finder.** Unify the action that opens a beach, then add recents, favourites and accent-insensitive partial name and alias search. Keep geographic browsing. Check that each path selects the same permanent beach ID and restores the finder context on return.
2. **Map finder.** Add marker previews, map browsing and an explicit **Search this area** action. Sync list and map filters. Verify that panning or previewing a marker leaves the Dashboard selection and its forecasts alone.
3. **Near me.** Add an origin and a kilometre radius using straight-line distance. Then pilot a route provider and add a driving-time limit using verified vehicle entrances. Test reachable routes, missing entrances and provider failures.
4. **Attribute search.** Run the first evidenced attribute set through Include / Indifferent / Exclude on desktop and iPhone. Expand the definitions and coverage in batches and add date-aware rules where reliable.
5. **Harmonic tides.** Continue mainland reference qualification in parallel. Compare predicted timing with accepted station predictions and compare measured water levels separately, with the height datum identified. Assign methods by beach and water body, then enable tide filters only where the local timing is qualified. [Tide qualification plan](Tide_Production_Implementation_Plan.md)

The next work is the **municipal source batch at breakpoint A**. Basic finder work can proceed on the current catalogue without waiting for full mainland coverage. [Overall delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md)
