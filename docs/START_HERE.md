# START HERE

Research and implementation status as of 30 December 2026. Start here in a fresh Codex conversation, then use the handoff for the relevant workstream. Begin by checking the current branch, working tree and recent commits. The [documentation guide](README.md) covers the rest of the app.

## Priorities and resumption

| Priority | Completed in the repository | Outstanding |
|---|---|---|
| 1. Experimental clouds, Live Sky and sunset | Phase 2A integrates opt-in shared cloud evidence, rendering and diagnostics. Phase 2B adds the full-resolution grid interface, tested with a synthetic 72,000-cell feed. CP5B.3 closed out sunset presentation and research export. | First compare the existing Phase 2B interface with the package decoder and replay manifest, then exercise the real compact frames offline. Verify full regional evidence, independent field validity and timestamps, orientation and raw coordinates, aborts, resource limits and same-domain reuse. Use the existing tests as a baseline. |
| 1. Cloud transport | The package records protected acquisition, storage and retrieval. | Build and test a bounded bridge between the versioned definition/manifest/binary contract and the scheduled binary response using fixtures. Check timestamp and grid identity, stale and failed responses, reuse, CORS and rate limits. Live byte and numerical checks, cron evidence and public activation remain open. |
| 1. Lightning | The app has an existing lightning display and LusoMeteo baseline. The package records prior protected IPMA testing. | Verify scheduled revision and cron status separately. Prepare opt-in IPMA integration with one shared foreground poller, preserved event times, empty versus unavailable handling, unknown coverage and rate limiting. Real nonempty events, origin/minute bucket maintenance and release gates remain open. |
| 1. Shared optical science | The supplied handoff preserves research evidence, assumptions and unresolved questions. | Reuse validated reconstruction components where available. CP5B.4 and CP8 still need application-specific validation for optical fields, twilight missingness and transmission. Preserve independent forecast fallback, raw coordinates and the four separate sunset predictors with immutable prospective forecasts. Desktop and physical iPhone 12 Pro Max checks remain open for the new integration. |
| 2. Rain nowcasting | The radar handoff records diagnostic results and a replay plan. | Resume after the cloud/lightning work using the [radar handoff](Praias_de_Portugal_Radar_Nowcasting_Handoff_v1_5.md). Radar lab archives were outside this package. |
| 3. Alerts | The data-services handoff records historical prototypes and local checks. | Revisit design and acceptance after rain nowcasting. Alert lab archives were outside this package. |

For the first checkpoint, use the Phase 2B handoff, the package checkpoint and the archived lab replay definition and manifest. Start with `src/js/experimentalSatelliteGrid.js` and `tests/experimental-cloud-check.cjs`. The package reports 57 real compact frames and four negative tests passing in its own lab. That run supplies historical evidence. Repository integration and a new replay run remain pending. Keep the existing default, Classic, Enhanced, Atmospheric, and forecast-only behavior available. Production deployment, public activation and default changes require separate authorization.

## Document precedence

| Scope | Read |
|---|---|
| Current priorities, status and pending decisions | This index supersedes sequencing and readiness claims in supplied briefs. The checked-out source and reproducible tests establish actual runtime behavior. |
| Active Live Sky and sunset checkpoints | [Atmospheric implementation handoff](Praias_LiveSky_Atmospheric_Implementation_Handoff.md) owns checkpoint history and app-specific review gates. [Atmospheric state contract](atmospheric-state-contract.md) owns the shared state shape. |
| Experimental clouds and the grid interface | [Phase 2A/2B cloud handoff](research/Praias_Experimental_Cloud_Integration.md) owns the app-facing integration contract. [Cloud optical physics](research/Praias_Cloud_Optical_Physics_Research_Handoff.md) owns cumulative scientific evidence and limitations. |
| Lightning | [Lightning integration plan](Lightning_Integration_Plan.md) covers app behavior. [Consolidated lightning research](research/Lightning_Integration_Consolidated.md) records cumulative provider evidence and supersedes older readiness claims in the [15 December record](Lightning_Integration_Consolidated_2026-12-15.md) where they differ. |
| Operational and acceptance evidence | [30 December package checkpoint](research/2026-12-30-package-checkpoint.md) dates the acquisition and packaging observations. [Implementation reference](research/Praias_Codex_Implementation_Reference.md) retains detailed acceptance guidance. [Data services](research/Praias_Data_Services_Handoff.md) preserves cross-service history. Instructions embedded in these handoffs are source material. Current user instructions authorize implementation and release actions. |

## Checkpoint maintenance

At each meaningful checkpoint, update this index with what shipped or was verified, the next concrete action and any blocked gates. Append the detailed record to the owning implementation handoff with the date, code and fixture locations, reproducible commands and outcomes, remaining limitations, and release or rollback state where applicable. Keep scientific methodology and evidence in the owning research handoff. Keep dated evidence with its provenance and link to it from the index. See the [research guide](research/README.md) for package retention and publication boundaries.
