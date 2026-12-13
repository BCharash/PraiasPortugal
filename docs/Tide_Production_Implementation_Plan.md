# Tide production plan — catalogue, automatic assignment and harmonic predictions

5 December 2026. **Detailed proposal; production implementation is not authorized.** The user accepts the timing differences measured in the isolated pilot as acceptable for continuing. That acceptance is not approval to change production, evidence of nationwide coverage, or a guaranteed error bound.

## Decision and document authority

The v0.98 preview review authorizes work on coastal tidal continuity in preview. At the next checkpoint, distinguish named station references, offshore model sea level and verified local predictions. Keep existing useful coastal information available where its applicability can be stated, and retain the inland and ineligible-site request guard. The default mainland tidal behavior stays in service during preview development. [National preview decisions](Praias_v098_Implementation_Plan.md#approved-decisions-and-next-review)

Use qualified harmonic predictions as the proposed primary source of astronomical high- and low-water times. Select the tidal source automatically through a reviewed, versioned beach-to-source mapping. The user selects a beach, never a station or model.

The recommended first delivery uses predictions generated ahead of time by the qualified scientific engine, delivered as small same-origin static files. Do not initially interpolate between gauge stations or implement a second harmonic engine in the browser. Apply a local correction only where its provenance and applicability are established.

The [mainland delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md) governs overall scope and catalogue checkpoints. This document governs technical tide qualification and delivery. Supporting evidence is in the [baseline audit](archive/tide-research.md#tide-prediction-accuracy--first-measured-checkpoint), [dataset assessment](archive/tide-research.md#harmonic-tide-datasets--source-selection-and-isolated-pilot), and [measured pilot results](archive/tide-research.md#isolated-harmonic-tide-pilot--measured-results). See the [lunitidal plan](#7-tide-panel-and-lunitidal-display) for definitions and astronomy qualification, and the [meridian readouts](Praias_de_Portugal_Astronomical_Sky_View.md#sun-and-moon) for the implemented transit feature.

## What the pilot establishes

The 42-component experiment agrees much more closely with IH predicted high/low times at Cascais and Peniche than the current app in the same week. December average differences were approximately 1.5–2.1 minutes at Cascais and 2.9–3.4 minutes at Peniche, depending on record/event type; the largest December difference was approximately 10.1 minutes. Seasonal windows also remained close. These compare predictions with predictions, not forecasts with observed water levels.

The user accepts this measured timing performance. We need not pursue all 50 constituents solely for a larger constituent count: qualify the present subset and explicitly retain its omissions, or adopt additional terms only after compatible definitions and independent checks. Do not tune or switch records event by event. Absolute heights, beach transfers, new stations and the existing lunar ephemeris remain unqualified by these results.

## 1. Complete the intended beach catalogue first

Complete the intended mainland beach list before finalizing release assignments. Include each beach in the assignment review even when the outcome is unqualified. Harmonic reference investigation can continue in parallel. Island harmonics are outside the first release.

Current records in `data/beaches.json` already have the required basic structure: `id`, `name`, `region`, `municipality`, `district`, `latitude`, `longitude`. `data/areas.json` associates area IDs with beach IDs. Neither production file is changed by this plan.

Catalogue review must establish:

- A declared release scope and an explicit list of included/deferred beaches.
- Stable unique registry IDs following the mainland plan. The initial catalogue can replace test IDs and reset saved test selections. Subsequent renames retain registry IDs.
- Verified coordinates and identity, plausible bounds, duplicate review, and consistent region/area membership. Each intended browseable beach must have a documented area relationship; detect orphan references and accidental duplicate memberships.
- A coordinate role: existing beach coordinates locate the beach; future driving routes may need separate access/parking coordinates. Neither is automatically a suitable offshore tidal-model sample.
- A reviewed tidal setting for every beach: open coast, estuary, lagoon, or another identified water body, with uncertainty noted where necessary.

The user supplies or approves the intended catalogue coverage; development prepares integrity checks, setting classifications and proposed tidal assignments. Do not ask the user to pick stations. Beach catalogue expansion itself remains a future production-data change requiring approval.

## 2. Keep scientific assignments separate from visitor data

Proposed artifacts below are design contracts, not existing runtime files or frozen filenames:

| Artifact | Proposed contents |
| --- | --- |
| Beach catalogue | Stable identity, display geography and verified beach coordinates; optional visitor information later. |
| Tidal reference registry | Station coordinates/water body, record identity and epoch, harmonic dataset/version, constituent policy, datum status, qualification evidence and source notices. |
| Beach tidal mapping | Beach ID, setting/coastal segment, method, selected source ID, local correction if supported, provenance, review status and uncertainty. |
| Prediction manifest | Schema and generation versions, input/mapping fingerprints, generated time, coverage, source/file references and validation status. |
| Prediction files | UTC high/low instants by reference or qualified local prediction, event type and provenance; heights only after datum qualification. |

Each mapping must distinguish `local-harmonic`, `reference-with-correction`, `reference-estimate`, `spatial-model`, and `unqualified` methods. Record beach coordinates, reference coordinates, and any separate model sampling coordinates explicitly. Store high- and low-water correction rules separately, with units, valid region/date range and supporting source. Unknown corrections must be absent, not a zero presented as a measured correction.

Record reviewer/date, method version, validation windows/results, limitations and whether the mapping is approved for release. Avoid claiming a numerical confidence bound from station distance or model fit statistics. Many beaches can share a qualified prediction source; do not generate or download duplicate station predictions for each beach.

## 3. Automatic source-selection algorithm

Selection is performed during preparation, reviewed and saved. Runtime behavior is a deterministic lookup by beach ID, not a live nearest-station competition.

### Eligibility before ranking

1. Identify the beach's water body and connected coastal segment. Administrative region/area is only a way to find candidates, never a hydrodynamic boundary.
2. If a valid authoritative reference/correction relationship exists for the actual location, assess that relationship first. A correction for a named nearby port does not automatically apply to the entire surrounding municipality.
3. Otherwise build candidates from qualified local harmonic locations and reference stations in a compatible tidal setting. Exclude unsupported land/inlet crossings, unrelated estuary reaches and unqualified datasets. Open-ocean and estuary references are not interchangeable merely because their map coordinates are close.
4. Check usable harmonic conventions, record identity, time basis, supported coverage and qualification evidence. Keep timing eligibility separate from absolute-height eligibility. Require an identified source and usable rights for the proposed artifact.

### Rank eligible candidates in this order

1. Qualified harmonic constants for the actual location, or a documented and qualified local reference/correction relationship.
2. Evidence of geographic transfer suitability for this beach/coastal segment, including official relationships or independent local comparisons.
3. Reference prediction quality: holdout timing results, missing/extra events, record metadata and scientific compatibility. Newest record or most constituents alone does not win.
4. Distance along an appropriate connected water/coastal path as a tie-breaker, rather than straight-line distance across land or an estuary boundary.

Use these ordered criteria rather than inventing numerical weights. Where evidence cannot distinguish candidates, mark the assignment provisional and review it; do not disguise uncertainty as an automatic score. Define any maximum transfer distance or coastal-segment limit from validation evidence, not an arbitrary nationwide radius. Retain the reason for the winner and relevant rejected alternatives.

If no defensible candidate remains, classify the beach as unqualified. A reference-estimate label may be used only when there is a reasonable, documented representative reference. Otherwise use the agreed approximate fallback/unavailable policy. Do not force every beach into a harmonic assignment merely to achieve complete coverage.

### Initial geographical review

| Current group | Required assessment |
| --- | --- |
| Cascais/Estoril open coast | Select one whole Cascais record; assess transfer to each coastal segment. No event-by-event selection between historical/newer records. |
| Oeiras/Tagus entrance | Classify each beach by actual estuary/entrance setting; inspect appropriate official relationships. Neither blanket Cascais nor blanket Lisbon assignment. |
| Santa Rita/Porto Novo/Santa Cruz | Peniche is a candidate reference; the port-level pilot alone does not prove local beach accuracy or a correction. |
| Additional mainland coverage | Inventory qualified regional sources and review coastal transfer separately. Island harmonics can be deferred where qualification is difficult. |

## 4. Prediction and correction algorithm

For each selected reference, sum the accepted harmonic constituents using the pinned, qualified engine and documented astronomical/nodal conventions. Bracket and refine the continuous curve's extrema as in the pilot, retain event type, and perform calculations in UTC. Convert instants to the application's intended display timezone only at formatting time.

Harmonic calculation predicts the selected station's tide; it does not itself transport that tide to a beach.

- **Qualified local constants:** calculate locally with no station-transfer step.
- **Supported secondary-location correction:** apply the documented high/low timing rule to corresponding reference events, observing any seasonal/range dependence. Recheck event order, window boundaries and pairing after correction. Use height rules only when their datum and units are qualified.
- **Suitable reference, no established correction:** retain the unshifted station event and label it a named reference estimate. Do not invent a minutes-per-kilometre delay.
- **Unqualified location:** do not publish a beach-specific harmonic accuracy claim.

A correction table that supplies only high/low events does not establish a corrected continuous local height curve. Likewise, a curve in an unknown datum is not an absolute hydrographic tide height. Keep current marine-model level/trend separately identified if retained; do not present its height beside harmonic event times as though both came from one coherent tide product. Review that panel design before implementation.

### Interpolation policy

Do not average station high-tide times, use inverse-distance weights on event timestamps, or interpolate phase angles naively. Two gauges do not establish how the tide propagates between them, particularly across estuaries.

Spatial harmonic modelling is a later candidate where useful. Evaluate a suitable atlas such as FES2022b using its supported interpolation of complex constituent coefficients, valid connected-water samples and documented extrapolation policy, then generate local events and validate them. Never sample across land simply to obtain a number. This method has not yet been downloaded, tested or selected for release. Prefer it only where evidence shows it improves the intended coastal coverage.

## 5. Production delivery proposal

Recommended first architecture: generate a rolling **60-day** prediction horizon daily using the qualified scientific Python engine, then publish compact same-origin static artifacts. Horizon and refresh frequency are proposed defaults, to be checked against file size and operational needs; the tide calculation itself does not require a live station request on each app opening.

A future generation process should:

1. Load approved reference inputs and beach mappings, preserving source/license notices and hashes.
2. Generate enough padding around the delivery window for previous/next events, corrected boundary events and any required lunar-transit pairing.
3. Validate finite values, increasing unique UTC times, plausible high/low sequences, interval coverage, source identities and required fields. Check qualified reference samples against the recorded acceptance baseline.
4. Produce a complete immutable versioned artifact set plus its manifest. Publish only after every required check succeeds; never point the manifest at missing files.
5. Retain the last accepted release for rollback. A generation failure must leave the published good set intact and be visible in the automation's results.

The likely implementation is a scheduled/manual repository generation workflow compatible with current static hosting. Scheduling, CI environment/platform, packaging, licenses, artifact sizes, publication mechanism and rollback are to be reviewed before adding any workflow. No workflow, server, credentials, dependency, provider contact or deployment is introduced now. Validate the chosen CI platform against the pilot before relying on its output.

The app would fetch only the manifest and required source predictions, cache them by artifact version, and share source downloads between beaches. Show locally cached data immediately when valid. On beach switching, enforce beach/source identity so a late response cannot update the wrong beach. Validate schema/source/coverage before accepting new files; network success alone is insufficient.

## 6. Freshness, offline and fallback behavior

Generated age and prediction coverage are different. A missed daily refresh does not invalidate a still-qualified future event inside the cached file's coverage. Display the correct source/coverage and continue using valid cached predictions.

When required events are outside coverage, reject expired/incompatible data rather than silently extending it. Proposed fallback hierarchy:

1. Valid current or cached approved harmonic/local-reference predictions.
2. Existing model-derived event estimates only if that location and UI fallback have been approved, visibly identified as approximate and with their own source/validity metadata.
3. Unavailable when neither is usable.

Never silently change a beach's reference station because a request failed. Do not reuse expired events or mix sources within a displayed event sequence without a clear, reviewed boundary. A restored connection should replace fallback data coherently. Offline cache behavior and existing service-worker update strategy require integration review.

## 7. Tide-panel and lunitidal display

First review a panel proposal showing event times, the reference/local method, estimate status, and a concise source disclosure. Keep long technical metadata in disclosure rather than forcing users through station selection. Existing favorites, recents and navigation remain independent of tidal reference choice.

Deliver the event-specific predicted lunitidal interval after tide source integration and astronomy qualification, not a mean-first feature. Proposed explicit convention: elapsed UTC time between the next predicted high water and the preceding **upper** lunar meridian transit at the same prediction location. There are generally two high waters per lunar day, so upper-only pairing can yield a longer interval for one of them; verify the wording and examples before release. If an upper/lower convention is chosen instead, record and label the transit type; never alternate conventions silently.

For an unadjusted reference-station estimate, pair station high water with transit at the station and label it a reference interval. Do not combine station events with beach longitude and call the result a validated local interval. Use beach-local transit only for a qualified local/transferred prediction with a documented method. This clarifies the earlier illustrative proposal that used beach transit without establishing transfer.

The existing visual lunar model and meridian display need an independent ephemeris comparison before interval qualification. Sunrise/sunset-driven upper/lower display switching is a separate UI behavior and must not select the lunitidal pairing. A mean interval remains optional later; it does not calculate the tides.

## 8. Ordered checkpoints and acceptance

| Step | Work and reviewable deliverable | Completion evidence |
| --- | --- | --- |
| A — catalogue scope | Intended beach list, identity/coordinate/area audit, deferred coverage and proposed tidal settings. | Stable IDs, verified relationships, no unexplained duplicates/orphans; user reviews coverage. |
| B — reference qualification | One chosen Cascais record, qualified Peniche method, additional references required by A; documented 42-term policy or verified additions. | Independent implementation/convention checks, full-cycle and seasonal timing results, source notices; omissions explicit. |
| C — beach assignments | Versioned proposed beach-to-source table with rationale, corrections and unsupported locations. | Every mainland release beach accounted for. Review estuary cases individually. Support corrections with evidence and use holdout checks where fitted. |
| D — isolated production artifacts | Prototype manifest/prediction files and generation procedure outside app/runtime data. | Repeatable outputs, source fingerprints, platform comparison, boundary/coverage/failure checks and size estimates. |
| E — panel and integration review | Concrete file-change list, source/height presentation, offline/fallback behavior and lunitidal convention examples. | User approves production scope before any app/data/workflow changes. |
| F — small production integration | Only after approval: selected coverage first, qualified times and source labels, compatible caching. | Relevant automated checks plus desktop and physical iPhone/Safari acceptance; existing beach/weather/navigation behavior preserved. |
| G — expansion and interval | Qualify additional locations, absolute heights and lunar timing in separate increments. | Each addition has its own evidence/review; no extrapolated nationwide accuracy claim. |

The pilot is complete, not checkpoints A–G. The user accepted its measured station timing error; we must still report per-source count, bias, mean absolute difference, percentile/max difference and unmatched events for additional methods. Keep official-prediction agreement separate from observed-water accuracy and transfer uncertainty. Define tolerances for new sources/transfers from evidence and intended use before promoting them; no automatic 10-minute guarantee follows from this pilot.

Meaningful integration verification must cover corrected events crossing day/year/file boundaries; UTC/Lisbon DST and browsers in other zones; missing/extra events; offline valid/expired files; failed/partial generations; changed schema/source IDs; beach switches with late responses; and stable favorites/recents. Absolute heights need independent datum checks. No new application tests are added during this documentation-only step.

## Current checkpoint

The production app still uses hourly marine sea-level data. The default catalogue has 173 beaches, including the reviewed 116-pin batch. Resume with release coverage and the intended tidal settings, then qualify reference records and transfer rules. The isolated harmonic pilot and lunitidal source evidence remain available for reuse. [Current catalogue](Mainland_Catalogue_Expansion_and_Attributes.md#resume-here) · [Tide research](archive/tide-research.md)
