# Mainland catalogue source inspection

5 December 2026 · Breakpoint 1B · For review

The published 2026 baseline contains **364 distinct mainland coastal and transitional bathing-water codes**. The official annex gives the annual scope, the APA bathing-water layer documents monitoring-point coordinates, and a separate APA beach layer lists fields for beach names, seasons, facilities, and restrictions. The sample below establishes why the catalogue needs separate identities for beaches, bathing waters, and monitoring points.

## Count and coverage

Counted the unique values in the bathing-water code column of Annex I of Portaria n.º 204-A/2026/1. The published table contains 429 body rows. Of those, 364 carry distinct codes and 65 are continuation rows without their own code. Continuations include additional named beaches or sections under the same bathing-water entry. The count measures source records for reconciliation. The eventual number of discoverable beaches depends on how those records and verified unofficial sites map to physical beaches. [2026 ordinance, Annex I](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728)

| APA hydrographic administration | Distinct Annex I codes |
|---|---:|
| Norte | 83 |
| Centro | 42 |
| Tejo e Oeste | 96 |
| Alentejo | 36 |
| Algarve | 107 |
| **Total** | **364** |

The count also reconciles with the government's 512 national coastal and transitional waters minus 88 Açores and 60 Madeira waters. APA’s mainland total of 523 includes 159 inland waters. Neither the published annex nor this count establishes a separate coast-versus-transition breakdown. Use a verified classification field for that split. [Portuguese government totals](https://portugal.gov.pt/pt/gc25/comunicacao/comunicados/arranca-a-epoca-balnear-em-cascais-e-madeira-num-contexto-de-maior-exigencia-e-pressao-sobre-o-litoral) · [APA regional totals](https://apambiente.pt/apa/epoca-balnear-2026)

## Source inventory

