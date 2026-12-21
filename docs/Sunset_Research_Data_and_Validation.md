# Sunset research data, domain and validation

## Measured ICON publication

The handoff preserves the published Open-Meteo ICON Global bundle from 2026-12-21 12:00 UTC. Availability metadata reports 17:37:26 UTC. Receipt was 20:07:41.211 UTC and the publisher recorded the atomic publication preparation at 20:07:41.222 UTC. The separate provider forecast issuance timestamp is unknown. The cache expires at 2026-12-22 04:07:41.211 UTC. The forecast itself covers 0–47 hours of lead, 2026-12-21 12:00 through 2026-12-23 11:00 UTC, at hourly intervals. Availability and publication are distinct from initialization. The 2 h 30 min gap between provider availability and manual retrieval is not a forecast feed latency measurement.

The acquisition ledger records one HTTP forecast attempt, 190,712 upstream bytes, 1.0 seconds of retrieval/normalization, and 52.5 estimated provider-weighted calls. Published minified JSON is 532,014 bytes and a reproducible gzip level-six encoding is 67,511 bytes. This gzip figure is a local encoding measurement. The nominal four successful attempts maximum is 210 estimated weighted calls per UTC day. The audit includes all returned geographic coordinates, requested coordinates, source elevation, pressure-level heights per location, null counts and byte checksums. The recorded snapshot has no missing values in the 21 arrays; below-model-terrain pressure levels can still be excluded by the wind sampler. [Open-Meteo model availability](https://open-meteo.com/en/docs/model-updates) · [Open-Meteo weighted accounting](https://open-meteo.com/en/pricing)

| Acquired family | Unit | Fields |
|---|---|---:|
| Low, middle and high layer cloud cover | % | 3 |
| Pressure-level wind speed | m/s | 6 |
| Pressure-level wind direction | meteorological degrees from north | 6 |
| Pressure-level geopotential height | m as reported | 6 |

| Pressure hPa | Observed bundle height range, m |
|---:|---:|
| 1000 | 119–284 |
| 925 | 769–938 |
| 850 | 1465–1643 |
| 700 | 3007–3246 |
| 500 | 5599–5898 |
| 300 | 9174.19–9622.58 |

Horizontal model winds and geopotential heights are pressure-level model fields. Open-Meteo returns velocity as derived speed and direction and may spatially and temporally postprocess the native grid. Layer cloud fractions are model products and may aggregate native levels. The bundle is a 5×5 reusable sample pattern around 35.8–42.6° N and 14–6° W. Nominal row spacing is 189 km; column spacing is about 164–180 km at these latitudes. Cloud support is limited to 12 km per point; wind column support is 140 km with vertical and temporal bracketing required. Returned coordinates differ from requested ones. This geometry distinguishes some inland and oceanic conditions but cannot continuously cover the actual sunrise/set bearing or resolve local offshore banks. The supported mainland beach bounds are 36.8–42.2° N and 14.2–7.0° W. Madeira and the Azores remain disabled for regional data. Illustrative extension costs remain 126 and 210 weighted calls per day respectively.

## Candidate additional inputs

Estimates are incremental per 25-point run added to the existing 21-variable request. One additional field costs about 2.5 weighted units per run, or 10/day at four runs. Listed API availability does not guarantee values for the same ICON cycle, level, marine grid, or API product. Check candidate fields with a separately approved bounded probe before acquisition changes. [Forecast field catalogue](https://github.com/open-meteo/open-meteo/blob/main/openapi/forecast.yml) · [Official forecast documentation](https://open-meteo.com/en/docs)

| Candidate | Availability and physical meaning | Estimated increment per run |
|---|---|---:|
| Pressure-level cloud cover | Listed for six candidate levels. Model cloud fraction on pressure surfaces. Neither cloud thickness nor optical depth follows directly. | 15 |
| Pressure-level RH and temperature | Listed. Temperature is a physical model state; RH may be derived from moisture and temperature. Six of each. | 30 |
| Cloud base and top | Forecast schema lists convective base/top. Those do not describe all stratiform layers. Satellite top or ceilometer base are separate products. | 5 for two fields, if supported |
| Liquid water and ice content | Native hydrometeor fields or column integrals need separate DWD product verification and decoding. Forecast API access for this run is unverified. | Unknown |
| Cloud optical thickness | Separate satellite retrieval or microphysical diagnostic. Cloud fraction alone cannot derive it. | Unknown |
| Visibility | Forecast service lists metres. Existing Praias local weather already acquires it. Regional modeled visibility is a scalar diagnostic. | 2.5 |
| DNI | Forecast API lists hourly and instant forms in W/m². Radiative model output, with averaging conventions to verify before comparison. | 2.5 per chosen form |
| Direct and diffuse solar radiation | Listed, hourly and instant forms. Direct horizontal differs from DNI. Radiation is modeled, not a sensor measurement. | 5 for two chosen fields |
| Boundary-layer height | Listed diagnostic height. It is not necessarily cloud base. | 2.5 |
| Aerosol optical depth | Separate CAMS air-quality product lists AOD. Wavelength and temporal resolution must be checked. Total-column AOD is not slant-path or vertical distribution. A separate 25-location single-field request has a 25-call minimum. | About 25 on separate endpoint |

## Sunset corridors beyond the current tile

Start from the actual sunset azimuth for the beach and date. Use geodesic rather than degree-grid displacement. At Santa Rita Sul the verified seasonal bearings are about 240° in winter and 302° in summer. The table gives proposed additional points per shared corridor before reusing existing regional points. It is a cost design, not an acquisition plan.

| Maximum range | Centreline distances, km | Max new locations | Cost with existing 21 fields, per run / four runs | Separate cloud-only request minimum, per run / four runs |
|---|---|---:|---:|---:|
| 500 km | 40, 80, 120, 160, 220, 280, 360, 440, 500 | 9 | 18.9 / 75.6 | 9 / 36 |
| 750 km | Previous distances plus 625, 750 | 11 | 23.1 / 92.4 | 11 / 44 |
| 1,000 km | Previous distances plus 875, 1,000 | 13 | 27.3 / 109.2 | 13 / 52 |

Quantize request coordinates into shared cells, preserve actual provider-returned coordinates and reuse an existing cell only when its support radius brackets the path. Compare a centreline to ±5° or ±10° flank rays to represent uncertainty and the Sun-to-cloud paths of spatially separated clouds. Two independent flanks could up to triple the gross incremental cost before deduplication. Use adjacent beaches and dates as one demand set instead of one corridor per user. Do not equate any intersample gap with a clear path. Prioritize finer sampling near the beach and visible foreground clouds, then progressively coarser offshore cells. The corridor endpoints vary seasonally and can extend northwest in summer or southwest in winter beyond the published tile.

Direct line-of-sight height scale is approximately d²/(2R) at nominal zero elevation, or 19.6, 44.1 and 78.5 km for 500, 750 and 1,000 km. These are curvature scales, not expected cloud tops. Remote illumination needs rays launched from visible clouds at their own positions and heights, with UTC solar vector, Earth-limb clipping, terrain if available, and cloud and aerosol optical depth separately. Test whether near-tangent solar rays meet high cloud or only clear air before adding remote features. A long observer-centred corridor alone cannot validate all cloud-to-Sun paths. The current algorithm applies a fixed upstream transmission proxy instead.

## Export contract and observations

The JSON export uses schemaVersion 1 and kind praias-sunset-research. All timestamps ending in Ms are UTC Unix milliseconds. Top-level fields include algorithmVersion, asOfMs, selectedDate, observer, configuration, reservedIndices, sources and events. The observer retains coordinate altitude if explicitly available; baselineHorizonMetres records the sea-level assumption. sources.regionalBundle preserves the entire published regional data and timestamps, including hourly geographic layers and the associated altitude wind profiles. sources.localWeather is the accepted normalized local response or null. No upstream data are acquired for an export.

Each event carries its civil date, sunset and twilight endpoints, Sun geometry at sunset, leads relative to model initialization and capture, capturedBeforeSunset, the research timeline, baseline result and intermediate trace. The timeline has UTC solar altitude/azimuth, visibility, model valid time, available cloud-value count and whether a wind profile was supplied. It starts at minus 90 minutes and includes the exact nautical endpoint found by bisection. The baseline trace has the disk target/column matches, geometric and attenuation terms, each cloud contribution and score terms for each used sample. The original bundle allows alternative reconstruction of unknowns and alternate time windows. Missing data are null or absent in the original product shape. Events beyond source coverage remain explicitly incomplete.

Proposed observation schema v1 uses eventId, beach ID and actual position/elevation, observation start/end UTC, and forecastExportSha256. Optional fields are diskVisible, diskObscuredAtMs, obscurationCause (cloud, terrain, other or unknown), goldenHourIllumination, cloudColourIntensity, afterglowIntensity, afterglowStartMs, afterglowEndMs, atmosphericClarity and subjectiveQuality. Use a documented 0–4 ordinal rating scale with null for unknown, separate from factual times and booleans. Optionally add photo timestamps, camera orientation and exposure settings. Retain the immutable forecast export before seeing the event and assess scores against observations joined by location and event date. An after-event reconstruction is useful for model analysis but is not prospective verification. Preserve policy and consent for photo sharing separately.

## Monitoring and satellite access

The included public workflow query returned no timer-triggered run when checked. The measured ledger is from the manual production invocation of the same capped publisher. The public schedule is enabled, with the next expected check at 23:17 UTC on 21 December 2026. A delayed or skipped workflow is possible. Verify event=schedule and job completion, correlate with the committed ledger, and compare the prior and next run/expiry. An unchanged-run skip is visible in job logs and can legitimately leave the ledger unchanged. The application preserves forecast representatives across a matched new run at the same valid instant and rejects older current data.

Register with KNMI Data Platform, sign in, and select the WMS authorization key request in the API Catalogue. Ask KNMI Data Services (opendata@knmi.nl) to confirm that the registered key authorizes **numeric WCS GetCoverage** at the MTG-CPP ADAGUC endpoint for both cloud_area_fraction and height_at_cloud_top, and to state numeric limits, caching and expected usage. The published WMS limit is 20 requests/s and 1,000/h for a registered key; it does not independently confirm the numerical WCS quota. Set the approved key only as a private backend secret. The alternative is a registered EUMETSAT User Portal account with API credentials for Data Store and, if needed, Data Tailor; verify MTG FCI cloud mask and OCA access and applicable terms. Start with one paired scan and confirm the audit budget before scheduling the 48–72-hour collection. [KNMI registration and key procedure](https://developer.dataplatform.knmi.nl/wms/) · [KNMI numerical access](https://msgcpp.knmi.nl/data-access.html) · [EUMETSAT Data Store](https://user.eumetsat.int/resources/user-guides/frequently-asked-questions-for-data-store)
