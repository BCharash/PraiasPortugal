# Praias atmospheric data contract — version 1

Updated: 19 December 2026. **Current status: implemented; complete browser compatibility checkpoint passed.** This document can be shared on its own for architectural review in another ChatGPT conversation.

## Purpose and approved scope

Praias already has weather acquisition, astronomical calculations, LiveSky rendering, forecast preview and persistent settings. The approved direction is the smallest backward-compatible, versioned atmospheric interface that can later accept independently validated directional-model, satellite and radar inputs. Future consumers include LiveSky, Predictions, sunset prospects and maps with independently selectable satellite, radar and lightning overlays.

Version 1 exposes only already accepted **current local model weather**. Detailed atmospheric and nowcasting research continues independently; validated implementations will be supplied for later integration. No new provider, prediction algorithm, fusion, map layer or consumer migration has been introduced.

## Existing integration

`getApplicationEnvironment()` now includes an additive `atmosphere` property. Existing `beach`, `weather`, `status` and `clock` properties and consumers are unchanged. This checkpoint adapts only already accepted current local weather; it does not migrate rendering, forecast selection, acquisition or scheduling.

`atmosphericState.create(beach, weather, asOfMs)` is a pure, synchronous adapter. Pass the selected beach, normalized current weather and an explicit UTC epoch-millisecond evaluation time. It validates identity and freshness using existing `weatherState.evaluate` rules. It does not fetch, schedule, persist, interpolate or predict. Returned objects own their data and are frozen without freezing caller objects.

Acquisition/cache/retry/lifecycle remain in `weatherRequests.js`, `weatherScheduler.js` and `dataManager.js`. `weatherService.js` still normalizes provider results and selects the cloud source. `environmentContext.js` supplies the existing selected-location clock. `app.js` publishes the environment; `atmosphericState.js` adapts its accepted weather.

```js
// Existing environment properties retain their meanings and object ownership.
getApplicationEnvironment(); // { beach, weather, status, clock, atmosphere }
const unsubscribe = subscribeApplicationEnvironment(listener);

// Pure adapter, normally called by the application environment publisher.
const snapshot = atmosphericState.create(beach, weather, asOfMs);
```

Subscribing immediately delivers an environment and returns an unsubscribe function. Each publication delivers the same environment object, including its atmospheric snapshot, to all current subscribers. Separate reads can construct separate equivalent snapshots; no new memoization, source-revision system or regional data store exists yet. Reading and subscribing never initiate acquisition.

## Snapshot structure

| Property | Meaning |
|---|---|
| `schemaVersion` | Integer `1`; consumers must check the version before interpretation. |
| `asOfMs` | Evaluation instant, distinct from the source valid/retrieval instants. |
| `location` | Requested beach ID, coordinates and timezone, or null without a selected location. |
| `status`, `reason`, `ageMs` | Existing current-weather availability semantics: fresh, stale, expired or unavailable. Current weather becomes stale at 15 minutes and unavailable for use at 60 minutes. |
| `inputs.localWeather` | Current model input, or null when absent, mismatched, expired or otherwise invalid. |
| `inputs.directionalModel`, `satellite`, `radar`, `lightning` | Reserved optional inputs; always null in this checkpoint. Null means no input supplied, never clear/dry/no lightning. Future payloads require a defined contract before consumption. |

Structural example below: bare names represent actual values, not literal strings. All timestamps are UTC epoch milliseconds.

```js
{
    schemaVersion: 1,
    asOfMs,
    location: { beachId, latitude, longitude, timeZone }, // or null
    status, reason, ageMs,
    inputs: {
        localWeather: {
            kind: "model",
            validTimeMs, fetchedAtMs,
            issuedAtMs: null, observedAtMs: null,
            sources: {
                weather: {
                    provider: "Open-Meteo", model: "best_match",
                    grid: { latitude, longitude }
                },
                clouds: {
                    provider: "Open-Meteo", model, status,
                    grid: { latitude, longitude }
                }
            },
            values: { /* all fields listed below: number or null */ },
            fieldSources: { /* each values key: "weather" or "clouds" */ }
        }, // null when no usable current local input exists
        directionalModel: null,
        satellite: null,
        radar: null,
        lightning: null
    }
}
```

The snapshot, location, input containers, local input, source descriptors/grids, values and field-source mappings are frozen. Unknown grid coordinates are null. Location uses requested beach coordinates and its timezone, defaulting to `Europe/Lisbon` when absent; it is separate from returned model grids.

