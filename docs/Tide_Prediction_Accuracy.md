# Tide prediction accuracy — first measured checkpoint

## Current production direction

The user accepts the harmonic pilot’s measured timing differences. See the [detailed production plan](Tide_Production_Implementation_Plan.md) for catalogue prerequisites, automatic reference selection, supported corrections, precomputed delivery, fallback and approval checkpoints. This document retains the existing-method baseline; it is not the selected future algorithm.

5 December 2026. The user authorized proceeding with tide improvements after the meridian-readout change. This checkpoint validates the source and establishes the timing baseline; it does not change Dashboard predictions or add a lunitidal readout.

## Result

The current tide calculation gives earlier high/low-water times than the official IH predictions in the tested window. Sub-hour interpolation does not reliably fix this. Improve the source of event times before adding a prediction-derived lunitidal interval; do not apply a blanket time correction based on this short comparison.

Comparison window: **5–11 December 2026, TU/zone zero**. Predictions retrieved on 5 December. Each station was requested at its own coordinates; this is a reference-port comparison, not a validation at every catalogue beach or against actual observed tides.

| Reference port | High waters paired | Current high-water mean absolute difference | Low waters paired | Current low-water mean absolute difference |
| --- | ---: | ---: | ---: | ---: |
| Cascais | 13 | 28.31 min | 14 | 30.07 min |
| Peniche | 13 | 33.08 min | 14 | 32.43 min |
| Lisboa–Alcântara | 14 | 68.57 min | 14 | 55.00 min |

All matched model events in this snapshot were early. There were no unmatched reference events within the requested comparison window. These are sample means, not guaranteed error bounds. Model sea level includes effects beyond astronomical tide; IH's reference is astronomical prediction. The difference is not exclusively a measure of harmonic-model error.

## What was measured

The audit runs the **actual, unmodified `src/js/tideService.js` and `weatherTime.js` in Chrome**, using saved provider responses and a temporary browser profile. It collects the production previous/next events across the series, including production plateau handling. Matching is one-to-one, same high/low kind, nearest event within three hours. Unmatched reference events are reported separately, not silently counted as zero error.

Open-Meteo was requested in UTC with hourly sea-level height, seven forecast days and one past day. Request coordinates and returned grid coordinates differed:

| Port | Requested latitude, longitude | Returned grid latitude, longitude |
| --- | --- | --- |
| Cascais | 38.6917, −9.4167 | 38.708336, −9.458328 |
| Peniche | 39.3536, −9.3674 | 39.375, −9.374985 |
| Lisboa | 38.7001, −9.1632 | 38.708336, −9.208328 |

