# Mainland catalogue draft inventory

5 December 2026 · Breakpoint 1E · For review

The draft accounts for every row of the 2026 mainland coastal and transitional bathing-water baseline. It also accounts for all 35 existing test beaches, including sites outside the annual list. These are review records for the catalogue build. They do not assign permanent IDs or publish new places in the app.

- [Official mainland baseline CSV](inventory/mainland-annex-i-2026-draft.csv) contains **364 coded bathing-water records and 65 named continuation rows**, in the publication’s order.
- [Existing test beach crosswalk CSV](inventory/current-test-beaches-2026-crosswalk.csv) contains all **35** test records with candidate official ties, original point coordinates, and unresolved identity, access, and tide status.

## What the official draft covers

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

The CSV retains the published `PTCV7` for Guincho. The candidate correction `PTCV7Q` remains in the review record alongside the sources that support it. Physical relationship and printed-code review are separate decisions. [APA Tejo e Oeste regional table](https://apambiente.pt/apa/arh-do-tejo-e-oeste) · [1B source inspection](Mainland_Catalogue_Source_Inspection.md)

## Reconciliation of the test catalogue

| Test browse area | Name and municipality match candidates | Scope or code review | No direct Annex I match |
|---|---:|---:|---:|
| Santa Rita | 2 | 0 | 0 |
| Porto Novo | 1 | 0 | 0 |
| Santa Cruz | 3 | 0 | 0 |
| Oeiras | 3 | 1 | 8 |
| Cascais | 12 | 1 | 4 |
| **Total** | **21** | **2** | **12** |

The 21 match candidates agree with an Annex I entry by name or documented naming variation and municipality. The remaining two candidates with a source tie are Caxias, where the destination scope needs review, and Grande do Guincho, where the code and section scope need review. The rows without a direct match remain in the crosswalk. An absence from the 2026 list does not resolve a beach’s physical identity, historical status, or relationship to a named section. [Existing test catalogue](../data/beaches.json) · [2026 Annex I](https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728)

## Unresolved cases and evidence to collect

| Work item | Finding | Evidence needed |
|---|---|---|
| **Caxias, São Bruno, and Golfinhos** | The maritime plan identifies three distinct local units. The generic Caxias test point remains ambiguous and near the São Bruno test point. Golfinhos is a named section candidate outside the 35 test records. | Verify site boundaries and representative points. Confirm the scope of `PTCQ9L` and decide whether generic Caxias should appear as a group, an alias, or a specific destination. [2026 maritime plan](https://www.amn.pt/DGAM/Capitanias/Lisboa/Documentos_AMN/EDITAL_27_2026_PIS_Caxias_Atl%C3%A2ntico_signed.pdf#page=2) |
| **Guincho Norte and Sul** | One official entry lists two sections. The existing test record uses the wider Grande do Guincho name. | Verify the physical sections and evidence for the representative point of each destination. Confirm the printed-code crosswalk before publishing an official link. [APA regional table](https://apambiente.pt/apa/arh-do-tejo-e-oeste) |
| **Oeiras sites outside direct matches** | Algés, Dafundo, Cruz Quebrada, São Bruno, Giribita, Praia Velha, Fontainhas, and Laje have no direct coded match in the municipality. Local evidence distinguishes Praia Velha from the larger beach at Paço de Arcos. | Verify distinct site identity, aliases, and representative points. Keep Fontainhas qualified by municipality to avoid confusion with Galé-Fontainhas. [Turismo de Portugal](https://www.visitportugal.com/pt-pt/subtipo-praias/praia-mar%C3%ADtima?page=15) · [Oeiras coastal study](https://oeirasinterativa.oeiras.pt/dadosabertos/dataset/b218cba7-ef5e-4bfb-beb0-36800eaf7752/resource/1daff332-fe1c-4160-8c6b-a76b2d1ec8cd/download/201909_cadernosectorial_pmaaco_setor_orlaribeirinha.pdf#page=17) |
| **Cascais sites outside direct matches** | Bafureira, Ribeira de Cascais, Santa Marta, and Abano have municipal identity evidence. Bafureira’s municipal map point matches its test coordinates. The municipality has reported restrictions affecting Bafureira and Abano. | Verify current access and restrictions with the applicable notices before using them in filters. Confirm representative points for the other three. Preserve local names such as Pescadores when source evidence supports the alias. [Municipal coastal inventory](https://www.cascais.pt/sites/default/files/anexos/gerais/new/2019_ambiente_matriz_da_agua_relatorio.pdf#page=54) · [Bafureira profile](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-bafureira) · [Municipal use notice](https://www.cascais.pt/noticia/alteracoes-da-linha-de-costa-suspendem-uso-balnear-na-bafureira-e-abano) |
| **Shoreline points** | The official CSV contains annual source records. Of the 35 legacy points, 34 still need role verification and the other matches a municipal map pin. | Join GIS records by reviewed source keys and distinguish water-quality sampling points from representative beach points. Review any exception with local maps, profiles, or shoreline evidence. |
| **Access points and water bodies** | No verified vehicle access point or approved harmonic assignment is recorded in this draft. The 364-code total combines coastal and transitional records. | Verify entrances independently of shoreline pins. Obtain the source category breakdown and assess actual water bodies and connected coastal segments before tide qualification. |

## Review breakpoint

The inventory satisfies the published-list reconciliation at draft level. **All 429 source rows and all 35 current test records are accounted for.** Representative geography, feature coverage, and the full mainland unofficial-beach inventory remain open. The APA GIS schemas are documented, but available query attempts have not yielded the payload needed for a comprehensive coordinate or attribute join. The draft keeps those gaps visible without substituting values from the test JSON or sampling locations.

For **2A**, start with a small pilot that includes a straightforward source match, Santa Rita’s two sections and shared sampling evidence, Caxias’s open scope, Guincho’s code discrepancy, and a named site outside the baseline. Test the registry and verification workflow on those cases before generating a publishable mainland catalogue. [Identity policy](Mainland_Beach_Identity_Policy.md) · [Data contract](Mainland_Beach_Catalogue_Data_Contract.md)
