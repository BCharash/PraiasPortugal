# Mainland catalogue baseline evidence

These records describe the checkpoint at the time of each review. See the [current documentation](../README.md) for running behaviour and the [design journal](../design-journal.md#decision-index) for decisions.

## Mainland catalogue source inspection

5 December 2026 · Breakpoint 1B · For review

The published 2026 baseline contains **364 distinct mainland coastal and transitional bathing-water codes**. The official annex gives the annual scope, the APA bathing-water layer documents monitoring-point coordinates, and a separate APA beach layer lists fields for beach names, seasons, facilities, and restrictions. The sample below establishes why the catalogue needs separate identities for beaches, bathing waters, and monitoring points.

### Count and coverage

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

### Source inventory

| Source | What it provides | Acquisition status |
|---|---|---|
| [2026 Annex I](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728) and [2025 Annex I](https://diariodarepublica.pt/dr/detalhe/portaria/205-a-2025-916582048) | Annual recognition, municipality, code, water name, separately named or supervised beaches, season, and limited-use designations. | Published HTML tables and PDF. Parse by column and retain continuation rows and raw printed codes. A blank beach designation does not remove a code from the baseline. |
| [APA bathing-water GIS layer](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Aguas_Balneares/MapServer/0) and [catalogue metadata](https://sniambgeoportal.apambiente.pt/geoportal/catalog/search/resource/details.page?uuid=%7BD054D7FB-490F-41C5-A79C-B4651F655DD5%7D) | Monitoring points, with code, name, latitude, longitude and point geometry. The service advertises EPSG:4326, a 1,000-row limit, pagination, and JSON/GeoJSON querying. Metadata lists WFS and states no use restrictions for that dataset. | Layer schema and metadata inspected. Live count and code-filtered queries did not return usable payloads in this environment. Sample point semantics independently verified in APA profiles. Confirm terms for any other layer or product independently. |
| [APA Praia GIS layer](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0) | Separate beach and bathing-water codes and names, municipality, category, dates, classification, supervision, parking, toilets, showers, first aid, beach support, accessibility, awards, and some hazard/restriction fields. | Best candidate for structured enrichment. The published schema is visible. Row coverage, vintage, code stability, coded values, relationship cardinality, and reuse conditions need a sampled response before import. Keep zero, missing, and unknown distinct until semantics are verified. |
| [APA regional tables and profiles](https://apambiente.pt/apa/arh-do-tejo-e-oeste) | Dated regional entries and links to SNIRH. Individual profiles can explain the water body, point placement, grouping and site characteristics. | Public HTML and PDF worked for sample reconciliation. Useful fallback for exceptions or historical point roles. Check the date of each profile before using a facility or restriction as current evidence. |
| [InfoÁgua detail example](https://infoagua.apambiente.pt/pt/praias/praia-detalhe/8979630478), [attribute dictionary](https://infoagua.apambiente.pt/en/beaches/beach-info), and [advanced search](https://infoagua.apambiente.pt/pt/praias/praias-pesquisa-avancada) | Public detail pages, seasonal dates, water class, latest sample and alerts, with icons for attributes. The advanced-search interface states a 100-result display limit. | Public pages inspected. A documented bulk API, stable join from its detail IDs to official codes, and bulk reuse conditions were not established. Treat the opaque detail ID as a portal locator. Validate the publisher's field semantics before interpreting missing or inactive icons. |
| [Autoridade Marítima Nacional site plan](https://www.amn.pt/DGAM/Capitanias/Lisboa/Documentos_AMN/EDITAL_27_2026_PIS_Caxias_Atl%C3%A2ntico_signed.pdf#page=2) | Official local evidence for named units in the Caxias area. | Useful for distinguishing sites within a wider designation or surveillance area. Store the units and their evidence without assuming they each have their own APA code. |

Use the ordinance as the annual list and APA’s point data as monitoring evidence. The richer Praia layer is the first source to test for bulk attributes and beach-to-water links. A complete coordinate and attribute join remains open. Authenticate or license acquisition only through the publisher's documented access where required. Keep InfoÁgua for spot checks until a supported bulk route and its terms are established.

### Sample reconciliation

Matches use the checked-in [beaches JSON](../../data/beaches.json), annual tables, and the linked source evidence. Each row describes an identity or source relationship to review before assigning new IDs.

| Current beach or group | Source comparison | Identity decision for the next checkpoint |
|---|---|---|
| Santa Rita Norte and Santa Rita Sul | `PTCP2E` and `PTCW2K` are distinct in 2024, 2025 and 2026. APA’s 2026 regional table agrees. The published Sul profile describes a grouped sampling arrangement using the Norte point. | Keep the two sections distinct. A shared monitoring site must be representable independently of beach identity and official designation. Verify the current monitoring arrangement before publishing it. [2024 annex](https://diariodarepublica.pt/dr/detalhe/portaria/152-a-2024-863401434) · [2025 annex](https://diariodarepublica.pt/dr/detalhe/portaria/205-a-2025-916582048) · [Sul profile](https://apambiente.pt/sites/default/files/_SNIAMB_A_APA/Comunicacao/Epoca_balnear/PerfisAB/ARH_TejoOeste/PerfisAguasBalneares/TORRES_VEDRAS/SantaRitaSul_PTCW2K.pdf) |
| Caxias and São Bruno | Caxias appears as `PTCQ9L` in 2025 and 2026. The APA profile pin at 38.698020° N, 9.273829° W is labelled as a monitoring point. InfoÁgua uses the same pin for directions. The 2026 maritime plan names separate units for Praia Grande de Caxias, Golfinhos and São Bruno. | Retain separate named-site candidates and verify their representative points. The existing generic Caxias record needs a clearer scope. Do not copy the Caxias code or monitoring point to every nearby site by proximity. [Caxias profile](https://apambiente.pt/sites/default/files/_SNIAMB_A_APA/Comunicacao/Epoca_balnear/PerfisAB/ARH_TejoOeste/PerfisAguasBalneares/OEIRAS/Caxias_PTCQ9L.pdf) · [InfoÁgua Caxias](https://infoagua.apambiente.pt/pt/praias/praia-detalhe/8979630478) · [2026 maritime plan](https://www.amn.pt/DGAM/Capitanias/Lisboa/Documentos_AMN/EDITAL_27_2026_PIS_Caxias_Atl%C3%A2ntico_signed.pdf#page=2) |
| Duquesa, Conceição and Rainha | Annex I lists distinct Cascais codes `PTCU7D`, `PTCP7K`, and `PTCF2Q`, respectively, in both 2025 and 2026. | Keep three identity candidates despite the short point separations. Retain the municipality qualifier when matching Rainha. [2025 annex](https://diariodarepublica.pt/dr/detalhe/portaria/205-a-2025-916582048) · [2026 annex](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728) |
| Grande do Guincho | The 2026 annex lists Guincho Norte and Sul under one bathing water. Its HTML and PDF both print `PTCV7`. The 2024 and 2025 annexes and APA’s 2026 regional table give `PTCV7Q`. | Record the raw variation and the evidence for a proposed crosswalk. Keep it flagged for confirmation. Review whether the existing Grande do Guincho pin represents the shoreline as a whole or a specific section. [2026 annex PDF](https://files.diariodarepublica.pt/1s/2026/04/08401/0000200039.pdf) · [APA regional table](https://apambiente.pt/apa/arh-do-tejo-e-oeste) |

### Review decision and outstanding acquisition

Use **364** as the published 2026 source-record baseline. Review an identity model that can represent one bathing water with several named sites, separate bathing waters sharing a monitoring point, and a versioned correction to a printed code. Those are the worked cases for **1C**, the ID policy review.

Before generating the catalogue, sample both APA GIS layers and reconcile the returned bathing-water codes against Annex I. Record extraction date, counts, duplicates, unmatched codes, data vintage, and coordinate roles. For the Praia layer, verify the category and attribute dictionaries, missing-value behaviour, join cardinalities, and reuse conditions. Carry disagreements into the review queue. These checks are independent of drafting the identity policy.

## Mainland catalogue draft inventory

5 December 2026 · Breakpoint 1E · For review

The draft accounts for every row of the 2026 mainland coastal and transitional bathing-water baseline. It also accounts for all 35 existing test beaches, including sites outside the annual list. These are review records for the catalogue build. They do not assign permanent IDs or publish new places in the app.

- [Official mainland baseline CSV](../inventory/mainland-annex-i-2026-draft.csv) contains **364 coded bathing-water records and 65 named continuation rows**, in the publication’s order.
- [Existing test beach crosswalk CSV](../inventory/current-test-beaches-2026-crosswalk.csv) contains all **35** test records with candidate official ties, original point coordinates, and unresolved identity, access, and tide status.

### What the official draft covers

| APA administration | Coded waters | Continuation rows |
|---|---:|---:|
| Norte | 83 | 45 |
| Centro | 42 | 6 |
| Tejo e Oeste | 96 | 6 |
| Alentejo | 36 | 2 |
| Algarve | 107 | 6 |
| **Total** | **364** | **65** |

The provisional inventory spans **51 municipalities**. The official CSV preserves each printed code, bathing-water name, named bathing beach, season dates, and limited-use designation where supplied. It has no UUID or proposed publication flag. Fourteen coded records have no named bathing beach in that column of the annex and still remain in the baseline. [2026 Annex I](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728)

`annex_i_row` is the numbered body row within this extraction, starting with the first Caminha row. For each continuation, `candidate_parent_row` and `candidate_parent_code` point to the preceding coded row in the same municipality and administration. These ties preserve table context and need review before allocating any physical section IDs. The 65 continuations refer to 41 candidate parent codes. A coded row, a continuation, and a discoverable physical beach are different units of counting.

The CSV retains the published `PTCV7` for Guincho. The candidate correction `PTCV7Q` remains in the review record alongside the sources that support it. Physical relationship and printed-code review are separate decisions. [APA Tejo e Oeste regional table](https://apambiente.pt/apa/arh-do-tejo-e-oeste) · [1B source inspection](#mainland-catalogue-source-inspection)

### Reconciliation of the test catalogue

| Test browse area | Name and municipality match candidates | Scope or code review | No direct Annex I match |
|---|---:|---:|---:|
| Santa Rita | 2 | 0 | 0 |
| Porto Novo | 1 | 0 | 0 |
| Santa Cruz | 3 | 0 | 0 |
| Oeiras | 3 | 1 | 8 |
| Cascais | 12 | 1 | 4 |
| **Total** | **21** | **2** | **12** |

The 21 match candidates agree with an Annex I entry by name or documented naming variation and municipality. The remaining two candidates with a source tie are Caxias, where the destination scope needs review, and Grande do Guincho, where the code and section scope need review. The rows without a direct match remain in the crosswalk. An absence from the 2026 list does not resolve a beach’s physical identity, historical status, or relationship to a named section. [Existing test catalogue](../../data/beaches.json) · [2026 Annex I](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728)

### Unresolved cases and evidence to collect

| Work item | Finding | Evidence needed |
|---|---|---|
| **Caxias, São Bruno, and Golfinhos** | The maritime plan identifies three distinct local units. The generic Caxias test point remains ambiguous and near the São Bruno test point. Golfinhos is a named section candidate outside the 35 test records. | Verify site boundaries and representative points. Confirm the scope of `PTCQ9L` and decide whether generic Caxias should appear as a group, an alias, or a specific destination. [2026 maritime plan](https://www.amn.pt/DGAM/Capitanias/Lisboa/Documentos_AMN/EDITAL_27_2026_PIS_Caxias_Atl%C3%A2ntico_signed.pdf#page=2) |
| **Guincho Norte and Sul** | One official entry lists two sections. The existing test record uses the wider Grande do Guincho name. | Verify the physical sections and evidence for the representative point of each destination. Confirm the printed-code crosswalk before publishing an official link. [APA regional table](https://apambiente.pt/apa/arh-do-tejo-e-oeste) |
| **Oeiras sites outside direct matches** | Algés, Dafundo, Cruz Quebrada, São Bruno, Giribita, Praia Velha, Fontainhas, and Laje have no direct coded match in the municipality. Local evidence distinguishes Praia Velha from the larger beach at Paço de Arcos. | Verify distinct site identity, aliases, and representative points. Keep Fontainhas qualified by municipality to avoid confusion with Galé-Fontainhas. [Turismo de Portugal](https://www.visitportugal.com/pt-pt/subtipo-praias/praia-mar%C3%ADtima?page=15) · [Oeiras coastal study](https://oeirasinterativa.oeiras.pt/dadosabertos/dataset/b218cba7-ef5e-4bfb-beb0-36800eaf7752/resource/1daff332-fe1c-4160-8c6b-a76b2d1ec8cd/download/201909_cadernosectorial_pmaaco_setor_orlaribeirinha.pdf#page=17) |
| **Cascais sites outside direct matches** | Bafureira, Ribeira de Cascais, Santa Marta, and Abano have municipal identity evidence. Bafureira’s municipal map point matches its test coordinates. The municipality has reported restrictions affecting Bafureira and Abano. | Verify current access and restrictions with the applicable notices before using them in filters. Confirm representative points for the other three. Preserve local names such as Pescadores when source evidence supports the alias. [Municipal coastal inventory](https://www.cascais.pt/sites/default/files/anexos/gerais/new/2019_ambiente_matriz_da_agua_relatorio.pdf#page=54) · [Bafureira profile](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-bafureira) · [Municipal use notice](https://www.cascais.pt/noticia/alteracoes-da-linha-de-costa-suspendem-uso-balnear-na-bafureira-e-abano) |
| **Shoreline points** | The official CSV contains annual source records. Of the 35 legacy points, 34 still need role verification and the other matches a municipal map pin. | Join GIS records by reviewed source keys and distinguish water-quality sampling points from representative beach points. Review any exception with local maps, profiles, or shoreline evidence. |
| **Access points and water bodies** | No verified vehicle access point or approved harmonic assignment is recorded in this draft. The 364-code total combines coastal and transitional records. | Verify entrances independently of shoreline pins. Obtain the source category breakdown and assess actual water bodies and connected coastal segments before tide qualification. |

### Review breakpoint

The inventory satisfies the published-list reconciliation at draft level. **All 429 source rows and all 35 current test records are accounted for.** Representative geography, feature coverage, and the full mainland unofficial-beach inventory remain open. The APA GIS schemas are documented, but available query attempts have not yielded the payload needed for a comprehensive coordinate or attribute join. The draft keeps those gaps visible without substituting values from the test JSON or sampling locations.

For **2A**, start with a small pilot that includes a straightforward source match, Santa Rita’s two sections and shared sampling evidence, Caxias’s open scope, Guincho’s code discrepancy, and a named site outside the baseline. Test the registry and verification workflow on those cases before generating a publishable mainland catalogue. [Identity policy](../Mainland_Beach_Identity_Policy.md) · [Data contract](../Mainland_Beach_Catalogue_Data_Contract.md)

## Mainland catalogue baseline reconciliation

5 December 2026 · Breakpoint 2B · For review

The 2026 mainland baseline now joins all **364** Annex I bathing-water codes to a valid APA water-quality sampling point and to at least one APA beach GIS record. The join uses a documented Guincho code crosswalk. The national snapshots contained **671** bathing-water records and **761** beach records, matching their respective service count queries. [Annex I](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728) · [APA bathing-water layer](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Aguas_Balneares/MapServer/0) · [APA beach layer](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0)

| Generated review output | What it contains |
|---|---|
| [Bathing-water reconciliation](../inventory/mainland-water-reconciliation.csv) | One row per Annex I code, raw and reconciled codes, sampling coordinates, linked APA beach-site identifiers, point counts, and map-point review status. |
| [Named section reconciliation](../inventory/mainland-section-reconciliation.csv) | All 65 named continuations, parent row, candidate APA beach record where a unique normalized name agrees, and exceptions for review. |
| [Baseline report](../inventory/mainland-baseline-report.json) | Snapshot date, input fingerprints, coverage totals, category values, and raw attribute counts. |
| [Manual evidence](../../labs/catalogue/mainland-review.json) | The Guincho code crosswalk and the five separately sourced map points reviewed in this checkpoint, including one unresolved group pin. |

### What the linked records mean

- **454 APA beach records** link to the 364 mainland bathing waters. Fifty-seven waters link to more than one APA beach record. There were no duplicate APA site IDs or sampling codes in the snapshots and no municipality disagreements after normalizing names. The site IDs remain source identifiers. The joins do not establish which records should become separate selectable places.
- **171 beach points coincide with their linked sampling point** within 0.000001° on both axes. All 454 are finite points in WGS84. A different coordinate alone also leaves its intended role open. Keep sampling points and APA site points as source evidence until a representative destination pin is verified.
- **60 of 65 named continuation rows** have one exact normalized-name candidate within the linked water and municipality. Five remain in identity review. Mar e Sol and Praia Azul have municipality suffixes in the APA names, while N.ª S.ª da Guia differs in abbreviation. Apúlia and Moreiró require a scope decision because the APA records distinguish named parts or use a compound name.
- The raw category values were **1 for 337 bathing waters** and **3 for 27**. The layer schema did not publish a coded domain for the category or the five sampled facility fields. Preserve the numeric values in the audit until their meanings and applicability are confirmed. The 454 linked site records all had a 2026 season start. A field value can describe dated or limited-scope conditions and needs appropriate evidence before it drives a public filter.

### Cases that changed with the GIS evidence

**Guincho.** Both APA layers use `PTCV7Q` and the beach layer exposes separate Norte and Sul records. The review CSV preserves the ordinance’s printed `PTCV7` and links it to `PTCV7Q` with APA provenance. The existing generic Guincho pin agrees with the municipal map, which describes Praia Grande do Guincho. It remains a group point while the two section destinations are reviewed. [APA regional table](https://apambiente.pt/apa/arh-do-tejo-e-oeste) · [Cascais municipal map](https://ambiente.cascais.pt/pt/espacos/praias/praia-do-guincho)

**Santa Rita Norte and Sul.** The downloaded sampling layer has separate coordinate records for the two official codes. The older Sul profile documents an arrangement using the Norte sampling point. Retain the profile as historical evidence and verify the current actual sampling arrangement before presenting it. Neither published sampling coordinate supplies the beach’s vehicle entrance. [APA sampling layer](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Aguas_Balneares/MapServer/0) · [Santa Rita Sul profile](https://apambiente.pt/sites/default/files/_SNIAMB_A_APA/Comunicacao/Epoca_balnear/PerfisAB/ARH_TejoOeste/PerfisAguasBalneares/TORRES_VEDRAS/SantaRitaSul_PTCW2K.pdf)

**Caxias.** The APA beach record points to the same location as the sampling record. The maritime plan still supports three named local units. The generic test record and representative point need a scope decision before selecting or routing to a specific unit. [2026 Caxias maritime plan](https://www.amn.pt/DGAM/Capitanias/Lisboa/Documentos_AMN/EDITAL_27_2026_PIS_Caxias_Atl%C3%A2ntico_signed.pdf#page=2)

**Map point review.** Independent beach pages provide representative map points for Duquesa, Conceição, Baleal Norte, and Bafureira. Three link to coded waters in Annex I. Bafureira remains a separately documented site outside the current baseline. These reviews support map display and direct distance only. They leave driving access and harmonic tide eligibility open. [Duquesa](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-duquesa) · [Conceição](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-conceicao) · [Baleal Norte](https://bandeiraazul.abaae.pt/local-galardoado/baleal-norte/) · [Bafureira](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-bafureira)

### Breakpoint and remaining work

Review the draft baseline and its exception queues before expanding the permanent registry. The 454 source records are a candidate discovery inventory. Verified destination points, complete unofficial-beach coverage, final browse geography, confirmed route entrances, tide assignments, and applicable bulk reuse conditions for the Praia layer still need work before live integration.

**2C** is the maintenance checkpoint. Define how a refreshed source snapshot produces a change report for codes, names, geography, positions, designated sections, and review flags. Replay reviewed decisions without changing permanent IDs. Keep this baseline as the first comparison snapshot. [Mainland delivery plan](../Mainland_Beach_Discovery_and_Tide_Plan.md#2-generate-and-maintain-the-catalogue) · [Regeneration instructions](../../labs/catalogue/README.md#mainland-baseline-reconciliation)
