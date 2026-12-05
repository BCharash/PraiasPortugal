# Isolated harmonic tide pilot — measured results

## User acceptance and production follow-up

The user accepts the timing differences measured here. See the [detailed production plan](Tide_Production_Implementation_Plan.md) for automatic station selection, catalogue preparation, corrections, generation/caching, and staged approval. This acceptance does not qualify beach transfers or absolute heights and does not authorize production changes. The 42-term subset may be retained after qualification; adding all 50 terms is not a release requirement by itself.

5 December 2026. **Production code and production data are unchanged.** This is a local TICON-4/PyFES experiment, following [dataset selection](Tidal_Harmonic_Dataset_Assessment.md) and [the existing-method baseline](Tide_Prediction_Accuracy.md).

## Outcome in plain language

Yes: the tested harmonic calculation agrees much more closely with official high/low-water predictions at Cascais and Peniche than the app's current method in the same week. It also remained close over a full December cycle and separate seasonal weeks, without fitting a timing correction.

This establishes a promising **reference-port timing prototype**. It does not yet establish accurate absolute heights, accuracy at all beaches, or a validated production tide provider. No station/model choices have been added to the user interface.

## Same-week comparison with the current app

5–11 December 2026, TU/UTC interpretation. Each port has 13 matched high waters and 14 matched low waters. All values below are mean absolute timing differences from IH predictions, in minutes.

| Method / record | Cascais high | Cascais low | Peniche high | Peniche low |
| --- | ---: | ---: | ---: | ---: |
| Current app, actual production calculation | 28.31 | 30.07 | 33.08 | 32.43 |
| Pilot, historical research-quality Cascais / Peniche record | 0.73 | 1.51 | 2.32 | 3.21 |
| Pilot, newer fast-delivery Cascais record | 1.45 | 1.01 | — | — |

The two Cascais records are distinct experiments, not additional independent ports. The historical record more closely matches IH high waters; the newer record has smaller low-water differences in this week. Do not select different records per event to manufacture a better score.

The baseline and pilot used matching official event instants: checked programmatically for every paired event in the same-week comparison. The app baseline was measured earlier from the saved model forecast; no attempt was made to reconstruct historical Open-Meteo forecasts for the other periods.

## Full-cycle and seasonal checks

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

These are observed differences in this experiment, not guaranteed maximum errors. Full signed means, 95th percentiles, maxima, counts and source fingerprints are retained in [the machine-readable summary](../labs/tides/pilot-summary-2026-12-05.json).

## Calculation used

Pinned PyFES **2026.10.0**, Darwin/Schureman engine; supplied-constituent mode; minor inference ZERO; additional equilibrium long-period signal disabled; astronomical time tolerance zero; one computation thread. This avoids inferring supplied components again or silently adding a second long-period signal. Known fitted long-period components remain in the accepted input set; their physical interpretation remains a qualification topic for absolute-height work.

The initial curve is bracketed at ten-minute spacing, then its actual harmonic extrema are refined numerically. These are not extrema interpolated from the app's hourly model samples. Every date is handled as an absolute UTC instant; IH's unzoned reference strings are interpreted as TU/zone zero, consistent with the earlier PDF check. March/October comparisons include the Lisbon DST changes and show no hour-sized displacement, but this is not a complete audit of every IH station's time conventions.

The predictor was used through its documented known-constituents API. The package is installed only in a temporary environment, not the app or system Python. Engine settings and versions are recorded in every result.

- [PyFES known-constituents API](https://cnes.github.io/aviso-fes/api/prediction.html)
- [PyFES settings](https://cnes.github.io/aviso-fes/api/settings.html)
- [Darwin constituent definitions](https://cnes.github.io/aviso-fes/constituents/darwin.html)

### Constituent compatibility — 42 used, eight explicitly omitted

The pilot checks constituent frequency and six-digit Doodson identity against the TICON-4 manual before use. Documented naming substitutions used here: EP2 → Eps2, SGM → Sigma1, SA → Sa1, 3N2 → Delta2, 3L2 → L2P. The numerical checks catch simple naming collisions; they do not prove every phase-offset or nodal convention is equivalent. Independent engine comparison remains necessary before a browser port or production qualification.

Seven names are unsupported by the pinned Darwin engine: S3, MA2, MB2, T3, R3, 2MK5 and 2MO5. MKS2 is omitted because the TICON-4 manual's definition does not match the engine's same-named wave. No replacement was guessed. Each omitted amplitude and reason is saved in the summary; none was hidden, fitted away or silently inferred.

The public [TICON-4 dataset and manual](https://www.seanoe.org/data/00980/109129/) supply the selected rows and Table 1 definitions. This is consequently a **42-component pilot**, not a claim to have implemented all 50 TICON terms. Resolving the unsupported/ambiguous terms may improve the remaining differences, especially at Peniche, but that is not yet demonstrated.

## Official reference retrieval and reproducibility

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

## Validation completed

- Five focused tests passed: analytic high/low times, window-edge extrema, constant vertical offset and amplitude scaling invariance, unique same-kind pairing/missing events, explicit port mapping/definition mismatch, and UTC interpretation.
- On the real same-week curves, a separate two-minute bracketing run produced identical event counts/pairings. Across 81 record-event pairs, the largest timing difference from ten-minute bracketing was **0.019 seconds**. This checks numerical stability only; it is not the accuracy of the tide prediction.
- Three predictor records were compared over December and the three seasonal windows; no missing or extra events were concealed.
- Production boundary: `src/`, `index.html`, `data/` and `manifest.json` have no changes from this work. No build bump, production test changes, commit or deployment.

## What remains before integration

1. Qualify the current 42-term policy with an independent prediction method and documented limitations. Retain the eight explicit omissions if justified; adding them is not required solely to reach 50. Any added term needs compatible conventions and a measured comparison. Do not call the subset a complete 50-constituent engine.
2. Select one defensible Cascais record as a whole; retain the other as a cross-check. Its better agreement with IH is not independent proof of better modern observed tides: IH's published Cascais analysis and the historical record overlap in observation period.
3. Validate absolute heights and their datum separately. No universal 2.08 m shift has been applied. A model-relative curve is not a hydrographic height prediction.
4. Validate geographic transfer and automatic source mapping for the existing beaches. Lisbon/Tagus sites remain unqualified; no Lisbon prediction claim follows from Cascais/Peniche success.
5. Compare any proposed spatial atlas samples before using them where no local harmonic set is available. Local harmonic success does not prove FES2022b coastal accuracy.
6. Present the small production integration and fallback behavior for approval. Only then change the Dashboard or add the lunitidal interval. The existing visual lunar model still needs separate accuracy checking for that interval.

Recommendation: **continue with the harmonic approach in the isolated lab**. The first measured evidence supports it strongly for reference-port timing; it does not yet authorize or justify a nationwide production switch.
