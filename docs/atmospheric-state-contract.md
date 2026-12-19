# Atmospheric data interface, version 1

`getApplicationEnvironment()` now includes an additive `atmosphere` property. Existing `beach`, `weather`, `status` and `clock` properties and consumers are unchanged. This checkpoint adapts only already accepted current local weather; it does not migrate rendering, forecast selection, acquisition or scheduling.

`atmosphericState.create(beach, weather, asOfMs)` is a pure, synchronous adapter. Pass the selected beach, normalized current weather and an explicit UTC epoch-millisecond evaluation time. It validates identity and freshness using existing `weatherState.evaluate` rules. It does not fetch, schedule, persist, interpolate or predict. Returned objects own their data and are frozen without freezing caller objects.

| Property | Meaning |
|---|---|
| `schemaVersion` | Integer `1`; consumers must check the version before interpretation. |
| `asOfMs` | Evaluation instant, distinct from the source valid/retrieval instants. |
| `location` | Requested beach ID, coordinates and timezone, or null without a selected location. |
| `status`, `reason`, `ageMs` | Existing current-weather availability semantics: fresh, stale, expired or unavailable. Current weather becomes stale at 15 minutes and unavailable for use at 60 minutes. |
| `inputs.localWeather` | Current model input, or null when absent, mismatched, expired or otherwise invalid. |
| `inputs.directionalModel`, `satellite`, `radar`, `lightning` | Reserved optional inputs; always null in this checkpoint. Null means no input supplied, never clear/dry/no lightning. Future payloads require a defined contract before consumption. |

The local input contains `kind: "model"`, `validTimeMs`, `fetchedAtMs` and unknown `issuedAtMs`/`observedAtMs` as null. It must not be presented as an observation. `sources.weather` identifies Open-Meteo Best Match and its returned grid. `sources.clouds` retains the accepted cloud-model selection, fallback status and returned cloud grid. `fieldSources` maps every value to one of these sources; the condition code follows the cloud group, matching the existing ECMWF override. Requested beach coordinates remain separate from both grids. Best Match identifies provider model selection, not a known numerical-model run.

`values` preserves normalized current weather field names and units: temperature °C, humidity/cloud/probability %, visibility m, sea-level pressure hPa, radiation W/m², wind speed/gusts km/h, wind direction degrees, precipitation/rain/showers mm, snowfall cm, weather code WMO and UV index dimensionless. Precipitation/radiation retain existing provider interval semantics; this adapter supplies no new instantaneous interpretation. Missing/non-finite values become null; valid zero remains zero. No hourly/daily arrays or legacy weather-object reference are copied into this interface.

There is deliberately no synthetic model-run ID or content revision: schema version describes structure, not data freshness. A future regional-input store may add source identities/revisions once actual inputs and validated processing require them. Unknown source issue time cannot be inferred from retrieval time.

Future inputs can use raster, profile or event representations without replacing the local contract. Consumers must tolerate absent optional inputs and unknown additive fields. Changing existing meanings or units requires a new schema version. Product-specific status, timing, masks and provenance must be specified when a new input is integrated; the top-level current-local status must not become a blanket freshness claim for future observations.

Validation: `tests/atmospheric-state-contract.html` runs offline with network forbidden by CSP. It checks version, mixed-source attribution, location ownership, null/zero handling, immutability, age boundaries and no fetching/timers. The standard `tests/sky-preview-check.py` runner includes this check; its live-preview integration also checks the additive environment and repeated reads without new requests.

## First checkpoint validation, 19 December 2026

- Passed in installed headless Edge: atmospheric contract and all existing weather request/ownership contract groups.
- Existing service contract stops at a reference to undefined `peakRainProbabilityNextSixHours`.
- Existing environment/astronomy contract passes its clock/DST, location/immutability and horizon-presentation groups, then fails the continuous lunar-pass assertion across Lisbon midnight.
- Those two existing fixture pages do not load `atmosphericState.js` or `app.js`; their failures are independent of the new interface. Their source and application algorithms were left unchanged.
- Python is unavailable in this environment, so the complete Python-driven sky/preview integration suite, including the newly added integration assertions, was not executed. Temporary browser output wrappers used for the existing offline checks were removed. Physical iPhone performance was not measured at this checkpoint.
