# Harmonic tide datasets — source selection and isolated pilot

## Current production proposal

The [detailed production plan](Tide_Production_Implementation_Plan.md) replaces the open architecture choice below with a recommendation for precomputed same-origin prediction files, one reviewed reference assignment per beach and supported local corrections. The user accepts the measured pilot timing differences. Station interpolation is deferred; the beach catalogue must establish intended coverage before assignments are finalized. Production implementation remains pending approval.

5 December 2026. Authorized scope: continue investigation and preparation; **do not change production code**. Only this assessment and research inputs are added. No replacement tide service, runtime dependency, application setting, workflow or deployment is introduced.

## Recommendation in plain language

**Pilot now executed:** see [measured harmonic results](Tidal_Harmonic_Pilot_Results.md). The 42-component, explicitly qualified subset closely matches IH event times at Cascais/Peniche across the tested periods. Production remains unchanged; absolute heights and beach transfers are still unqualified. Statements below about calculations not yet performed describe the dataset-selection checkpoint.

We now have enough real local harmonic data to begin a useful pilot without a new account: **TICON-4 records for Cascais and Peniche**. Calculate their tides in an isolated tool and compare the results with IH's official predictions. Compare both available Cascais records rather than selecting one merely because it is newer or longer.

For beaches away from these references, **FES2022b is the preferred global-model candidate to evaluate**, not an already proven winner. Compare model predictions with the local records and IH before assigning them to beaches. The Tagus estuary requires separate treatment.

The beach user will never choose a tide station or model. A reviewed internal mapping will choose the method and source. If no method is supported well enough, show a named reference estimate or unavailable state rather than inventing local accuracy.

## Candidate comparison

| Source | Role | Finding | Decision |
| --- | --- | --- | --- |
| TICON-4 | Local gauge-derived harmonic sets | Public dataset and manual retrieved; actual Cascais/Peniche records inspected. | First local pilot. |
| FES2022b | Spatial model for beach locations | Official global harmonic atlas, with standard/native and extrapolated variants. | Preferred spatial-model experiment, subject to access and local validation. |
| EOT20 | Independent global comparison | Open-access empirical atlas; coarser grid and fewer supplied constituents. | Optional comparison, not the default solution for the Tagus. |
| IH fundamental constants | Scientific cross-check | Four main constituents already located in the annual publication. | Insufficient alone to establish the desired event accuracy; retain as a check. |
| IH official event predictions | Timing reference and possible operational source | Working website endpoint already audited. | Benchmark local harmonic predictions; keep as a candidate when harmonics underperform. |
| TICON-3 | Older local analysis | Archive retrieved, with fewer metadata fields. | Secondary cross-check rather than first choice. |
| TPXO | Alternative spatial model | Registration and use-specific terms apply. | Defer; not needed to start the local pilot. |

## TICON-4: actual local data, not just catalogue availability

Official dataset page and CSV were retrieved directly. The landing metadata states CC BY 4.0. The archive is gauge-derived harmonic constants, not live readings or an official IH prediction service.

