# Architecture roadmap

For operating behaviour and ownership, see [current architecture](architecture.md) and the [design journal](design-journal.md#decision-index).

## Active workstreams

| Workstream | Current checkpoint | Next design or review decision |
|---|---|---|
| Mainland catalogue | The default catalogue contains 173 beaches. Quebrada remains in review. | Complete physical iPhone acceptance and develop the linked attributes and access records. [Catalogue handoff](Mainland_Catalogue_Expansion_and_Attributes.md#resume-here) |
| National catalogue v0.98 | Breakpoint 3 approved at `1f62583`. The opt-in preview serves 963 identities with separate browse scope and saved-state writes. The earlier iPhone pass was corrected. Device acceptance remains open. | The grouped picker, catalogue evidence, counts, local times, warning areas and two Carcavelos section assignments are in preview. Review device behavior, remaining warning assignments and additional offshore candidates. [Resumption plan](Praias_v098_Implementation_Plan.md#resume-here) |
| Beach finder, map and routing | Geographic browsing, name and alias search, favourites, recents, the finder map and Nearby driving results are implemented. | Measure browser and iPhone responsiveness before changing finder interaction or considering clustering. [Device checklist](Praias_v098_Implementation_Plan.md#browser-and-iphone-checks-still-open) |
| Tides | Hourly marine sea-level estimates remain in the default mainland experience. The national preview has offshore forecasts and labelled offshore model sea level at 540 eligible sites. | Preserve useful coastal tidal information while qualifying separate station references, offshore model sea level and verified local predictions. [Production plan](Tide_Production_Implementation_Plan.md) |
| Sky View | Live Sky, planet and stellar layers, popovers, telescope previews and a 24-hour scrubber with hourly temperature and UV readings are implemented. | Check physical iPhone Safari and consider bright-star identification, compass marks and telescope refinements. [Sky View handoff](Praias_de_Portugal_Astronomical_Sky_View.md#proposed-improvements) |
| Precipitation nowcasting | Diagnostic v1.5 measured a held-out radar sequence. | Run v1.6 replay and optimization on multiple independent events before reviewing a production feature. [Nowcasting handoff](Praias_de_Portugal_Radar_Nowcasting_Handoff_v1_5.md) |
| Lightning | The dashboard has Luso Meteo and the development environment can read the local IPMA collector. | Verify public-browser behaviour and eligible recent detections, then review the proposed map overlay and replay time alignment. [Lightning plan](Lightning_Integration_Plan.md) |

## Longer-term design decisions

- **Coastal currents and warm-water signals.** Preserve direction semantics and units now. A future anomaly display needs a locally calibrated baseline and evidence for independent reversals or warm-water indicators before presentation.
- **Rip-current information.** Review authoritative guidance, geographic exposure, model limits and wording before any automated risk classification. A broad marine forecast is insufficient evidence for individual beach safety.
- **Platform and persistence.** Keep data services independent of the UI for provider or platform changes. Measure startup, redraw, failed refresh and installation behaviour before adding persistent provider caches or making offline relaunch claims.
- **Provider and integration changes.** Review source terms, coverage, provenance, validity times and failure handling. Keep experimental data in the lab until the app-facing scope and acceptance evidence are clear.

Previous checkpoints and measured comparisons are indexed in the [archive](archive/README.md).
