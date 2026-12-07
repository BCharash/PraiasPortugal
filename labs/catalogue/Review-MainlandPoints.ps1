[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$SnapshotDirectory,
    [Parameter(Mandatory)][string]$OutputDirectory,
    [string]$ReviewedPointsFile = (Join-Path $PSScriptRoot 'mainland-review.json'),
    [string]$FeedbackFile = (Join-Path $PSScriptRoot 'point-feedback.json')
)

$ErrorActionPreference = 'Stop'
$inventory = Join-Path $PSScriptRoot '../../docs/inventory'

function Read-Json([string]$Path) {
    Get-Content -LiteralPath $Path -Raw -Encoding utf8 | ConvertFrom-Json
}

function Get-NameKey([string]$Value) {
    $plain = $Value.Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', ''
    $plain = $plain.ToLowerInvariant() -replace '^praia\s+(?:(?:da|das|de|do|dos)\s+)?', ''
    $plain -replace '[^\p{L}\p{Nd}]', ''
}

function Test-Point($Point) {
    $null -ne $Point.x -and $null -ne $Point.y -and
        [Math]::Abs($Point.x) -le 180 -and [Math]::Abs($Point.y) -le 90 -and
        ($Point.x -ne 0 -or $Point.y -ne 0)
}

function Test-SamePoint($First, $Second) {
    (Test-Point $First) -and (Test-Point $Second) -and
        [Math]::Abs($First.x - $Second.x) -lt .000001 -and
        [Math]::Abs($First.y - $Second.y) -lt .000001
}

function Get-Distance($First, $Second) {
    $radians = [Math]::PI / 180
    $latitude = ($Second.y - $First.y) * $radians
    $longitude = ($Second.x - $First.x) * $radians
    $a = [Math]::Pow([Math]::Sin($latitude / 2), 2) +
        [Math]::Cos($First.y * $radians) * [Math]::Cos($Second.y * $radians) *
        [Math]::Pow([Math]::Sin($longitude / 2), 2)
    [int][Math]::Round(12742000 * [Math]::Asin([Math]::Sqrt([Math]::Min(1.0, $a))))
}

$baseline = Read-Json (Join-Path $inventory 'mainland-baseline-report.json')
$snapshots = @{}
foreach ($name in 'apa-beach.json', 'apa-water.json') {
    $path = Join-Path $SnapshotDirectory $name
    $expected = $baseline.inputs | Where-Object file -eq $name
    if ((Get-FileHash -LiteralPath $path).Hash -ne $expected.sha256) {
        throw "Baseline snapshot does not match the recorded fingerprint: $name"
    }
    $snapshots[$name] = (Read-Json $path).features
}
$waterRows = Import-Csv -LiteralPath (Join-Path $inventory 'mainland-water-reconciliation.csv') -Encoding utf8
$waterByCode = @{}
foreach ($water in $waterRows) { $waterByCode.Add($water.gis_code, $water) }
$samplingByCode = @{}
foreach ($feature in $snapshots['apa-water.json']) { $samplingByCode.Add($feature.attributes.codigo, $feature.geometry) }
$sites = @($snapshots['apa-beach.json'] | Where-Object { $waterByCode.ContainsKey($_.attributes.codigo_agua_balnear) })
if ($sites.Count -ne $baseline.counts.mainlandApaBeachSites) { throw 'APA candidate count differs from the baseline.' }
$evidence = (Read-Json $ReviewedPointsFile).mapPointReviews
$feedback = (Read-Json $FeedbackFile).observations

