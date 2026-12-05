# Lunitidal interval — Stage 1 source assessment

## Current direction — supersedes initial source-first recommendation

The [harmonic pilot](Tidal_Harmonic_Pilot_Results.md) is complete and its measured timing differences are acceptable to the user. The [production plan](Tide_Production_Implementation_Plan.md) now leads: complete intended catalogue coverage, qualify automatic reference assignments, deliver harmonic event times, then validate the event-specific interval. Earlier mean-first and unresolved-access passages below describe the initial research checkpoint.

5 December 2026. Research and documentation only. Companion to [the staged plan](Lunitidal_Interval_Plan.md). No application files changed and no interval approved for display.

**Latest follow-up:** [Tide prediction accuracy checkpoint](Tide_Prediction_Accuracy.md) records working official website endpoints, the cross-origin header limitation, visual checking against the PDF, and measured differences from the app's actual calculation. This supersedes earlier uncertainty about obtaining short-term official event data.

## Finding and recommended direction

Keep Instituto Hidrográfico (IH) as the preferred reference and Cascais as the pilot candidate. First inspect its published tidal elements for a defined mean establishment/local high-water interval. Do not copy a port-establishment value and label it mean lunitidal interval. If no suitable published value is available, a validated harmonic/prediction-derived calculation remains the next method to investigate.

The source landscape is clearer, but this assessment has not obtained a production-ready numerical value or verified redistribution rights for IH prediction tables. No accuracy figure is established for a beach-specific interval.

## Source comparison

| Source | Verified finding | Fit for this feature | Remaining limitation |
| --- | --- | --- | --- |
| IH annual tide publication | Official description includes high/low-water predictions, principal-port harmonic constants, tidal elements and secondary-port corrections. | Preferred published-value and prediction reference. | Actual relevant pages, phase/time conventions, interval definition and reuse rights still need direct inspection. |
| IH tide-gauge OGC API | Current official FAQ documents observation access without a key, including an automatically quality-controlled product. | Potential observed-event validation; not a prediction source. | Short rolling coverage, station availability and actual endpoint/browser operation need checking. |
| FCUL prediction site | Research-based port predictions, tide statistics and a table headed Estabelecimento do Porto. | Secondary scientific comparison and definition check. | Port establishment is not automatically mean interval; public app reuse is not established by its terms. |
| Existing Open-Meteo hourly sea levels | Existing application input. | Keep current behavior while researching. | Not a verified high-precision source for this interval; do not generate a new authoritative constant from it. |

## Scientific distinction established

An IH-hosted 2022 technical proceedings paper distinguishes mean establishment (a mean-lunar timing characteristic) from port establishment (a semidiurnal high-water delay under specified syzygy conditions). It gives separate formulae. Thus the labels are not interchangeable. Formula extraction from a search result is not sufficient to validate implementation; inspect notation in the original before calculations.

