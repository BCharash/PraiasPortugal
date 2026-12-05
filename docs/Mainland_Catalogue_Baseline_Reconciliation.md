# Mainland catalogue baseline reconciliation

5 December 2026 · Breakpoint 2B · For review

The 2026 mainland baseline now joins all **364** Annex I bathing-water codes to a valid APA water-quality sampling point and to at least one APA beach GIS record. The join uses a documented Guincho code crosswalk. The national snapshots contained **671** bathing-water records and **761** beach records, matching their respective service count queries. [Annex I](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728) · [APA bathing-water layer](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Aguas_Balneares/MapServer/0) · [APA beach layer](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0)

| Generated review output | What it contains |
|---|---|
| [Bathing-water reconciliation](inventory/mainland-water-reconciliation.csv) | One row per Annex I code, raw and reconciled codes, sampling coordinates, linked APA beach-site identifiers, point counts, and map-point review status. |
| [Named section reconciliation](inventory/mainland-section-reconciliation.csv) | All 65 named continuations, parent row, candidate APA beach record where a unique normalized name agrees, and exceptions for review. |
| [Baseline report](inventory/mainland-baseline-report.json) | Snapshot date, input fingerprints, coverage totals, category values, and raw attribute counts. |
| [Manual evidence](../labs/catalogue/mainland-review.json) | The Guincho code crosswalk and the five separately sourced map points reviewed in this checkpoint, including one unresolved group pin. |

## What the linked records mean

- **454 APA beach records** link to the 364 mainland bathing waters. Fifty-seven waters link to more than one APA beach record. There were no duplicate APA site IDs or sampling codes in the snapshots and no municipality disagreements after normalizing names. The site IDs remain source identifiers. The joins do not establish which records should become separate selectable places.
- **171 beach points coincide with their linked sampling point** within 0.000001° on both axes. All 454 are finite points in WGS84. A different coordinate alone also leaves its intended role open. Keep sampling points and APA site points as source evidence until a representative destination pin is verified.
- **60 of 65 named continuation rows** have one exact normalized-name candidate within the linked water and municipality. Five remain in identity review. Mar e Sol and Praia Azul have municipality suffixes in the APA names, while N.ª S.ª da Guia differs in abbreviation. Apúlia and Moreiró require a scope decision because the APA records distinguish named parts or use a compound name.
- The raw category values were **1 for 337 bathing waters** and **3 for 27**. The layer schema did not publish a coded domain for the category or the five sampled facility fields. Preserve the numeric values in the audit until their meanings and applicability are confirmed. The 454 linked site records all had a 2026 season start. A field value can describe dated or limited-scope conditions and needs appropriate evidence before it drives a public filter.

## Cases that changed with the GIS evidence

**Guincho.** Both APA layers use `PTCV7Q` and the beach layer exposes separate Norte and Sul records. The review CSV preserves the ordinance’s printed `PTCV7` and links it to `PTCV7Q` with APA provenance. The existing generic Guincho pin agrees with the municipal map, which describes Praia Grande do Guincho. It remains a group point while the two section destinations are reviewed. [APA regional table](https://apambiente.pt/apa/arh-do-tejo-e-oeste) · [Cascais municipal map](https://ambiente.cascais.pt/pt/espacos/praias/praia-do-guincho)

**Santa Rita Norte and Sul.** The downloaded sampling layer has separate coordinate records for the two official codes. The older Sul profile documents an arrangement using the Norte sampling point. Retain the profile as historical evidence and verify the current actual sampling arrangement before presenting it. Neither published sampling coordinate supplies the beach’s vehicle entrance. [APA sampling layer](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Aguas_Balneares/MapServer/0) · [Santa Rita Sul profile](https://apambiente.pt/sites/default/files/_SNIAMB_A_APA/Comunicacao/Epoca_balnear/PerfisAB/ARH_TejoOeste/PerfisAguasBalneares/TORRES_VEDRAS/SantaRitaSul_PTCW2K.pdf)

**Caxias.** The APA beach record points to the same location as the sampling record. The maritime plan still supports three named local units. The generic test record and representative point need a scope decision before selecting or routing to a specific unit. [2026 Caxias maritime plan](https://www.amn.pt/DGAM/Capitanias/Lisboa/Documentos_AMN/EDITAL_27_2026_PIS_Caxias_Atl%C3%A2ntico_signed.pdf#page=2)

**Map point review.** Independent beach pages provide representative map points for Duquesa, Conceição, Baleal Norte, and Bafureira. Three link to coded waters in Annex I. Bafureira remains a separately documented site outside the current baseline. These reviews support map display and direct distance only. They leave driving access and harmonic tide eligibility open. [Duquesa](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-duquesa) · [Conceição](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-conceicao) · [Baleal Norte](https://bandeiraazul.abaae.pt/local-galardoado/baleal-norte/) · [Bafureira](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-bafureira)

## Breakpoint and remaining work

Review the draft baseline and its exception queues before expanding the permanent registry. The 454 source records are a candidate discovery inventory. Verified destination points, complete unofficial-beach coverage, final browse geography, confirmed route entrances, tide assignments, and applicable bulk reuse conditions for the Praia layer still need work before live integration.

**2C** is the maintenance checkpoint. Define how a refreshed source snapshot produces a change report for codes, names, geography, positions, designated sections, and review flags. Replay reviewed decisions without changing permanent IDs. Keep this baseline as the first comparison snapshot. [Mainland delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md#2-generate-and-maintain-the-catalogue) · [Regeneration instructions](../labs/catalogue/README.md#mainland-baseline-reconciliation)
