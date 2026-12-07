[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$BaselineDirectory,
    [Parameter(Mandatory)][string]$CandidateDirectory,
    [Parameter(Mandatory)][datetime]$CandidateDate,
    [Parameter(Mandatory)][string]$OutputFile,
    [string]$CandidateAnnexFile,
    [int]$CandidateSourceYear = 2026,
    [string]$CandidateReviewFile
)

$ErrorActionPreference = 'Stop'
$inventory = Join-Path $PSScriptRoot '../../docs/inventory'
$baselineAnnex = Join-Path $inventory 'mainland-annex-i-2026-draft.csv'
$baselineReview = Join-Path $PSScriptRoot 'mainland-review.json'
if (!$CandidateAnnexFile) {
    if ($CandidateSourceYear -ne 2026) { throw 'Supply the Annex for the candidate source year.' }
    $CandidateAnnexFile = $baselineAnnex
}
if (!$CandidateReviewFile) { $CandidateReviewFile = $baselineReview }

function Read-Json([string]$Path) {
    Get-Content -LiteralPath $Path -Raw -Encoding utf8 | ConvertFrom-Json
}

function Read-Inputs($Directory, $Annex, $Review) {
    $features = @{}
    $files = [ordered]@{ annex = $Annex; review = $Review }
    foreach ($name in 'water', 'beach', 'beach-attributes', 'beach-layer') {
        $files[$name] = Join-Path $Directory "apa-$name.json"
        $response = Read-Json $files[$name]
        if ($response.error -or $response.exceededTransferLimit -or
            ($name -ne 'beach-layer' -and !$response.features.Count)) {
            throw "Failed, empty or truncated APA input: $($files[$name])"
        }
        if ($name -in 'water', 'beach' -and
            ($response.spatialReference.wkid -ne 4326 -or $response.geometryType -ne 'esriGeometryPoint')) {
            throw "Expected WGS84 point geometry: $($files[$name])"
        }
        $features[$name] = $response.features
    }
    $annexRows = @(Import-Csv -LiteralPath $Annex -Encoding utf8)
    if (!($annexRows | Where-Object row_type -eq 'coded_water')) { throw "No coded waters in Annex: $Annex" }
    [pscustomobject]@{
        annex = $annexRows
        review = Read-Json $Review
        features = $features
        files = @($files.Values | ForEach-Object {
            [ordered]@{ file = [IO.Path]::GetFileName($_); sha256 = (Get-FileHash -LiteralPath $_).Hash }
        })
    }
}

function Add-Record($Index, [string]$Key, $Record) {
    if (!$Key -or $Index.ContainsKey($Key)) { throw "Missing or duplicate comparison key: '$Key'" }
    $Index.Add($Key, [pscustomobject]$Record)
}

function Get-Point($Geometry) {
    if ($null -ne $Geometry.x -and $null -ne $Geometry.y -and
        $Geometry.x -ge -180 -and $Geometry.x -le 180 -and
        $Geometry.y -ge -90 -and $Geometry.y -le 90 -and
        ($Geometry.x -ne 0 -or $Geometry.y -ne 0)) {
        [ordered]@{ latitude = [Math]::Round($Geometry.y, 7); longitude = [Math]::Round($Geometry.x, 7) }
    }
}

function Get-Records($InputData, $Scope) {
    $index = @{}
    $rawCodes = @{}
    foreach ($entry in $InputData.annex | Where-Object row_type -eq 'coded_water') {
        Add-Record $rawCodes $entry.annex_i_row @{
            code = $entry.printed_water_code; municipality = $entry.municipality; region = $entry.apa_region
        }
        Add-Record $index "annual:$($entry.printed_water_code)" ([ordered]@{
            name = $entry.bathing_water_name; namedBeach = $entry.named_bathing_beach
            municipality = $entry.municipality; region = $entry.apa_region
            seasonStart = $entry.season_start; seasonEnd = $entry.season_end; limitedUse = $entry.limited_use_name
        })
    }
    foreach ($entry in $InputData.annex | Where-Object row_type -eq 'named_continuation') {
        $parent = $rawCodes[$entry.candidate_parent_row]
        if (!$parent -or $parent.code -cne $entry.candidate_parent_code -or
            $parent.region -cne $entry.apa_region -or $parent.municipality -cne $entry.municipality) {
            throw "Invalid Annex parent on row $($entry.annex_i_row)."
        }
        Add-Record $index "section:$($entry.municipality)|$($entry.named_bathing_beach)" ([ordered]@{
            parentCode = $entry.candidate_parent_code; region = $entry.apa_region
            seasonStart = $entry.season_start; seasonEnd = $entry.season_end; limitedUse = $entry.limited_use_name
        })
    }
    foreach ($feature in $InputData.features.water) {
        $a = $feature.attributes
        if ($a.codigo -in $Scope.codes) {
            Add-Record $index "water:$($a.codigo)" ([ordered]@{
                name = $a.nome; samplingPoint = Get-Point $feature.geometry
            })
        }
    }
    $attributes = @{}
    foreach ($feature in $InputData.features['beach-attributes']) {
        $a = $feature.attributes
        Add-Record $attributes ([string]$a.codigo_praia) ([ordered]@{
            seasonStart = $a.data_inicio_epoca_balnear; seasonEnd = $a.data_fim_epoca_balnear
            lifeguard = $a.vigilancia; parking = $a.estacionamento; accessible = $a.acessivel
            toilets = $a.sanitarios; shower = $a.duche
        })
    }
    $siteIds = @{}
    foreach ($feature in $InputData.features.beach) {
        $a = $feature.attributes
        $siteId = [string]$a.codigo_praia
        Add-Record $siteIds $siteId @{}
        if ($siteId -in $Scope.sites) {
            Add-Record $index "site:$siteId" ([ordered]@{
                name = $a.nome_praia; waterCode = $a.codigo_agua_balnear; waterName = $a.nome_agua_balnear
                municipality = $a.concelho; region = $a.arh; category = $a.categoria_agua_balnear
                sourcePoint = Get-Point $feature.geometry
                sourceAttributes = $attributes[$siteId]
            })
        }
    }
    if ($siteIds.Count -ne $attributes.Count -or @($siteIds.Keys | Where-Object { !$attributes.ContainsKey($_) }).Count) {
        throw 'APA beach location and attribute inputs contain different site IDs.'
    }
    foreach ($item in $InputData.review.codeCorrections) {
        Add-Record $index "crosswalk:$($item.printed)" ([ordered]@{
            gisCode = $item.gis; municipality = $item.municipality; source = $item.source
        })
    }
    foreach ($item in $InputData.review.mapPointReviews) {
        Add-Record $index "reviewed-point:$($item.municipality)|$($item.name)" ([ordered]@{
            waterCode = $item.code; status = $item.status; source = $item.source
            representativePoint = [ordered]@{ latitude = $item.latitude; longitude = $item.longitude }
        })
    }
    $index
}

