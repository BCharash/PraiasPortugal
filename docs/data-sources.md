# Data sources and provenance

The app tracks source identity, coordinate role, valid time and retrieval time where those affect interpretation. Source measurements, forecasts, astronomical calculations and visual approximations have different meanings. [Architecture](architecture.md) · [Design journal](design-journal.md#decision-index)

## Current app and bundled data

| Data | Source and role |
|---|---|
| Mainland beach directory | Generated from the reviewed registry. Annual APA bathing-water designations, APA sampling points and beach GIS, municipal plans and shoreline geometry support identity and pin review. The representative beach coordinate is used for browsing and environmental queries. [Catalogue handoff](Mainland_Catalogue_Expansion_and_Attributes.md) |
| National preview directory | Generated from the four v0.98 production catalogues and joined sidecars. Carries stable UUIDs, representative point provenance, resolved states and offshore reference eligibility. Eleven provisional sections have expected consolidated hydrology gaps. Two separately reviewed Carcavelos forecast assignments keep those gaps intact. [Integration plan](Praias_v098_Implementation_Plan.md#baseline-inspection) |
| Weather and current clouds | Open-Meteo Best Match with the time-aligned ECMWF cloud and code group when accepted. Requested and provider-grid coordinates remain distinct. [Weather contract](weather-service-contract.md) |
| Marine and tide | Open-Meteo Marine supplies offshore waves, modelled sea surface temperature, currents and hourly sea level. The default mainland tide estimate uses the hourly series and an approximate Hydrographic Zero offset. The national preview requests offshore reference data at 540 sites, including model sea level relative to global mean sea level. Station information and verified local predictions need separate qualification. [Tide plan](Tide_Production_Implementation_Plan.md) |
| Air quality | Open-Meteo air-quality data using Copernicus CAMS, including European AQI and supported pollutant readings. [Service](../src/js/airQualityService.js) |
| Warnings | The default path covers Lisboa. National preview coverage uses reviewed district and island warning IDs and separate Madeira coastal areas. Ambiguous assignments remain visibly unmapped. [Warning implementation](../src/js/alerts.js) |
| Lightning | Luso Meteo delivers IPMA-derived detections for the normal dashboard. The development collector has a separate local snapshot format. [Lightning plan](Lightning_Integration_Plan.md) |
| Celestial bodies | Locally bundled Astronomy Engine plus the existing solar/lunar models. Site and selected instant come from Sky View. [Sky View](Praias_de_Portugal_Astronomical_Sky_View.md) |
| Stars and constellation figures | HYG v4.1 and Stellarium Modern, with pinned versions, generators and CC BY-SA attribution. [Astronomy data](../data/astronomy/README.md) |
| Telescope visuals | Solar System Scope maps and Saturn ring texture under CC BY 4.0. [Texture credits](../assets/astronomy/planets/README.md) |

## Research and extensions

- Keep conflicting or missing facility/accessibility evidence explicit and retain scope, provenance, validity and review status per fact. Annual bathing-water designations and individual water-quality samples remain linked datasets. [Data contract](Mainland_Beach_Catalogue_Data_Contract.md) · [National source audit](PraiasPortugal_National_Beach_Catalogue_Attribute_Audit_and_Architecture.md)
- Tide comparison uses isolated IH reference evidence and TICON harmonic research. Port measurements and pilot timing agreement need separate qualification before transfer to beaches or use as absolute height. [Tidal evidence](archive/tide-research.md)
- Radar nowcasting remains diagnostic. Its latest replay compares persistence and motion using observed timestamps and explicit undetect/no-data handling. [Radar handoff](Praias_de_Portugal_Radar_Nowcasting_Handoff_v1_5.md)
- The IPMA coastal station study evaluated point observations and co-location constraints. [Coastal stations evaluation](archive/coastal-stations-evaluation.md)
