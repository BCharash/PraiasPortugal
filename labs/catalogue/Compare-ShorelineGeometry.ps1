[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$ShorelineFile,
    [Parameter(Mandatory)][string]$OutputDirectory,
    [string]$PointReviewFile = (Join-Path $PSScriptRoot '../../docs/inventory/mainland-point-review.csv')
)

$ErrorActionPreference = 'Stop'

function Get-NameKey([string]$Name) {
    $name = $Name.Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', ''
    $name = $name.ToLowerInvariant() -replace '^praia\s+(?:(?:da|das|de|do|dos)\s+)?', ''
    $name -replace '[^\p{L}\p{Nd}]', ''
}

function Test-Ring($Ring, [double]$X, [double]$Y) {
    $inside = $false
    for ($i = 1; $i -lt $Ring.Count; $i++) {
        $start = $Ring[$i - 1]
        $end = $Ring[$i]
        if (($start[1] -gt $Y) -ne ($end[1] -gt $Y)) {
            $crossing = $start[0] + ($Y - $start[1]) * ($end[0] - $start[0]) / ($end[1] - $start[1])
            if ($X -lt $crossing) { $inside = !$inside }
        }
    }
    $inside
}

function Test-Polygon($Rings, [double]$X, [double]$Y) {
    if (!(Test-Ring $Rings[0] $X $Y)) { return $false }
    for ($i = 1; $i -lt $Rings.Count; $i++) {
        if (Test-Ring $Rings[$i] $X $Y) { return $false }
    }
    $true
}

function Find-Labels([double]$X, [double]$Y, [string]$NameKey) {
    $inside = [Collections.Generic.List[object]]::new()
    $sameName = [Collections.Generic.List[object]]::new()
    foreach ($shape in $shapes) {
        $box = $shape.bounds
        # Approximately a kilometre: find name candidates for review only.
        if ($X -lt $box[0] - .012 -or $Y -lt $box[1] - .012 -or
            $X -gt $box[2] + .012 -or $Y -gt $box[3] + .012) { continue }
        if ($NameKey -in $shape.names) { $sameName.Add($shape) }
        if ($X -ge $box[0] -and $Y -ge $box[1] -and $X -le $box[2] -and $Y -le $box[3]) {
            foreach ($polygon in $shape.polygons) {
                if (Test-Polygon $polygon $X $Y) {
                    $inside.Add($shape)
                    break
                }
            }
        }
    }
    [pscustomobject]@{ inside = $inside.ToArray(); sameName = $sameName.ToArray() }
}

$geo = Get-Content -LiteralPath $ShorelineFile -Raw -Encoding utf8 | ConvertFrom-Json
if ($geo.type -ne 'FeatureCollection' -or !$geo.features.Count) {
    throw 'Expected a non-empty WGS84 GeoJSON FeatureCollection.'
}
$seenIds = @{}
$shapes = @(foreach ($feature in $geo.features) {
    $geometry = $feature.geometry
    $label = $feature.properties.name
    if (!$label -or $geometry.type -notin 'Polygon', 'MultiPolygon') { continue }
    $id = [string]$feature.properties.osmId
    if (!$id) { $id = [string]$feature.properties.'@osmId' }
    if (!$id) { $id = [string]$feature.properties.osm_id }
    if (!$id) { $id = [string]$feature.id }
    if (!$id -or $seenIds.ContainsKey($id)) { throw "Missing or duplicate shoreline ID: '$id'." }
    $seenIds.Add($id, $true)
    if ($geometry.type -eq 'Polygon') { $polygons = ,$geometry.coordinates }
    else { $polygons = $geometry.coordinates }
    $west = 180; $south = 90; $east = -180; $north = -90
    foreach ($polygon in $polygons) {
        if (!$polygon.Count) { throw "Empty polygon: $id." }
        foreach ($ring in $polygon) {
            if ($ring.Count -lt 4 -or $ring[0][0] -ne $ring[-1][0] -or $ring[0][1] -ne $ring[-1][1]) {
                throw "Invalid polygon ring: $id."
            }
            foreach ($vertex in $ring) {
                if ($vertex.Count -lt 2 -or [Math]::Abs($vertex[0]) -gt 180 -or [Math]::Abs($vertex[1]) -gt 90) {
                    throw "Invalid WGS84 position: $id."
                }
                $west = [Math]::Min([double]$west, $vertex[0]); $east = [Math]::Max([double]$east, $vertex[0])
                $south = [Math]::Min([double]$south, $vertex[1]); $north = [Math]::Max([double]$north, $vertex[1])
            }
        }
    }
    [pscustomobject]@{
        id = $id; label = $label; polygons = $polygons; bounds = @($west,$south,$east,$north)
        names = @(($label, $feature.properties.'name:pt', $feature.properties.alt_name -join ';') -split ';' |
            ForEach-Object { Get-NameKey $_ } | Where-Object { $_ } | Sort-Object -Unique)
    }
})
if (!$shapes.Count) { throw 'No labelled polygons in the shoreline data.' }

