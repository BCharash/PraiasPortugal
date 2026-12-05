[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$SnapshotDirectory,
    [Parameter(Mandatory)][string]$OutputDirectory,
    [Parameter(Mandatory)][datetime]$SnapshotDate
)

$ErrorActionPreference = 'Stop'
$annexPath = Join-Path $PSScriptRoot '../../docs/inventory/mainland-annex-i-2026-draft.csv'
$reviewPath = Join-Path $PSScriptRoot 'mainland-review.json'
$manual = Get-Content -LiteralPath $reviewPath -Raw -Encoding utf8 | ConvertFrom-Json
$annex = @(Import-Csv -LiteralPath $annexPath -Encoding utf8)
$official = @($annex | Where-Object row_type -eq 'coded_water')
if ($manual.schemaVersion -ne 1 -or $manual.sourceYear -ne 2026 -or
    $annex.Count -ne 429 -or $official.Count -ne 364) {
    throw 'Expected the reviewed 2026 mainland Annex I and baseline inputs.'
}

function Read-Snapshot([string]$Name, [bool]$HasGeometry) {
    $path = Join-Path $SnapshotDirectory $Name
    $snapshot = Get-Content -LiteralPath $path -Raw -Encoding utf8 | ConvertFrom-Json
    if ($snapshot.error -or $snapshot.exceededTransferLimit -or !$snapshot.features.Count) {
        throw "Empty, failed, or truncated APA snapshot $Name."
    }
    if ($HasGeometry -and ($snapshot.spatialReference.wkid -ne 4326 -or
        $snapshot.geometryType -ne 'esriGeometryPoint')) {
        throw "Expected WGS84 point geometry in $Name."
    }
    $snapshot
}