| Source | What it provides | Acquisition status |
|---|---|---|
| [2026 Annex I](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728) and [2025 Annex I](https://diariodarepublica.pt/dr/detalhe/portaria/205-a-2025-916582048) | Annual recognition, municipality, code, water name, separately named or supervised beaches, season, and limited-use designations. | Published HTML tables and PDF. Parse by column and retain continuation rows and raw printed codes. A blank beach designation does not remove a code from the baseline. |
| [APA bathing-water GIS layer](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Aguas_Balneares/MapServer/0) and [catalogue metadata](https://sniambgeoportal.apambiente.pt/geoportal/catalog/search/resource/details.page?uuid=%7BD054D7FB-490F-41C5-A79C-B4651F655DD5%7D) | Monitoring points, with code, name, latitude, longitude and point geometry. The service advertises EPSG:4326, a 1,000-row limit, pagination, and JSON/GeoJSON querying. Metadata lists WFS and states no use restrictions for that dataset. | Layer schema and metadata inspected. Live count and code-filtered queries did not return usable payloads in this environment. Sample point semantics independently verified in APA profiles. Confirm terms for any other layer or product independently. |
| [APA Praia GIS layer](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0) | Separate beach and bathing-water codes and names, municipality, category, dates, classification, supervision, parking, toilets, showers, first aid, beach support, accessibility, awards, and some hazard/restriction fields. | Best candidate for structured enrichment. The published schema is visible. Row coverage, vintage, code stability, coded values, relationship cardinality, and reuse conditions need a sampled response before import. Keep zero, missing, and unknown distinct until semantics are verified. |
| [APA regional tables and profiles](https://apambiente.pt/apa/arh-do-tejo-e-oeste) | Dated regional entries and links to SNIRH. Individual profiles can explain the water body, point placement, grouping and site characteristics. | Public HTML and PDF worked for sample reconciliation. Useful fallback for exceptions or historical point roles. Check the date of each profile before using a facility or restriction as current evidence. |
| [InfoÁgua detail example](https://infoagua.apambiente.pt/pt/praias/praia-detalhe/8979630478), [attribute dictionary](https://infoagua.apambiente.pt/en/beaches/beach-info), and [advanced search](https://infoagua.apambiente.pt/pt/praias/praias-pesquisa-avancada) | Public detail pages, seasonal dates, water class, latest sample and alerts, with icons for attributes. The advanced-search interface states a 100-result display limit. | Public pages inspected. A documented bulk API, stable join from its detail IDs to official codes, and bulk reuse conditions were not established. Treat the opaque detail ID as a portal locator. Validate the publisher's field semantics before interpreting missing or inactive icons. |
| [Autoridade Marítima Nacional site plan](https://www.amn.pt/DGAM/Capitanias/Lisboa/Documentos_AMN/EDITAL_27_2026_PIS_Caxias_Atl%C3%A2ntico_signed.pdf#page=2) | Official local evidence for named units in the Caxias area. | Useful for distinguishing sites within a wider designation or surveillance area. Store the units and their evidence without assuming they each have their own APA code. |

Use the ordinance as the annual list and APA’s point data as monitoring evidence. The richer Praia layer is the first source to test for bulk attributes and beach-to-water links. A complete coordinate and attribute join remains open. Authenticate or license acquisition only through the publisher's documented access where required. Keep InfoÁgua for spot checks until a supported bulk route and its terms are established.

## Sample reconciliation

Matches use the checked-in [beaches JSON](../data/beaches.json), annual tables, and the linked source evidence. Each row describes an identity or source relationship to review before assigning new IDs.

| Current beach or group | Source comparison | Identity decision for the next checkpoint |
|---|---|---|
| Santa Rita Norte and Santa Rita Sul | `PTCP2E` and `PTCW2K` are distinct in 2024, 2025 and 2026. APA’s 2026 regional table agrees. The published Sul profile describes a grouped sampling arrangement using the Norte point. | Keep the two sections distinct. A shared monitoring site must be representable independently of beach identity and official designation. Verify the current monitoring arrangement before publishing it. [2024 annex](https://diariodarepublica.pt/dr/detalhe/portaria/152-a-2024-863401434) · [2025 annex](https://diariodarepublica.pt/dr/detalhe/portaria/205-a-2025-916582048) · [Sul profile](https://apambiente.pt/sites/default/files/_SNIAMB_A_APA/Comunicacao/Epoca_balnear/PerfisAB/ARH_TejoOeste/PerfisAguasBalneares/TORRES_VEDRAS/SantaRitaSul_PTCW2K.pdf) |
| Caxias and São Bruno | Caxias appears as `PTCQ9L` in 2025 and 2026. The APA profile pin at 38.698020° N, 9.273829° W is labelled as a monitoring point. InfoÁgua uses the same pin for directions. The 2026 maritime plan names separate units for Praia Grande de Caxias, Golfinhos and São Bruno. | Retain separate named-site candidates and verify their representative points. The existing generic Caxias record needs a clearer scope. Do not copy the Caxias code or monitoring point to every nearby site by proximity. [Caxias profile](https://apambiente.pt/sites/default/files/_SNIAMB_A_APA/Comunicacao/Epoca_balnear/PerfisAB/ARH_TejoOeste/PerfisAguasBalneares/OEIRAS/Caxias_PTCQ9L.pdf) · [InfoÁgua Caxias](https://infoagua.apambiente.pt/pt/praias/praia-detalhe/8979630478) · [2026 maritime plan](https://www.amn.pt/DGAM/Capitanias/Lisboa/Documentos_AMN/EDITAL_27_2026_PIS_Caxias_Atl%C3%A2ntico_signed.pdf#page=2) |
| Duquesa, Conceição and Rainha | Annex I lists distinct Cascais codes `PTCU7D`, `PTCP7K`, and `PTCF2Q`, respectively, in both 2025 and 2026. | Keep three identity candidates despite the short point separations. Retain the municipality qualifier when matching Rainha. [2025 annex](https://diariodarepublica.pt/dr/detalhe/portaria/205-a-2025-916582048) · [2026 annex](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728) |
| Grande do Guincho | The 2026 annex lists Guincho Norte and Sul under one bathing water. Its HTML and PDF both print `PTCV7`. The 2024 and 2025 annexes and APA’s 2026 regional table give `PTCV7Q`. | Record the raw variation and the evidence for a proposed crosswalk. Keep it flagged for confirmation. Review whether the existing Grande do Guincho pin represents the shoreline as a whole or a specific section. [2026 annex PDF](https://files.diariodarepublica.pt/1s/2026/04/08401/0000200039.pdf) · [APA regional table](https://apambiente.pt/apa/arh-do-tejo-e-oeste) |

## Review decision and outstanding acquisition

Use **364** as the published 2026 source-record baseline. Review an identity model that can represent one bathing water with several named sites, separate bathing waters sharing a monitoring point, and a versioned correction to a printed code. Those are the worked cases for **1C**, the ID policy review.

Before generating the catalogue, sample both APA GIS layers and reconcile the returned bathing-water codes against Annex I. Record extraction date, counts, duplicates, unmatched codes, data vintage, and coordinate roles. For the Praia layer, verify the category and attribute dictionaries, missing-value behaviour, join cardinalities, and reuse conditions. Carry disagreements into the review queue. These checks are independent of drafting the identity policy.
