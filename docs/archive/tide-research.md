# Tide and lunitidal research evidence

These records describe the checkpoint at the time of each review. See the [current documentation](../README.md) for running behaviour and the [design journal](../design-journal.md#decision-index) for decisions.

## Tide prediction accuracy — first measured checkpoint

### Current production direction

The user accepts the harmonic pilot’s measured timing differences. See the [detailed production plan](../Tide_Production_Implementation_Plan.md) for catalogue prerequisites, automatic reference selection, supported corrections, precomputed delivery, fallback and approval checkpoints. This document retains the existing-method baseline; it is not the selected future algorithm.

5 December 2026. The user authorized proceeding with tide improvements after the meridian-readout change. This checkpoint validates the source and establishes the timing baseline; it does not change Dashboard predictions or add a lunitidal readout.

### Result

The current tide calculation gives earlier high/low-water times than the official IH predictions in the tested window. Sub-hour interpolation does not reliably fix this. Improve the source of event times before adding a prediction-derived lunitidal interval; do not apply a blanket time correction based on this short comparison.

Comparison window: **5–11 December 2026, TU/zone zero**. Predictions retrieved on 5 December. Each station was requested at its own coordinates; this is a reference-port comparison, not a validation at every catalogue beach or against actual observed tides.

| Reference port | High waters paired | Current high-water mean absolute difference | Low waters paired | Current low-water mean absolute difference |
| --- | ---: | ---: | ---: | ---: |
| Cascais | 13 | 28.31 min | 14 | 30.07 min |
| Peniche | 13 | 33.08 min | 14 | 32.43 min |
| Lisboa–Alcântara | 14 | 68.57 min | 14 | 55.00 min |

All matched model events in this snapshot were early. There were no unmatched reference events within the requested comparison window. These are sample means, not guaranteed error bounds. Model sea level includes effects beyond astronomical tide; IH's reference is astronomical prediction. The difference is not exclusively a measure of harmonic-model error.

### What was measured

The audit runs the **actual, unmodified `src/js/tideService.js` and `weatherTime.js` in Chrome**, using saved provider responses and a temporary browser profile. It collects the production previous/next events across the series, including production plateau handling. Matching is one-to-one, same high/low kind, nearest event within three hours. Unmatched reference events are reported separately, not silently counted as zero error.

Open-Meteo was requested in UTC with hourly sea-level height, seven forecast days and one past day. Request coordinates and returned grid coordinates differed:

| Port | Requested latitude, longitude | Returned grid latitude, longitude |
| --- | --- | --- |
| Cascais | 38.6917, −9.4167 | 38.708336, −9.458328 |
| Peniche | 39.3536, −9.3674 | 39.375, −9.374985 |
| Lisboa | 38.7001, −9.1632 | 38.708336, −9.208328 |

Do not treat a coastal/estuary grid cell as a surveyed reference-port model. Open-Meteo documents the coarse spatial resolution and limited coastal accuracy. Its finer output intervals are not automatically new higher-resolution tidal information. [Marine API documentation](https://open-meteo.com/en/docs/marine-weather-api)

### Interpolation experiment — rejected as the source fix

A separate three-point parabolic refinement was calculated around isolated sampled extrema; plateau midpoints were retained. This was an audit experiment, not an application edit.

| Port | Refined high-water mean absolute difference | Refined low-water mean absolute difference |
| --- | ---: | ---: |
| Cascais | 30.43 min | 29.28 min |
| Peniche | 31.60 min | 31.43 min |
| Lisboa | 68.80 min | 55.16 min |

Refinement changes sampling error but leaves substantial timing bias and slightly worsens some results. More displayed minutes/seconds would not establish better real prediction accuracy. No interpolation or fitted offset was installed in production.

### Working official prediction access discovered

Inspecting the public [IH homepage](https://www.hidrografico.pt/) revealed the exact requests used by its own tide map:

```text
https://www.hidrografico.pt/hmapi/tides/
https://www.hidrografico.pt/hmapi/tidestation/?portID=15&startDate=2026-12-05&period=7
```

The first request returned station GeoJSON; the second returned tide-event rows. Confirmed port IDs: Cascais 15, Peniche 29, Lisboa–Alcântara 152. No credentials were used. This is a working website endpoint, not a documented stability/SLA commitment or the missing OGC prediction collection.

Rows contain `date`, `height`, `portCode`, `tide` and `event`; `tide` identifies PM/BM. Responses also contain Moon-phase rows, sometimes outside the requested interval, with null tide/height fields. A future adapter must exclude those and enforce its own requested time window. Preserve unavailable/invalid events rather than converting them to zero.

Dates are unzoned strings. For the checked Cascais sample, the 5 December event times were verified visually against the official PDF page 74 (printed 2–52), whose heading explicitly says zone zero/TU. Three same-day event times agreed. Summer and island conventions still require separate verification before extending the adapter. Do not rely on browser-local parsing.

[Official 2026 publication](https://loja.hidrografico.pt/ln/web/wp-content/uploads/2023/11/TabelaMare_I_2026_signed.pdf#page=74)

#### Browser access and reuse

Responses returned HTTP 200 to direct requests, including requests carrying Origin `https://bcharash.github.io`, but **no Access-Control-Allow-Origin header**. Therefore an ordinary cross-origin browser fetch is not currently a usable integration path. This header check is direct HTTP evidence; an actual deployed browser fetch has not been run. Do not use a public CORS proxy or `no-cors` opaque responses as a workaround.

The separate [IH prediction metadata](https://doi.org/10.71683/025cff21-2c00-4f61-8cf7-01dcbfa9ed6f) states CC BY-NC 4.0. Confirm its applicability and attribution to the website endpoint's data before app redistribution; do not assume public access alone settles reuse. The source assessment retains that distinction.

### Reproducible audit tool

Added `labs/tide-accuracy-audit.py`. It changes no production data, source selection or Dashboard behavior. Python standard library plus a local Chrome installation are sufficient. Override Chrome using `CHROME_BIN` or `--chrome` on Windows/other installations.

Replay the responses saved during this checkpoint:

```text
python3 labs/tide-accuracy-audit.py --date 2026-12-05 --input-dir /private/tmp --output /private/tmp/praias-tide-accuracy-2026-12-05.json
```

Temporary responses/report are not durable repository fixtures. The report contains matched errors, unmatched events, grid coordinates and SHA-256 fingerprints of the response files and actual production tide source. Downloaded source data stays outside the repository. For a new live run, explicitly add `--fetch`, select an available date and choose a dedicated input directory; the fetch mode saves retrieval provenance. Live forecasts can change, so a replay is necessary to reproduce a particular result.

The initial replay used existing saved inputs and did not add fetch-time provenance to those original downloads. Their date/window and request settings are recorded above; hashes identify the exact replay files. `--fetch` is provided for future runs but was not used for this measured checkpoint.

A separate one-day `--fetch` smoke test subsequently passed for all three ports, including provider retrieval, saved provenance, actual production-JavaScript execution, matching and report output. It does not replace the seven-day baseline above. `git diff --check` passed. Only lab tooling and documentation changed; production tide files remain unchanged.

### Next implementation step

Prepare an official-event source adapter with a same-origin snapshot format, initially validated at the reference ports. Static published forecast snapshots are the lowest-complexity candidate for this static app: the browser reads its own data files, and a controlled refresh process updates them. A backend is another option only if needed. No backend, workflow, scheduled polling, provider migration or dataset publication has been added by this checkpoint.

The adapter needs source/edition, reference-port coordinates, TU/UTC interpretation, fetched time and coverage bounds; it must reject expired/out-of-range files. Keep model-derived current height/trend distinct from official reference-port events, with visible provenance. Determine beach-to-reference mapping and supported secondary-port corrections before calling these beach-specific tide times. Do not assign Cascais to the entire Lisbon estuary.

Acceptance for the next step: round-trip exact official event instants, filter phase rows, correct same-kind ordering/deduplication, gaps and expiry handled honestly, timezone/DST independence, cancellation/selection safety and clear unavailable/fallback states. Then compare a longer period and more geographic contexts before broad rollout.

Only after that source is validated should the next high-water time be paired with the preceding appropriate lunar transit for the lunitidal interval. The fixed M2-derived mean candidate is no longer the proposed first user-facing feature.

## Harmonic tide datasets — source selection and isolated pilot

### Current production proposal

The [detailed production plan](../Tide_Production_Implementation_Plan.md) replaces the open architecture choice below with a recommendation for precomputed same-origin prediction files, one reviewed reference assignment per beach and supported local corrections. The user accepts the measured pilot timing differences. Station interpolation is deferred; the beach catalogue must establish intended coverage before assignments are finalized. Production implementation remains pending approval.

5 December 2026. Authorized scope: continue investigation and preparation; **do not change production code**. Only this assessment and research inputs are added. No replacement tide service, runtime dependency, application setting, workflow or deployment is introduced.

### Recommendation in plain language

**Pilot now executed:** see [measured harmonic results](#isolated-harmonic-tide-pilot--measured-results). The 42-component, explicitly qualified subset closely matches IH event times at Cascais/Peniche across the tested periods. Production remains unchanged; absolute heights and beach transfers are still unqualified. Statements below about calculations not yet performed describe the dataset-selection checkpoint.

We now have enough real local harmonic data to begin a useful pilot without a new account: **TICON-4 records for Cascais and Peniche**. Calculate their tides in an isolated tool and compare the results with IH's official predictions. Compare both available Cascais records rather than selecting one merely because it is newer or longer.

For beaches away from these references, **FES2022b is the preferred global-model candidate to evaluate**, not an already proven winner. Compare model predictions with the local records and IH before assigning them to beaches. The Tagus estuary requires separate treatment.

The beach user will never choose a tide station or model. A reviewed internal mapping will choose the method and source. If no method is supported well enough, show a named reference estimate or unavailable state rather than inventing local accuracy.

### Candidate comparison

| Source | Role | Finding | Decision |
| --- | --- | --- | --- |
| TICON-4 | Local gauge-derived harmonic sets | Public dataset and manual retrieved; actual Cascais/Peniche records inspected. | First local pilot. |
| FES2022b | Spatial model for beach locations | Official global harmonic atlas, with standard/native and extrapolated variants. | Preferred spatial-model experiment, subject to access and local validation. |
| EOT20 | Independent global comparison | Open-access empirical atlas; coarser grid and fewer supplied constituents. | Optional comparison, not the default solution for the Tagus. |
| IH fundamental constants | Scientific cross-check | Four main constituents already located in the annual publication. | Insufficient alone to establish the desired event accuracy; retain as a check. |
| IH official event predictions | Timing reference and possible operational source | Working website endpoint already audited. | Benchmark local harmonic predictions; keep as a candidate when harmonics underperform. |
| TICON-3 | Older local analysis | Archive retrieved, with fewer metadata fields. | Secondary cross-check rather than first choice. |
| TPXO | Alternative spatial model | Registration and use-specific terms apply. | Defer; not needed to start the local pilot. |

### TICON-4: actual local data, not just catalogue availability

Official dataset page and CSV were retrieved directly. The landing metadata states CC BY 4.0. The archive is gauge-derived harmonic constants, not live readings or an official IH prediction service.

- [Dataset and citation](https://www.seanoe.org/data/00980/109129/)
- [CSV](https://www.seanoe.org/data/00980/109129/data/122848.csv)
- [User manual](https://www.seanoe.org/data/00980/109129/data/122852.pdf)

Download fingerprint: 47,420,699 bytes; SHA-256 `cea4a8d11cea3d7a5db02d3b75662c32a1459c262c4427b0eb28bb4fca5de366`. The full CSV remains in temporary storage. A small subset with source citation, license, checksum and unchanged published columns is saved in [the isolated pilot inputs](../../labs/tides/ticon4-pilot-constants.json).

| Selected record | Record dates | Why retain it |
| --- | --- | --- |
| `cascais-209a-prt-uhslc_rq` | 1959–2005 | Long historical series; research-quality source designation. |
| `cascais-209-prt-uhslc_fd` | 2008–June 2025 | More recent series; fast-delivery source designation. |
| `penichetg-pen-prt-cmems` | September 2014–April 2024 | Local reference relevant to the west-coast group. |
| `nazaretg-naz-prt-cmems` | September 2014–June 2025 | Additional coastal check, not an automatic beach assignment. |

All four have 50 finite amplitude/phase rows in this downloaded file and the published record-quality text No obvious issues. That label is not an accuracy guarantee. Neither newer dates nor more rows alone establish a better forecast. The completed pilot computed curves for both Cascais records and Peniche; Nazaré remains an unused research input. See the measured-results document for the qualified subset and omissions.

Other Portuguese records exist, but there is no Lisbon/Alcântara record identified in this inspected release. Country labels alone cannot define coverage: historical PRT-labelled records include locations outside present Portugal. Duplicate gauges/record segments must not be counted as independent validation sites.

The manual says some unreliable constituents may be zeroed, and discusses potential timing issues and duplicate sources. Treat such metadata as part of qualification. The landing page's global count differs from the manual's; do not use that count as evidence of usable local coverage.

#### Scientific qualification details

- Verify amplitude and phase units, Greenwich/local convention and each constituent definition against the manual and a supported reference engine. Preserve published input strings until that is done. Negative phase values elsewhere in the dataset are not automatically invalid.
- Check the engine's supported constituents and inference policy explicitly. Do not silently drop unsupported terms or infer a constituent already supplied. M1 and compound constituents need particular care because names alone do not guarantee identical definitions between engines.
- Keep astronomical long-period terms distinct from fitted seasonal sea-level signals. Decide which supplied long-period terms are appropriate for the intended astronomical prediction; do not double-count an engine's additional equilibrium tide.
- Both Cascais records say Unspecified for datum. Harmonics can support an event-time experiment without a constant height offset, but absolute hydrographic tide height is not qualified. Peniche/Nazaré say Chart Datum; the exact local realization still needs verification.
- Statistical fit errors are not forecast confidence bounds, and a zero missing-observations field does not prove a continuous record. Preserve the actual start/end dates and source designation.

### FES2022b: spatial-model candidate

The official product supplies 34 wave components on a 1/30-degree grid, with native-mesh and extrapolated alternatives. It is an ocean-tide atlas, not just a list of gauges, so it can provide harmonic information between measurement locations. Standard and extrapolated coast masks must be distinguished. Grid spacing is not an accuracy guarantee.

The producer recommends its PyFES prediction software for consistent FES2022b results. Model tide elevation and tide loading are distinct; loading must not be added blindly when comparing a local water level with a gauge/port tide reference.

[Official FES product, formats and access](https://www.aviso.altimetry.fr/en/data/products/auxiliary-products/global-tide-fes.html)

For narrow inlets, the wrong sea cell or inland extrapolation can return a plausible number from the wrong water body. Prefer standard/native wet coverage first, record every extrapolation, and reject land-crossing interpolation. Complex Tagus sites must not inherit open-coast validation.

[Geoscience Australia setup and extrapolation caveat](https://geoscienceaustralia.github.io/eo-tides/setup/)

The official THREDDS catalogue was browsable and lists constituent archives of roughly 130–177 MB each. Only catalogue/metadata pages were inspected; no FES atlas file was downloaded and no successful data authentication is claimed. Producer documentation describes registration/credentials. A public catalogue is not proof of unrestricted data download.

[Observed constituent catalogue](https://tds-odatis.aviso.altimetry.fr/thredds/catalog/dataset-auxiliary-fes-tide-model/fes2022b/ocean_tide_20241025/catalog.html)

#### Data license versus software license

The current AVISO license is Issue 20, effective 10 August 2026. It is a distinct AVISO license, not simply CC BY 4.0. It permits adaptations with attribution and modification notices, while restricting operational mass redistribution of original unmodified products. The specific latest-FES restriction in its annex concerns currents; this project needs elevations. Prefer a small derived beach-specific dataset, with documented provenance, over republishing atlas files. Confirm the exact packaged artifact complies before publication.

[AVISO license](https://www.aviso.altimetry.fr/fileadmin/documents/data/License_Aviso.pdf)

The current PyFES repository LICENSE is BSD-3-Clause, although some producer explanatory pages still describe older software as GPL. Pin a concrete version and retain that version's actual notices. A software license does not license the separate tidal atlas.

[Current software license](https://github.com/CNES/aviso-fes/blob/main/LICENSE)

No registration, acceptance on the user's behalf, provider contact or credential handling occurred. None is needed for the TICON-4 pilot, so this is not a reason to stop the local investigation or ask for an account now.

### Other candidates and why they are secondary

EOT20 provides 17 constituents on a 0.125-degree grid. The official landing metadata specifies CC BY 4.0 and a download around 2.33 GB. Only metadata was retrieved. Its broad grid needs particular caution near estuaries; it is an optional comparison rather than an assumed local improvement.

- [EOT20 dataset](https://www.seanoe.org/data/00683/79489/)
- [Producer's methods and validation paper](https://essd.copernicus.org/articles/13/3869/2021/essd-13-3869-2021.html)

TICON-3 offers 40 constituents with explicit amplitude/Greenwich-phase documentation under CC BY 4.0. Its approximately 2.8 MB ZIP was retrieved and inspected, but TICON-4 has more useful record identity/quality metadata for the proposed pilot. Do not transfer a convention from one release without checking it.

[TICON-3 publisher record](https://doi.pangaea.de/10.1594/PANGAEA.951610)

TPXO offers a further modelling family but requires registration and has noncommercial/commercial distinctions. There is no demonstrated need for it before testing accessible local data. No request was sent.

[TPXO access terms](https://www.tpxo.net/tpxo-products-and-registration)

### Proposed calculation and packaging

Begin with a documented reference library, not a fresh hand-written browser predictor. PyFES documents prediction directly from known constituents, independently of a loaded global atlas. Verify that API/version and its conventions using the selected TICON inputs, particularly unsupported constituents and long-period treatment.

[Known-constituents example](https://cnes.github.io/aviso-fes/auto_examples/ex_constituents_prediction.html)

Compute a continuous curve using astronomical arguments, phase lags and time-dependent nodal corrections. Locate extrema through a sufficiently fine bracketing pass and numerical refinement. Obtain rise/fall from the curve's slope. Perform all interval calculations on a single documented time basis; convert only for display. A very precise extremum search does not establish a very accurate tide model.

For eventual delivery, compare two architectures after reference predictions pass validation:

1. Precompute curves/events into compact same-origin files using the validated engine, with explicit time coverage. This avoids introducing a second predictor in the browser initially.
2. Package compact per-beach constants and a validated browser predictor for local/offline calculation. Compare its output against the reference engine over the full qualification period before adoption.

Both keep the multi-gigabyte atlas on the development side. Neither requires the phone to download a global model or the user to select a station. No architecture has been implemented. Precomputed same-origin files are now the recommended first production architecture; browser prediction is deferred, as detailed in the production plan.

### Automatic beach assignment

The internal mapping needs the method, source record/model version, beach and effective sampling coordinates, reference location, any supported correction and its provenance, datum status and validation status. Prepare it per beach; area groupings may supply candidates but do not override estuary boundaries.

| Existing group | Initial qualification route |
| --- | --- |
| Cascais/Estoril open coast | Qualify both Cascais sets; compare spatial model samples before transferring timing to individual beaches. |
| Oeiras/Tagus entrance | Review each beach's water-body context and official secondary-location corrections; no blanket Cascais/Lisbon assignment. |
| Santa Rita/Porto Novo/Santa Cruz | Qualify Peniche at its own location first; investigate coastal-model samples/local corrections for the beaches. |

Use the best validated available method per location, fixed in a versioned mapping. Do not switch providers based only on transient availability, shortest distance or highest constituent count. If a valid source is unavailable, use an explicitly labelled retained/reference estimate or unavailable state according to the agreed display policy.

### Pilot qualification procedure and remaining acceptance

1. Qualify units/conventions and engine compatibility for the four saved research sets; record the exact engine version and every accepted/omitted/inferred constituent with its reason.
2. Generate Cascais/Peniche curves and high/low events; compare both Cascais records. Start with the seven-day baseline, then extend over at least a complete spring/neap cycle and representative seasons before judging geographic transfer.
3. Use IH event predictions as the timing reference. Report signed/absolute errors, percentiles, maximum error, unmatched events and coverage; do not tune a fixed offset on the same samples used to claim success.
4. Separate implementation agreement (same engine/result), official-prediction agreement, and measured-water accuracy. Shared input gauges mean some comparisons are not fully independent. Hold back dates/locations for validation if any correction is fitted.
5. Validate absolute heights only after datum reconciliation. Do not reuse the app's universal 2.08 m offset across the new sources or derive arbitrary zero from the minimum of a short forecast.
6. Report a pass/fail recommendation for each reference method, then qualify beach assignments and FES samples. Only afterwards propose a small production integration for approval.

No fixed accuracy promise is made. The candidate must demonstrate a material improvement over the existing measured baseline without hiding failed/missing events. If it does not, retain official event predictions as a stronger option and investigate why rather than promoting the new engine.

The lunitidal feature follows validated events: pair the next high water with the preceding appropriate lunar transit. A reference-port tide must use the corresponding transit location or explicitly document its transfer to the beach. The current visual Moon model is not automatically certified for this calculation.

### State at this checkpoint

The local pilot is complete: **TICON-4 local harmonics, IH as the official prediction benchmark, FES2022b deferred as a spatial candidate**. Four research input sets are saved with attribution/checksum; three were calculated using the temporary pinned scientific environment. The user accepts the measured pilot timing differences. The production plan now governs catalogue review, source mapping and eventual integration. No production dependency, workflow, application file or beach catalogue was changed.

## Isolated harmonic tide pilot — measured results

### User acceptance and production follow-up

The user accepts the timing differences measured here. See the [detailed production plan](../Tide_Production_Implementation_Plan.md) for automatic station selection, catalogue preparation, corrections, generation/caching, and staged approval. This acceptance does not qualify beach transfers or absolute heights and does not authorize production changes. The 42-term subset may be retained after qualification; adding all 50 terms is not a release requirement by itself.

5 December 2026. **Production code and production data are unchanged.** This is a local TICON-4/PyFES experiment, following [dataset selection](#harmonic-tide-datasets--source-selection-and-isolated-pilot) and [the existing-method baseline](#tide-prediction-accuracy--first-measured-checkpoint).

### Outcome in plain language

Yes: the tested harmonic calculation agrees much more closely with official high/low-water predictions at Cascais and Peniche than the app's current method in the same week. It also remained close over a full December cycle and separate seasonal weeks, without fitting a timing correction.

This establishes a promising **reference-port timing prototype**. It does not yet establish accurate absolute heights, accuracy at all beaches, or a validated production tide provider. No station/model choices have been added to the user interface.

### Same-week comparison with the current app

5–11 December 2026, TU/UTC interpretation. Each port has 13 matched high waters and 14 matched low waters. All values below are mean absolute timing differences from IH predictions, in minutes.

| Method / record | Cascais high | Cascais low | Peniche high | Peniche low |
| --- | ---: | ---: | ---: | ---: |
| Current app, actual production calculation | 28.31 | 30.07 | 33.08 | 32.43 |
| Pilot, historical research-quality Cascais / Peniche record | 0.73 | 1.51 | 2.32 | 3.21 |
| Pilot, newer fast-delivery Cascais record | 1.45 | 1.01 | — | — |

The two Cascais records are distinct experiments, not additional independent ports. The historical record more closely matches IH high waters; the newer record has smaller low-water differences in this week. Do not select different records per event to manufacture a better score.

The baseline and pilot used matching official event instants: checked programmatically for every paired event in the same-week comparison. The app baseline was measured earlier from the saved model forecast; no attempt was made to reconstruct historical Open-Meteo forecasts for the other periods.

### Full-cycle and seasonal checks

No fitted offset or constituent tuning was introduced between periods. All three records used the same declared engine settings and compatibility rules.

| Period | Historical Cascais high / low | Newer Cascais high / low | Peniche high / low |
| --- | ---: | ---: | ---: |
| 1–31 December 2026 | 1.53 / 1.85 min | 2.06 / 1.89 min | 2.90 / 3.44 min |
| 27 March–2 April 2026 | 1.33 / 1.34 min | 2.45 / 2.47 min | 3.95 / 4.92 min |
| 1–7 July 2026 | 1.14 / 1.83 min | 2.00 / 1.63 min | 2.47 / 3.15 min |
| 23–29 October 2026 | 1.41 / 1.12 min | 1.58 / 2.25 min | 2.54 / 2.57 min |

December contains 60 high and 60 low waters per port. Each seasonal week contains 27 or 28 events per port. There were no unmatched official or model events in any reported comparison. The separate same-week run overlaps December and is not additional independent coverage: unique coverage totals 52 days.

For December, maximum absolute timing differences were:

- Historical Cascais: 8.02 minutes high, 6.93 minutes low.
- Newer Cascais: 6.85 minutes high, 5.25 minutes low.
- Peniche: 9.26 minutes high, 10.08 minutes low.

These are observed differences in this experiment, not guaranteed maximum errors. Full signed means, 95th percentiles, maxima, counts and source fingerprints are retained in [the machine-readable summary](../../labs/tides/pilot-summary-2026-12-05.json).

### Calculation used

Pinned PyFES **2026.10.0**, Darwin/Schureman engine; supplied-constituent mode; minor inference ZERO; additional equilibrium long-period signal disabled; astronomical time tolerance zero; one computation thread. This avoids inferring supplied components again or silently adding a second long-period signal. Known fitted long-period components remain in the accepted input set; their physical interpretation remains a qualification topic for absolute-height work.

The initial curve is bracketed at ten-minute spacing, then its actual harmonic extrema are refined numerically. These are not extrema interpolated from the app's hourly model samples. Every date is handled as an absolute UTC instant; IH's unzoned reference strings are interpreted as TU/zone zero, consistent with the earlier PDF check. March/October comparisons include the Lisbon DST changes and show no hour-sized displacement, but this is not a complete audit of every IH station's time conventions.

The predictor was used through its documented known-constituents API. The package is installed only in a temporary environment, not the app or system Python. Engine settings and versions are recorded in every result.

- [PyFES known-constituents API](https://cnes.github.io/aviso-fes/api/prediction.html)
- [PyFES settings](https://cnes.github.io/aviso-fes/api/settings.html)
- [Darwin constituent definitions](https://cnes.github.io/aviso-fes/constituents/darwin.html)

#### Constituent compatibility — 42 used, eight explicitly omitted

The pilot checks constituent frequency and six-digit Doodson identity against the TICON-4 manual before use. Documented naming substitutions used here: EP2 → Eps2, SGM → Sigma1, SA → Sa1, 3N2 → Delta2, 3L2 → L2P. The numerical checks catch simple naming collisions; they do not prove every phase-offset or nodal convention is equivalent. Independent engine comparison remains necessary before a browser port or production qualification.

Seven names are unsupported by the pinned Darwin engine: S3, MA2, MB2, T3, R3, 2MK5 and 2MO5. MKS2 is omitted because the TICON-4 manual's definition does not match the engine's same-named wave. No replacement was guessed. Each omitted amplitude and reason is saved in the summary; none was hidden, fitted away or silently inferred.

The public [TICON-4 dataset and manual](https://www.seanoe.org/data/00980/109129/) supply the selected rows and Table 1 definitions. This is consequently a **42-component pilot**, not a claim to have implemented all 50 TICON terms. Resolving the unsupported/ambiguous terms may improve the remaining differences, especially at Peniche, but that is not yet demonstrated.

### Official reference retrieval and reproducibility

The same public IH website endpoint identified in the accuracy audit supplies the reference events. Requests are explicit, sequential, cached seven-day batches. A discovery during this pilot: asking for period=31 returned only seven days; the lab therefore requests period=7 repeatedly and checks the actual comparison interval. It excludes Moon-phase rows, validates port IDs and reports unmatched events on both sides.

Raw official response files and detailed per-event result files remain in `/private/tmp/praias-harmonic-reference` and `/private/tmp/praias-harmonic-*.json`. They are temporary, not a durable repository archive. Retrieval URLs, timestamps and hashes are preserved in the saved aggregate summary. Re-fetching later may return changed source predictions; that is not an exact replay of this snapshot. No original IH table or response archive has been republished.

Files added under `labs/tides/`:

- `harmonic-pilot.py`: calculation, compatibility audit, reference retrieval and matching.
- `test_harmonic_pilot.py`: focused independent checks.
- `ticon4-constituent-definitions.json`: manual Table 1 metadata used for checks.
- `environment.yml`: top-level dependency pins.
- `environment-osx-64.lock`: exact installed Intel-Mac package builds; other platforms should use the portable environment specification and separately validate their results.
- `pilot-summary-2026-12-05.json`: aggregate measured evidence with source and script fingerprints.

The previously saved TICON-4 subset retains its citation, CC BY 4.0 notice and unmodified published columns. No global tidal atlas was downloaded.

Example replay using the temporary environment created during this investigation:

```text
/private/tmp/praias-tide-env/bin/python labs/tides/harmonic-pilot.py --start 2026-12-01 --days 31 --reference-dir /private/tmp/praias-harmonic-reference --output /private/tmp/praias-harmonic-month.json
/private/tmp/praias-tide-env/bin/python labs/tides/test_harmonic_pilot.py
```

Only add `--fetch-reference` when missing reference batches should be downloaded. The script never writes production predictions or changes application selection.

### Validation completed

- Five focused tests passed: analytic high/low times, window-edge extrema, constant vertical offset and amplitude scaling invariance, unique same-kind pairing/missing events, explicit port mapping/definition mismatch, and UTC interpretation.
- On the real same-week curves, a separate two-minute bracketing run produced identical event counts/pairings. Across 81 record-event pairs, the largest timing difference from ten-minute bracketing was **0.019 seconds**. This checks numerical stability only; it is not the accuracy of the tide prediction.
- Three predictor records were compared over December and the three seasonal windows; no missing or extra events were concealed.
- Production boundary: `src/`, `index.html`, `data/` and `manifest.json` have no changes from this work. No build bump, production test changes, commit or deployment.

### What remains before integration

1. Qualify the current 42-term policy with an independent prediction method and documented limitations. Retain the eight explicit omissions if justified; adding them is not required solely to reach 50. Any added term needs compatible conventions and a measured comparison. Do not call the subset a complete 50-constituent engine.
2. Select one defensible Cascais record as a whole; retain the other as a cross-check. Its better agreement with IH is not independent proof of better modern observed tides: IH's published Cascais analysis and the historical record overlap in observation period.
3. Validate absolute heights and their datum separately. No universal 2.08 m shift has been applied. A model-relative curve is not a hydrographic height prediction.
4. Validate geographic transfer and automatic source mapping for the existing beaches. Lisbon/Tagus sites remain unqualified; no Lisbon prediction claim follows from Cascais/Peniche success.
5. Compare any proposed spatial atlas samples before using them where no local harmonic set is available. Local harmonic success does not prove FES2022b coastal accuracy.
6. Present the small production integration and fallback behavior for approval. Only then change the Dashboard or add the lunitidal interval. The existing visual lunar model still needs separate accuracy checking for that interval.

Recommendation: **continue with the harmonic approach in the isolated lab**. The first measured evidence supports it strongly for reference-port timing; it does not yet authorize or justify a nationwide production switch.

## Lunitidal interval — Stage 1 source assessment

### Current direction — supersedes initial source-first recommendation

The [harmonic pilot](#isolated-harmonic-tide-pilot--measured-results) is complete and its measured timing differences are acceptable to the user. The [production plan](../Tide_Production_Implementation_Plan.md) now leads: complete intended catalogue coverage, qualify automatic reference assignments, deliver harmonic event times, then validate the event-specific interval. Earlier mean-first and unresolved-access passages below describe the initial research checkpoint.

5 December 2026. Research and documentation only. Companion to [the staged plan](../Tide_Production_Implementation_Plan.md#7-tide-panel-and-lunitidal-display). No application files changed and no interval approved for display.

**Latest follow-up:** [Tide prediction accuracy checkpoint](#tide-prediction-accuracy--first-measured-checkpoint) records working official website endpoints, the cross-origin header limitation, visual checking against the PDF, and measured differences from the app's actual calculation. This supersedes earlier uncertainty about obtaining short-term official event data.

### Finding and recommended direction

Keep Instituto Hidrográfico (IH) as the preferred reference and Cascais as the pilot candidate. First inspect its published tidal elements for a defined mean establishment/local high-water interval. Do not copy a port-establishment value and label it mean lunitidal interval. If no suitable published value is available, a validated harmonic/prediction-derived calculation remains the next method to investigate.

The source landscape is clearer, but this assessment has not obtained a production-ready numerical value or verified redistribution rights for IH prediction tables. No accuracy figure is established for a beach-specific interval.

### Source comparison

| Source | Verified finding | Fit for this feature | Remaining limitation |
| --- | --- | --- | --- |
| IH annual tide publication | Official description includes high/low-water predictions, principal-port harmonic constants, tidal elements and secondary-port corrections. | Preferred published-value and prediction reference. | Actual relevant pages, phase/time conventions, interval definition and reuse rights still need direct inspection. |
| IH tide-gauge OGC API | Current official FAQ documents observation access without a key, including an automatically quality-controlled product. | Potential observed-event validation; not a prediction source. | Short rolling coverage, station availability and actual endpoint/browser operation need checking. |
| FCUL prediction site | Research-based port predictions, tide statistics and a table headed Estabelecimento do Porto. | Secondary scientific comparison and definition check. | Port establishment is not automatically mean interval; public app reuse is not established by its terms. |
| Existing Open-Meteo hourly sea levels | Existing application input. | Keep current behavior while researching. | Not a verified high-precision source for this interval; do not generate a new authoritative constant from it. |

### Scientific distinction established

An IH-hosted 2022 technical proceedings paper distinguishes mean establishment (a mean-lunar timing characteristic) from port establishment (a semidiurnal high-water delay under specified syzygy conditions). It gives separate formulae. Thus the labels are not interchangeable. Formula extraction from a search result is not sufficient to validate implementation; inspect notation in the original before calculations.

[IH technical proceedings, relevant passage around PDF page 168](https://jornadas.hidrografico.pt/recursos/files/documentos/2022/7JEH-Livro_Atas.pdf#page=168)

IH's general explanation describes local high-water lunitidal delay as variable. Its approximate regional values are educational context, not beach calibration constants. [IH: A maré](https://www.hidrografico.pt/infoteca/areas-tecnico-cientificas/oceanografia/a-mare/)

FCUL's station table provides port-establishment values, not a column explicitly identified as mean local high-water interval. These are useful evidence that a readily available timing constant must be interpreted before reuse. No values were copied into the application. [FCUL station/tide-statistics table](https://webpages.ciencias.ulisboa.pt/~cmantunes/hidrografia/hidro_tabelas.html)

### IH prediction publication: access outcome

IH describes its annual digital publication as containing principal-port high/low-water times and heights, some hourly predictions, secondary-port corrections, fundamental harmonic constants, tidal elements and Moon phases. This makes it the strongest first candidate for the pilot's provenance. [Official publication description](https://www.hidrografico.pt/paginas-genericas/dt/doc/previsao-oceanografica/?child=altura-de-mare)

The indexed 2026 Volume I PDF URL was located, but direct retrieval failed in the browsing tool. A separate local curl attempt failed DNS resolution for the shop hostname. These failures do not establish that the publication is unavailable to users or requires payment; the actual pages and publication-specific rights were not inspected.

[Located Volume I PDF](https://loja.hidrografico.pt/ln/web/wp-content/uploads/2023/11/TabelaMare_I_2026_signed.pdf)

Next direct-inspection targets: introductory definitions/time standard, principal-port harmonic constants, tidal elements, Cascais entry, secondary-port corrections, edition/epoch and copyright/reuse page. Do not use indexed fragments as numerical production inputs. IH general open-data terms are not automatically the license for this publication.

### IH observation API: documented capabilities, not live verification

The latest official FAQ identifies `https://ogcapi.hidrografico.pt` as the service base. Older indexed Swagger material still uses `api-features.hidrografico.pt`; follow the current FAQ rather than treating that older address as current.

Documented collection: `tide_obs_nrt`. It contains observations, explicitly excluding astronomical predictions. Times are UTC; heights use Portuguese Hydrographic Zero. L1 is unquality-controlled, sampled at 10/60 seconds, with an eight-day rolling window. L2 has automatic QC, five-minute samples, approximately one-day latency and a fifteen-day window. No key is required. The FAQ states CC BY-NC 4.0 with attribution, metadata/license references and identification of transformations.

Neither rolling window covers a full lunation, so neither alone supplies the planned mean. An authorized longer record or validated model is still needed. Automatic QC is not equivalent to a fully reviewed long-term gauge series.

The collection URL could not be retrieved through the browsing tool in this review. No station list, usable Cascais data, live response, actual retention, HTTP headers or browser CORS behavior was verified.

[Current IH observation API documentation and license statement](https://faq.hidrografico.pt/books/hidrografico/page/ogc-api-edr-rede-de-estacoes-maregraficas-ativas-observacoes)

### Reuse constraints

IH's general infrastructure terms defer to each dataset's specific metadata/license. A generic API license label does not override collection-specific terms. Record the selected collection's actual metadata before use. [IH general terms](https://faq.hidrografico.pt/books/hidrografico/page/termos-de-utilizacao-da-hidrografico)

FCUL permits scientific/informational uses, requires source/authorship references for publication, and prohibits improper use including unauthorized commercialization/publicizing. This does not establish blanket permission to redistribute predictions in the app. No provider was contacted and no data was republished. [FCUL terms](https://webpages.ciencias.ulisboa.pt/~cmantunes/hidrografia/TERMOS.html)

These are source-selection findings rather than a legal determination. No private credentials, paid access, backend or provider contact is required merely to continue the read-only investigation.

### Next step and boundary

1. Retry direct access to the official publication through its current shop/publication link and inspect the targeted pages. Record the exact definition, time/meridian reference, epoch and provenance of any suitable interval.
2. If no direct mean is published, inspect the available harmonic information and whether a defensible derived interval can be computed without confusing Greenwich phase, local phase or port establishment.
3. Keep Cascais as a pilot only. Define any transfer to nearby beaches separately; Lisbon-estuary locations must not inherit it solely because they are nearby.
4. Present the verified method and source constraints before calculation code. Lunar-transit research can proceed independently, but do not validate a tide result against uninspected constants.

Stage 1 status: initial source assessment documented; production source/value selection remains open. Stage 2 calculations and panel implementation have not begun. No new approval is needed for routine read-only source verification within the requested staged investigation.

### Follow-up — publication structure and method selection

Continued 5 December 2026 after the user requested the next step. This section supersedes the earlier uncertainty about the purpose of the tidal-elements page; direct PDF/visual verification remains outstanding.

The current IH announcement explicitly offers free digital downloads. Its Volume I link reaches the shop download page, which lists a 10 MB publication, version August 2025. Following its Aceda Aqui download action failed in the browsing tool. No login, purchase or access bypass was attempted. Availability without charge does not itself establish app redistribution rights.

- [Official announcement](https://www.hidrografico.pt/noticias/noticias-do-antigo-site/instituto-hidrografico-publica-a-tabela-de-mares-2026/)
- [Current Volume I download page](https://loja.hidrografico.pt/sdm_downloads/tabela-mares-vol-i-portugal-2026/)

Targeted searches returned structured indexed text from the official PDF. This is stronger source discovery than the earlier snippets, but still not direct visual inspection of the original pages. Do not copy indexed numbers into production or assume extraction has preserved all headers, footnotes or symbols correctly.

| Page in publication | Indexed finding | Consequence |
| --- | --- | --- |
| 3–4, PDF page 196 | Fundamental harmonic constants: M2, S2, K1 and O1, with amplitude and G-degree columns; includes Cascais. | Candidate for a harmonic characteristic interval after phase/reference verification, not a complete high-precision prediction model. |
| 3–5, PDF page 197 | Annual tidal heights, spring/neap means, extremes and their dates/times. | Not a published mean-lunitidal-interval table. |
| 2–54, PDF page 76 | Lisbon notes distinguish estuary application from hourly entrance predictions based on Cascais. | Supports keeping reference-port geography explicit; do not extend Cascais to estuary beaches indiscriminately. |

These are deliberately limited paraphrases, not a reproduction of the tables:

- [Harmonic constants, official PDF page 196](https://loja.hidrografico.pt/ln/web/wp-content/uploads/2023/11/TabelaMare_I_2026_signed.pdf#page=196)
- [Tidal elements, official PDF page 197](https://loja.hidrografico.pt/ln/web/wp-content/uploads/2023/11/TabelaMare_I_2026_signed.pdf#page=197)
- [Lisbon notes, official PDF page 76](https://loja.hidrografico.pt/ln/web/wp-content/uploads/2023/11/TabelaMare_I_2026_signed.pdf#page=76)

#### Recommended method: two distinct quantities

**First candidate: a reference-port harmonic characteristic interval.** Investigate the M2-based method, verify the meaning of IH's G column and the required conversion to the local mean-lunar reference, and compare the result independently. Until demonstrated otherwise, label this internally as an M2-derived characteristic interval rather than claiming exact equivalence with a long-term average of true-Moon-to-high-water event intervals. The NTSLF documents an M2-phase formulation for its published intervals, but that does not establish that an IH G value can be inserted unchanged into the same formula.

[NTSLF method](https://ntslf.org/tides/about-tides/tide-clocks-watches?sort=2)

**Second, higher-fidelity event analysis: an average of explicitly paired events over a stated period.** Use sufficiently complete, authorized port high-water predictions (or quality-controlled observations for an observed product), with independently validated true lunar upper/lower meridian crossings. Record every pair, calculate elapsed UTC time, and report both the mean and variation. This avoids deriving individual events from only four fundamental constituents or from the current hourly sea-level extrema. It remains source/model dependent and should be labelled by period and predicted/observed origin.

NOAA defines mean high-water interval through intervals across lunar phases. That provides the target definition; it does not supply Portuguese station data. [NOAA definition](https://www.tidesandcurrents.noaa.gov/glossary.html)

For the user's accuracy objective, prefer event-based validation of any harmonic characteristic before selecting the panel label/value. Do not promise that a characteristic interval predicts each high water more accurately than a full tide table. If the two methods differ, document the difference rather than tuning a constant to hide it.

#### Next concrete research tasks

1. Obtain direct readable access to the official introduction, G-phase definition, Cascais station notes and copyright page. Retain the distinction between free download and permitted reuse.
2. Verify a reproducible local-reference conversion from a primary tidal-analysis reference. Do not guess its longitude correction/sign or equate Greenwich phase with local phase.
3. Identify an authorized full-year Cascais high-water event series for comparison, with explicit time basis and neighboring-year boundary coverage. A year is the proposed validation span, not a substitute for assessing longer-term variability.
4. Independently validate a browser-suitable lunar transit method, which can proceed without embedding IH tables. Keep this investigation separate from the existing maximum-altitude display.
5. Present a worked, sourced pilot result only after the above checks; then choose the final panel wording and precision.

Status: publication structure checked through indexed primary-source text; calculation approach narrowed; no numerical interval calculated or approved. Direct phase-definition inspection and prediction reuse remain unresolved. No application source changes.

### Direct-access follow-up — conditional pilot and transit reference

Continued 5 December 2026. Direct network access succeeded after the browsing interface failures. Earlier failure statements remain a record of those attempts, not the current access status.

#### Official PDF inspected directly

The 205-page official PDF was downloaded into a temporary directory and text extracted locally. Relevant introductory, harmonic, station-note and glossary pages were read directly; table layout has not yet been visually checked.

- Cascais notes (PDF page 70, printed 2–48) locate the gauge at 38°41.59′ N, 9°24.92′ W and identify the observation period used for analysis as 31 December 2004–1 January 2006.
- Section 105 specifies zone zero for the predictions. Treat these as the publication's TU times, not Lisbon summer clock times.
- The harmonic table confirms Cascais M2 phase-column value 64.2°. The inspected text does not explicitly settle the G-column meridian convention. Copyright is stated; no blanket app reuse license was established from the inspected pages.

[Official PDF](https://loja.hidrografico.pt/ln/web/wp-content/uploads/2023/11/TabelaMare_I_2026_signed.pdf)

#### Phase conversion: verified relation, conditional IH application

NOAA defines Greenwich phase G and local equilibrium phase kappa through G = kappa + pL, with west longitude positive and p = 2 for semidiurnal constituents. Thus for M2, kappa = G − 2L. This is a phase-reference correction, not a local civil-time/DST adjustment. [NOAA epoch definition and relation](https://geodesy.noaa.gov/library/pdfs/Special_Publication_No_228.pdf#page=17)

For research arithmetic only, **if IH's G is the standard Greenwich phase**, the Cascais values give:

```text
West longitude L = 9 + 24.92/60 = 9.415333 degrees
Local M2 phase   = 64.2 − 2 × 9.415333 = 45.369333 degrees
M2 characteristic interval = 45.369333 / 28.984104 hours
                          ≈ 93.9 minutes ≈ 1 h 34 min
```

The M2 speed is documented by NOAA. [Constituent speed reference](https://tidesandcurrents.noaa.gov/publications/Tidal_Analysis_and_Predictions.pdf#page=103)

**This is a conditional M2-derived candidate, not an approved mean interval or a beach-specific result.** It is not yet validated against high-water/transit pairs. It must not be used to predict each high water or presented as the most accurate interval. Its difference from FCUL's port-establishment listing does not by itself prove an error: the quantities have different definitions. The unresolved IH convention and independent event comparison are acceptance conditions.

#### Independent lunar reference: actual response obtained

A read-only USNO request succeeded for 5 December 2026 at approximate Cascais coordinates 38.6944 N, −9.4181 E, with zone zero. API version 4.0.1 returned Moon Upper Transit at **09:36**. These test coordinates are not identical to the IH gauge; future comparisons must use exactly matching coordinates and dates.

[USNO API documentation](https://aa.usno.navy.mil/data/api)

Request used: `https://aa.usno.navy.mil/api/rstt/oneday?date=2026-12-05&coords=38.6944,-9.4181&tz=0`.

The response supplies upper transit only, rounded to minutes. It does not validate lower transit, a complete local algorithm, or sub-minute accuracy. USNO astronomical UT references must not be silently relabelled exact UTC: its glossary distinguishes UT1 and UTC. Record the time-scale distinction when forming a comparison budget. [USNO transit and time-scale definitions](https://aa.usno.navy.mil/faq/asa_glossary)

Use this as the first independent reference case, followed by matched gauge-coordinate cases across lunar phases, midnight and DST boundaries. A local upper/lower hour-angle solver can then be checked without modifying the existing altitude-maximum display. A lower transit requires its own reference/calculation, not an assumed upper transit plus half a fixed lunar day.

#### Separate IH prediction dataset found

IH metadata identifies a prediction dataset distinct from observations: minute-level predictions cover the current/following year, while high/low-water events cover previous/current/following year. Its metadata states CC BY-NC 4.0 and requests provider contact for series outside the available windows. This is a promising source for the annual event comparison, but access is not yet established.

[Prediction dataset DOI and metadata](https://doi.org/10.71683/025cff21-2c00-4f61-8cf7-01dcbfa9ed6f)

The live `ogcapi.hidrografico.pt/collections?f=json` request succeeded. Its returned catalogue included tide observations, but no tide prediction collection. A guessed `/collections/tide_pred` request returned HTTP 404. The metadata XML was downloaded directly; its inspected contents did not provide a usable prediction-series URL. Do not invent a production endpoint or apply the observation API's authentication rules to this different dataset.

#### Next checkpoint

There is now a defensible conditional harmonic candidate and one real independent upper-transit reference. The next step is a diagnostic only: validate lunar upper/lower transit calculations and locate/verify prediction access for matched event comparisons. Public-panel implementation remains premature until the convention, validation and source reuse are resolved. No production code, runtime dependencies or project data were changed; PDF parsing tools/data were confined to temporary directories.