$records = @(foreach ($site in ($sites | Sort-Object { [string]$_.attributes.codigo_praia })) {
    $a = $site.attributes
    $code = $a.codigo_agua_balnear
    $point = $site.geometry
    $water = $waterByCode[$code]
    $sameName = @(foreach ($item in $evidence) {
        if ($item.code -eq $code -and
            (Get-NameKey $item.municipality) -eq (Get-NameKey $a.concelho) -and
            (Get-NameKey $item.name) -eq (Get-NameKey $a.nome_praia)) { $item }
    })
    $observations = @($feedback | Where-Object waterCode -eq $code)
    $flags = [Collections.Generic.List[string]]::new()
    if (!(Test-Point $point)) { $flags.Add('invalid-source-point') }
    if (Test-SamePoint $point $samplingByCode[$code]) { $flags.Add('source-point-is-sampling-point') }
    if ((Get-NameKey $a.concelho) -ne (Get-NameKey $water.municipality)) { $flags.Add('municipality-conflict') }
    if ($water.apa_beach_sites -gt 1) { $flags.Add('shared-bathing-water') }
    if ($sameName.Count -eq 0) { $flags.Add('no-independent-destination') }
    if ($sameName.Count -gt 1) { $flags.Add('multiple-destination-matches') }
    $reviewed = if ($sameName.Count -eq 1) { $sameName[0] }
    $destination = if ($reviewed) { @{ x = $reviewed.longitude; y = $reviewed.latitude } }
    $distance = if ((Test-Point $point) -and (Test-Point $destination)) { Get-Distance $point $destination }
    if ($reviewed -and ($reviewed.status -ne 'representative-point-reviewed' -or
        !$reviewed.source -or !(Test-Point $destination))) { $flags.Add('destination-evidence-incomplete') }
    if ($null -ne $distance -and $distance -gt 250) { $flags.Add('source-and-destination-over-250m-apart') }
    if ($observations | Where-Object { !$destination -or
        (Test-SamePoint $destination @{ x = $_.longitude; y = $_.latitude }) }) {
        $flags.Add('destination-disputed')
    }
    [pscustomobject][ordered]@{
        siteId = $a.codigo_praia; waterCode = $code; name = $a.nome_praia; municipality = $water.municipality
        sourceLatitude = $point.y; sourceLongitude = $point.x
        destinationLatitude = $destination.y; destinationLongitude = $destination.x
        destinationSource = $reviewed.source; sourceToDestinationMetres = $distance
        flags = $flags; feedback = ($observations.detail -join ' | ')
        eligible = $false
    }
})

# Shared coordinates become a conflict when different source identities claim them.
foreach ($group in ($records | Group-Object sourceLatitude, sourceLongitude | Where-Object Count -gt 1)) {
    $keys = @($group.Group | ForEach-Object { "$($_.waterCode)|$(Get-NameKey $_.name)" } | Sort-Object -Unique)
    if ($keys.Count -gt 1) {
        foreach ($row in $group.Group) { $row.flags.Add('point-shared-by-distinct-source-identities') }
    }
}
$blocking = @('municipality-conflict', 'no-independent-destination', 'multiple-destination-matches',
    'destination-evidence-incomplete', 'source-and-destination-over-250m-apart', 'destination-disputed',
    'point-shared-by-distinct-source-identities')
foreach ($row in $records) { $row.eligible = !@($row.flags | Where-Object { $_ -in $blocking }).Count }
$destinationRows = @($records | Where-Object { $null -ne $_.destinationLatitude -and $null -ne $_.destinationLongitude })
foreach ($group in ($destinationRows | Group-Object destinationLatitude, destinationLongitude | Where-Object Count -gt 1)) {
    foreach ($row in $group.Group) {
        $row.flags.Add('destination-shared-by-multiple-records')
        $row.eligible = $false
    }
}

$directory = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)
$appData = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../data'))
if ($directory -ieq $appData -or $directory.StartsWith($appData + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Choose an audit output directory outside the live app data directory.'
}
$null = New-Item -ItemType Directory -Force -Path $directory
$records | Select-Object siteId, waterCode, name, municipality, eligible, sourceLatitude, sourceLongitude,
    destinationLatitude, destinationLongitude, destinationSource, sourceToDestinationMetres, feedback,
    @{Name='flags'; Expression={ $_.flags -join '|' }} |
    Export-Csv -LiteralPath (Join-Path $directory 'mainland-point-review.csv') -NoTypeInformation -Encoding utf8
$summary = [ordered]@{
    schemaVersion = 1; baselineDate = $baseline.snapshotDate
    evidenceSha256 = (Get-FileHash -LiteralPath $ReviewedPointsFile).Hash
    feedbackSha256 = (Get-FileHash -LiteralPath $FeedbackFile).Hash
    sites = $records.Count
    eligible = @($records | Where-Object eligible).Count
    needsReview = @($records | Where-Object { !$_.eligible }).Count
    flagCounts = @($records.flags | Group-Object | Sort-Object Name | ForEach-Object {
        [ordered]@{ flag = $_.Name; count = $_.Count }
    })
    disputed = @($records | Where-Object { $_.flags -contains 'destination-disputed' } |
        Select-Object siteId, waterCode, name, feedback)
    reviewedOutsideBaseline = @($evidence | Where-Object { !$_.code -or !$waterByCode.ContainsKey($_.code) } |
        Select-Object name, municipality, status)
}
[IO.File]::WriteAllText((Join-Path $directory 'mainland-point-review-summary.json'),
    ($summary | ConvertTo-Json -Depth 6) + "`n", [Text.UTF8Encoding]::new($false))