[IH technical proceedings, relevant passage around PDF page 168](https://jornadas.hidrografico.pt/recursos/files/documentos/2022/7JEH-Livro_Atas.pdf#page=168)

IH's general explanation describes local high-water lunitidal delay as variable. Its approximate regional values are educational context, not beach calibration constants. [IH: A maré](https://www.hidrografico.pt/infoteca/areas-tecnico-cientificas/oceanografia/a-mare/)

FCUL's station table provides port-establishment values, not a column explicitly identified as mean local high-water interval. These are useful evidence that a readily available timing constant must be interpreted before reuse. No values were copied into the application. [FCUL station/tide-statistics table](https://webpages.ciencias.ulisboa.pt/~cmantunes/hidrografia/hidro_tabelas.html)

## IH prediction publication: access outcome

IH describes its annual digital publication as containing principal-port high/low-water times and heights, some hourly predictions, secondary-port corrections, fundamental harmonic constants, tidal elements and Moon phases. This makes it the strongest first candidate for the pilot's provenance. [Official publication description](https://www.hidrografico.pt/paginas-genericas/dt/doc/previsao-oceanografica/?child=altura-de-mare)

The indexed 2026 Volume I PDF URL was located, but direct retrieval failed in the browsing tool. A separate local curl attempt failed DNS resolution for the shop hostname. These failures do not establish that the publication is unavailable to users or requires payment; the actual pages and publication-specific rights were not inspected.

[Located Volume I PDF](https://loja.hidrografico.pt/ln/web/wp-content/uploads/2023/11/TabelaMare_I_2026_signed.pdf)

Next direct-inspection targets: introductory definitions/time standard, principal-port harmonic constants, tidal elements, Cascais entry, secondary-port corrections, edition/epoch and copyright/reuse page. Do not use indexed fragments as numerical production inputs. IH general open-data terms are not automatically the license for this publication.

## IH observation API: documented capabilities, not live verification

The latest official FAQ identifies `https://ogcapi.hidrografico.pt` as the service base. Older indexed Swagger material still uses `api-features.hidrografico.pt`; follow the current FAQ rather than treating that older address as current.

Documented collection: `tide_obs_nrt`. It contains observations, explicitly excluding astronomical predictions. Times are UTC; heights use Portuguese Hydrographic Zero. L1 is unquality-controlled, sampled at 10/60 seconds, with an eight-day rolling window. L2 has automatic QC, five-minute samples, approximately one-day latency and a fifteen-day window. No key is required. The FAQ states CC BY-NC 4.0 with attribution, metadata/license references and identification of transformations.

Neither rolling window covers a full lunation, so neither alone supplies the planned mean. An authorized longer record or validated model is still needed. Automatic QC is not equivalent to a fully reviewed long-term gauge series.

The collection URL could not be retrieved through the browsing tool in this review. No station list, usable Cascais data, live response, actual retention, HTTP headers or browser CORS behavior was verified.

[Current IH observation API documentation and license statement](https://faq.hidrografico.pt/books/hidrografico/page/ogc-api-edr-rede-de-estacoes-maregraficas-ativas-observacoes)

## Reuse constraints

IH's general infrastructure terms defer to each dataset's specific metadata/license. A generic API license label does not override collection-specific terms. Record the selected collection's actual metadata before use. [IH general terms](https://faq.hidrografico.pt/books/hidrografico/page/termos-de-utilizacao-da-hidrografico)

FCUL permits scientific/informational uses, requires source/authorship references for publication, and prohibits improper use including unauthorized commercialization/publicizing. This does not establish blanket permission to redistribute predictions in the app. No provider was contacted and no data was republished. [FCUL terms](https://webpages.ciencias.ulisboa.pt/~cmantunes/hidrografia/TERMOS.html)

These are source-selection findings rather than a legal determination. No private credentials, paid access, backend or provider contact is required merely to continue the read-only investigation.

## Next step and boundary

1. Retry direct access to the official publication through its current shop/publication link and inspect the targeted pages. Record the exact definition, time/meridian reference, epoch and provenance of any suitable interval.
2. If no direct mean is published, inspect the available harmonic information and whether a defensible derived interval can be computed without confusing Greenwich phase, local phase or port establishment.
3. Keep Cascais as a pilot only. Define any transfer to nearby beaches separately; Lisbon-estuary locations must not inherit it solely because they are nearby.
4. Present the verified method and source constraints before calculation code. Lunar-transit research can proceed independently, but do not validate a tide result against uninspected constants.

Stage 1 status: initial source assessment documented; production source/value selection remains open. Stage 2 calculations and panel implementation have not begun. No new approval is needed for routine read-only source verification within the requested staged investigation.

## Follow-up — publication structure and method selection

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

### Recommended method: two distinct quantities

**First candidate: a reference-port harmonic characteristic interval.** Investigate the M2-based method, verify the meaning of IH's G column and the required conversion to the local mean-lunar reference, and compare the result independently. Until demonstrated otherwise, label this internally as an M2-derived characteristic interval rather than claiming exact equivalence with a long-term average of true-Moon-to-high-water event intervals. The NTSLF documents an M2-phase formulation for its published intervals, but that does not establish that an IH G value can be inserted unchanged into the same formula.

[NTSLF method](https://ntslf.org/tides/about-tides/tide-clocks-watches?sort=2)

**Second, higher-fidelity event analysis: an average of explicitly paired events over a stated period.** Use sufficiently complete, authorized port high-water predictions (or quality-controlled observations for an observed product), with independently validated true lunar upper/lower meridian crossings. Record every pair, calculate elapsed UTC time, and report both the mean and variation. This avoids deriving individual events from only four fundamental constituents or from the current hourly sea-level extrema. It remains source/model dependent and should be labelled by period and predicted/observed origin.

NOAA defines mean high-water interval through intervals across lunar phases. That provides the target definition; it does not supply Portuguese station data. [NOAA definition](https://www.tidesandcurrents.noaa.gov/glossary.html)

For the user's accuracy objective, prefer event-based validation of any harmonic characteristic before selecting the panel label/value. Do not promise that a characteristic interval predicts each high water more accurately than a full tide table. If the two methods differ, document the difference rather than tuning a constant to hide it.

### Next concrete research tasks

1. Obtain direct readable access to the official introduction, G-phase definition, Cascais station notes and copyright page. Retain the distinction between free download and permitted reuse.
2. Verify a reproducible local-reference conversion from a primary tidal-analysis reference. Do not guess its longitude correction/sign or equate Greenwich phase with local phase.
3. Identify an authorized full-year Cascais high-water event series for comparison, with explicit time basis and neighboring-year boundary coverage. A year is the proposed validation span, not a substitute for assessing longer-term variability.
4. Independently validate a browser-suitable lunar transit method, which can proceed without embedding IH tables. Keep this investigation separate from the existing maximum-altitude display.
5. Present a worked, sourced pilot result only after the above checks; then choose the final panel wording and precision.

Status: publication structure checked through indexed primary-source text; calculation approach narrowed; no numerical interval calculated or approved. Direct phase-definition inspection and prediction reuse remain unresolved. No application source changes.

## Direct-access follow-up — conditional pilot and transit reference

Continued 5 December 2026. Direct network access succeeded after the browsing interface failures. Earlier failure statements remain a record of those attempts, not the current access status.

### Official PDF inspected directly

The 205-page official PDF was downloaded into a temporary directory and text extracted locally. Relevant introductory, harmonic, station-note and glossary pages were read directly; table layout has not yet been visually checked.

- Cascais notes (PDF page 70, printed 2–48) locate the gauge at 38°41.59′ N, 9°24.92′ W and identify the observation period used for analysis as 31 December 2004–1 January 2006.
- Section 105 specifies zone zero for the predictions. Treat these as the publication's TU times, not Lisbon summer clock times.
- The harmonic table confirms Cascais M2 phase-column value 64.2°. The inspected text does not explicitly settle the G-column meridian convention. Copyright is stated; no blanket app reuse license was established from the inspected pages.

[Official PDF](https://loja.hidrografico.pt/ln/web/wp-content/uploads/2023/11/TabelaMare_I_2026_signed.pdf)

### Phase conversion: verified relation, conditional IH application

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

### Independent lunar reference: actual response obtained

A read-only USNO request succeeded for 5 December 2026 at approximate Cascais coordinates 38.6944 N, −9.4181 E, with zone zero. API version 4.0.1 returned Moon Upper Transit at **09:36**. These test coordinates are not identical to the IH gauge; future comparisons must use exactly matching coordinates and dates.

[USNO API documentation](https://aa.usno.navy.mil/data/api)

Request used: `https://aa.usno.navy.mil/api/rstt/oneday?date=2026-12-05&coords=38.6944,-9.4181&tz=0`.

The response supplies upper transit only, rounded to minutes. It does not validate lower transit, a complete local algorithm, or sub-minute accuracy. USNO astronomical UT references must not be silently relabelled exact UTC: its glossary distinguishes UT1 and UTC. Record the time-scale distinction when forming a comparison budget. [USNO transit and time-scale definitions](https://aa.usno.navy.mil/faq/asa_glossary)

Use this as the first independent reference case, followed by matched gauge-coordinate cases across lunar phases, midnight and DST boundaries. A local upper/lower hour-angle solver can then be checked without modifying the existing altitude-maximum display. A lower transit requires its own reference/calculation, not an assumed upper transit plus half a fixed lunar day.

### Separate IH prediction dataset found

IH metadata identifies a prediction dataset distinct from observations: minute-level predictions cover the current/following year, while high/low-water events cover previous/current/following year. Its metadata states CC BY-NC 4.0 and requests provider contact for series outside the available windows. This is a promising source for the annual event comparison, but access is not yet established.

[Prediction dataset DOI and metadata](https://doi.org/10.71683/025cff21-2c00-4f61-8cf7-01dcbfa9ed6f)

The live `ogcapi.hidrografico.pt/collections?f=json` request succeeded. Its returned catalogue included tide observations, but no tide prediction collection. A guessed `/collections/tide_pred` request returned HTTP 404. The metadata XML was downloaded directly; its inspected contents did not provide a usable prediction-series URL. Do not invent a production endpoint or apply the observation API's authentication rules to this different dataset.

### Next checkpoint

There is now a defensible conditional harmonic candidate and one real independent upper-transit reference. The next step is a diagnostic only: validate lunar upper/lower transit calculations and locate/verify prediction access for matched event comparisons. Public-panel implementation remains premature until the convention, validation and source reuse are resolved. No production code, runtime dependencies or project data were changed; PDF parsing tools/data were confined to temporary directories.
