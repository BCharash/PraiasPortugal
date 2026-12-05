# Lunitidal interval — scientific basis and tide-panel plan

## Current delivery plan

The [detailed production plan](Tide_Production_Implementation_Plan.md) governs execution and supersedes mean-first delivery below. The pilot is complete and its timing differences are acceptable to the user. Catalogue review and automatic reference mapping precede production integration. Event-specific intervals follow qualified tides and astronomy; station estimates use station transit, and beach-local intervals require justified local predictions. The upper-only pairing proposal and its two-high-water implications require explicit review. No production implementation is authorized.

5 December 2026. Planning only; no application implementation authorized. The objective is the most scientifically defensible interval supported by available local data, with explicit provenance and uncertainty rather than additional display precision alone.

## Proposed result

**Harmonic workstream:** [Dataset assessment and isolated-pilot recommendation](Tidal_Harmonic_Dataset_Assessment.md) selects real TICON-4 local records for the first experiment, FES2022b as the spatial-model candidate, and IH predictions for validation. The user explicitly requires no production code changes at this stage. Beach-to-source selection will be automatic, with no station choice required from the beach user.

**Updated direction, 5 December:** the user chose improving tide-event accuracy first, then deriving an interval for the next predicted high water from its preceding appropriate lunar meridian transit. This supersedes mean-first delivery below; the mean remains optional. See [the first measured tide-accuracy checkpoint](Tide_Prediction_Accuracy.md). Initial source comparisons found material timing differences, so production source replacement precedes the interval readout.

Propose an **Interval to next predicted high water** after tide and astronomy qualification, together with reference location and source. A mean interval is optional later. Keep the compact summary readable; do not infer absolute heights from the timing pilot.

The first delivery is a source and method assessment for one suitable reference port, followed by a validated calculation prototype. Do not populate production beaches with inferred constants or derive a supposedly precise mean from the current short hourly forecast.

## Scientific definitions and choices

A lunitidal interval relates a lunar meridian transit, upper or lower, to the following high or low water at a specified place. Mean high-water interval averages the relevant intervals over lunar phases; it is not identical to an interval for a single tide. Local and Greenwich transit references must be distinguished. The proposed display uses the local reference and high water.

The mean is a location characteristic, not a universal delay or a complete tide-prediction method. Event intervals vary with the combined tidal constituents. Prefer a published, well-defined station value where available. If calculating a mean, document the averaging period, pairing convention and tidal regime; at least a full lunation is a minimum coverage consideration, not a claim that one month yields the best long-term estimate. Evaluate longer records and seasonal/nodal effects for the desired accuracy.

Some sources derive an approximate characteristic interval from the M2 constituent phase. Do not equate this automatically with the mean of event intervals. Verify the phase convention, reference meridian, epoch, units and astronomical argument before conversion; an unqualified phase/360 × period calculation can yield the wrong reference or interpretation.

Source definitions:

