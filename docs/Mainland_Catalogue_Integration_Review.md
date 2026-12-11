# Mainland catalogue integration evidence

This historical record covers the original four-beach preview, the regular catalogue switch and the first Ericeira batch. Preserve its section anchors because catalogue and registry records cite them directly as pin evidence. The regular app now has 173 beaches and keeps all 35 legacy selections through ID migration. [Current catalogue handoff](Mainland_Catalogue_Expansion_and_Attributes.md)

At the initial review, four beaches had enough evidence for the preview. The normal app kept the 35-beach catalogue until verified destinations supported the switch. The following checkpoints record how that evidence was collected and accepted.

## Beaches for the integration preview

| Beach | Current evidence and registry action | Browse area |
|---|---|---|
| Praia da Duquesa | Passes the 2A discovery gate. Reuse its UUID and the Cascais municipal destination point. Keep the 2026 designation link `PTCU7D`. | Cascais |
| Praia da Bafureira | Passes the 2A discovery gate. Reuse its UUID and municipal destination point. The 2026 Annex has no direct matched designation. | Cascais |
| Praia do Baleal Norte | Reuses the pilot UUID and designation `PTCW2T` with the independently reviewed 2B map point. This beach expands the current app coverage. | Peniche |
| Praia da Conceição | Has its own UUID, distinct from Duquesa, with its legacy slug, municipal destination point and designation `PTCP7K`. | Cascais |