$before = Read-Inputs $BaselineDirectory $baselineAnnex $baselineReview
$after = Read-Inputs $CandidateDirectory $CandidateAnnexFile $CandidateReviewFile
$baseline = Read-Json (Join-Path $inventory 'mainland-baseline-report.json')
foreach ($file in $before.files) {
    $expected = $baseline.inputs | Where-Object file -eq $file.file
    if ($expected.sha256 -ne $file.sha256) { throw "Baseline fingerprint mismatch: $($file.file)" }
}

$codes = @(foreach ($snapshot in @($before, $after)) {
    ($snapshot.annex | Where-Object row_type -eq 'coded_water').printed_water_code
    $snapshot.review.codeCorrections.gis
})
$scope = @{
    codes = @($codes | Sort-Object -Unique)
    sites = @(foreach ($snapshot in @($before, $after)) {
        ($snapshot.features.beach | Where-Object { $_.attributes.codigo_agua_balnear -in $codes }).attributes.codigo_praia |
            ForEach-Object { [string]$_ }
    })
}
$prior = Get-Records $before $scope
$next = Get-Records $after $scope
$changes = @(foreach ($key in (@($prior.Keys) + @($next.Keys) | Sort-Object -Unique)) {
    $old = $prior[$key]
    $new = $next[$key]
    if (!$old -or !$new) {
        [ordered]@{
            record = $key; action = $(if ($old) { 'absent-from-candidate' } else { 'added-to-candidate' })
            before = $old; after = $new
        }
        continue
    }
    $fields = @(foreach ($field in $old.PSObject.Properties.Name) {
        if ((ConvertTo-Json -InputObject $old.$field -Depth 6 -Compress) -cne
            (ConvertTo-Json -InputObject $new.$field -Depth 6 -Compress)) {
            [ordered]@{ field = $field; before = $old.$field; after = $new.$field }
        }
    })
    if ($fields.Count) { [ordered]@{ record = $key; action = 'changed'; fields = $fields } }
})
$registry = Read-Json (Join-Path $PSScriptRoot 'pilot-registry.json')
$reviewQueue = @(foreach ($change in $changes) {
    $reason = $change.action
    if ($change.action -eq 'changed') {
        if ($change.fields.field -contains 'parentCode' -or $change.fields.field -contains 'waterCode') {
            $reason = 'source-relationship-changed'
        }
    }
    [ordered]@{ record = $change.record; reason = $reason }
})
foreach ($correction in $after.review.codeCorrections) {
    if ($next.ContainsKey("water:$($correction.printed)") -or !$next.ContainsKey("water:$($correction.gis)")) {
        $reviewQueue += [ordered]@{ record = "crosswalk:$($correction.printed)"; reason = 'source-code-conflict' }
    }
}
foreach ($key in ($next.Keys | Where-Object { $_ -like 'annual:*' } | Sort-Object)) {
    $printed = $key.Substring(7)
    $correction = $next["crosswalk:$printed"]
    if (!$correction -and !$next.ContainsKey("water:$printed")) {
        $reviewQueue += [ordered]@{ record = $key; reason = 'no-matching-apa-water-code' }
    }
}
$report = [ordered]@{
    schemaVersion = 1
    baseline = [ordered]@{ date = $baseline.snapshotDate; sourceYear = $baseline.sourceYear; inputs = $before.files }
    candidate = [ordered]@{ date = $CandidateDate.ToString('yyyy-MM-dd'); sourceYear = $CandidateSourceYear; inputs = $after.files }
    changes = $changes
    reviewQueue = $reviewQueue
    retainedPilotIdentities = @($registry.beaches | Select-Object beachId, preferredName)
    retainedPilotLinks = @($registry.waterLinks)
    candidateReviewedPoints = @($after.review.mapPointReviews)
    baselineOpenItems = [ordered]@{
        sourcePointsCoincidentWithSampling = $baseline.counts.pointsCoincidentWithSampling
        unresolvedIdentityCases = @($registry.identityReviews | Select-Object -ExpandProperty caseId)
    }
}
$destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputFile)
$appData = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../data')) + [IO.Path]::DirectorySeparatorChar
if ($destination.StartsWith($appData, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Choose an output file outside the live app data directory.'
}
$json = $report | ConvertTo-Json -Depth 12
[IO.File]::WriteAllText($destination, "$json`n", [Text.UTF8Encoding]::new($false))
