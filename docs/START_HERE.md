# START HERE

Research and implementation status as of 30 December 2026. Start here in a fresh Codex conversation, then use the handoff for the relevant workstream. Begin by checking the current branch, working tree and recent commits. The [documentation guide](README.md) covers the rest of the app.

## Priorities and resumption

| Priority | Completed in the repository | Outstanding |
|---|---|---|
| Immediate review. Sunset and dashboard observer | Build 2026-12-30.3 is accepted for an independent release, subject to physical iPhone review. | Run the [iPhone 12 Pro Max checklist](Dashboard_GPS.md#iphone-12-pro-max-release-check). |
| 1. Directional forecast availability | The local workflow change reuses each existing ICON publication opportunity, resumes authorized unfinished tranches against their pinned run, and repairs the archive index independently of acquisition. It keeps existing request caps. | Approve the workflow change and verify an actual pre-sunset supplement and its manifest publication. See the [directional handoff](Praias_LiveSky_Atmospheric_Implementation_Handoff.md#24-directional-pilot-publication-reliability). |
| 1. Experimental clouds and Live Sky | Live acquisition, D1 storage, protected retrieval and unattended cloud acquisition were demonstrated by the operator. The Phase 2B client, Worker wrapper and protected verifier passed real-byte replay through mocked bindings. | Run the [consolidated Cloudflare acceptance procedure](research/Praias_Experimental_Cloud_Integration.md#protected-live-acceptance-procedure) in the authorized Worker environment. Public access and scientific integration remain gated by the live check. |
| 1. Lightning | The existing poller accepts the supplied experimental IPMA public envelope in offline replay. The LusoMeteo URL still carries the client origin and minute slot. The operator reports successful live IPMA acquisition and duplicate-request suppression. | Verify lightning cron separately, confirm upstream minute-bucket behavior and test real nonempty IPMA event format, permitted reuse and geographic coverage before opting in to a public endpoint. |
| 1. Shared optical science | The supplied handoff preserves research evidence, assumptions and unresolved questions. | Reuse validated reconstruction components where available. CP5B.4 and CP8 still need application-specific validation for optical fields, twilight missingness and transmission. Preserve independent forecast fallback, raw coordinates and the four separate sunset predictors with immutable prospective forecasts. Desktop and physical iPhone 12 Pro Max checks remain open for the new integration. |
| 2. Rain nowcasting | The radar handoff records diagnostic results and a replay plan. | Resume after the cloud/lightning work using the [radar handoff](Praias_de_Portugal_Radar_Nowcasting_Handoff_v1_5.md). Radar lab archives were outside this package. |
| 3. Alerts | The data-services handoff records historical prototypes and local checks. | Revisit design and acceptance after rain nowcasting. Alert lab archives were outside this package. |

The operator reports five-minute cloud acquisition and successful unattended execution. The dated package checkpoint records the earlier protected acquisition and retrieval. For the next transport checkpoint, start with `labs/knmi-worker-interface.mjs`, `src/js/experimentalSatelliteGrid.js` and `tests/knmi-grid-replay.mjs`. Then use verified reconstruction components for the directional occupancy and cloud-top checkpoint. Keep the existing default, Classic, Enhanced, Atmospheric and forecast-only behavior available. Production deployment, public activation and default changes require separate authorization.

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