- [Dataset and citation](https://www.seanoe.org/data/00980/109129/)
- [CSV](https://www.seanoe.org/data/00980/109129/data/122848.csv)
- [User manual](https://www.seanoe.org/data/00980/109129/data/122852.pdf)

Download fingerprint: 47,420,699 bytes; SHA-256 `cea4a8d11cea3d7a5db02d3b75662c32a1459c262c4427b0eb28bb4fca5de366`. The full CSV remains in temporary storage. A small subset with source citation, license, checksum and unchanged published columns is saved in [the isolated pilot inputs](../labs/tides/ticon4-pilot-constants.json).

| Selected record | Record dates | Why retain it |
| --- | --- | --- |
| `cascais-209a-prt-uhslc_rq` | 1959–2005 | Long historical series; research-quality source designation. |
| `cascais-209-prt-uhslc_fd` | 2008–June 2025 | More recent series; fast-delivery source designation. |
| `penichetg-pen-prt-cmems` | September 2014–April 2024 | Local reference relevant to the west-coast group. |
| `nazaretg-naz-prt-cmems` | September 2014–June 2025 | Additional coastal check, not an automatic beach assignment. |

All four have 50 finite amplitude/phase rows in this downloaded file and the published record-quality text No obvious issues. That label is not an accuracy guarantee. Neither newer dates nor more rows alone establish a better forecast. The completed pilot computed curves for both Cascais records and Peniche; Nazaré remains an unused research input. See the measured-results document for the qualified subset and omissions.

Other Portuguese records exist, but there is no Lisbon/Alcântara record identified in this inspected release. Country labels alone cannot define coverage: historical PRT-labelled records include locations outside present Portugal. Duplicate gauges/record segments must not be counted as independent validation sites.

The manual says some unreliable constituents may be zeroed, and discusses potential timing issues and duplicate sources. Treat such metadata as part of qualification. The landing page's global count differs from the manual's; do not use that count as evidence of usable local coverage.

### Scientific qualification details

- Verify amplitude and phase units, Greenwich/local convention and each constituent definition against the manual and a supported reference engine. Preserve published input strings until that is done. Negative phase values elsewhere in the dataset are not automatically invalid.
- Check the engine's supported constituents and inference policy explicitly. Do not silently drop unsupported terms or infer a constituent already supplied. M1 and compound constituents need particular care because names alone do not guarantee identical definitions between engines.
- Keep astronomical long-period terms distinct from fitted seasonal sea-level signals. Decide which supplied long-period terms are appropriate for the intended astronomical prediction; do not double-count an engine's additional equilibrium tide.
- Both Cascais records say Unspecified for datum. Harmonics can support an event-time experiment without a constant height offset, but absolute hydrographic tide height is not qualified. Peniche/Nazaré say Chart Datum; the exact local realization still needs verification.
- Statistical fit errors are not forecast confidence bounds, and a zero missing-observations field does not prove a continuous record. Preserve the actual start/end dates and source designation.

## FES2022b: spatial-model candidate

The official product supplies 34 wave components on a 1/30-degree grid, with native-mesh and extrapolated alternatives. It is an ocean-tide atlas, not just a list of gauges, so it can provide harmonic information between measurement locations. Standard and extrapolated coast masks must be distinguished. Grid spacing is not an accuracy guarantee.

The producer recommends its PyFES prediction software for consistent FES2022b results. Model tide elevation and tide loading are distinct; loading must not be added blindly when comparing a local water level with a gauge/port tide reference.

[Official FES product, formats and access](https://www.aviso.altimetry.fr/en/data/products/auxiliary-products/global-tide-fes.html)

For narrow inlets, the wrong sea cell or inland extrapolation can return a plausible number from the wrong water body. Prefer standard/native wet coverage first, record every extrapolation, and reject land-crossing interpolation. Complex Tagus sites must not inherit open-coast validation.

[Geoscience Australia setup and extrapolation caveat](https://geoscienceaustralia.github.io/eo-tides/setup/)

The official THREDDS catalogue was browsable and lists constituent archives of roughly 130–177 MB each. Only catalogue/metadata pages were inspected; no FES atlas file was downloaded and no successful data authentication is claimed. Producer documentation describes registration/credentials. A public catalogue is not proof of unrestricted data download.

[Observed constituent catalogue](https://tds-odatis.aviso.altimetry.fr/thredds/catalog/dataset-auxiliary-fes-tide-model/fes2022b/ocean_tide_20241025/catalog.html)

### Data license versus software license

The current AVISO license is Issue 20, effective 10 August 2026. It is a distinct AVISO license, not simply CC BY 4.0. It permits adaptations with attribution and modification notices, while restricting operational mass redistribution of original unmodified products. The specific latest-FES restriction in its annex concerns currents; this project needs elevations. Prefer a small derived beach-specific dataset, with documented provenance, over republishing atlas files. Confirm the exact packaged artifact complies before publication.

[AVISO license](https://www.aviso.altimetry.fr/fileadmin/documents/data/License_Aviso.pdf)

The current PyFES repository LICENSE is BSD-3-Clause, although some producer explanatory pages still describe older software as GPL. Pin a concrete version and retain that version's actual notices. A software license does not license the separate tidal atlas.

[Current software license](https://github.com/CNES/aviso-fes/blob/main/LICENSE)

No registration, acceptance on the user's behalf, provider contact or credential handling occurred. None is needed for the TICON-4 pilot, so this is not a reason to stop the local investigation or ask for an account now.

## Other candidates and why they are secondary

EOT20 provides 17 constituents on a 0.125-degree grid. The official landing metadata specifies CC BY 4.0 and a download around 2.33 GB. Only metadata was retrieved. Its broad grid needs particular caution near estuaries; it is an optional comparison rather than an assumed local improvement.

- [EOT20 dataset](https://www.seanoe.org/data/00683/79489/)
- [Producer's methods and validation paper](https://essd.copernicus.org/articles/13/3869/2021/essd-13-3869-2021.html)

TICON-3 offers 40 constituents with explicit amplitude/Greenwich-phase documentation under CC BY 4.0. Its approximately 2.8 MB ZIP was retrieved and inspected, but TICON-4 has more useful record identity/quality metadata for the proposed pilot. Do not transfer a convention from one release without checking it.

[TICON-3 publisher record](https://doi.pangaea.de/10.1594/PANGAEA.951610)

TPXO offers a further modelling family but requires registration and has noncommercial/commercial distinctions. There is no demonstrated need for it before testing accessible local data. No request was sent.

[TPXO access terms](https://www.tpxo.net/tpxo-products-and-registration)

## Proposed calculation and packaging

Begin with a documented reference library, not a fresh hand-written browser predictor. PyFES documents prediction directly from known constituents, independently of a loaded global atlas. Verify that API/version and its conventions using the selected TICON inputs, particularly unsupported constituents and long-period treatment.

[Known-constituents example](https://cnes.github.io/aviso-fes/auto_examples/ex_constituents_prediction.html)

Compute a continuous curve using astronomical arguments, phase lags and time-dependent nodal corrections. Locate extrema through a sufficiently fine bracketing pass and numerical refinement. Obtain rise/fall from the curve's slope. Perform all interval calculations on a single documented time basis; convert only for display. A very precise extremum search does not establish a very accurate tide model.

For eventual delivery, compare two architectures after reference predictions pass validation:

1. Precompute curves/events into compact same-origin files using the validated engine, with explicit time coverage. This avoids introducing a second predictor in the browser initially.
2. Package compact per-beach constants and a validated browser predictor for local/offline calculation. Compare its output against the reference engine over the full qualification period before adoption.

Both keep the multi-gigabyte atlas on the development side. Neither requires the phone to download a global model or the user to select a station. No architecture has been implemented. Precomputed same-origin files are now the recommended first production architecture; browser prediction is deferred, as detailed in the production plan.

## Automatic beach assignment

The internal mapping needs the method, source record/model version, beach and effective sampling coordinates, reference location, any supported correction and its provenance, datum status and validation status. Prepare it per beach; area groupings may supply candidates but do not override estuary boundaries.

| Existing group | Initial qualification route |
| --- | --- |
| Cascais/Estoril open coast | Qualify both Cascais sets; compare spatial model samples before transferring timing to individual beaches. |
| Oeiras/Tagus entrance | Review each beach's water-body context and official secondary-location corrections; no blanket Cascais/Lisbon assignment. |
| Santa Rita/Porto Novo/Santa Cruz | Qualify Peniche at its own location first; investigate coastal-model samples/local corrections for the beaches. |

Use the best validated available method per location, fixed in a versioned mapping. Do not switch providers based only on transient availability, shortest distance or highest constituent count. If a valid source is unavailable, use an explicitly labelled retained/reference estimate or unavailable state according to the agreed display policy.

## Pilot qualification procedure and remaining acceptance

1. Qualify units/conventions and engine compatibility for the four saved research sets; record the exact engine version and every accepted/omitted/inferred constituent with its reason.
2. Generate Cascais/Peniche curves and high/low events; compare both Cascais records. Start with the seven-day baseline, then extend over at least a complete spring/neap cycle and representative seasons before judging geographic transfer.
3. Use IH event predictions as the timing reference. Report signed/absolute errors, percentiles, maximum error, unmatched events and coverage; do not tune a fixed offset on the same samples used to claim success.
4. Separate implementation agreement (same engine/result), official-prediction agreement, and measured-water accuracy. Shared input gauges mean some comparisons are not fully independent. Hold back dates/locations for validation if any correction is fitted.
5. Validate absolute heights only after datum reconciliation. Do not reuse the app's universal 2.08 m offset across the new sources or derive arbitrary zero from the minimum of a short forecast.
6. Report a pass/fail recommendation for each reference method, then qualify beach assignments and FES samples. Only afterwards propose a small production integration for approval.

No fixed accuracy promise is made. The candidate must demonstrate a material improvement over the existing measured baseline without hiding failed/missing events. If it does not, retain official event predictions as a stronger option and investigate why rather than promoting the new engine.

The lunitidal feature follows validated events: pair the next high water with the preceding appropriate lunar transit. A reference-port tide must use the corresponding transit location or explicitly document its transfer to the beach. The current visual Moon model is not automatically certified for this calculation.

## State at this checkpoint

The local pilot is complete: **TICON-4 local harmonics, IH as the official prediction benchmark, FES2022b deferred as a spatial candidate**. Four research input sets are saved with attribution/checksum; three were calculated using the temporary pinned scientific environment. The user accepts the measured pilot timing differences. The production plan now governs catalogue review, source mapping and eventual integration. No production dependency, workflow, application file or beach catalogue was changed.