$review = @(Import-Csv -LiteralPath $PointReviewFile -Encoding utf8)
$results = @(foreach ($row in $review) {
    $key = Get-NameKey $row.name
    $matches = if ($row.sourceLongitude -and $row.sourceLatitude) {
        Find-Labels ([double]$row.sourceLongitude) ([double]$row.sourceLatitude) $key
    }
    $destination = if ($row.destinationLongitude -and $row.destinationLatitude) {
        Find-Labels ([double]$row.destinationLongitude) ([double]$row.destinationLatitude) $key
    }
    $sourceFlags = $row.flags -split '\|'
    $status = if ('destination-disputed' -in $sourceFlags) { 'disputed-destination' }
        elseif ($matches.inside.Count -gt 1) { 'overlapping-labels' }
        elseif ($matches.inside.Count -eq 1 -and $key -notin $matches.inside[0].names) { 'inside-different-label' }
        elseif ($matches.inside.Count -eq 1 -and $matches.sameName.Count -eq 1) {
            if ('source-point-is-sampling-point' -in $sourceFlags) { 'name-agrees-source-is-sampling-point' }
            elseif (@($sourceFlags | Where-Object {
                $_ -and $_ -notin 'no-independent-destination', 'shared-bathing-water'
            }).Count) { 'name-agrees-other-source-conflict' }
            else { 'name-and-polygon-agree' }
        }
        elseif ($matches.sameName.Count -gt 1) { 'multiple-nearby-name-matches' }
        elseif ($matches.sameName.Count -eq 1) { 'nearby-name-match-outside-polygon' }
        else { 'no-local-name-match' }
    [pscustomobject][ordered]@{
        siteId = $row.siteId; waterCode = $row.waterCode; municipality = $row.municipality; name = $row.name
        status = $status
        apaPinLabels = $matches.inside.label -join '|'; apaPinShorelineIds = $matches.inside.id -join '|'
        nearbySameNameIds = $matches.sameName.id -join '|'
        reviewedPinLabels = $destination.inside.label -join '|'; reviewedPinShorelineIds = $destination.inside.id -join '|'
        sourceFlags = $row.flags
    }
})
foreach ($group in ($results | Where-Object {
    $_.apaPinShorelineIds -and $_.apaPinShorelineIds -eq $_.nearbySameNameIds
} | Group-Object apaPinShorelineIds | Where-Object Count -gt 1)) {
    foreach ($row in ($group.Group | Where-Object status -eq 'name-and-polygon-agree')) {
        $row.status = 'multiple-apa-sites-claim-polygon'
    }
}

$directory = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)
$appData = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../data'))
if ($directory -ieq $appData -or $directory.StartsWith($appData + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Choose an audit output directory outside the live app data directory.'
}
$null = New-Item -ItemType Directory -Force -Path $directory
$results | Export-Csv -LiteralPath (Join-Path $directory 'mainland-shoreline-comparison.csv') -NoTypeInformation -Encoding utf8
$summary = [ordered]@{
    attribution = 'OpenStreetMap contributors (ODbL), https://www.openstreetmap.org/copyright'
    shorelineSha256 = (Get-FileHash -LiteralPath $ShorelineFile).Hash
    pointReviewSha256 = (Get-FileHash -LiteralPath $PointReviewFile).Hash
    labelledPolygons = $shapes.Count; sites = $results.Count
    statuses = @($results | Group-Object status | Sort-Object Name | ForEach-Object {
        [ordered]@{ status = $_.Name; count = $_.Count }
    })
    disputes = @($results | Where-Object status -eq 'disputed-destination')
}
[IO.File]::WriteAllText((Join-Path $directory 'mainland-shoreline-comparison-summary.json'),
    ($summary | ConvertTo-Json -Depth 6) + "`n", [Text.UTF8Encoding]::new($false))
