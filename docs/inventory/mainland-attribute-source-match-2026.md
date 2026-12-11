# Mainland beach attribute source match

Review checkpoint, 11 December 2026. All 173 current catalogue IDs were checked. The table records the published baseline at the time of the bulk run, before the first verified batch was added. The review queue contains individual matches, source links, distances and unresolved cases.

## Coverage

| Region | Beaches | Published named food | Mapped food within 500 m | Food leads for beaches with no published food | Published surf schools | Surf schools within 1 km | Surf leads for beaches with no published school |
|---|---:|---:|---:|---:|---:|---:|---:|
| Alentejo | 21 | 3 | 16 | 13 | 0 | 4 | 4 |
| Algarve | 45 | 7 | 40 | 34 | 3 | 4 | 2 |
| Centro | 20 | 1 | 18 | 17 | 0 | 8 | 8 |
| Lisboa | 37 | 3 | 36 | 33 | 2 | 18 | 16 |
| Norte | 13 | 0 | 11 | 11 | 0 | 6 | 6 |
| Oeste | 20 | 2 | 15 | 13 | 0 | 13 | 13 |
| Setúbal | 17 | 1 | 17 | 16 | 0 | 11 | 11 |
| **Total** | **173** | **17** | **153** | **137** | **5** | **64** | **60** |

Within the food shortlist, **130 beaches with no published restaurant** had at least one named feature tagged as a restaurant within 500 m.