All four pass the generated preview gate. Their representative pins can support map display and straight-line distance. Vehicle entrances and harmonic tide eligibility remain separate. [Pilot result](../labs/catalogue/pilot-result.json) · [2B point evidence](archive/catalogue-baseline.md#cases-that-changed-with-the-gis-evidence) · [Discovery contract](Mainland_Beach_Catalogue_Data_Contract.md#core-discovery-record)

## What blocks a live replacement

- **Existing selections.** Three of the four preview beaches are already in the app. Before switching, account for the other 32 legacy entries and review any removal, consolidation or change in scope. Prioritize a verified destination in each current browse area and review any gaps with the user.
- **Section scope.** Santa Rita Norte and Sul have separate UUIDs but need their own representative points. Guincho has a group pin and the two named sections need destination evidence. Caxias and São Bruno need the existing identity and point review before registry assignment.
- **Mainland expansion.** The 454 linked APA beach-site records are candidates. Of those, 171 points coincide with a sampling location and 283 use different coordinates. Both sets still need evidence of the intended destination role. Named continuations, validated independently, can accelerate the review. Raw categories and facility flags stay in the audit until their semantics and reuse conditions are established.

[Current catalogue](../data/beaches.json) · [Legacy crosswalk](inventory/current-test-beaches-2026-crosswalk.csv) · [Mainland baseline](archive/catalogue-baseline.md#mainland-catalogue-baseline-reconciliation)

## First app-code breakpoint

Open the app with `?catalogue=preview` and use Beaches to browse **Lisboa → Cascais** or **Oeste → Peniche**. Each record goes through the normal Dashboard selection flow. Preview selection and favourites have separate storage keys. The regular entry point still reads the original JSON. The app’s existing marine-model tide estimates can still appear when available. The preview adds no verified vehicle access or harmonic tide assignments.

Review the preview on desktop and physical iPhone before replacing the default JSON or adding finder modes. Check that Duquesa and Conceição open distinct locations and that Baleal Norte appears under Peniche.

## Live Server map feedback

The four-beach selection worked in the Live Server preview. Two Cascais destination points were flagged during the map check:

| Selected beach | Current preview point | Observed location |
|---|---|---|
| Praia da Conceição | `38.700350, -9.416531` | Appears at Praia da Duquesa. |
| Praia da Duquesa | `38.700870, -9.414853` | Appears at the east end of Praia da Ribeira de Cascais. |

Keep both permanent IDs and their separate bathing-water links. Reconcile the source pins with independently labelled beach extents and verify each proposed replacement on the map before releasing either destination point in the default catalogue.

## Automated destination review

The [point audit](inventory/mainland-point-review-summary.json) now checks the full 454-site baseline. It flags both reported pins, 171 points shared with water-quality sampling, and 451 sites that lack a matching independently reviewed destination in the current inputs. Baleal Norte passes the automated checks. The flags can overlap. The original preview remains available for reproducing the pin feedback. [Site-by-site results](inventory/mainland-point-review.csv) · [Run instructions](../labs/catalogue/README.md#mainland-destination-point-review)

The bulk comparison with a separately labelled OpenStreetMap shoreline extract found 42 APA pins with a unique matching label and polygon. Another 36 agreed spatially but share a sampling point. The two disputed Cascais pins each fall within the OpenStreetMap polygon labelled for that beach. That disagrees with the Live Server observation, so both remain disputed. Check the names against local signs or another independent shoreline source before moving either pin or treating either map as definitive. [Shoreline summary](inventory/mainland-shoreline-comparison-summary.json) · [Per-site comparison](inventory/mainland-shoreline-comparison.csv) · [Source and reproduction](../labs/catalogue/README.md#bulk-shoreline-comparison)

## Next preview shortlist

The 42 matches span 20 municipalities. Twenty are linked to a bathing-water code with one APA beach-site record. The other 22 share a code with at least one other site, so retain their separate identities and review how the sections or beaches relate before expanding the preview. Prioritize the following six single-site matches. Three can be compared directly with existing app entries, and three exercise new browse areas and naming cases.

| Candidate | Code | Evidence and preview check |
|---|---|---|
| Praia da Torre, Oeiras | `PTCE9T` | Existing beach. Compare the legacy pin with the beach bounded by the fort and marina. [Oeiras Blue Flag entries](https://bandeiraazul.abaae.pt/municipio/oeiras/) |
| Praia da Poça, Cascais | `PTCQ8D` | Existing beach. Check the named point against the municipal beach map. [Cascais beach page](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-poca) |
| Praia das Avencas, Cascais | `PTCV9K` | Existing beach. Check the representative point against the named beach frontage in the coastal plan. [Avencas coastal plan](https://www.amn.pt/DGAM/Capitanias/Cascais/PublishingImages/Lists/ListaAccordion/AllItems/CS-P21%20Avencas.pdf) |
| Galapinhos, Setúbal | `PTCW7E` | New browse area. Local tourism guidance identifies the rocks that separate Galapinhos from Galapos. Check the pin on the Galapinhos side and leave vehicle access unverified. [Visit Setúbal](https://visitsetubal.com/praias/praia-de-galapinhos/) |
| Cabedelo, Figueira da Foz | `PTCN7L` | New browse area. The 2026 Annex pairs the named beach Cabedelo with the water designation Cabedelo Sul. Check the pin against the municipality’s plan and retain the distinction between the two names. [Municipal beach list](https://www.cm-figfoz.pt/pages/804) · [2026 Annex](https://files.diariodarepublica.pt/1s/2026/04/08401/0000200039.pdf#page=10) |
| Furadouro Sul, Ovar | `PTCW9U` | New browse area. Keep this as a candidate until the southern section is confirmed against the beach plan. The municipal overview describes the broader Praia do Furadouro. [Ovar beach overview](https://www.cm-ovar.pt/pt/menu/2806/praia-do-furadouro.aspx) |

All six are now in the opt-in preview. The [Aveiro harbour authority plan](https://www.amn.pt/DGAM/Capitanias/Aveiro/Documents/PLANO%20DE%20SALVAMENTO%20MAR%C3%8DTIMO%20DA%20CAPITANIA%20DO%20PORTO%20DE%20AVEIRO%20-%20EM%20REVIS%C3%83O.pdf#page=22) independently labels Furadouro Sul and Furadouro Norte, which supports the southern section identity. Its emergency access coordinate remains separate from the beach pin.

The preview uses independently published destination points for [Torre](https://praias.pt/lisboa-e-oeste/oeiras/praia-da-torre/) and [Avencas](https://ambiente.cascais.pt/pt/espacos/praias/praia-das-avencas). Older APA profiles identify the otherwise matching GIS coordinates for both as sampling points. The other four additions use the APA beach-site coordinates corroborated by the named shoreline polygons. All six preview points fall within their matching polygons. [Torre sampling profile](https://bandeiraazul.abaae.pt/plataforma/public/beaches/453/profile/Torre_PTCE9T%20%281%29.PDF#page=1) · [Avencas sampling profile](https://bandeiraazul.abaae.pt/plataforma/public/beaches/331/profile/Avencas_PTCV9K.PDF#page=1)

Open `?catalogue=preview` and use **Lisboa → Cascais** for Poça and Avencas, **Lisboa → Oeiras** for Torre, **Centro → Figueira da Foz** for Cabedelo, **Centro → Ovar** for Furadouro Sul, or **Setúbal → Setúbal** for Galapinhos. These are preview browse labels. This brings the opt-in list to ten beaches. The default 35-beach list and the four earlier preview records are unchanged.

## Conceição and Duquesa independent checks

The coastal intervention plan marks separate frontages, **CS-P12 Conceição** and **CS-P13 Duquesa**. The municipal promenade plan identifies Conceição’s stairs separately from Duquesa’s ramp and its east and west stairs. These are distinct landmarks to compare with the map. [Coastal plan, sheet 1](https://www.amn.pt/DGAM/Capitanias/Cascais/PublishingImages/Lists/ListaAccordion/AllItems/CS-P10-P12-P13%20Rainha%20-%20Conceio%20-%20Duquesa.pdf#page=1) · [Municipal promenade plan, page 3](https://www.cascais.pt/sites/default/files/anexos/editais/edital_25032020_paredao.pdf#page=3)

ABAAE’s Blue Flag records give Conceição (`PTCP7K`) as **38.7004, −9.41676**, about **21 m** from the preview pin, and Duquesa (`PTCU7D`) as **38.70097, −9.4149**, about **12 m** from the preview pin. Both place Duquesa east of Conceição. This supports the assignments of the existing pins, and the Live Server map discrepancy remains open. Keep the two coordinates and the original feedback while checking the map’s rendered pin against the plan landmarks. [Conceição](https://bandeiraazul.abaae.pt/local-galardoado/conceicao-cascais/) · [Duquesa](https://bandeiraazul.abaae.pt/local-galardoado/duquesa/)

## Torres Vedras preview batch

The user reported that the ten-beach preview matched on a later Live Server check. The original Cascais pin discrepancy remains unexplained. No coordinates changed between those checks.

The preview now has 15 beaches, including 11 of the 35 current selections. The five additions below are browseable under **Oeste**. Both Santa Rita sections reuse their existing permanent IDs.

| Browse area | Beach | Destination evidence |
|---|---|---|
| Santa Rita | Santa Rita Norte | Blue Flag destination inside the Norte polygon. [Blue Flag](https://bandeiraazul.abaae.pt/local-galardoado/santa-rita-norte/) |
| Santa Rita | Santa Rita Sul | Original app pin restored using the locally confirmed lifeguard and seasonal snack bar as landmarks. [Local review](#santa-rita-sul-local-review) |
| Porto Novo | Porto Novo | The current app coordinate is inside the named polygon. [OpenStreetMap shoreline](https://www.openstreetmap.org/way/130301682) |
| Santa Cruz | Física | The current app coordinate falls inside one of two nearby areas labelled Física. It is the only one of the two polygons that contains the pin. [OpenStreetMap shoreline](https://www.openstreetmap.org/way/739595652) |
| Santa Cruz | Formosa | Blue Flag destination inside the named Formosa polygon. [Blue Flag](https://bandeiraazul.abaae.pt/local-galardoado/formosa/) |

**Praia do Centro was held out of this batch.** Its regular app pin falls in the area labelled Santa Helena by OpenStreetMap. The next batch below includes a proposed Centro destination for visual review. [Municipal Centro beach page](https://www.visitetorresvedras.pt/locais/visitar/sol-mar/praia-centro) · [Blue Flag location](https://bandeiraazul.abaae.pt/local-galardoado/centro-sta-cruz/)

### Santa Rita Sul local review

The user confirmed that the original app point **39.17118, −9.35859** marks the Santa Rita Sul destination by the lifeguard and seasonal snack bar. Use that point as the representative beach pin. The published Blue Flag point **39.16637, −9.36235** lies farther south. The OpenStreetMap polygon labels put the locally confirmed point inside Norte. Keep that disagreement in the evidence and retain the locally confirmed destination in repeat imports. This review establishes the display pin. Driving access and the historical sampling record have their own coordinate roles. [Blue Flag point](https://bandeiraazul.abaae.pt/plataforma/index.php?id=383&p=beaches&s=beach)

## Oeiras, Cascais and Centro preview batch

The opt-in preview now has **21 beaches**, including **17 of the 35 current selections**. All six additions use coordinates distinct from the 2026 sampling pins. The five Lisboa pins match their named beach polygons.

| Browse area | Beach | Pin decision |
|---|---|---|
| Lisboa → Oeiras | Santo Amaro de Oeiras | The Blue Flag record gives the same destination as the existing app. [Blue Flag](https://bandeiraazul.abaae.pt/local-galardoado/santo-amaro/) |
| Lisboa → Oeiras | Paço de Arcos | Retain the existing app coordinate inside the labelled beach. The published Praias.pt destination is nearby in the same polygon. [Destination reference](https://praias.pt/lisboa-e-oeste/oeiras/praia-de-paco-de-arcos/) · [APA sampling profile](https://apambiente.pt/sites/default/files/_SNIAMB_A_APA/Comunicacao/Epoca_balnear/PerfisAB/ARH_TejoOeste/PerfisAguasBalnearesBilingues/OEIRAS/PacoArcos_PTCE8W.pdf) |
| Lisboa → Cascais | Carcavelos | Retain the municipal point for the whole beach. The Nascente and Poente APA sites share one bathing-water code and both fall in the named Carcavelos area. [Municipal beach page](https://ambiente.cascais.pt/pt/espacos/praias/praia-carcavelos) |
| Lisboa → Cascais | Tamariz | Retain the existing app pin, which matches the municipal beach map. [Municipal beach page](https://ambiente.cascais.pt/pt/espacos/praias/praia-do-tamariz) |
| Lisboa → Cascais | Parede | Retain the existing app coordinate inside the named beach area. The municipal map point is outside the mapped polygon and remains separate evidence. [Municipal beach page](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-parede) |
| Oeste → Santa Cruz | Praia do Centro | This batch tried the regional tourism guide’s named point at **39.136734, −9.380842**. The aerial check below supersedes it in the preview. [Oeste tourism guide](https://turismodocentro.pt/wp-content/uploads/2024/03/Guia-Subregional-Oeste.pdf#page=38) |

The municipal plan places Centro at the start of Avenida do Atlântico, between Santa Helena to the south and Praia do Norte to the north. The user reported that Google Maps shows the earlier preview point **39.13752, −9.38089** between Praia do Norte and Praia da Física. The regional tourism guide lists separate points for Centro, Santa Helena and Física. Its Centro point is about 87 metres south of the earlier preview pin and lies outside the OpenStreetMap Centro polygon. Keep the mapping disagreement in the evidence and use the explicitly published tourism point for the preview. The APA monitoring point off the former Chez Bernard restaurant remains a separate record. [Municipal plan, page 104](https://cmtvdata.info/ficheiros/pdfs/PMRN_VolI_Relatorio_Tecnico.pdf#page=104) · [APA monitoring profile, page 3](https://apambiente.pt/sites/default/files/_SNIAMB_A_APA/Comunicacao/Epoca_balnear/PerfisAB/ARH_TejoOeste/PerfisAguasBalneares/TORRES_VEDRAS/Pisao_PTCW9X.pdf#page=3)

The user reports that the revised pin still does not land at the expected destination in Google Maps. The generated registry point and Dashboard Maps URL both use **39.136734, −9.380842**. A locally confirmed coordinate is still needed before promoting Centro’s pin to the default catalogue.

The user located the Google Maps label for Praia do Centro at **39.136257, −9.381960**, on the road between Praia do Norte and Santa Helena. This is a label reference for identifying the beach frontage. It has no confirmed role as a beach pin or as a vehicle entrance.

## Cascais expansion and Centro aerial check

The preview uses **39.13648, −9.38185** for Praia do Centro. On the aerial image the point is on sand about 27 m from the user’s road reference, across the promenade. The imagery confirms the surface and its proximity to the reference. OpenStreetMap labels this point Santa Helena, so the exact Centro boundary remains open. Use the aerial pin in the preview for a targeted spot check before any default catalogue switch. [Aerial view used for the check](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-9.3830,39.1354,-9.3805,39.1379&bboxSR=4326&imageSR=4326&size=800,800&format=png&f=image)

The user’s Live Server spot check found the aerial pin to be a better location. Retain it in the preview and keep the OpenStreetMap boundary disagreement in the evidence.

Five existing app beaches were added under **Lisboa → Cascais**. The preview has **26 beaches**, including **22 of the 35 current selections**.

| Beach | Pin decision |
|---|---|
| Azarujinha | Legacy pin matches the municipal tourism point and the named polygon. [Cascais 360º](https://360.cascais.pt/en/visit/azarujinha-beach) |
| Cresmina | Legacy pin matches the municipal map and named polygon. The Annex uses Crismina for the linked water. [Municipal beach page](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-cresmina) |
| Rainha | Keep the legacy pin inside the small cove labelled Rainha. The municipal map’s point falls inside the polygon labelled Conceição. [Rainha cove](https://www.openstreetmap.org/way/19868610) · [Municipal beach page](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-rainha) |
| São Pedro do Estoril | Use the Blue Flag destination inside the named beach area. The legacy pin falls outside that polygon. [Blue Flag record](https://bandeiraazul.abaae.pt/local-galardoado/s-pedro-do-estoril/) |
| Moitas | Blue Flag and PlayOcean point to the same named beach area. OpenStreetMap has two nearby polygons with this name. The preview uses the Blue Flag point; the two shapes remain one selectable beach. [Blue Flag record](https://bandeiraazul.abaae.pt/plataforma/index.php?id=336&p=beaches&s=beach) · [PlayOcean](https://www.playocean.net/portugal/cascais/praias/praia-das-moitas) |

### Remaining legacy coverage

The preview checkpoint is committed at `d27fdb8`. Thirteen current app entries still need a disposition before the default catalogue switches:

- **Oeiras:** Algés, Dafundo, Cruz Quebrada, São Bruno, Caxias, Giribita, Praia Velha, Fontainhas and Laje.
- **Cascais:** Ribeira de Cascais, Santa Marta, Guincho and Abano.

Confirm distinct named destinations and representative points in the next review batch. Keep the existing scope questions for Caxias and São Bruno, and for the Guincho group and its named sections, in the identity review.

### Oeiras and Cascais legacy batch

The preview now covers **32 of the 35 existing selections** and has **36 selectable beaches**. Ten legacy locations were added. Their current annual designation remains unassigned in the preview.

The user visually checked all ten locations in this batch and confirmed the pins, including the revised Cruz Quebrada and Abano points.

| Browse area | Added | Evidence |
|---|---|---|
| Lisboa → Oeiras | Algés, Dafundo, Giribita, Praia Velha, Fontainhas and Laje | Kept each legacy pin where it falls inside a matching labelled beach. Dafundo has two nearby polygons labelled Dafundo and remains one entry at the legacy point. [Oeiras coastal assessment](https://oeirasinterativa.oeiras.pt/dadosabertos/dataset/b218cba7-ef5e-4bfb-beb0-36800eaf7752/resource/1daff332-fe1c-4160-8c6b-a76b2d1ec8cd/download/201909_cadernosectorial_pmaaco_setor_orlaribeirinha.pdf#page=17) · [Oeiras beach map](https://www.playocean.net/portugal/oeiras/mapa-de-praias) · [Dafundo map](https://mapcarta.com/pt/W98742809) |
| Lisboa → Oeiras | Cruz Quebrada | Used the published point at **38.699354, −9.251568**, inside the beach west of the Jamor mouth. The legacy pin falls outside the mapped polygon. [Beach location](https://www.playocean.net/portugal/oeiras/praias/praia-da-cruz-quebrada) |
| Lisboa → Cascais | Ribeira de Cascais and Santa Marta | Municipal destinations match the legacy coordinates. The shoreline extract uses the shorter name Praia da Ribeira where the first pin falls. Santa Marta has two nearby polygons with the same label and remains one entry. [Ribeira](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-ribeira-cascais) · [Santa Marta](https://360.cascais.pt/pt/visitar/praia-de-santa-marta) |
| Lisboa → Cascais | Abano | Used **38.741466, −9.472234**, a published point inside the beach polygon. The municipal map point matches the legacy pin and falls outside that polygon. The municipal beach description confirms the named cove beside Guincho. [Municipal page](https://ambiente.cascais.pt/pt/espacos/praias/praia-do-abano) · [Alternate destination](https://www.outdooractive.com/en/poi/cascaisl/praia-do-abano/802960497/) |

### Caxias, São Bruno and Guincho

At this checkpoint the preview covered **all 35 original app selections** and had **39 beaches**. The regular entry point still used the original JSON at the time.

| Browse area | Beach | Preview decision |
|---|---|---|
| Lisboa → Oeiras | Praia de Caxias | Use **38.698499, −9.277526** on the long western stretch, west of the Ribeira de Barcarena. The old Caxias pin was on the same side of the stream as the São Bruno pin. [Named destination](https://www.playocean.net/en/portugal/oeiras/beaches/praia-de-caxias-beach) |
| Lisboa → Oeiras | Praia de São Bruno | Use **38.698290, −9.273960** on the eastern stretch. The maritime plan places São Bruno east of the Praia Grande and Golfinhos units. [Named destination](https://www.playocean.net/portugal/oeiras/praias/praia-de-sao-bruno) · [Maritime plan](https://www.amn.pt/DGAM/Capitanias/Lisboa/Documentos_AMN/EDITAL_27_2026_PIS_Caxias_Atl%C3%A2ntico_signed.pdf#page=2) |
| Lisboa → Cascais | Praia Grande do Guincho | Keep the whole beach selectable at the existing municipal point **38.73075, −9.474059**. Norte and Sul remain documented sections for future finder work. [Municipal destination](https://ambiente.cascais.pt/pt/espacos/praias/praia-do-guincho) · [Coastal plan](https://www.amn.pt/DGAM/Capitanias/Cascais/PublishingImages/Lists/ListaAccordion/AllItems/CS-P4-P5%20GuinchoNorte%20-%20GuinchoSul.pdf#page=2) |

The two Caxias-area pins sit on separate sandy stretches on the aerial image and share the area-level water link `PTCQ9L`. The point for Praia de Caxias represents the broad western beach. Golfinhos remains a named operational unit in the evidence. The Guincho link stores APA’s `PTCV7Q` and preserves the 2026 Annex’s printed `PTCV7` with the reviewed crosswalk. [Caxias aerial check](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-9.2794,38.6960,-9.2724,38.7004&bboxSR=4326&imageSR=4326&size=1050,660&format=png&f=image) · [APA codes](https://apambiente.pt/apa/arh-do-tejo-e-oeste)

Spot-check Caxias and São Bruno in Live Server, then review the default catalogue switch as a separate checkpoint. Guincho uses the same location as the regular app.

## Regular catalogue switch

The switch moved the 39 reviewed preview locations into the regular app. The generated catalogue now also contains six Ericeira beaches. On startup the app upgrades the stored last beach, preferred startup beach and favourites from legacy slugs to UUIDs. If a favourite was stored under both forms, the app keeps its first occurrence. The optional `?catalogue=preview` URL reads the same data with separate selection and favourite keys. Sky lab fixtures still use the original JSON and its stable fixture coordinates. [Generated current catalogue](../data/mainland-catalogue.json)

The Beaches tab uses equal spacing between Region, Area and Beach. The information panel shows the selected beach’s name.

## Ericeira batch

Commit `43b4571` added Praia do Algodio, Praia dos Coxos, Praia da Foz do Lizandro, Praia dos Pescadores, Praia de São Lourenço and Praia do Sul (Baleia) under **Lisboa → Ericeira**. The 45-beach headless check covers browsing, saved-choice migration, display and favourites. The physical iPhone check remains open. Ribeira d’Ilhas and São Julião remain in destination review. [Batch evidence and review queue](Mainland_Catalogue_Expansion_and_Attributes.md#standalone-batch-and-remaining-review)

[App data loader](../src/js/data.js) · [Delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md) · [Maintenance report](inventory/mainland-maintenance-report.json)