function Compare-Name([string]$Name) {
    ($Name.Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', '' -replace '[^\p{L}\p{Nd}]', '').ToLowerInvariant()
}

function Test-Point($Point) {
    $null -ne $Point.x -and $null -ne $Point.y -and
        [Math]::Abs($Point.x) -le 180 -and [Math]::Abs($Point.y) -le 90
}

$water = Read-Snapshot 'apa-water.json' $true
$beach = Read-Snapshot 'apa-beach.json' $true
$attributes = Read-Snapshot 'apa-beach-attributes.json' $false
$metadata = Get-Content -LiteralPath (Join-Path $SnapshotDirectory 'apa-beach-layer.json') -Raw -Encoding utf8 | ConvertFrom-Json
if (!$metadata.fields.Count) { throw 'Missing APA Praia field metadata.' }

$byWater = @{}
foreach ($feature in $water.features) {
    $byWater.Add($feature.attributes.codigo, $feature)
}
$bySite = @{}
foreach ($feature in $beach.features) {
    $bySite.Add([string]$feature.attributes.codigo_praia, $feature)
}
$byAttributes = @{}
foreach ($feature in $attributes.features) {
    $byAttributes.Add([string]$feature.attributes.codigo_praia, $feature.attributes)
}
if ($bySite.Count -ne $byAttributes.Count -or @($bySite.Keys | Where-Object { !$byAttributes.ContainsKey($_) }).Count) {
    throw 'APA Praia geometry and attribute snapshots describe different site IDs.'
}
$sitesByCode = @{}
foreach ($group in ($beach.features | Group-Object { $_.attributes.codigo_agua_balnear })) {
    $sitesByCode.Add($group.Name, $group.Group)
}

$correctionByCode = @{}
foreach ($correction in $manual.codeCorrections) {
    $correctionByCode.Add($correction.printed, $correction)
}
$reviewedPointCodes = @($manual.mapPointReviews | Where-Object { $_.code -and $_.status -eq 'representative-point-reviewed' } |
    Select-Object -ExpandProperty code)
$reconciliation = @(foreach ($entry in $official) {
    $printed = $entry.printed_water_code
    $correction = $correctionByCode[$printed]
    if ($correction -and $correction.municipality -cne $entry.municipality) {
        throw "Code correction disagrees with Annex I municipality for $printed."
    }
    if ($correction -and ($byWater.ContainsKey($printed) -or $sitesByCode.ContainsKey($printed))) {
        throw "The printed code $printed now exists in a GIS snapshot. Review its crosswalk."
    }
    $code = if ($correction) { $correction.gis } else { $printed }
    $sample = $byWater[$code]
    $sites = @($sitesByCode[$code] | Where-Object { $null -ne $_ })
    $valid = @($sites | Where-Object { Test-Point $_.geometry })
    $sampleValid = Test-Point $sample.geometry
    # This tolerance flags effectively identical stored coordinates, not nearby places.
    $coincident = @($valid | Where-Object {
        $sampleValid -and [Math]::Abs($_.geometry.x - $sample.geometry.x) -lt .000001 -and
            [Math]::Abs($_.geometry.y - $sample.geometry.y) -lt .000001
    })
    [pscustomobject][ordered]@{
        annex_row = [int]$entry.annex_i_row; apa_region = $entry.apa_region; municipality = $entry.municipality
        printed_code = $printed; gis_code = $code; correction_source = $correction.source
        bathing_water = $entry.bathing_water_name
        sampling_point_present = $sampleValid
        sampling_latitude = $(if ($sampleValid) { [Math]::Round($sample.geometry.y, 7) })
        sampling_longitude = $(if ($sampleValid) { [Math]::Round($sample.geometry.x, 7) })
        apa_beach_sites = $sites.Count; valid_apa_beach_points = $valid.Count
        apa_beach_site_ids = ($sites.attributes.codigo_praia | Sort-Object) -join '|'
        points_coincident_with_sampling = $coincident.Count
        raw_category_values = ($sites.attributes.categoria_agua_balnear | Sort-Object -Unique) -join '|'
        municipality_mismatches = @($sites | Where-Object {
            (Compare-Name $_.attributes.concelho) -ne (Compare-Name $entry.municipality)
        }).Count
        representative_point_status = $(if ($code -in $reviewedPointCodes) {
            'a-linked-site-has-reviewed-map-point'
        } else { 'site-identity-or-point-review-needed' })
    }
})

$byAnnexRow = @{}
foreach ($row in $reconciliation) { $byAnnexRow.Add([string]$row.annex_row, $row) }
$sections = @(foreach ($entry in ($annex | Where-Object row_type -eq 'named_continuation')) {
    $parent = $byAnnexRow[$entry.candidate_parent_row]
    if (!$parent -or $parent.printed_code -cne $entry.candidate_parent_code -or
        $parent.municipality -cne $entry.municipality -or $parent.apa_region -cne $entry.apa_region) {
        throw "Invalid candidate parent on Annex I row $($entry.annex_i_row)."
    }
    $name = Compare-Name $entry.named_bathing_beach
    $matches = @($sitesByCode[$parent.gis_code] | Where-Object {
        $_ -and (Compare-Name $_.attributes.nome_praia) -eq $name -and
            (Compare-Name $_.attributes.concelho) -eq (Compare-Name $entry.municipality)
    })
    [pscustomobject][ordered]@{
        annex_row = [int]$entry.annex_i_row; parent_annex_row = $parent.annex_row
        municipality = $entry.municipality; gis_code = $parent.gis_code
        section_name = $entry.named_bathing_beach; apa_exact_normalized_name_matches = $matches.Count
        apa_candidate_site_id = $(if ($matches.Count -eq 1) { $matches[0].attributes.codigo_praia })
        status = $(if ($matches.Count -eq 1) { 'single-name-candidate' } else { 'identity-review' })
    }
})

$includedCodes = @{}
foreach ($row in $reconciliation) { $includedCodes.Add($row.gis_code, $true) }
$includedSites = @($beach.features | Where-Object { $includedCodes.ContainsKey($_.attributes.codigo_agua_balnear) })
$attributeFields = @('acessivel', 'vigilancia', 'estacionamento', 'sanitarios', 'duche')
$attributeAudit = foreach ($field in $attributeFields) {
    $values = @($includedSites | ForEach-Object {
        $rawValue = $byAttributes[[string]$_.attributes.codigo_praia].$field
        if ($null -eq $rawValue) { '(missing)' } else { [string]$rawValue }
    })
    [ordered]@{
        field = $field
        hasCodedDomain = [bool](($metadata.fields | Where-Object name -eq $field).domain)
        rawCounts = @($values | Group-Object | Sort-Object Name | ForEach-Object {
            [ordered]@{ value = $_.Name; count = $_.Count }
        })
    }
}
$seasonYears = @($includedSites | ForEach-Object {
    $start = $byAttributes[[string]$_.attributes.codigo_praia].data_inicio_epoca_balnear
    if ($null -eq $start) { '(missing)' } else { [DateTimeOffset]::FromUnixTimeMilliseconds($start).Year }
} | Group-Object | Sort-Object Name | Select-Object Name, Count)

$inputFiles = @($annexPath, $reviewPath) + @(foreach ($name in @(
    'apa-water.json', 'apa-beach.json', 'apa-beach-attributes.json', 'apa-beach-layer.json'
)) { Join-Path $SnapshotDirectory $name })
$report = [ordered]@{
    schemaVersion = 1; sourceYear = 2026
    snapshotDate = $SnapshotDate.ToString('yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture)
    inputs = @(foreach ($file in $inputFiles) {
        [ordered]@{ file = [IO.Path]::GetFileName($file); sha256 = (Get-FileHash -LiteralPath $file).Hash }
    })
    counts = [ordered]@{
        officialWaterCodes = $official.Count; namedContinuations = $sections.Count
        apaWaterFeatures = $water.features.Count; apaBeachFeatures = $beach.features.Count
        matchedSamplingPoints = @($reconciliation | Where-Object sampling_point_present).Count
        watersWithApaBeachSites = @($reconciliation | Where-Object { $_.apa_beach_sites -gt 0 }).Count
        watersWithMultipleApaBeachSites = @($reconciliation | Where-Object { $_.apa_beach_sites -gt 1 }).Count
        mainlandApaBeachSites = $includedSites.Count
        missingApaBeachPoints = $includedSites.Count - ($reconciliation.valid_apa_beach_points | Measure-Object -Sum).Sum
        pointsCoincidentWithSampling = ($reconciliation.points_coincident_with_sampling | Measure-Object -Sum).Sum
        singleNameContinuationCandidates = @($sections | Where-Object status -eq 'single-name-candidate').Count
        municipalityMismatches = ($reconciliation.municipality_mismatches | Measure-Object -Sum).Sum
        reviewedSiteMapPoints = @($manual.mapPointReviews | Where-Object status -eq 'representative-point-reviewed').Count
    }
    watersByRawCategory = @($reconciliation | Group-Object raw_category_values | Sort-Object Name | Select-Object Name, Count)
    categoryHasCodedDomain = [bool](($metadata.fields | Where-Object name -eq 'categoria_agua_balnear').domain)
    seasonStartYears = $seasonYears
    attributeAudit = @($attributeAudit)
}

$destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)
$appData = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../data'))
$directoryPrefix = $appData + [IO.Path]::DirectorySeparatorChar
if ($destination -ieq $appData -or $destination.StartsWith($directoryPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Choose an output directory outside the live app data directory.'
}
$null = New-Item -ItemType Directory -Force -Path $destination
$reconciliation | Export-Csv -LiteralPath (Join-Path $destination 'mainland-water-reconciliation.csv') -NoTypeInformation -Encoding utf8
$sections | Export-Csv -LiteralPath (Join-Path $destination 'mainland-section-reconciliation.csv') -NoTypeInformation -Encoding utf8
$json = $report | ConvertTo-Json -Depth 10
[IO.File]::WriteAllText((Join-Path $destination 'mainland-baseline-report.json'), "$json`n", [Text.UTF8Encoding]::new($false))
Write-Output "Wrote mainland baseline review to $destination"
