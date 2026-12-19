# Weather service, ownership and display

The weather service normalizes provider results, the request owner accepts data for the selected beach, and the scheduler manages cadence. The Dashboard and Live Sky render the accepted snapshot.

The application environment also publishes an additive, read-only `atmosphere` view of accepted current weather. Its [version 1 contract](atmospheric-state-contract.md) reserves optional future observation/profile inputs without adding acquisition or migrating existing consumers.

## Service interface

`getCurrentWeather(beach, {signal})` captures the requested ID and coordinates before awaiting I/O. It queries Open-Meteo Forecast API using Europe/Lisbon. Requested identity remains distinct from the returned model grid. The normalized snapshot includes `requestedBeachId`, `requestedLatitude`, `requestedLongitude`, `conditionTimeMs`, `fetchedAtMs` and `cloudSource`.

`weatherTime.js` validates provider civil timestamps with their explicit UTC offset. Invalid timestamp/offset metadata remains unknown. `weatherState.js` owns condition categories and freshness. A valid zero is retained, absent optional measurements are null, and missing daily or lunar data does not discard valid current weather. Current schemas, model coordinates, HTTP/JSON results and cancellation are validated. Low, mid and high cloud cover are independent percentages. [Weather source](../src/js/weatherService.js) · [Clock contract](environment-context.md)

## Current cloud-source change — 6 December 2026

One acquisition starts Best Match and a small parallel `models=ecmwf_ifs` request for the four current cloud fields and current condition code, plus hourly low cloud and weather code. The optional lookup shares parent cancellation and has a three-second deadline. Accept the ECMWF current group together when the valid instant matches Best Match and the fields validate. Join hourly data by valid instant and leave unmatched ECMWF hours unknown. Other measurements, including pressure, keep their Best Match source.

If the ECMWF lookup fails or its current group is invalid, keep the complete Best Match group. The Cloud cover caption identifies the chosen model. `cloudSource` also records status, valid instant and returned ECMWF grid. The 6 December live check for Algés and Santa Rita Sul selected ECMWF and confirmed that temperature, wind and pressure stayed from Best Match. [Historical dashboard checks](archive/dashboard-checkpoints.md#dashboard-changes--6-december-2026)

## Request ownership and freshness

- The in-memory key includes beach ID and requested coordinates. Same-key in-flight requests join. Fresh data can be reused. Force bypasses fresh reuse while keeping the in-flight and retry rules.
- Each active request has a ten-second deadline. Selection changes cancel or supersede the prior request, and generation checks reject late responses even if a transport disregards cancellation. Display checks the selected identity and its own render generation before applying a result.
- Freshness uses the older of retrieval and valid time. Data becomes **stale at 15 minutes** and **expires at 60 minutes**. An error can retain a usable same-location snapshot until hard expiry. Unavailable data clears the measured labels and markers while keeping location-based astronomical geometry.
- The scheduler has one wake-up for model age, accepted refresh cadence or retry. It checks at the stale boundary, or waits 15 minutes after accepting an already old model result. Failures back off from one minute to a 30-minute cap. Hidden documents pause new acquisition, and returning to the visible page reevaluates what is due. A persisted `pagehide` pauses for browser history restore. Full shutdown cancels owned work.
- Weather refresh, marine and air-quality checks are distinct from formatting and solar redraws. Live Sky consumes the published location, clock and accepted snapshot. It clears cloud and precipitation effects when matching weather becomes unavailable. [Request owner](../src/js/weatherRequests.js) · [Scheduler](../src/js/weatherScheduler.js)

## Display and verification

The refresh report distinguishes a successful check, an unchanged model timestamp, retained values and unavailable data. Conditions clears old measurements after a location change or expiry, retaining only currently valid readings. Formatters handle language, units, text scale, translated conditions and unavailable states without fetching again. The temperature graphic converts both endpoint labels with the displayed unit, keeping their position relative to the temperature unchanged.

The Live Sky scrubber reads hourly temperature and UV from the accepted forecast by Lisbon civil hour. Normalization indexes daily temperature limits and UV peaks by date so a preview past midnight uses the selected day’s scale. Missing forecast fields display as unavailable. Returning to **Now** restores the current readings using the existing weather snapshot. [Live Sky controls](Praias_de_Portugal_Astronomical_Sky_View.md#live-sky-weather-renderer)

Run `python3 tests/sky-preview-check.py --service-only` for normalization, `--requests-only` for deterministic service and ownership checks, and `--dashboard-only` for the integrated Dashboard fixture. These cover provider time and offset validation, the ECMWF timestamp join, races, deadlines, freshness, and the mobile-sized layouts used by the desktop runner. [Lab commands](../labs/README.md)