- [NOAA tidal glossary](https://tidesandcurrents.noaa.gov/glossary): transit references, high/low-water intervals and diurnal inequality.
- [National Tidal and Sea Level Facility: tide clocks and watches](https://livnocweb2.nerc-liv.ac.uk/ntslf/tides/about-tides/tide-clocks-watches): event versus mean interval and an M2-based formulation.
- [Australian Hydrographic Office: tidal information](https://www.hydro.gov.au/hydrography/tidal-information): lunar-cycle variation and limitations of interval-based tide estimates.

## Current application limitations

Source inspected during the preceding discussion:

- `src/js/marineService.js` requests Open-Meteo `sea_level_height_msl`.
- `src/js/tideService.js` detects extrema from hourly samples, including plateaus; there is no sub-hour extremum fitting. It applies a constant 2.08 m height offset.
- `src/js/tideFormatter.js` formats heights/events; `src/js/dashboard.js` renders the current summary and previous/next events.
- `src/js/celestialService.js` now finds upper/lower crossings of model hour angles for the separately implemented meridian readouts; the earlier maximum-altitude approach has been superseded. The low-precision lunar ephemeris is still not independently qualified for lunitidal accuracy. Numerical search precision does not establish astronomical accuracy. See [meridian readouts](Meridian_Readouts.md).

Open-Meteo documents that the sea-level variable includes tides and other effects, including inverted-barometer and broader sea-level contributions, and has limited coastal accuracy. Its peaks are therefore not necessarily pure astronomical high-water predictions. Hourly sampling further limits event-time resolution. [Marine API documentation](https://open-meteo.com/en/docs/marine-weather-api)

The existing height offset does not change peak times or lunitidal intervals. Improving it is a separate datum issue; do not broaden this change into an unreviewed tide-height rewrite. A reference-port prediction must not silently be combined with a beach model height as though they are one coherent product.

## Stage 1 — authoritative source and access assessment

Initial assessment performed 5 December 2026: see [Stage 1 findings](Lunitidal_Interval_Source_Assessment.md). No production interval selected. The main scientific distinction is establishment of the port versus mean establishment; the main remaining access task is direct inspection of IH tidal elements and their reuse terms.

Investigate Instituto Hidrográfico first, then suitable Portuguese research/port sources where needed. Establish whether published tidal elements already provide a suitable interval, or whether licensed high-water predictions, harmonic constants or gauge observations support calculating it.

IH publishes principal-port predictions and corrections for secondary ports. Inspect actual definitions/tables rather than assuming an interval is published. Sources to begin with:

- [IH tide publications](https://www.hidrografico.pt/paginas-genericas/dt/doc/previsao-oceanografica/?child=altura-de-mare)
- [IH 2026 tide-table publication](https://www.hidrografico.pt/noticias/noticias-do-antigo-site/instituto-hidrografico-publica-a-tabela-de-mares-2026/)
- [FCUL tide predictions and model background](https://webpages.ciencias.ulisboa.pt/~cmantunes/hidrografia/hidro_mares.html)

For each candidate record: access format, coverage, native event precision, time standard/DST convention, location, prediction versus observation, model/record epoch, harmonic conventions, attribution, reuse/derivative rights, cost and browser access. Public visibility alone does not establish redistribution permission. No provider contact is authorized by this plan.

Begin with Cascais as a candidate because it is relevant to much of the current catalogue; confirm suitability from the data. A successful demonstration there does not establish validity for Lisbon-estuary beaches or Santa Cruz. Do not select a reference station solely by straight-line proximity. Secondary-port timing corrections and hydrodynamic setting matter.

Deliverable: a short source comparison, the best supported value/method for the pilot, access/rights constraints, and realistic accuracy limits. If no suitable authorized data exists, report that constraint before designing a production approximation.

## Stage 2 — establish the calculation convention

Choose and document separately:

1. **Mean local high-water interval:** preferably a published station value with its definition/epoch; otherwise a reproducible computation from validated station data over an appropriate period.
2. **Event-specific predicted interval:** difference between an appropriately paired local lunar transit and the following predicted high water. It remains prediction-derived, not an observed interval.
3. **Observed interval, if pursued later:** requires quality-controlled gauge high waters. It must not be presented as interchangeable with prediction-derived values.

Define the upper/lower transit pairing before averaging. Retain the transit type and timestamps for every pair. Do not always use upper transit or blindly reduce differences modulo a fixed 12 h 25 min; those shortcuts can pair the wrong events or obscure diurnal inequality. Handle wraparound consistently, with circular treatment if the chosen convention requires it. Specify handling of missing/double peaks, incomplete edge coverage and non-semidiurnal regimes.

Use the reference station's longitude for a station interval. A calculation at beach longitude using station high waters is a transferred estimate and needs an explicit method/label. Only claim beach-specific values with justified local predictions/corrections and a consistent transit reference.

Deliverable: worked examples listing transit, high water, difference, reference location and data provenance, with an independent check of the convention.

## Stage 3 — lunar meridian transit accuracy

Evaluate a documented astronomical algorithm or ephemeris suitable for browser/offline use. Solve the appropriate lunar hour-angle crossings for upper and lower transit; explicitly define apparent/mean and topocentric/geocentric conventions and compare with the chosen reference. Account for time-scale conversion to the degree warranted by the target uncertainty.

Compute in UTC, including transits on neighboring dates. Elapsed intervals are UTC differences; local/DST conversion is for display only. Do not estimate transit from the midpoint of moonrise/moonset or reuse maximum altitude as exact meridian passage.

Reuse existing astronomy utilities only after validating their assumptions and timing against an independent ephemeris. Avoid changing the existing Moon-path or highest-altitude display as part of this feature unless separately justified.

Deliverable: pilot upper/lower transit sequence compared with an authoritative independent reference; measured discrepancies and an accuracy budget separating astronomy error, tide prediction error and spatial transfer error. Choose tolerances from evidence before implementation acceptance, rather than inventing a minute-level guarantee.

## Stage 4 — isolated calculation prototype

Use a fixture or standalone diagnostic before connecting to the Dashboard. It should show the input data, matched event pairs, rejected/ambiguous cases, computed mean where applicable, variation/spread and provenance. Keep any observed-versus-predicted comparisons separate.

Validate at least a full lunar phase cycle for event-pairing behavior, then a longer period appropriate to the mean and target confidence. Compare against published intervals where available. Repeat at a second location with different tidal timing before generalizing.

If estimating extrema from a harmonic model, refine their times with a tested numerical method and adequate resolution. Merely interpolating the existing hourly forecast cannot establish authoritative minute-level high-water timing.

Deliverable: reviewable evidence and an explicit choice of display precision. Report model error/variation separately from numerical precision and from uncertainty of a mean.

## Stage 5 — panel and data integration

Proposed expanded Tide content, using placeholders rather than invented measurements:

> Mean high-water lunitidal interval · [hours/minutes]
>
> Reference: [port] · Source: [provider/edition]
>
> Optional: Next high-water interval · [hours/minutes]

Explain on disclosure: time from local lunar meridian passage to high water; the mean varies from individual events and is not a substitute for tide tables. For a transferred value show Reference-port estimate rather than implying it was measured at the beach.

Store source location, coordinates, interval convention, origin (published/derived), averaging period/epoch, validity, precision and method version with the value. Optional event records retain the paired transit/high-water UTC instants and transit type. Keep static station metadata separate from live marine data and keep beach IDs unchanged.

Use a focused lunitidal calculation module and source adapter if retrieval is needed. Integrate formatting via `tideFormatter.js`, display via the existing Tide disclosure, and translations/preferences only where needed. Exact UI markup location must be checked before editing. Share validated astronomy utilities rather than adding a second competing Moon model without reason.

Mean values should not trigger frequent network polling. Cache versioned, permitted station data and invalidate by source/method changes. Event-specific values update with the tide data or relevant event boundary. On unsupported locations or failed validation show unavailable with a reason; never substitute an unrelated nearby station silently. Preserve offline source/epoch labels for retained values.

Deliverable: a narrow panel change after the pilot method is accepted. Keep existing tide-height behavior intact unless a separately reviewed source migration is required. If improved high-water times become available, decide explicitly how the panel distinguishes or migrates its existing model-derived events.

## Stage 6 — acceptance and geographic expansion

Scientific checks: independently verified upper/lower crossings; correct event pairing; published-value comparison; lunar-phase variation; clear prediction/observation distinction; station versus beach reference; documented uncertainties and source rights.

Behavior checks: high waters before/after midnight; previous-day transits; missing or duplicate events; incomplete source periods; switching beaches during a request; empty/unsupported source; stale/cached data; DST transitions; identical elapsed results across browser timezones. Never subtract local clock strings.

UI checks: collapsed Tide remains readable, expanded source details fit large text, English/Portuguese labels are clear, keyboard/touch works, and physical iPhone browser/PWA acceptance is separate from automated desktop checks. No extra marine polling or regression to existing tide/Moon displays.

Expand only through a documented beach-to-reference mapping with justified corrections. Mainland, Madeira and Azores coverage are separate source-validation tasks. Do not infer national coverage from one port.

## Decision checkpoint before implementation

Present the source assessment and pilot method first. Agree whether the initial feature is mean-only (recommended), whether the event-specific value adds useful context, and whether a tide-event source upgrade is necessary. A published station mean could be added independently of the current hourly tide model, provided its separate provenance is clear. Event-specific accuracy depends directly on better event times.

Recommended sequence: **source assessment → definitions and station mapping → validated transit/event prototype → panel review → small implementation → device acceptance → geographic expansion**.

No source acquisition rights, particular API, paid service, backend, accuracy guarantee or implementation approval is implied by this plan.
