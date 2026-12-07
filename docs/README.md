# PraiasPortugal documentation

The regular app has 45 mainland beaches, including six under **Lisboa → Ericeira**. The expansion handoff tracks remaining catalogue review and staged finder work. [Expansion handoff](Mainland_Catalogue_Expansion_and_Attributes.md) · [7 December changes](Changes_2026-12-07.md)

## Catalogue, finder, routing, and tides

| Document | Use it for |
|---|---|
| [Mainland catalogue expansion and beach attributes](Mainland_Catalogue_Expansion_and_Attributes.md) | Current app data, municipal acquisition and review workflow, planned JSON outputs, and next checkpoints. |
| [Mainland catalogue scope and integrity review](Mainland_Catalogue_Scope_and_Integrity_Review.md) | Proposed release boundary, checked-in catalogue audit, and initial identity review cases. |
| [Mainland catalogue source inspection](Mainland_Catalogue_Source_Inspection.md) | Verified 2026 baseline count, source inventory, sample joins, and outstanding acquisition checks. |
| [Mainland beach identity policy](Mainland_Beach_Identity_Policy.md) | Permanent IDs, source crosswalk rules, worked cases, and the identity review queue. |
| [Mainland beach catalogue data contract](Mainland_Beach_Catalogue_Data_Contract.md) | Core and optional records, attribute evidence, coordinate roles, and four sample cases. |
| [Mainland catalogue draft inventory](Mainland_Catalogue_Draft_Inventory.md) | Complete 2026 Annex I draft, 35-beach test crosswalk, and unresolved geography, identity, access, and tide cases. |
| [Standalone pilot catalogue](../labs/catalogue/README.md) | Generator, pilot registry, reproducibility checks, and 2A output. |
| [Mafra pin review](../labs/catalogue/mafra-pin-review.html) | Standalone comparison of APA points, municipal references and the reviewed Baleia pin. Open with Live Server. |
| [Mainland baseline reconciliation](Mainland_Catalogue_Baseline_Reconciliation.md) | 2B GIS joins, source counts, coordinate-role checks, and remaining review cases. |
| [National catalogue audit](PraiasPortugal_National_Beach_Catalogue_Attribute_Audit_and_Architecture.md) | Source inventory, attribute registry, evidence model, and catalogue acquisition. National research informs the mainland-first release. |
| [Beach finder and Atmora](Beach_Finder_Atmora_and_Cloud_Loading_Plan.md) | Finder interaction, shared map lifecycle, layer controls, and cloud loading. |
| [Routing integration](PraiasPortugal_Routing_Integration.md) | OSRM diagnostic, matrix contract, routing-provider selection, and request lifecycle. |
| [Tide production proposal](Tide_Production_Implementation_Plan.md) | Technical qualification, beach-to-source assignments, generated predictions, coverage, and fallbacks. |
| [Tide accuracy baseline](Tide_Prediction_Accuracy.md), [dataset assessment](Tidal_Harmonic_Dataset_Assessment.md), [measured pilot](Tidal_Harmonic_Pilot_Results.md) | Existing-method comparison, source selection, and measured port results. |
| [Lunitidal design](Lunitidal_Interval_Plan.md), [source assessment](Lunitidal_Interval_Source_Assessment.md), [meridian readouts](Meridian_Readouts.md) | Proposed interval convention and source evidence, plus the implemented transit readouts. |

## Architecture and development

| Document | Use it for |
|---|---|
| [Vision](vision.md), [architecture](architecture.md), [architecture roadmap](architecture-roadmap.md) | Product goals, application boundaries, and accumulated architectural direction. |
| [Domain model](domain-model.md), [application state](application-state.md), [navigation](application-navigation.md) | Geographic entities, preferences and runtime state, and navigation to a selected beach. |
| [File map](file-map.md), [module guide](module-guide.md), [data sources](data-sources.md) | Where responsibilities live and which sources the app uses or proposes. |
| [Development rules](development-rules.md), [design journal](design-journal.md) | Working conventions and historical decision rationale. |

## Weather, Sky View, and verification

| Document | Use it for |
|---|---|
| [Main-app Live Sky](main-live-sky.md), [shared environment context](environment-context.md) | Live renderer integration, selected location, and the Lisbon clock. |
| [Sky rendering review and handoff](Sky_Rendering_Review_and_Handoff.md) | Algorithm findings, proposed improvements, validation and cross-computer resume instructions; no rendering changes authorized. |
| [Sky integration checkpoints](sky-live-integration-plan.md), [preview guide](sky-live-preview.md), [dense-cloud comparison](cloud-composite-comparison.md) | Implementation history, laboratory previews, and visual evidence. |
| [Weather contract](weather-service-contract.md), [request ownership](weather-request-ownership.md), [display](weather-display.md), [refresh and lifecycle](weather-refresh-lifecycle.md) | Weather data, request ownership, display, and refresh checkpoints. |
| [Celestial popovers](Praias_de_Portugal_Celestial_Popovers_Handoff.md), [Pressure panel](Praias_de_Portugal_Pressure_Panel_Handoff.md) | Sky View reading preferences, astronomy conventions, pressure calculation, and panel interaction. |
| [Lightning plan](Lightning_Integration_Plan.md), [IPMA coastal stations](IPMA_Coastal_Stations_Codex_Handoff.md) | Provider assessments and feature-specific handoffs. |
| [7 December changes](Changes_2026-12-07.md), [6 December dashboard changes](Changes_2026-12-06.md), [4 December dashboard changes](Changes_2026-12-04.md), [lab operating guide](../labs/README.md), [sky preview acceptance](../labs/ACCEPTANCE.md) | Dated changes, ways to run diagnostics, and evidence from past acceptance checks. |
