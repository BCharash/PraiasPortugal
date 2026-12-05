# PraiasPortugal documentation

The [mainland beach discovery and tide plan](Mainland_Beach_Discovery_and_Tide_Plan.md) records the current scope, feature sequence, and review breakpoints. Resume at the read-only catalogue audit. The documents below provide implementation references, specialist designs, and measured evidence.

## Catalogue, finder, routing, and tides

| Document | Use it for |
|---|---|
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
| [Sky integration checkpoints](sky-live-integration-plan.md), [preview guide](sky-live-preview.md), [dense-cloud comparison](cloud-composite-comparison.md) | Implementation history, laboratory previews, and visual evidence. |
| [Weather contract](weather-service-contract.md), [request ownership](weather-request-ownership.md), [display](weather-display.md), [refresh and lifecycle](weather-refresh-lifecycle.md) | Weather data, request ownership, display, and refresh checkpoints. |
| [Lightning plan](Lightning_Integration_Plan.md), [IPMA coastal stations](IPMA_Coastal_Stations_Codex_Handoff.md) | Provider assessments and feature-specific handoffs. |
| [4 December dashboard changes](Changes_2026-12-04.md), [lab operating guide](../labs/README.md), [sky preview acceptance](../labs/ACCEPTANCE.md) | Dated changes, ways to run diagnostics, and evidence from past acceptance checks. |
