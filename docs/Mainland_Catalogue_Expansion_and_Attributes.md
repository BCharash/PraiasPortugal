# Mainland catalogue expansion and beach attributes

7 December 2026 · Handoff after the first mainland-wide review

## Resume here

- **App baseline.** Commit `472bc42` added the three confirmed Figueira da Foz beaches and the mainland review tool. The app has 48 selectable beaches and preserves all 35 original choices. The first review follow-up added the sampling-distance check, label grouping, and source comparisons below. Save those changes together with this handoff. Suggested commit message `Document and refine mainland beach reconciliation`.
- **Start with the 19 directional section records.** The two São Pedro wording matches are resolved at the identity level. Begin the section review with Paredes de Vitória and São Martinho do Porto in Alcobaça, and Carcavelos in Cascais. Preserve the named sections and sampling roles in the source crosswalk. [São Pedro decisions](#reviewed-são-pedro-name-matches)
- **Next destination batch.** Praia do Ouro and Galápos have the best independent pin corroboration so far. Evaluate them together for a standalone batch. Keep Galápos distinct from the existing Galapinhos record. Keep the Marbelo discrepancy open until the captured sampling coordinate can be reconciled against the official profile. Review the adjacent Tróia destinations together. The source links and offsets are in the [cross-municipality review](#first-cross-municipality-review).
- **Work in batches.** Use the [mainland report](../labs/catalogue/mainland-pin-review.json) for all 454 site records. Keep its 117 shoreline-derived pins provisional. Review samples and shared causes before promoting a batch. Ask for local spot-checks only when the available sources leave a specific ambiguity. Record source coordinates, representative beach pins and vehicle access separately.
- **Reproduce the review.** Open `labs/catalogue/municipal-pin-review.html` with Live Server and append `?report=mainland-pin-review.json`. Use the original shoreline GeoJSON if available at `%TEMP%/praias-osm-shoreline.geojson`. Its SHA-256 is `8C92A051D9D6D912A6A2489D7D227581BE528A07ED86351B95D94164165D3EF1`. If the temporary copy is gone, recover the original extract and check the hash. A fresh snapshot requires rerunning the matching reports together. [Run commands and archive details](../labs/catalogue/README.md#mainland-wide-review)
- **Verification status.** The committed baseline passed repeat builds, catalogue browse and display, favourites and legacy migration. Its 117 provisional points passed the independent shoreline containment check. The follow-up report repeated byte-for-byte, flagged Marbelo, and accounted for all 78 label conflicts. Physical iPhone catalogue browsing, Dashboard location and favourite persistence remain open. No user map review is pending.

## What is live in the regular app

The regular app reads [mainland-catalogue.json](../data/mainland-catalogue.json). It contains **48 selectable beaches**, including the three additions under **Centro → Figueira da Foz** and counterparts for **all 35 original choices**. Saved selections, startup beaches and favourites migrate from legacy slugs to permanent UUIDs. [Catalogue switch](Mainland_Catalogue_Integration_Review.md#regular-catalogue-switch)

The [reviewed registry](../labs/catalogue/pilot-registry.json) is the source for catalogue edits. The builder generates the app catalogue and the separate review report. The original `areas.json` and `beaches.json` supply the sky lab fixtures; the original beach list also serves as the migration coverage check. The `?catalogue=preview` URL now reads the same generated catalogue with separate selection and favourite storage. Review future candidate batches in standalone output before regenerating the default app file. [Build and verification commands](../labs/catalogue/README.md)

The 2026 mainland baseline reconciles **364 bathing-water designations** with **454 linked APA beach-site records**, including distinct sections and records with shared sampling locations. These are source records, so the final number of selectable beaches will be determined by the identity review. The shoreline comparison found 42 unique name-and-polygon agreements and another 36 spatial agreements at sampling points. These results prioritize review. A matching polygon alone cannot establish the role of a point. [Baseline reconciliation](Mainland_Catalogue_Baseline_Reconciliation.md) · [Shoreline results](inventory/mainland-shoreline-comparison-summary.json)

## Municipal batch workflow · Mafra pilot

Begin with the official mainland coastal and transitional inventory. Use the existing Cascais and Oeiras cases as controls and select one additional municipality with a usable bulk map or destination dataset. Evaluate the source and build the batch outside the live app data.

| Breakpoint | Work | What we review |
|---|---|---|
| **A. Select and capture sources** | Find a municipal open-data layer, beach plan or visitor map that labels places and provides points or geometry. Record the publisher, scope, snapshot date, coordinate system and reuse terms. Match it against the fixed Annex and APA snapshot. | Source coverage, data roles and whether the same method can be reused in other municipalities. |
| **B. Match identities and pins** | Join by prior reviewed source links, normalized names and aliases, municipality and named section. Use geometry to corroborate a match and check the representative point. Flag duplicate claims, sampling points, different labels, area pins and competing section boundaries. | Counts by outcome and a shortlist of supported destinations and unresolved cases. Review a small sample of clear matches and the exceptions where evidence conflicts. |
| **C. Generate and replay the batch** | Register the supported new places, reuse existing UUIDs and retain reviewed corrections. Generate a standalone candidate file and change report. Replay unchanged and changed inputs, including a rename, coordinate correction and annual omission. | Stable IDs, repeatable output and a review queue. The original 35 choices and their saved IDs remain resolvable. |
| **D. Integrate the accepted batch** | Regenerate the default catalogue after review. Test browse, selection, favourites and Dashboard location on desktop and iPhone. Check a small sample of the new pins. | Accepted additions, outstanding gaps and the next municipality or group of municipalities. |

Keep published sampling locations, representative beach pins and vehicle entrances in their own roles. A Google Maps label on a road can locate a beach frontage. It becomes a vehicle entrance only with evidence for that use. Keep the locally confirmed Santa Rita Sul pin when the automated comparison disagrees, with the disagreement and supporting landmark in the review record. [Identity policy](Mainland_Beach_Identity_Policy.md) · [Santa Rita Sul and Praia do Centro evidence](Mainland_Catalogue_Integration_Review.md#santa-rita-sul-local-review)

### Breakpoint A progress · Mafra source shortlist

Start the municipal pilot with Mafra (Ericeira). The 2026 mainland reconciliation contains seven Mafra bathing-water designations linked to seven APA beach-site records. Mafra's municipal visitor guide advertises 12 beaches, and its GeoMafra documentation describes a tourism beach layer. The two counts describe different inventories. Compare the records individually, including aliases such as Ribeira or Pescadores, and check jurisdiction at São Julião before assigning an identity. [2026 reconciliation](inventory/mainland-water-reconciliation.csv) · [Municipal beach guide](https://www.cm-mafra.pt/pages/901) · [GeoMafra layer description](https://www.cm-mafra.pt/cmmafra/uploads/document/file/2335/boletim_outubro_2018.pdf#page=12)

Breakpoint A remains open. Confirm current access to the municipal beach layer, its feature fields, coordinate system, snapshot date and reuse terms. Capture the layer or a usable municipal map before matching destination pins. The municipal guide can support names and place descriptions while that check is underway. [GeoMafra](https://www.cm-mafra.pt/pages/812) · [Mafra open data portal](https://dadosabertos.cm-mafra.pt/)

The municipal surf guide provides a published coastal map for checking name and shoreline order. It also labels surf breaks, so a label on that map alone cannot establish a selectable beach. APA publishes ten Mafra beach intervention plans and uses the same plan series for nearby municipalities and the Cascais control. The map and plans provide a fallback for identity review while the bulk layer is investigated. The plans describe interventions, so parking and access proposals require current evidence before becoming app attributes. [Municipal surf guide, map on page 4](https://www.cm-mafra.pt/cmmafra/uploads/writer_file/document/8064/guiasurf_net_leve__v_2pdf.pdf#page=4) · [APA beach plan index](https://apambiente.pt/agua/poc-alcobaca-cabo-espichel-planos-de-intervencao-de-praia)

| 2026 designation | APA plan reference | Preliminary review |
|---|---|---|
| Algodio ou do Norte (`PTCW8F`) | `MF-P18` Algodio | Name candidate |
| Baleia ou do Sul (`PTCX3T`) | `MF-P20` Baleia/Sul | Name candidate |
| Coxos (`PTCL8W`) | Municipal surf guide | Name candidate. The APA intervention plan index has no separate Mafra plan entry for Coxos. |
| Foz do Lizandro-Mar (`PTCF7H`) | `MF-P22` Foz do Lizandro | Name candidate. Keep the beach frontage and river context distinct in point review. |
| Ribeira de Ilhas (`PTCT3D`) | `MF-P10` Ribeira d’Ilhas | Name candidate |
| Ribeira ou dos Pescadores (`PTCH8X`) | `MF-P19` Pescadores | Alias candidate |
| S. Lourenço (`PTCP7C`) | `MF-P4` São Lourenço | Name candidate |

The [São Julião plan](https://apambiente.pt/sites/default/files/_SNIAMB_Agua/DLPC/POC/POC_A-CE/PIP_Praias/MF-P23%20SJuliaoNorte.pdf) labels a shared Mafra/Sintra frontage at 1:2,000 in ETRS89/PT-TM06 and references both plan codes (`MF-P23` and `ST-P1`). The 2026 reconciliation lists a single São Julião designation (`PTCE9W`) under Sintra. Carry this case across the municipal boundary in the batch review and evaluate the destination and sections before assigning IDs. These preliminary links establish comparison targets. Destination coordinates and reuse terms remain to be verified.


#### Candidate point comparison

Open the [standalone Mafra pin review](../labs/catalogue/mafra-pin-review.html) with a local web server (such as VS Code Live Server). It starts at Baleia / Sul and plots both municipal references there alongside the APA point. Each point also has a direct map link for satellite inspection.

These are municipal reference points for review. The distance is the straight-line separation from the corresponding APA site in the [point review](inventory/mainland-point-review.csv). The [shoreline comparison](inventory/mainland-shoreline-comparison.csv) describes the APA point and predates this municipal comparison. The municipal publications provide GPS coordinates without a point-role field. Check each plotted point against the frontage or access evidence before promoting it to a destination.

| Beach | Municipal reference (decimal degrees) | Distance from APA | Review |
|---|---|---:|---|
| Algodio | [38.967118, -9.419890](https://www.cm-mafra.pt/pages/1301?poi_id=163) | 35 m | APA point falls in the Praia do Norte polygon. The municipal alias supports the identity. |
| Baleia / Sul | [38.955477, -9.412390](https://www.cm-mafra.pt/pages/1112?poi_id=165) | 334 m | Viewer review places the APA point in the water, the second municipal reference near Laneez Ericeira Surf House across the road from the beach, and the visitor guide point far from the beach. The viewer confirmed that [38.9568, -9.4157](https://www.portalturismoportugal.com/praias/praia-da-baleia-praia-do-sul/) lands on the beach near Praia do Sul. Carry it into the standalone batch as the proposed representative pin for the shared Baleia / Sul identity. |
| Coxos | [39.004300, -9.425471](https://www.cm-mafra.pt/pages/1112?poi_id=158) | 35 m | Viewer review places the APA point in the water and confirms the municipal point on the bathing beach at the water’s edge. Retain the municipal point as the proposed catalogue pin. Mafra places the surf break in the next bay south. |
| Foz do Lizandro | [38.942264, -9.415402](https://www.cm-mafra.pt/pages/1112?poi_id=166) | 92 m | Check the ocean frontage, river mouth and boardwalk on the plan. |
| Ribeira d’Ilhas | [38.987500, -9.418056](https://www.cm-mafra.pt/cmmafra/uploads/document/file/17600/ata_n_o_4_2024___16_fevereiro.pdf#page=168) | 135 m | Use the 2024 dossier’s 38°59′15″ N, 9°25′05″ W for comparison. The visitor page’s longitude has a missing separator. |
| Pescadores | [38.964069, -9.418503](https://www.cm-mafra.pt/pages/1025?poi_id=164) | 34 m | APA point falls in the Praia dos Pescadores polygon. The designation and municipal page support the identity. |
| São Lourenço | [39.011816, -9.421350](https://www.cm-mafra.pt/pages/1298?poi_id=157) | 64 m | Check the sandy frontage and the Safarujo outlet. |
| São Julião | [38.931918, -9.420109](https://www.cm-mafra.pt/pages/1299?poi_id=167) | 24 m | Check the shared frontage on the Mafra/Sintra plan before deciding how to represent sections. |

All eight APA records lack an independently reviewed destination in the original point report. Coordinate availability is established through individual publications. Bulk access and reuse terms are still unverified.

#### Standalone batch and remaining review

The [Mafra candidate batch](../labs/catalogue/mafra-candidate-batch.json) adds six places. The municipal points for São Lourenço, Coxos, Algodio, Pescadores and Foz do Lizandro fall inside their matching named beach polygons in the previously captured November 2026 OpenStreetMap extract. Baleia uses the separate point confirmed by the viewer on the beach. The batch groups these six under Ericeira within Lisboa. [Shoreline source and method](../labs/catalogue/README.md#bulk-shoreline-comparison)

Ribeira d’Ilhas and São Julião stay in the review queue. Their municipal references fell outside named beach polygons in the extract. For São Julião, propose one visitor-facing beach identity with both municipal planning references retained. Mafra describes a shared beach and the north and south proposal sheets refer to the same plan. Separate visitor destinations remain unverified. Keep the 2026 designation under Sintra in the source data and defer the pin and final browse placement until the frontage is verified. [Mafra beach guide](https://www.cm-mafra.pt/pages/1025?poi_id=167) · [São Julião South plan](https://www.amn.pt/DGAM/Capitanias/Cascais/PublishingImages/Lists/ListaAccordion/AllItems/ST-P1%20SJuliaoSul.pdf#page=2)

The existing pilot builder produced 45 discoverable identities, 34 matched bathing-water links and retained all 35 legacy selections. Two builds were byte-identical. In a separate replay, a rename and a small pin move retained the Baleia UUID, and a simulated annual omission produced a review item.

The six individually reviewed geographic facts are now in the regular catalogue with their source URLs. The publisher review found no express bulk licence for Mafra’s visitor pages. Portal Turismo Portugal reserves rights to its original content and restricts automated scraping. This integration carries individual coordinates and provenance, with no copied guide prose, images or shoreline polygons. Verify the terms of a specific downloadable dataset before automating further imports. The registry is the maintenance source, and the standalone batch records what was reviewed. [Mafra open data portal](https://dadosabertos.cm-mafra.pt/) · [Portal Turismo Portugal terms](https://www.portalturismoportugal.com/termos) · [OpenStreetMap licence FAQ](https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ)

The app checks passed for browsing the 45 entries, selecting them, showing their location in the Dashboard and saving Coxos as a favourite. A physical iPhone check remains outstanding. Ribeira d’Ilhas and São Julião remain in review.

## Expand to mainland coverage in batches

After the first municipal batch, repeat the workflow across the in-scope mainland sources. Group exceptions by cause so the same fix can resolve multiple places. For example, a confirmed alias rule can fix a batch of name mismatches, and a reviewed coastline plan can distinguish several adjoining beaches.

Track coverage by municipality and source year. Report official designations in scope and accounted for, distinct accepted beaches or sections, deferred identities, missing representative points, and reviewed unofficial beaches. Preserve which source records contributed to each beach and the reason for each deferred case. A yearly omission enters the change report for review while the permanent identity and its history persist.

Once the official coastal and transitional inventory has been accounted for, expand named unofficial coverage using municipal maps, tourism directories and other attributable place evidence. Review distinct identity and destination location through the same gate. There is no single inventory that measures every unofficial beach, so record the municipalities and sources searched. Inland sites and islands remain outside the first mainland release. Island harmonic tides can be deferred.

The user’s role is to spot-check a manageable batch and resolve specific local disagreements where the evidence falls short. The workflow should do the joins, comparisons, repeat builds and reporting automatically.

## Where beach information will live

Only the core catalogue exists as live app data today. The additional JSON outputs below are planned. Use permanent `beachId` references and generate each file from reviewed records, with a matching catalogue version where files are loaded together.

| Dataset | Contents |
|---|---|
| **Core catalogue** | Permanent IDs, preferred names and supported aliases, browse hierarchy, municipality, representative destination point and its provenance. Retain the current legacy ID crosswalk for saved choices. |
| **Attribute definitions and values** | Shared definitions for filter names, types, units and allowed scopes. Beach facts hold a typed value, source, verification date, validity or schedule when known, and scope. Store raw source assertions and review decisions in the maintenance inputs. Generate the resolved facts used by the app. |
| **Access points** | A beach can have multiple walking, cycling, parking or vehicle entrances. Store the access mode, pin, source, restrictions and review status per entrance. Driving search uses a verified vehicle target. |
| **Tide assignments and predictions** | The beach’s water body, qualified station or harmonic source, method, reference datum, applicable correction and coverage. Predictions can be shared where multiple beaches have the same qualified assignment. |
| **Annual designations and environmental results** | Bathing-water codes, named sections, designation dates and evidence stay linked to physical beaches. Keep time-varying weather, warnings, water-quality samples, routes and tide results in their own data flows. |

Start the attribute pilot with bathing designation, water setting, lifeguard season, accessible facilities and parking. Expand systematically to beach surface and shape, swimming and recreation, public transport, walking difficulty and stairs, toilets and showers, food and drink, rentals, shade, dog rules and other seasonal restrictions. Record attributes at the scope the source supports. An accessible entrance may serve one sector, and a seasonal award or lifeguard designation alone cannot establish service at a particular hour.

For each filter condition, **Include** requires confirmed true, **Exclude** requires confirmed false, and **Indifferent** allows either value or unknown. A beach with confirmed showers passes “include showers”; one with confirmed absence passes “exclude showers.” Missing, stale, disputed and inapplicable evidence remain distinguishable. Use the same filter logic across finder modes. [Data contract](Mainland_Beach_Catalogue_Data_Contract.md) · [Attribute search plan](Mainland_Beach_Discovery_and_Tide_Plan.md#6-build-the-attribute-search-engine)

## Finder and tide checkpoints after the catalogue switch

1. **Basic finder.** Unify the action that opens a beach, then add recents, favourites and accent-insensitive partial name and alias search. Keep geographic browsing. Check that each path selects the same permanent beach ID and restores the finder context on return.
2. **Map finder.** Add marker previews, map browsing and an explicit **Search this area** action. Sync list and map filters. Verify that panning or previewing a marker leaves the Dashboard selection and its forecasts alone.
3. **Near me.** Add an origin and a kilometre radius using straight-line distance. Then pilot a route provider and add a driving-time limit using verified vehicle entrances. Test reachable routes, missing entrances and provider failures.
4. **Attribute search.** Run the first evidenced attribute set through Include / Indifferent / Exclude on desktop and iPhone. Expand the definitions and coverage in batches and add date-aware rules where reliable.
5. **Harmonic tides.** Continue mainland reference qualification in parallel. Compare predicted timing with accepted station predictions and compare measured water levels separately, with the height datum identified. Assign methods by beach and water body, then enable tide filters only where the local timing is qualified. [Tide qualification plan](Tide_Production_Implementation_Plan.md)

The Figueira da Foz batch added Cova–Gala, Leirosa and Murtinheira after the user confirmed all three APA beach-site pins. Cabedelo kept its UUID and coordinates. The ten Figueira exceptions and two deferred Mafra-area frontages remain in review. The physical iPhone browse, display and favourite checks remain open. [Figueira workflow](../labs/catalogue/README.md#municipal-batch-review)

The mainland-wide review covers all 364 official designations and 454 associated APA site records. The registry links 36 distinct designations. Six additional sites have strong matches, 117 have provisional shoreline-derived pins, ten resolved matches already have a catalogue link, and 321 site records remain in the exception queue. These are counts of source records. The number of distinct beaches will emerge through identity review. Provisional points are only in the review report and map. [Mainland-wide workflow](../labs/catalogue/README.md#mainland-wide-review) · [Overall delivery plan](Mainland_Beach_Discovery_and_Tide_Plan.md)

### First cross-municipality review

| Initial strong match | Point review |
|---|---|
| Praia do Ouro | The APA beach-site point is about 15 m from the published Blue Flag beach coordinate. Advance as a representative beach pin candidate. [Blue Flag](https://bandeiraazul.abaae.pt/local-galardoado/ouro/) |
| Praia de Galápos | The APA beach-site point is about 57 m from the tourism reference. Keep Galápos separate from Galapinhos, which already has its own catalogue entry. Advance Galápos as a representative beach pin candidate. [Visit Lisboa nature route](https://www.visitlisboa.com/en/lisbon-stories/6-itinerario-naturalistico/pois) · [Setúbal beach access guide](https://www.mun-setubal.pt/wp-content/uploads/2024/06/ArrabidaO2-SemCarros-folheto.pdf#page=2) |
| Praia de São Jacinto | The municipal reference is about 174 m from the APA beach site. The municipality supplies a beach map for the frontage check. [Aveiro beach page](https://www.cm-aveiro.pt/visitantes/visitar/praia-de-sao-jacinto) |
| Praia da Vieira | The municipal guide point is about 156 m from the APA beach site. Compare the two against the frontage before selecting a pin. [Municipal guide](https://www.cm-mgrande.pt/cmmgrande/uploads/document/file/1909/GUIATURISTICO_MG_PT_web.pdf#page=66) |
| Praia da Torreira | Independent sources disagree. One visitor coordinate is close to the APA beach site, while the Blue Flag coordinate is about 717 m west. Keep both references for review. [Praias.pt](https://praias.pt/centro/murtosa/praia-da-torreira/) · [Blue Flag](https://bandeiraazul.abaae.pt/local-galardoado/torreira/) |
| Praia dos Cavacos | The DGRM fishing-site reference is about 37 m from the APA beach site. It corroborates the locality. Check the bathing frontage before accepting a destination pin. [DGRM fishing-site inventory](https://www.dgrm.pt/documents/20143/43971/Lista_Portos_Municipios_2025_PRGR.pdf/740b5ab3-45c7-0885-b024-f390bfceafbb#page=2) |
| Praia de Marbelo | The site is about 9.1 km from the sampling coordinate in the captured inventory. The 2024 APA beach profile identifies a sampling location near the beach site instead. The generator now flags separations over 1 km among otherwise strong new matches. Resolve the snapshot discrepancy before advancing the record. [APA Marbelo profile](https://apambiente.pt/sites/default/files/_SNIAMB_Agua/Comunicacao/Epoca_balnear/PerfisAB/ARH_Norte/PerfisAguasBalneares/VILA_NOVA_DE_GAIA/Marbelo_PTCQ3U.pdf#page=1) |

Five shoreline proposals were sampled against published references. Rio de Moinhos is about 71 m from the tourism reference. Riviera is about 225 m from the visitor reference on a coastline with named adjoining beaches. Peralta is near the visitor reference, while the Blue Flag point differs by about 2.5 km. Tróia–Galé is about 120 m from its Blue Flag reference. Tróia–Bico das Lulas differs by about 710 m, so review Tróia’s adjoining named beaches together using their beach plans. The comparison tests whether the sources point to the same frontage. A published access, support or award point may still represent a different coordinate role. [Rio de Moinhos](https://www.visitesposende.com/pt/fazer/praias/praia-de-rio-de-moinhos) · [Riviera](https://praias.pt/lisboa-e-oeste/almada/praia-da-riviera/) · [Peralta visitor reference](https://www.portalturismoportugal.com/praias/praia-da-peralta/) · [Peralta Blue Flag](https://bandeiraazul.abaae.pt/local-galardoado/peralta/) · [Tróia–Galé](https://bandeiraazul.abaae.pt/local-galardoado/troia-gale/) · [Tróia–Bico das Lulas](https://bandeiraazul.abaae.pt/local-galardoado/troia-bico-das-lulas/)

Of the original 78 APA–shoreline label disagreements, two wording matches have been resolved, 19 have a named section against a whole-beach label, and 57 need more identity evidence. Directional section labels on Paredes de Vitória, São Martinho do Porto and Carcavelos stay attached to their source records. Review directional sections in groups before applying identity changes. [Generated label groups](../labs/catalogue/mainland-pin-review.json)

### Reviewed São Pedro name matches

- **São Pedro do Estoril.** APA site `8979630036` and designation `PTCH2W` in Cascais refer to the existing catalogue beach. The current Blue Flag pin at 38.693600, −9.369270 lies in the same named shoreline polygon as the APA site. Retain the existing UUID and coordinates. [Cascais beach map](https://ambiente.cascais.pt/pt/espacos/praias/praia-s-pedro-do-estoril) · [Blue Flag coordinate and code](https://bandeiraazul.abaae.pt/local-galardoado/s-pedro-do-estoril/)
- **São Pedro de Moel.** APA confirms that the expanded name refers to designation `PTCQ9K` and site `8979630476` in Marinha Grande. The APA site and sampling coordinates are within one metre. The separate Blue Flag reference is about 77 m away and falls outside the named beach polygon in the snapshot. Keep the identity match and defer the destination pin and UUID. Praia Velha has its own designation and stays separate. [APA designation table](https://apambiente.pt/en/node/1002) · [Blue Flag coordinate and beach map](https://bandeiraazul.abaae.pt/local-galardoado/s-pedro-de-moel/) · [Municipal inventory](https://www.cm-mgrande.pt/cmmgrande/uploads/document/file/7830/relatorio_ambiental_v2.pdf#page=43)

Both decisions are stored against the exact APA site, water code, municipality, original label and shoreline polygon. The review report replays the identity matches and still applies the existing destination checks. The regular catalogue remains at 48 beaches. [Reviewed identities](../labs/catalogue/mainland-review.json)
