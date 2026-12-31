# START HERE

Research and implementation status as of 31 December 2026. Start here in a fresh Codex conversation, then use the handoff for the relevant workstream. Begin by checking the current branch, working tree and recent commits. The [documentation guide](README.md) covers the rest of the app.

## Priorities and resumption

| Priority | Completed in the repository | Outstanding |
|---|---|---|
| Immediate review. Sunset and dashboard observer | Build 2026-12-30.3 is accepted for an independent release, subject to physical iPhone review. | Run the [iPhone 12 Pro Max checklist](Dashboard_GPS.md#iphone-12-pro-max-release-check). |
| 1. Directional forecast availability | The approved workflow recovered the 30 December pilot at 16:38 UTC, about 44 minutes before sunset. The served manifest and app archive loader verified the 48-column supplement merged with the 25-column base. The approved request caps were met. | Observe the next automatic pilot publication. See the [directional handoff](Praias_LiveSky_Atmospheric_Implementation_Handoff.md#24-directional-pilot-publication-reliability). |
| 1. Live KNMI and Developer Mode | Published Build 2026-12-31.8 restores live delivery and adds failure details. On 31 December 2026 at 12:37 UTC, the published dashboard used the real 12:10 UTC mainland frame in Reconstructed mode at Santa Rita Sul. | The physical iPhone PWA replay check remains open. Review the [cloud geometry audit](research/2026-12-31-cloud-geometry-audit.md) before changing geometry. |
| 1. Lightning | The existing poller accepts the supplied experimental IPMA envelope offline. Wrangler observed two genuine one-minute cron executions, including a successful unattended refresh. | Confirm upstream minute-bucket behavior, real nonempty IPMA event format, permitted reuse and geographic coverage before public access. LusoMeteo remains the default. |
| 1. Shared optical science | The supplied handoff preserves research evidence, assumptions and unresolved questions. | Reuse validated reconstruction components where available. CP5B.4 and CP8 still need application-specific validation for optical fields, twilight missingness and transmission. Preserve independent forecast fallback, raw coordinates and the four separate sunset predictors with immutable prospective forecasts. Desktop and physical iPhone 12 Pro Max checks remain open for the new integration. |
| 2. Rain nowcasting | The radar handoff records diagnostic results and a replay plan. | Resume after the cloud/lightning work using the [radar handoff](Praias_de_Portugal_Radar_Nowcasting_Handoff_v1_5.md). Radar lab archives were outside this package. |
| 3. Alerts | The data-services handoff records historical prototypes and local checks. | Revisit design and acceptance after rain nowcasting. Alert lab archives were outside this package. |

The existing five-minute cloud acquisition and protected retrieval are recorded in the dated research checkpoint. The public manifest returned 200 with the approved browser origin and the 12:00 UTC observation. Build .3 invoked native browser fetch as a settings method, causing an illegal receiver before network dispatch. Build .8 calls the selected transport as a function. Its Refresh Details distinguish a readable manifest 503 with no available observation, transport or response delivery failure, decode failure and stale data. A manifest 503 alone cannot identify the upstream acquisition cause. The last successfully decoded observation stays visible with its age when known.

Production verification for commit `d70ac21` passed with `node tests/dashboard-location-browser.cjs <chromium-executable> --knmi-published` in Edge. Refresh Details showed “Observed 31/12/2026, 12:10:00 UTC (27 mins)” and “Retrieved 31/12/2026, 12:37:32 UTC.” Reconstructed used live satellite geometry, Standard worked, and Reconstructed used forecast clouds when satellite delivery was blocked in the browser. The outside-coverage check sent no grid request. Use `--knmi-production` to test local assets on the approved origin with the real grid and native fetch.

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