Do not treat a coastal/estuary grid cell as a surveyed reference-port model. Open-Meteo documents the coarse spatial resolution and limited coastal accuracy. Its finer output intervals are not automatically new higher-resolution tidal information. [Marine API documentation](https://open-meteo.com/en/docs/marine-weather-api)

## Interpolation experiment — rejected as the source fix

A separate three-point parabolic refinement was calculated around isolated sampled extrema; plateau midpoints were retained. This was an audit experiment, not an application edit.

| Port | Refined high-water mean absolute difference | Refined low-water mean absolute difference |
| --- | ---: | ---: |
| Cascais | 30.43 min | 29.28 min |
| Peniche | 31.60 min | 31.43 min |
| Lisboa | 68.80 min | 55.16 min |

Refinement changes sampling error but leaves substantial timing bias and slightly worsens some results. More displayed minutes/seconds would not establish better real prediction accuracy. No interpolation or fitted offset was installed in production.

## Working official prediction access discovered

Inspecting the public [IH homepage](https://www.hidrografico.pt/) revealed the exact requests used by its own tide map:

```text
https://www.hidrografico.pt/hmapi/tides/
https://www.hidrografico.pt/hmapi/tidestation/?portID=15&startDate=2026-12-05&period=7
```

The first request returned station GeoJSON; the second returned tide-event rows. Confirmed port IDs: Cascais 15, Peniche 29, Lisboa–Alcântara 152. No credentials were used. This is a working website endpoint, not a documented stability/SLA commitment or the missing OGC prediction collection.

Rows contain `date`, `height`, `portCode`, `tide` and `event`; `tide` identifies PM/BM. Responses also contain Moon-phase rows, sometimes outside the requested interval, with null tide/height fields. A future adapter must exclude those and enforce its own requested time window. Preserve unavailable/invalid events rather than converting them to zero.

Dates are unzoned strings. For the checked Cascais sample, the 5 December event times were verified visually against the official PDF page 74 (printed 2–52), whose heading explicitly says zone zero/TU. Three same-day event times agreed. Summer and island conventions still require separate verification before extending the adapter. Do not rely on browser-local parsing.

[Official 2026 publication](https://loja.hidrografico.pt/ln/web/wp-content/uploads/2023/11/TabelaMare_I_2026_signed.pdf#page=74)

### Browser access and reuse

Responses returned HTTP 200 to direct requests, including requests carrying Origin `https://bcharash.github.io`, but **no Access-Control-Allow-Origin header**. Therefore an ordinary cross-origin browser fetch is not currently a usable integration path. This header check is direct HTTP evidence; an actual deployed browser fetch has not been run. Do not use a public CORS proxy or `no-cors` opaque responses as a workaround.

The separate [IH prediction metadata](https://doi.org/10.71683/025cff21-2c00-4f61-8cf7-01dcbfa9ed6f) states CC BY-NC 4.0. Confirm its applicability and attribution to the website endpoint's data before app redistribution; do not assume public access alone settles reuse. The source assessment retains that distinction.

## Reproducible audit tool

Added `labs/tide-accuracy-audit.py`. It changes no production data, source selection or Dashboard behavior. Python standard library plus a local Chrome installation are sufficient. Override Chrome using `CHROME_BIN` or `--chrome` on Windows/other installations.

Replay the responses saved during this checkpoint:

```text
python3 labs/tide-accuracy-audit.py --date 2026-12-05 --input-dir /private/tmp --output /private/tmp/praias-tide-accuracy-2026-12-05.json
```

Temporary responses/report are not durable repository fixtures. The report contains matched errors, unmatched events, grid coordinates and SHA-256 fingerprints of the response files and actual production tide source. Downloaded source data stays outside the repository. For a new live run, explicitly add `--fetch`, select an available date and choose a dedicated input directory; the fetch mode saves retrieval provenance. Live forecasts can change, so a replay is necessary to reproduce a particular result.

The initial replay used existing saved inputs and did not add fetch-time provenance to those original downloads. Their date/window and request settings are recorded above; hashes identify the exact replay files. `--fetch` is provided for future runs but was not used for this measured checkpoint.

A separate one-day `--fetch` smoke test subsequently passed for all three ports, including provider retrieval, saved provenance, actual production-JavaScript execution, matching and report output. It does not replace the seven-day baseline above. `git diff --check` passed. Only lab tooling and documentation changed; production tide files remain unchanged.

## Next implementation step

Prepare an official-event source adapter with a same-origin snapshot format, initially validated at the reference ports. Static published forecast snapshots are the lowest-complexity candidate for this static app: the browser reads its own data files, and a controlled refresh process updates them. A backend is another option only if needed. No backend, workflow, scheduled polling, provider migration or dataset publication has been added by this checkpoint.

The adapter needs source/edition, reference-port coordinates, TU/UTC interpretation, fetched time and coverage bounds; it must reject expired/out-of-range files. Keep model-derived current height/trend distinct from official reference-port events, with visible provenance. Determine beach-to-reference mapping and supported secondary-port corrections before calling these beach-specific tide times. Do not assign Cascais to the entire Lisbon estuary.

Acceptance for the next step: round-trip exact official event instants, filter phase rows, correct same-kind ordering/deduplication, gaps and expiry handled honestly, timezone/DST independence, cancellation/selection safety and clear unavailable/fallback states. Then compare a longer period and more geographic contexts before broad rollout.

Only after that source is validated should the next high-water time be paired with the preceding appropriate lunar transit for the lunitidal interval. The fixed M2-derived mean candidate is no longer the proposed first user-facing feature.
