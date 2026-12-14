# Mainland catalogue lab

The default catalogue contains 173 beaches. The v0.98 national preview contains 963 selectable identities. Physical iPhone acceptance remains open. [Mainland catalogue handoff](../../docs/Mainland_Catalogue_Expansion_and_Attributes.md#resume-here) · [National preview checkpoint](../../docs/Praias_v098_Implementation_Plan.md#resume-here)

## National v0.98 preview checks

Run the v0.98 archive checker against the original ZIP and generate a staged release from its unmodified extracted contents. Choose a staging directory that does not exist. Keep the ZIP, original source snapshots and staging output separate from the public app payload.

```powershell
& ./labs/catalogue/Test-ProductionV098.ps1 -ArchivePath 'path/to/Praias_Production_v098.zip'
Expand-Archive -LiteralPath 'path/to/Praias_Production_v098.zip' -DestinationPath 'path/to/extracted-v098'
node ./labs/catalogue/build-production-v098.cjs 'path/to/extracted-v098' 'path/to/new-stage'
node ./tests/catalogue-app-check.js
node ./tests/catalogue-app-check.js --benchmark
```

For the dated 1 km food extension, add `--food-snapshots <cached-Geofabrik-directory>` to the importer command. The directory needs the original 10 December 2026 ZIP directory tail and POI byte ranges from the mainland source review. The importer validates their ZIP checksums, adds mapped associations beyond 500 m and preserves the original listings outside approved rebuilds. The protected Carcavelos ledger rebuilds all three records to 1 km using the checked-in source slice, including when the nationwide extension option is omitted. Reproduce the slice with `node ./labs/catalogue/build-carcavelos-listing-snapshot.cjs <cached-source-directory> <new-output.json>`. The cache must contain the Geofabrik ZIP ranges plus the SIGTUR `surf.txt` and `surfCount.txt` files. Generated extension packages retain OpenStreetMap attribution and ODbL information. [Original locality match](../../docs/inventory/mainland-attribute-source-match-2026.md)

The working preview reads `data/v098/discovery.json`. Compare that file with the staged discovery payload when reviewing an import change. The Node benchmark measures catalogue, filter and map setup code with test doubles. Use browser and iPhone runs for rendering, network and interaction acceptance. [Device checklist](../../docs/Praias_v098_Implementation_Plan.md#browser-and-iphone-checks-still-open)

The pilot reads the [reviewed pilot registry](pilot-registry.json), [2026 Annex I draft](../../docs/inventory/mainland-annex-i-2026-draft.csv), and [legacy catalogue](../../data/beaches.json). It emits a standalone JSON report. Permanent UUIDs come from the registry. The generator resolves approved pilot links by exact code, expected water name, and municipality. Source omissions and conflicts remain in the review report while the beach identity persists. Cases awaiting an identity decision are kept outside the UUID list.

## Run and verify

From the repository root in PowerShell:

```powershell
& ./labs/catalogue/Build-PilotCatalogue.ps1 -OutputFile ./labs/catalogue/pilot-result.json
& ./labs/catalogue/Test-PilotCatalogue.ps1
```

Regenerate both the review report and the regular app’s catalogue from the same inputs:

```powershell
& ./labs/catalogue/Build-PilotCatalogue.ps1 -OutputFile ./labs/catalogue/pilot-result.json `
    -AppCatalogueFile ./data/mainland-catalogue.json
node ./tests/catalogue-app-check.js
```

The generator takes optional `-RegistryFile` and `-AnnexFile` paths for local experiments. The destination directory must exist. The tests use temporary inputs and output, leaving the reviewed registry and app data intact. The pilot requires PowerShell and runs without packages or network access.

## Resume on another computer

1. Open a checkout that includes this handoff. Run commands from the repository root. The app, catalogue, review reports, and recorded decisions are in the checkout. The catalogue has 173 beaches. See [coastal browse order](#coastal-browse-order) for the Region, Area and Beach selectors.
2. Open `index.html` with VS Code Live Server to run the app. For the mainland review, open `labs/catalogue/municipal-pin-review.html` with Live Server and append `?report=mainland-pin-review.json` to the URL. The checked-in report is ready to browse. An internet connection loads the review map tiles, and the coordinate links are available from the report even if the tiles fail.
3. Use PowerShell for the catalogue build and Node.js for the app check. These commands exercise the checked-in catalogue with local fixtures. Neither requires the temporary source snapshots.

```powershell
& ./labs/catalogue/Test-PilotCatalogue.ps1
node ./tests/catalogue-app-check.js
```

### Coastal browse order

The Region selector runs north to south. Within a region, the browse order follows the west coast north to south, then the south coast west to east. Each area is placed using its first beach in that sequence.

When adding an area in Lisboa or the Algarve, set its `coastDirection` in the reviewed registry. Use `south` for the north-to-south stretch, `east` for the west-to-east stretch, or `mixed` if the area spans the turn. Other regions default to north-to-south order. For a mixed area, check the new beach against the shoreline and its two neighbours and assign its own `coastDirection`. The builder requires `south` or `east` on each beach in a mixed area. The app uses the representative pin to order beaches within each stretch.

For Vila do Bispo, Cordoama is on the west-coast stretch. Beliche and Tonel begin the sequence around Cabo de São Vicente and Sagres before Mareta and the beaches farther east. For Cascais, Abano, Guincho and Cresmina form the west-coast stretch. Santa Marta starts the eastward sequence through the town and along the Estoril coast. [Vila do Bispo municipal beach guide](https://www.cm-viladobispo.pt/visitar/o-que-visitar/praias) · [Sintra–Cascais municipal map](https://www.cascais.pt/sites/default/files/anexos/gerais/new/mapa_pnsc.pdf#page=1)

Regenerate the catalogue and run the app check after adding beaches. When reviewing a headland, bay or estuary, trace the shoreline on the pin review map around the new beach. If the shoreline doubles back within a stretch, record the case for review and extend the ordering model as needed.

### Transfer the original source snapshots

Copy `%TEMP%/praias-osm-shoreline.geojson` from the original Windows computer before retiring it. Keep it in a local data directory on the new computer and pass that path with `-ShorelineFile` when regenerating the mainland review. Its SHA-256 is `8C92A051D9D6D912A6A2489D7D227581BE528A07ED86351B95D94164165D3EF1`. Copy the four raw files in `%TEMP%/praias-catalogue-2b` as well if you plan to rerun the original APA baseline or compare it with a new acquisition. The exact filenames and fingerprints are recorded in the [baseline report](../../docs/inventory/mainland-baseline-report.json).

On the new computer, set `$shorelineFile` to the path you copied the GeoJSON to, then verify the hash and generate a temporary review for comparison:

```powershell
$shorelineFile = 'C:/CatalogueSnapshots/praias-osm-shoreline.geojson'
Get-FileHash -LiteralPath $shorelineFile
$reviewOutput = Join-Path ([IO.Path]::GetTempPath()) 'mainland-pin-review-replay.json'
& ./labs/catalogue/Build-MunicipalReview.ps1 -Mainland -ShorelineFile $shorelineFile -OutputFile $reviewOutput
Get-FileHash $reviewOutput, ./labs/catalogue/mainland-pin-review.json
```

If a fresh checkout fails the point-review hash check, Git may have changed the CSV line endings. On a clean checkout, restore the original UTF-8 BOM and CRLF representation and compare the resulting hash against `pointReviewSha256` in the [shoreline comparison summary](../../docs/inventory/mainland-shoreline-comparison-summary.json):

```powershell
$pointCsv = (Resolve-Path ./docs/inventory/mainland-point-review.csv).Path
$pointText = [IO.File]::ReadAllText($pointCsv) -replace '\r?\n', "`r`n"
[IO.File]::WriteAllText($pointCsv, $pointText, [Text.UTF8Encoding]::new($true))
Get-FileHash -LiteralPath $pointCsv
```

If the original GeoJSON is unavailable, the committed report still supports review. For a fresh geometry run, use the [dated archive and extraction instructions](#bulk-shoreline-comparison). A new export may differ in bytes due to the GDAL version or output formatting. In that case regenerate the shoreline comparison and its summary from the same export before running the municipal or mainland review. Treat current APA downloads as a new dated snapshot.

## Measured result

The [generated result](pilot-result.json) now contains **57 identities**, **46 matched bathing-water links**, and **one historical sampling point**. The regular app and `?catalogue=preview` both include the four latest additions and counterparts for all 35 legacy selections. [Batch evidence](../../docs/Mainland_Catalogue_Expansion_and_Attributes.md#four-strong-pin-candidates)

| Case | Outcome |
|---|---|
| Duquesa | Accepted pilot identity, annual bathing-water link, and municipal map point. |
| Bafureira | Accepted pilot identity and municipal map point. There is no direct 2026 Annex I code assigned. Current restrictions and vehicle access are outside the pilot. |
| Santa Rita Norte and Sul | Two IDs and two annual links. APA’s historical shared sampling point appears separately. Each beach still needs a verified representative point. |
| Baleal Norte | New mainland identity, annual link and independently reviewed map point. |
| Conceição | Permanent identity, municipal map point and annual link. |
| Caxias and São Bruno | Separate destination pins on the west and east sides of the stream with a shared water designation. |
| Guincho | Whole beach destination, with the printed code and reviewed APA correction retained. |

Point evidence for Duquesa and Bafureira comes from the municipal beach map pages. The [source inspection](../../docs/archive/catalogue-baseline.md#mainland-catalogue-source-inspection) documents the remaining place and sampling evidence. [Duquesa](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-duquesa) · [Bafureira](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-bafureira)

Verified with Windows PowerShell. Repeat builds and reordered source rows produced identical JSON. A simulated rename and corrected pin kept the permanent UUID and source link. An omitted annual row and a conflicting source name both generated review entries. These are pilot checks. Bulk GIS reconciliation, mainland discovery gating, routes, and harmonic assignments remain later steps.

## Mainland baseline reconciliation

The [2B baseline review](../../docs/archive/catalogue-baseline.md#mainland-catalogue-baseline-reconciliation) documents the full 2026 source join. The builder reads local snapshots and produces review files outside the app data directory. The downloaded APA responses remain separate from the repository. The report records their SHA-256 fingerprints, and [mainland-review.json](mainland-review.json) stores scoped exceptions and independently reviewed map points.

To reproduce the acquisition and review from the repository root in PowerShell:

```powershell
$catalogueSourceDir = Join-Path ([IO.Path]::GetTempPath()) 'praias-catalogue-2b'
$null = New-Item -ItemType Directory -Force -Path $catalogueSourceDir
$apa = 'https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb'
$water = "$apa/Aguas_Balneares/MapServer/0"
$beach = "$apa/Praias/MapServer/0"
$snapshots = [ordered]@{
    'apa-water.json' = "$water/query?where=1%3D1&outFields=codigo%2Cnome%2Clatitude%2Clongitude&returnGeometry=true&outSR=4326&f=json"
    'apa-beach.json' = "$beach/query?where=1%3D1&outFields=codigo_praia%2Cnome_praia%2Ccodigo_agua_balnear%2Cnome_agua_balnear%2Carh%2Cconcelho%2Ccategoria_agua_balnear&returnGeometry=true&outSR=4326&f=json"
    'apa-beach-attributes.json' = "$beach/query?where=1%3D1&outFields=codigo_praia%2Cdata_inicio_epoca_balnear%2Cdata_fim_epoca_balnear%2Cvigilancia%2Cestacionamento%2Cacessivel%2Csanitarios%2Cduche&returnGeometry=false&f=json"
    'apa-beach-layer.json' = "${beach}?f=json"
}
foreach ($file in $snapshots.Keys) {
    curl.exe -fsS --max-time 40 $snapshots[$file] -o (Join-Path $catalogueSourceDir $file)
    if ($LASTEXITCODE) { throw "Download failed for $file" }
}
& ./labs/catalogue/Build-MainlandBaseline.ps1 -SnapshotDirectory $catalogueSourceDir `
    -SnapshotDate (Get-Date).Date -OutputDirectory ./docs/inventory
```

For the 2026 checkpoint snapshot, pass `-SnapshotDate 2026-12-05`. The two layer count queries use `/query?where=1%3D1&returnCountOnly=true&f=json`. Compare feature counts with both responses and check the report for unmatched rows. The live services can return revised data after the snapshot date.

## Mainland maintenance and change report

The [2C report](../../docs/inventory/mainland-maintenance-report.json) records an unchanged run against the original 5 December 2026 snapshots. It found zero changes and zero new review flags. Existing identity and destination-point gaps are tracked in the [2B reconciliation](../../docs/archive/catalogue-baseline.md#mainland-catalogue-baseline-reconciliation).

```powershell
$baseline = Join-Path ([IO.Path]::GetTempPath()) 'praias-catalogue-2b'
& ./labs/catalogue/Compare-MainlandSnapshots.ps1 -BaselineDirectory $baseline `
    -CandidateDirectory $baseline -CandidateDate 2026-12-05 `
    -OutputFile ./docs/inventory/mainland-maintenance-report.json
& ./labs/catalogue/Test-MainlandSnapshots.ps1 -BaselineDirectory $baseline
```

For an update, keep the original files and download the four APA responses into a separate candidate directory. Supply that directory and the acquisition date. For a different annual Annex supply `-CandidateAnnexFile` and `-CandidateSourceYear`. If reviewed decisions change, pass a separate `-CandidateReviewFile`. The comparison checks the original files against the committed SHA-256 fingerprints. If those originals are unavailable, recover the archived inputs before comparing.

The report keeps printed designation codes, APA water codes, APA beach site IDs and reviewed destination points distinct. A named Annex continuation is matched by municipality and name. An ambiguous key stops the comparison, and a section rename appears as an addition and an omission for review. Section moves and site reassignment are flagged as relationship changes. A source omission does not retire a beach. The retained UUIDs and links come from the pilot registry. Route access and tide points are outside the inputs for this checkpoint.

The controlled test uses temporary copies. It checks a rename and season change, an annual omission, moved sampling and source site points, APA site additions and omissions, a section move, a printed-code conflict, and retention of reviewed points and permanent IDs. Two runs of the same changed inputs produce identical output.

## Mainland destination point review

### Municipal batch review

Open [municipal-pin-review.html](municipal-pin-review.html) with Live Server to
review the [Figueira da Foz report](figueira-review.json). The map shows the APA
beach site, the associated bathing-water sampling point and any existing
catalogue destination. The dropdown groups candidates, retained places and
exceptions. A generated report for another municipality in this directory can be
selected with `?report=filename.json`.

With the same WGS84 GeoJSON used for the shoreline comparison, run from the
repository root:

```powershell
& ./labs/catalogue/Build-MunicipalReview.ps1 -Municipality 'Figueira da Foz' `
    -AreaId 'figueira-da-foz' -ShorelineFile ./shoreline.geojson `
    -OutputFile ./labs/catalogue/figueira-review.json
```

The initial rule considers only unique name-and-polygon matches with one APA
site for the designation. It flags site and sampling points within five metres
as coincident so coordinate rounding cannot slip into the batch as independent
evidence. Existing links keep their registry IDs and points. Fresh draft IDs
are stable on repeat generation from the same APA site. On acceptance, persist
the chosen permanent ID in the registry. The report's `batch` contains proposed
registry additions for standalone builds, pending review and source provenance
checks. The generator writes to the specified review file outside app data.

Figueira da Foz has three candidates (Cova–Gala, Leirosa and Murtinheira), one
retained place (Cabedelo) and ten exceptions. Costa de Lavos was an initial name
and geometry match, but its APA site and sampling coordinates are less than one
metre apart. Two builds of the review were byte-identical. The standalone
catalogue build verifies the additions against the 2026 Annex without changing
the live catalogue. [Report](figueira-review.json)

The user preferred the proposed APA beach-site pin for all three candidates.
At Murtinheira it is near the parking lot. At Cova–Gala the sampling point
also looked reasonable, while at Leirosa the beach-site point was clearly
preferable. The generator carries each observation into the report when the
site, water code and coordinates match. Vehicle access remains a separate
record. [Saved feedback](municipal-pin-feedback.json)

### Mainland-wide review

For the provisional pin queue, open [beach-pin-review.html](beach-pin-review.html)
with Live Server. Approve a pin, skip it, or paste a replacement as
`38.723646, -9.124386`. You can also click the embedded map to fill the
replacement field. Export decisions as JSON before switching computers.
Review decisions are saved separately from the app catalogue.

The [catalogue restart point](../../docs/Mainland_Catalogue_Expansion_and_Attributes.md#resume-here)
records the current counts, confirmed decisions and the next review groups.
The mainland JSON is generated. Keep source feedback in
[`municipal-pin-feedback.json`](municipal-pin-feedback.json) and accepted
catalogue changes in [`pilot-registry.json`](pilot-registry.json).
Reviewed source-name matches live in [`mainland-review.json`](mainland-review.json)
under `siteIdentityReviews`. They apply to the specified site, designation,
municipality, source name and shoreline polygon. Destination checks still apply
after a name match is resolved.

Open `labs/catalogue/municipal-pin-review.html?report=mainland-pin-review.json` in Live Server. Filter by municipality to review the strong candidates, provisional shoreline pins, retained matches and exceptions. The map shows the location sources separately. The [JSON report](mainland-pin-review.json) includes the exception counts and the grouped APA–shoreline label disagreements for alias and section review.

```powershell
& ./labs/catalogue/Build-MunicipalReview.ps1 -Mainland -ShorelineFile ./shoreline.geojson `
    -OutputFile ./labs/catalogue/mainland-pin-review.json
```

For a unique nearby name match, the generator can suggest an interior point if the designation has a single site, the municipality matches, the polygon has one name-matched claimant and an interior point lies within 500 m of the APA site. The point must fall exclusively inside the matching OpenStreetMap polygon. The preview has no import batch. Its provisional points remain outside app selection, routing and tide assignments. The distance limit is a pilot heuristic and can be evaluated against the sampled results. [OpenStreetMap attribution and licence](https://www.openstreetmap.org/copyright)

```powershell
$baseline = Join-Path ([IO.Path]::GetTempPath()) 'praias-catalogue-2b'
& ./labs/catalogue/Review-MainlandPoints.ps1 -SnapshotDirectory $baseline -OutputDirectory ./docs/inventory
```

The [review CSV](../../docs/inventory/mainland-point-review.csv) classifies all 454 APA beach-site records. The [summary](../../docs/inventory/mainland-point-review-summary.json) records the inputs and flag counts. The script matches an independently reviewed point by water code, normalized beach name and municipality. Proximity is only a check after identity matching. A gap over 250 m triggers review. A source point identical to a sampling point is flagged, and a distinct independently reviewed destination can still qualify. Distinct identities sharing a point and matching feedback that disputes a destination both block that point from passing.

Use `-ReviewedPointsFile` to compare additional independent point evidence in the same format as `mainland-review.json`. Each approved entry needs the named place, municipality, code, coordinates, source and review status. Keep the existing [feedback](point-feedback.json) so a disputed coordinate is flagged if it recurs. Keep area or group pins out of named beach assignments.

Baleal Norte passes from the baseline. Duquesa and Conceição are disputed, and 451 baseline records have no matching independent destination evidence in the inputs. Bafureira is documented separately and is outside this APA baseline. The audit outputs are for review and are separate from the preview and live catalogue.

## Bulk shoreline comparison

The 7 December run used 894 named beach area features from the `gis_osm_natural_a_free_1` layer of the 30 November 2026 Portugal extract. It used the archive’s central directory and the byte range `464191172–464901759` to retrieve just that layer. The ZIP entries passed CRC and size checks. [Dated Geofabrik archive](https://download.geofabrik.de/europe/portugal/portugal-261130-free.shp.zip) · [Data © OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright)

To reproduce with GDAL, extract the `gis_osm_natural_a_free_1` shapefile and its companion files from the same archive, then run:

```powershell
ogr2ogr -f GeoJSON shoreline.geojson gis_osm_natural_a_free_1.shp -t_srs EPSG:4326 `
    -spat -9.60 36.90 -7.10 42.18 -where "fclass = 'beach' AND name IS NOT NULL AND name <> ''"
& ./labs/catalogue/Compare-ShorelineGeometry.ps1 -ShorelineFile ./shoreline.geojson `
    -OutputDirectory ./docs/inventory
```

The comparison checks all 454 APA pins against named polygons and records which labels contain each pin. A clean match requires the same normalized name, one containing polygon and a unique nearby name match. Named alternatives outside the polygon remain candidates for review. Sampling pins, shared polygons and recorded disputes remain separate outcomes. The run did not assign replacement coordinates. [Status totals](../../docs/inventory/mainland-shoreline-comparison-summary.json) · [Per-site comparison](../../docs/inventory/mainland-shoreline-comparison.csv)