- **Food.** VisitPortugal returned a bot-check page when requesting its list and individual pages programmatically. The bulk pass instead used the dated 10 December Geofabrik point and area POI layers. The match measures straight-line distance from the catalogue pin to the mapped point or area bounding-box centre. It identifies leads across the catalogue. A coastal path, cliff, or adjacent beach can change the association. The shapefile does not supply opening hours, so the verified year-round restaurant baseline remains **13**. [VisitPortugal restaurant listings](https://www.visitportugal.com/en/encontre-tipo?context=404&f%5B0%5D=im_field_poi_tipo%3A404&f%5B1%5D=bm_field_ma_restaurante%3Atrue&visitas=1) · [Dated Geofabrik source](https://download.geofabrik.de/europe/portugal/portugal-261210-free.shp.zip) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- **Surf schools.** SIGTUR returned all **280** listed records, of which **270** specified surf and had coordinates. The distance compares the source location with the catalogue pin. The result can represent an office, a lodge or a meeting point. A lesson location needs its own source. [SIGTUR surf-school layer](https://geo.turismodeportugal.pt/server/rest/services/TDP/SIGTUR_TurismoNautico/FeatureServer/32)
- **Facilities and accessibility.** APA returned **761** seasonal facility rows and **252** accessibility rows. There were **157** complete facility matches at named-beach or whole-beach scope. Tamariz had one additional raw parking indicator, while the existing municipal review records limited nearby roadside parking. Keep this distinction. The accessibility layer found no additional unambiguous whole-beach matches. It identified a scoped accessibility record for **Matosinhos Sul**, including an amphibious chair. The app currently has **60** confirmed accessible beaches. [APA layers](https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer) · [Matosinhos Sul profile](https://infoagua.apambiente.pt/pt/praias/praia-detalhe/9636731654) · [Cascais parking and access review](https://ambiente.cascais.pt/pt/page/praia-do-tamariz-acessibilidade)
- **Blue Flag.** The current award page supplied **343** coastal map markers. The catalogue has **114 awarded**, **21 verified without the award**, and **38 unknown**. Among the unknowns, no exact normalized name and municipality match was found within 500 m. Seven beaches had a nearby differently named marker. Those are Lagoa de Albufeira, Franquia, Baía, Morena, Riviera, Barranco das Canas and Cova do Vapor. Keep these records unknown until a code or named-section review resolves the award scope. [ABAAE 2026 award list](https://bandeiraazul.abaae.pt/galardoados/galardoados-2026/)
- **Naturism.** The exact official match is **Praia dos Alteirinhos**, where the designation applies to the southern section. Adegas is already recorded as a separate place near Odeceixe-Mar. The federation's customary list also identifies **Osso da Baleia, Abano, Comporta and Beliche** by name. Record those as customary-use evidence, preserving any section noted by the source. Keep broader locality references in review. [Official list](https://www.fpn.pt/praias_naturistas.html) · [Customary-use list](https://www.fpn.pt/Praias_toleradas.html) · [Odemira municipal record](https://www.cm-odemira.pt/cmodemira/uploads/document/file/12990/ata_n_o_008_2019___de_18_de_abril_de_2019.pdf#page=59) · [Alteirinhos southern section](https://bandeiraazul.abaae.pt/plataforma/index.php?id=1022&p=beaches&s=beach)

## First records checked against primary sources

| Beach | Review decision |
|---|---|
| Monte Clérigo | Boa Onda runs most group lessons here in the bathing season and uses Arrifana outside it. [Operator](https://boaondasurfschool.com/pt/escola-de-surf/) |
| Tocha | Ticket2Surf advertises lessons at Tocha Beach. [Operator](https://ticket2surf.com/) |
| Pêgo | Imagine Surf School holds most lessons at Praia do Pêgo and may move depending on conditions. [Operator](https://imaginesurfschool.com/lessons/) |
| Carvalhal | Surf in Comporta offers lessons at the Carvalhal beach base. Its Melides activity is paddleboarding. [Operator](https://surfincomporta.com/) |
| São Pedro do Estoril | Art of Surf uses São Pedro as its base and also teaches at Guincho depending on conditions. [Operator](https://artofsurfschoolestoril.com/) |
| Canide Sul | Fisherman Surf School has its base on the sand and offers daily lessons. Its service also includes trips to other beaches. [Operator](https://www.fishermansurfschool.com/) |
| Mareta | The municipality confirms Restaurante O Raposo at the beach. The opening season remains unknown. [Municipality](https://cm-viladobispo.pt/pois/restaurante-o-raposo) |
| Franquia | QuebraMar advertises its waterfront restaurant on Avenida Marginal. The operating season remains unknown. [Operator](https://quebramar.eatbu.com/?lang=pt) |
| Física | The operator identifies Noah Beach House as the former restaurant at Física. Hold the mapped listing out of the publish batch. [Operator](https://www.noahsurfhouseportugal.com/en/restaurant) |

## Reproduce the review

Run the [matching script](../../labs/catalogue/review-attribute-sources.cjs) with Node 24 or newer. Give it a dedicated snapshot directory. It saves public-source responses, uses byte ranges to read the four Geofabrik POI members, checks archive CRCs and ArcGIS totals, and writes `mainland-attribute-candidate-review.json` in that directory. Reusing the directory reuses the saved responses. A new directory fetches a fresh copy of the live layers alongside the same dated OSM extract.

```powershell
node labs/catalogue/review-attribute-sources.cjs "$env:TEMP/praias-attribute-source-review"
```

The first verified batch added eight school-to-beach associations, two restaurants with unknown operating seasons, five naturism records and two accessibility facts for Matosinhos Sul. Food and drink coverage rose from 17 to 19 beaches, surf school coverage from 5 to 11, and naturism coverage from 2 to 7. The year-round restaurant count remains 13. The remaining food queue needs a separate opening-season pass.

To regenerate the two unverified listing files used in beach summaries, run the same command with `--write-listings`. Verified facts are stored separately and supply the filter evidence. The mapped venue distances are straight-line distances from the beach pin, and a mapped school location leaves the lesson beach unverified. The known former Noah Beach House location is omitted.

- [Mapped food listings](../../data/mainland-mapped-food-listings.json) are derived from the dated Geofabrik POI extract, © OpenStreetMap contributors, under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
- [Mapped surf school listings](../../data/mainland-surf-school-listings.json) are based on Turismo de Portugal’s SIGTUR surf-school locations. [Open data terms](https://dados.gov.pt/pt/termos-de-utilizacao)
