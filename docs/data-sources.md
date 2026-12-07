# Data Sources

The app loads the generated mainland catalogue for beach browsing and representative coordinates. The reviewed registry supplies permanent IDs and links to point sources. APA site and sampling data inform the review, and OpenStreetMap shoreline polygons support corroboration. Legacy beach and area files serve the sky labs, with the original beach list also used to verify saved-ID migration. [Current catalogue and sources](Mainland_Catalogue_Expansion_and_Attributes.md) · [National source inventory](PraiasPortugal_National_Beach_Catalogue_Attribute_Audit_and_Architecture.md)

## Proposed harmonic tide source — not integrated

The [production plan](Tide_Production_Implementation_Plan.md) recommends qualified TICON-derived harmonic event predictions in generated same-origin files. [Pilot results](Tidal_Harmonic_Pilot_Results.md) document measured agreement with IH, not observed-water accuracy. Heights, beach transfers and additional references require separate qualification. Production still uses its existing sources; no new endpoint/workflow is implemented.

This document identifies the authoritative source for every dataset used by **Praias de Portugal**.

The project distinguishes between four categories of data:

- **Official** — Published and maintained by an authoritative organization.

- **Curated** — Created and maintained by Praias de Portugal.

- **Derived** — Computed from other datasets.

- **Live** — Retrieved from external services and updated regularly.

The goal is to ensure that every piece of information presented by the application has a clearly identified source and ownership.

---

## Official Data

Official datasets are maintained by external organizations. Praias de Portugal consumes these datasets but does not alter their meaning.

| Dataset | Authority | Update Frequency | Status |
|----------|-----------|------------------|--------|
| Beaches | APA | Occasional | Planned |
| Bathing Water Quality | APA | During bathing season | Planned |
| Blue Flag Status | Blue Flag Portugal | Annual | Planned |
| Municipality | Official Administrative Divisions | Rare | Planned |
| District | Official Administrative Divisions | Rare | Planned |
| Protected Areas | ICNF | Occasional | Future |
| IPMA Alerts | IPMA | As issued | Implemented for Lisbon district |

---

## Curated Data

These datasets are unique to Praias de Portugal and represent the project's own knowledge.

| Dataset | Description | Status |
|----------|-------------|--------|
| Regions | User-facing geographic regions | Implemented |
| Areas | Continuous or geographically coherent stretches of coastline | Implemented |
| Beach-to-Area Relationships | Assignment of Beaches to Areas | Implemented |
| Beach Descriptions | Editorial content | Future |
| Photographs | Curated image collection | Future |
| Points of Interest | Places associated with Beaches | Future |

---

## Derived Data

Derived datasets are generated from existing information.

Examples include:

- Nearby beaches
- Beach ordering within an Area
- Walking distance between beaches
- Estimated travel times
- Search indexes
- Similar beaches

Derived information may be associated with either an Area or a Beach depending on the information being calculated.

---

## Live Data

Live datasets are obtained from external services.

| Dataset | Source | Refresh |
|----------|--------|---------|
| Weather | [Open-Meteo](https://open-meteo.com/en/docs) Best Match; ECMWF IFS selected for clouds and condition codes, with labelled Best Match fallback | Existing 15-minute weather refresh; ECMWF model runs every 6 hours |
| Barometric pressure | Hourly mean sea-level pressure from the Open-Meteo Best Match weather response | Same accepted weather refresh |
| Air quality | [Open-Meteo](https://open-meteo.com/en/docs/air-quality-api) / Copernicus CAMS | Checked every 30 minutes while the dashboard is visible |
| Marine Forecast | TBD | Daily |
| Tide Predictions | TBD | Daily |
| Sea Temperature | TBD | Daily |
| Wave Height | TBD | Hourly |
| Wind | TBD | Hourly |
| UV Index | TBD | Daily |
| Fog / Mist Conditions | TBD | Hourly |
| IPMA Alerts | [IPMA warnings feed](https://api.ipma.pt/open-data/forecast/warnings/warnings_www.json) | Checked every 10 minutes while the dashboard is visible |

Live environmental information such as weather, marine conditions, tides, sea temperature, wind, UV, and fog/mist conditions is generally associated with the relevant Area.

Where an external source provides more precise geographic information, the application may retain that precision internally while presenting the information at the appropriate domain level.

---

## Beach-Specific Safety Data

Some future safety information may depend on the characteristics of an individual Beach rather than the broader Area.

| Dataset | Scope | Source | Status |
|----------|-------|--------|--------|
| Rip-Current Risk / Prediction | Beach-specific | TBD | Future |

Rip-current information should only be presented at beach level when the underlying source or predictive model supports that level of geographic precision.

The application should not imply greater predictive accuracy than the underlying data supports.

---

## Data Ownership Principles

Praias de Portugal follows these principles:

1. Official information should be referenced from authoritative sources whenever practical.

2. Curated datasets represent the unique knowledge of Praias de Portugal.

3. Derived datasets should be reproducible from source data.

4. Live datasets should remain independent of the application's permanent data unless historical records are intentionally maintained.

5. Every field presented by the application should have an identifiable source.

6. Area-level environmental information should not be unnecessarily duplicated across individual Beaches.

7. Beach-specific information should remain associated with the individual Beach whenever the source supports that level of precision.

8. Predictive information should not be presented with greater geographic or temporal precision than its underlying data supports.

---

## Future Work

Future versions of this document will identify:

- Authoritative data providers
- Licensing requirements
- Attribution requirements
- Import procedures
- Validation procedures
- Data quality standards
- Update schedules
- Geographic coverage
- Historical data retention

The authoritative provider and implementation for Fog / Mist prediction remain to be determined.

The authoritative source or predictive model for Beach-specific Rip-Current Risk also remains to be determined.
