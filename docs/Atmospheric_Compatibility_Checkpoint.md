# Atmospheric interface: compatibility checkpoint

Date: 19 December 2026. Result: full existing weather/environment/sky browser runner passes, including explicit production atmospheric-interface checks.

The version 1 interface remains local-current-weather-only. This checkpoint changes tests, isolated lab adapters and documentation. No production JavaScript, rendering, astronomy, settings, provider integration, polling or prediction algorithm was changed.

## Verified behaviour

| Area | Evidence from the passing browser suite |
|---|---|
| Production environment | Version, immutability, selected beach/coordinates, evaluation time, source valid/retrieval times, all exposed local values and empty optional inputs match accepted weather. |
| Shared reads/subscriptions | One hundred reads leave rendered markup, settings and weather unchanged. Three additional subscribers receive one shared publication and unsubscribe cleanly. Weather/marine request counts do not increase. |
| Forecast preview | The existing hourly selector displays the next hour's forecast while the atmospheric interface retains accepted current values and timestamps. Scrubbing back preserves the original weather and request counts. |
| Selection and missing data | Matching interface checked after beach change, pending new-beach request, weather failure and missing measurements. Existing tests also verify late-response rejection and same-beach display generations. |
| Freshness/lifecycle | Interface checked at stale retention, hard expiry and resume refresh. Existing deterministic timers verify hidden-page pause, a single resume attempt, browser-history restore, shutdown and no extra marine requests. |
| Astronomy | Service/environment contracts and actual Conditions solar clocks/SVG paths pass in Lisbon, Los Angeles and Tokyo browser timezones, including DST and midnight cases. Lunar continuity/contact assertions pass. |
| Rendering/settings | All 37 fixture cases, independent cloud tiers, dense decks, five-second transitions, stable nodes, one-way cloud motion, rain/snow, opacity, reduced motion and preference isolation pass. Desktop/mobile-sized layouts and largest text match the existing app widths. |
| Live preview | Real weather manager with mocked providers passes identity, no-fetch settings/navigation/solar redraws, failures, expiry clearing, beach races and repeated reset/teardown checks. |

## Blockers resolved

- Updated the weather fixture to call the existing `rainForecastNextSixHours(...).probability` interface rather than a retired helper.
- Allowed the existing Moon-image rotation attribute in the lunar continuity matcher; retained its image, phase, size, visibility and path assertions.
- Updated obsolete no-production-sky, simulator-format, degree-spacing and alternating-drift expectations to the current application behaviour. Drift tests now check one-way movement, layer playback rates, seeded durations and node stability.
- Added valid returned-grid metadata to the marine fixture, as required by the existing offshore marine contract.
- Kept a hidden settings mount in preview frames because dashboard reading initialization needs its celestial container. Removed versioned production sky assets before adding preview assets, and made both legacy catalogue flags consistent. These repairs affect only the isolated preview loader.
- Supplied synthetic empty lightning snapshots in the synthetic-weather lab so it does not attempt live lightning acquisition alongside fixtures. This is lab data, not an operational no-lightning assertion.
- Made the runner's source-document decoding explicitly UTF-8 and removed its Python-3.9-only suffix operation. Located existing Anaconda Python 3.7.4; no dependency was installed.

All runner modes block unmocked external fetches, including ordinary startup after leaving a preview. Script exceptions and unhandled rejections still fail checks. Chromium's specific resize-delivery notification is counted separately from script exceptions; production observer logic was not altered.

## Reproduction

From the repository root in PowerShell, using the installed executables:

```powershell
$env:CHROME_BIN = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
$env:PYTHONUTF8 = '1'
& 'C:/Users/billc/Anaconda3/python.exe' -B tests/sky-preview-check.py
```

Final full run exited successfully. The runner uses a loopback HTTP server, an isolated browser profile and provider fixtures. It closes the browser and server afterward. It includes the atmospheric, service, timezone/astronomy and request-ownership contracts before exercising the real app and both preview paths. The narrower `--requests-only` and `--live-only` modes also passed during diagnosis.

## Limits and integration boundary

These are desktop Edge checks with mobile-sized viewports, not physical iPhone 12 Pro Max/Safari testing or a measured phone performance budget. They verify DOM/rendering behaviour and existing layout checks; they do not establish pixel-identical screenshots, meteorological accuracy or new satellite/radar capability. Request and deterministic timer checks establish that this interface adds no acquisition/scheduling work in the tested paths.

Production consumers still use their existing weather data and selectors. Future radar, satellite, lightning and directional-model payloads remain null until their contracts and validated implementations are supplied. No consumer migration or new atmospheric algorithm is introduced by this checkpoint.