## Values and provenance

The local input contains `kind: "model"`, `validTimeMs`, `fetchedAtMs` and unknown `issuedAtMs`/`observedAtMs` as null. It must not be presented as an observation. `sources.weather` identifies Open-Meteo Best Match and its returned grid. `sources.clouds` retains the accepted cloud-model selection, fallback status and returned cloud grid. `fieldSources` maps every value to one of these sources; the condition code follows the cloud group, matching the existing ECMWF override. Requested beach coordinates remain separate from both grids. Best Match identifies provider model selection, not a known numerical-model run.

`values` preserves normalized current weather field names and units: temperature °C, humidity/cloud/probability %, visibility m, sea-level pressure hPa, radiation W/m², wind speed/gusts km/h, wind direction degrees, precipitation/rain/showers mm, snowfall cm, weather code WMO and UV index dimensionless. Precipitation/radiation retain existing provider interval semantics; this adapter supplies no new instantaneous interpretation. Missing/non-finite values become null; valid zero remains zero. No hourly/daily arrays or legacy weather-object reference are copied into this interface.

| Values keys | Unit/meaning | Source key |
|---|---|---|
| `airTemperature`, `apparentTemperature`, `dewPoint` | °C | `weather` |
| `relativeHumidity` | % | `weather` |
| `visibility` | m | `weather` |
| `seaLevelPressure` | hPa | `weather` |
| `solarIrradiance` | W/m²; existing provider time semantics | `weather` |
| `windSpeed`, `windGusts` | km/h | `weather` |
| `windDirection` | Degrees; existing meteorological direction convention | `weather` |
| `cloudCover`, `cloudCoverLow`, `cloudCoverMid`, `cloudCoverHigh` | % | `clouds` |
| `weatherCode` | WMO condition code | `clouds` |
| `precipitationProbability` | % | `weather` |
| `precipitation`, `rain`, `showers` | mm; existing reporting interval | `weather` |
| `snowfall` | cm; existing reporting interval | `weather` |
| `uvIndex` | Dimensionless | `weather` |

The adapter copies finite values without adding range validation; it relies on upstream normalization. `sources.clouds.status` describes source selection, not freshness. Neither retrieval time nor current model valid time establishes an observation or forecast issue time.

## Availability and compatibility boundaries

- Identity must match the selected beach under the existing validator. Wrong-location data, invalid timestamps and current-weather timestamps beyond its future tolerance are rejected.
- Age uses the older of valid and retrieval time. Fresh is below 15 minutes; stale is from 15 minutes to below 60 minutes; expired is at 60 minutes. Stale values remain usable; expired values do not.
- Without a selected beach, location and local input are null. With a beach but no accepted current weather, location remains available and the local input is null.
- When the application manager has already withheld expired weather, the adapter receives null and reports unavailable. The parent environment's `status.freshness` retains expired and its diagnostic metadata. Direct adaptation of an expired supplied snapshot returns expired. Consumers needing the manager's refresh/failure reason should retain the parent status.
- Top-level atmospheric status currently describes only current-local availability, not freshness of future observation inputs.
- Empty optional slots do not define their future payload schemas. Existing operational lightning remains independent; a null lightning slot does not disable that feature.
- Forecast scrubbing still uses the existing hourly selector. The new interface continues to describe accepted current weather while a future sky is previewed. It does not relabel current values as a forecast at the scrubbed time.

There is deliberately no synthetic model-run ID or content revision: schema version describes structure, not data freshness. A future regional-input store may add source identities/revisions once actual inputs and validated processing require them. Unknown source issue time cannot be inferred from retrieval time.

Future inputs can use raster, profile or event representations without replacing the local contract. Consumers must tolerate absent optional inputs and unknown additive fields. Changing existing meanings or units requires a new schema version. Product-specific status, timing, masks and provenance must be specified when a new input is integrated; the top-level current-local status must not become a blanket freshness claim for future observations.

Future integration must specify actual source identity, valid/observation/issue/retrieval times, coverage, units, quality/missing masks and attribution before populating a reserved slot. Preserve radar undetect versus nodata, satellite retrieval limitations and unresolved profile geometry rather than forcing those products into local scalar weather fields.

The larger architecture calls for shared acquisition and derived results, with map consumers sharing compatible source frames. This minimal adapter does not implement that regional store, product scheduling, directional sampling, shared temporal interpolation, worker computation or forecast fusion. Add those only when the validated inputs/algorithms and measured requirements are available. Existing astronomy, projection, rendering and settings remain authoritative.

