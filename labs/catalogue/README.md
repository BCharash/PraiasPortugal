# Mainland pilot catalogue

5 December 2026 · Breakpoint 2A · Standalone review

The pilot reads the [reviewed pilot registry](pilot-registry.json), [2026 Annex I draft](../../docs/inventory/mainland-annex-i-2026-draft.csv), and [legacy catalogue](../../data/beaches.json). It emits a standalone JSON report. Permanent UUIDs come from the registry. The generator resolves approved pilot links by exact code, expected water name, and municipality. Source omissions and conflicts remain in the review report while the beach identity persists. Cases awaiting an identity decision are kept outside the UUID list.

## Run and verify

From the repository root in PowerShell:

```powershell
& ./labs/catalogue/Build-PilotCatalogue.ps1 -OutputFile ./labs/catalogue/pilot-result.json
& ./labs/catalogue/Test-PilotCatalogue.ps1
```

The generator takes optional `-RegistryFile` and `-AnnexFile` paths for local experiments. The destination directory must exist. The tests use temporary inputs and output, leaving the reviewed registry and app data intact. The pilot requires PowerShell and runs without packages or network access.

## Measured result

The [generated result](pilot-result.json) contains **five identities**, of which **two pass the pilot discovery gate**, **four matched bathing-water links**, **one historical sampling point**, and **five review items**.

| Case | Outcome |
|---|---|
| Duquesa | Accepted pilot identity, annual bathing-water link, and municipal map point. |
| Bafureira | Accepted pilot identity and municipal map point. There is no direct 2026 Annex I code assigned. Current restrictions and vehicle access are outside the pilot. |
| Santa Rita Norte and Sul | Two IDs and two annual links. APA’s historical shared sampling point appears separately. Each beach still needs a verified representative point. |
| Baleal Norte | New mainland identity and annual link. Its map point still needs verification. |
| Caxias and São Bruno | Named candidates and evidence remain queued for scope and point review. |
| Guincho | Both printed and candidate codes remain in the queue while the named sections and legacy pin are reviewed. |

Point evidence for Duquesa and Bafureira comes from the municipal beach map pages. The [source inspection](../../docs/Mainland_Catalogue_Source_Inspection.md) documents the remaining place and sampling evidence. [Duquesa](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-duquesa) · [Bafureira](https://ambiente.cascais.pt/pt/espacos/praias/praia-da-bafureira)

Verified with Windows PowerShell. Repeat builds and reordered source rows produced identical JSON. A simulated rename and corrected pin kept the permanent UUID and source link. An omitted annual row and a conflicting source name both generated review entries. These are pilot checks. Bulk GIS reconciliation, mainland discovery gating, routes, and harmonic assignments remain later steps.

## Mainland baseline reconciliation

The [2B baseline review](../../docs/Mainland_Catalogue_Baseline_Reconciliation.md) documents the full 2026 source join. The builder reads local snapshots and produces review files outside the app data directory. The downloaded APA responses remain separate from the repository. The report records their SHA-256 fingerprints, and [mainland-review.json](mainland-review.json) stores scoped exceptions and independently reviewed map points.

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

The [2C report](../../docs/inventory/mainland-maintenance-report.json) records an unchanged run against the original 5 December 2026 snapshots. It found zero changes and zero new review flags. Existing identity and destination-point gaps are tracked in the [2B reconciliation](../../docs/Mainland_Catalogue_Baseline_Reconciliation.md).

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
