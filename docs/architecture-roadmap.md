# Architecture roadmap

For operating behaviour and ownership, see [current architecture](architecture.md) and the [design journal](design-journal.md#decision-index).

## Active workstreams

| Workstream | Current checkpoint | Next design or review decision |
|---|---|---|
| Mainland catalogue | The normal app loads 57 beaches. A verified standalone batch contains 173. Quebrada remains held for review. | Review the 116-pin batch before changing the regular catalogue, then develop the linked attributes and access records. [Catalogue handoff](Mainland_Catalogue_Expansion_and_Attributes.md#resume-here) |
| Beach finder, map and routing | Region/area/beach browsing and favourites are implemented. Finder modes, an Atmora map lifecycle and routing remain design work. | Review the unified finder interaction and provider boundary after the catalogue checkpoint. [Delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md) |
| Tides | Hourly marine sea-level estimates remain in production. The isolated harmonic pilot supports continuing port-level qualification. | Complete catalogue coverage, qualify reference records and transfer rules, then review generated predictions and an explicit lunitidal convention. [Production plan](Tide_Production_Implementation_Plan.md) |
| Sky View | Live Sky, planet and stellar layers, popovers and telescope previews are implemented. | Check physical iPhone Safari and consider a time scrubber, bright-star identification, compass marks and telescope refinements. [Sky View handoff](Praias_de_Portugal_Astronomical_Sky_View.md#proposed-improvements) |
| Precipitation nowcasting | Diagnostic v1.5 measured a held-out radar sequence. | Run v1.6 replay and optimization on multiple independent events before reviewing a production feature. [Nowcasting handoff](Praias_de_Portugal_Radar_Nowcasting_Handoff_v1_5.md) |
| Lightning | The dashboard has Luso Meteo and the development environment can read the local IPMA collector. | Verify public-browser behaviour and eligible recent detections, then review the proposed map overlay and replay time alignment. [Lightning plan](Lightning_Integration_Plan.md) |

## Longer-term design decisions

- **Coastal currents and warm-water signals.** Preserve direction semantics and units now. A future anomaly display needs a locally calibrated baseline and evidence for independent reversals or warm-water indicators before presentation.
- **Rip-current information.** Review authoritative guidance, geographic exposure, model limits and wording before any automated risk classification. A broad marine forecast is insufficient evidence for individual beach safety.
- **Platform and persistence.** Keep data services independent of the UI for provider or platform changes. Measure startup, redraw, failed refresh and installation behaviour before adding persistent provider caches or making offline relaunch claims.
- **Provider and integration changes.** Review source terms, coverage, provenance, validity times and failure handling. Keep experimental data in the lab until the app-facing scope and acceptance evidence are clear.

Previous checkpoints and measured comparisons are indexed in the [archive](archive/README.md).