## Current validation results

The complete `tests/sky-preview-check.py` run now passes in desktop Edge, using existing Anaconda Python 3.7.4 and no newly installed dependencies. It covers:

- Atmospheric identity, values, immutability, provenance, null/zero handling and freshness; offline unit checks forbid fetches/timers.
- Production startup, beach changes, pending/unavailable/missing weather, stale retention, hard expiry and resume refresh.
- One hundred environment reads and three simultaneous subscribers without changed weather/settings/rendered markup or additional weather/marine requests.
- Forecast scrubbing and return without changing current source timestamps or acquiring data.
- Service/environment/astronomy checks in Lisbon, Los Angeles and Tokyo browser timezones.
- Request races, retry, cancellation, hidden-page pause, browser-history restore and shutdown.
- All 37 sky fixtures, cloud tiers/decks, motion/transitions, rain/snow, opacity, reduced motion, preference isolation, desktop/mobile-sized layouts and live-preview reset/teardown.

The compatibility checkpoint changed only tests, isolated lab adapters and documentation. Repairs updated stale helper/markup/animation expectations, retained a required settings mount in previews, aligned their legacy catalogue flags and mocked lightning alongside synthetic weather. Production code did not change during that second checkpoint. Script exceptions still fail checks; Chromium's specific resize-delivery notification is counted separately.

These are desktop browser/DOM/layout checks, not physical iPhone 12 Pro Max/Safari testing, pixel-identical screenshot evidence, a measured mobile performance budget or meteorological validation. No radar/satellite/directional prediction capability has been certified. Full reproduction instructions and change details are in [the compatibility checkpoint report](Atmospheric_Compatibility_Checkpoint.md).

Validation: `tests/atmospheric-state-contract.html` runs offline with network forbidden by CSP. It checks version, mixed-source attribution, location ownership, null/zero handling, immutability, age boundaries and no fetching/timers. The standard `tests/sky-preview-check.py` runner includes this check; its live-preview integration also checks the additive environment and repeated reads without new requests.

## Historical first-checkpoint results

This records the initial checkpoint only; the [subsequent compatibility checkpoint](Atmospheric_Compatibility_Checkpoint.md) resolves these fixture blockers and records the completed browser suite.

- Passed in installed headless Edge: atmospheric contract and all existing weather request/ownership contract groups.
- Existing service contract stops at a reference to undefined `peakRainProbabilityNextSixHours`.
- Existing environment/astronomy contract passes its clock/DST, location/immutability and horizon-presentation groups, then fails the continuous lunar-pass assertion across Lisbon midnight.
- Those two existing fixture pages do not load `atmosphericState.js` or `app.js`; their failures are independent of the new interface. Their source and application algorithms were left unchanged.
- Python is unavailable in this environment, so the complete Python-driven sky/preview integration suite, including the newly added integration assertions, was not executed. Temporary browser output wrappers used for the existing offline checks were removed. Physical iPhone performance was not measured at this checkpoint.

At the subsequent checkpoint an existing Anaconda Python installation was located; no runtime installation was needed. When the application has already withheld expired current weather, `inputs.localWeather` is null and the atmospheric adapter reports unavailable. The existing environment's `status.freshness` retains the expired reason. Direct adaptation of an expired supplied snapshot returns expired, following `weatherState.evaluate`.

## Suggested prompt for independent ChatGPT review

> Review this implemented version 1 atmospheric contract for backward compatibility, data ownership, provenance, UTC/time semantics, missing-data handling and extensibility toward directional-model, satellite, radar and lightning inputs. Eventual consumers are LiveSky, Predictions, sunset prospects and selectable map overlays. Distinguish current defects from intentionally deferred capabilities. Pay particular attention to current-only data during forecast preview, parent-status versus adapter-status expiry, mixed Best Match/ECMWF sources, unknown issue times and null future inputs. Do not propose unvalidated prediction algorithms or new providers. Recommend only the smallest necessary corrections and the next integration seam for independently validated research. Treat desktop tests as compatibility evidence, not phone-performance or forecasting-skill validation.

For code-level review, also provide `src/js/atmosphericState.js`, the environment publication functions in `src/js/app.js`, `src/js/weatherState.js` and the relevant normalization/cloud-source functions in `src/js/weatherService.js`. This document describes the contract; it does not replace source inspection.
