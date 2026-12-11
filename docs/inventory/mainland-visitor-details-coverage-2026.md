# Mainland beach visitor details coverage

Reviewed 11 December 2026 against the 173-beach catalogue. Counts refer to catalogue beaches unless the unit is specified.

## APA source check

APA's InfoÁgua overview mentions restaurants. The published Praia GIS schema and the saved layer metadata have no restaurant field. The saved 761-site facility extract also has no restaurant column. Separately, the facility cards in 54 saved InfoÁgua beach pages, representing 28 distinct site IDs linked to 24 catalogue beaches, yielded no restaurant indicator. The catalogue-wide count of restaurants from APA therefore remains unavailable. The beach-support and bathing-support fields describe broader facilities and cannot supply that count. [APA overview](https://apambiente.pt/en/node/986) · [Praia GIS schema](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0)

## Published coverage

The counts below come from the [visitor details dataset](../../data/mainland-beach-visitor-details.json). Blank entries elsewhere in the catalogue represent unknown coverage.

| Detail | Confirmed coverage |
|---|---:|
| At least one named food or drink venue | 25 / 173 |
| At least one named restaurant | 22 / 173 |
| At least one named café | 1 / 173 |
| At least one named snack bar or kiosk | 3 / 173 |
| At least one year-round restaurant | 15 / 173 |
| Regular winter restaurant service with a documented closure | 2 / 173 |
| At least one seasonal food or drink venue | 2 / 173 |
| At least one surf school | 11 / 173 |
| Naturism information | 7 / 173 |
| Section-specific accessibility in the visitor dataset | 1 / 173 |

The 25 beaches with food details have 30 named venues. Year-round entries have a source that describes service across seasons. Comporta Café and Restaurante da Adraga have regular winter service with a documented winter closure and are listed separately. The two seasonal venues are snack bars. Naturism records include one official section, five beaches with customary use and one nearby official beach.

## Initial six-beach food source sample

VisitPortugal lists a restaurant and a bar on five of the six pilot pages. Those are beach-level listing flags. A named venue, its proximity to the beach and its opening season still need verification. For example, the Bordeira listing includes both flags, while the named venue verified for the pilot is a seasonal beach bar. The sample is too small to estimate coverage across all 173 beaches.

| Catalogue beach | Beach page lists restaurant and bar | Venue evidence already in the pilot |
|---|---|---|
| Carcavelos | [Both](https://www.visitportugal.com/en/node/141607) | Named restaurant, season unknown |
| Guincho | [Both](https://www.visitportugal.com/en/node/141609) | Year-round restaurant and seasonal snack bar |
| Odeceixe-Mar | [Both](https://www.visitportugal.com/en/NR/exeres/8030A835-6D31-455B-8274-3194DF43CC0D) | Named kiosk, season unknown |
| Bordeira | [Both](https://www.visitportugal.com/en/node/141825) | Seasonal snack bar |
| Arrifana | [Both](https://www.visitportugal.com/en/node/141536) | Food venue still to verify |
| Vale dos Homens | [Neither listed](https://www.visitportugal.com/en/NR/exeres/BA142C69-1904-4EFC-AA7E-1C1D4A5353BA) | Food availability unknown |

## Naturism cross-check

The Portuguese Naturist Federation lists nine designated beaches. One has a direct name match in the current catalogue, Praia dos Alteirinhos. Adegas is already referenced as a separate place in the Odeceixe-Mar summary. Direct name matching leaves the other seven for a location and boundary review. Before publishing official designations, check the exact area covered by the municipal decision. The federation page itself shows conflicting municipality information for Homem Nu. [FPN official beaches](https://www.fpn.pt/praias_naturistas.html)

## Next breakpoint

The first bulk run is recorded in the [mainland attribute source match](mainland-attribute-source-match-2026.md).

Run a source-by-source match against all 173 beach IDs. Keep this release's catalogue as the denominator and keep unresolved matches available for review. Count source listings, verified facts and unknowns by field and region. Repeat the same process when adding beaches.

| Group | Bulk starting point | Follow-up needed |
|---|---|---|
| Food and drink | [VisitPortugal restaurant listings](https://www.visitportugal.com/en/encontre-tipo?context=404&f%5B0%5D=im_field_poi_tipo%3A404&f%5B1%5D=bm_field_ma_restaurante%3Atrue&visitas=1) for beach-level leads and [Geofabrik's OpenStreetMap extract](https://download.geofabrik.de/europe/portugal.html) for named restaurants, cafés, bars and kiosks | Match venues to actual beach entrances or shoreline access. Check operating season and reported closures separately using operators' pages and published schedules. |
| Surf schools and activities | [Turismo de Portugal SIGTUR nautical tourism layers](https://geo.turismodeportugal.pt/server/rest/services/TDP/SIGTUR_TurismoNautico/FeatureServer), including [Escolas de Surf](https://geo.turismodeportugal.pt/server/rest/services/TDP/SIGTUR_TurismoNautico/FeatureServer/32) | Distinguish business addresses, lesson beaches, surf spots and rentals. The surf school schema is visible, but a successful bulk response and catalogue match count remain to be verified. |
| Facilities, water and awards | [APA beach GIS](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer), [ABAAE Blue Flag](https://bandeiraazul.abaae.pt/), [Quercus Gold Quality](https://praiasouro.quercus.pt/) | Match by official beach or water code where available. Review named sections and shared facility records. Use municipal access declarations for reserved parking and detailed routes. |
| Beach characteristics and access | [ICNF protected-area datasets](https://geocatalogo.icnf.pt/catalogo_tema1.html) and mapped shoreline, surfaces, paths, parking and stops from OpenStreetMap | Check the scope of polygon overlaps, step-free paths, distances and transport service separately. |
| Naturism and beach rules | [FPN official designations](https://www.fpn.pt/praias_naturistas.html), [FPN customary locations](https://www.fpn.pt/Praias_toleradas.html), municipal decisions and [Autoridade Marítima Nacional beach notices](https://www.amn.pt/Paginas/PerguntasFrequentes.aspx) | Verify the beach section, applicable dates and local rules. |

Baseline from the current generated catalogue data includes 162 water-type records, 162 bathing seasons, 160 annual water-quality classifications, 149 positive toilet indicators, 145 positive APA parking indicators, 115 positive first-aid indicators, 112 Blue Flag records, 103 positive shower indicators, 60 positive general accessibility indicators, 54 positive amphibious-chair indicators and 3 confirmed accessible-parking records. Counts indicate recorded facts, with absence of evidence treated as unknown.
