[CmdletBinding(DefaultParameterSetName='Municipality')]
param(
    [Parameter(Mandatory, ParameterSetName='Municipality')][string]$Municipality,
    [Parameter(Mandatory, ParameterSetName='Municipality')][string]$AreaId,
    [Parameter(Mandatory, ParameterSetName='Mainland')][switch]$Mainland,
    [Parameter(Mandatory)][string]$ShorelineFile,
    [Parameter(Mandatory)][string]$OutputFile
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'ShorelineGeometry.ps1')

function Get-DistanceSquared($First, $Second) {
    $meanLatitude = ($First[0] + $Second[0]) / 2
    $north = ($First[0] - $Second[0]) * 111195
    $east = ($First[1] - $Second[1]) * 111195 * [Math]::Cos($meanLatitude * [Math]::PI / 180)
    $north * $north + $east * $east
}

function Get-LabelWords([string]$Label) {
    $words = ($Label.Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', '').ToLowerInvariant()
    $words = $words -replace '\bst[.]?\s+', 'santo ' -replace '\bs[.]\s*', 'sao '
    $words = ($words -replace '[^a-z0-9]+', ' ').Trim()
    $words -replace '^praia\s+(?:(?:da|das|de|do|dos)\s+)?', ''
}

function Get-LabelReviewGroup([string]$Name, [string]$Label) {
    $apa = Get-LabelWords $Name
    $shoreline = Get-LabelWords $Label
    if ($apa -eq $shoreline) { return 'same-name-after-normalization' }
    if (($apa -replace ' (norte|sul|nascente|poente|centro)$', '') -eq $shoreline) {
        return 'named-section-with-whole-beach-label'
    }
    'distinct-label-needs-evidence'
}

function Get-InteriorPoint($Geometry, $Near) {
    $polygons = $Geometry.coordinates
    if ($Geometry.type -eq 'Polygon') { $polygons = ,$polygons }
    $best = $null
    $bestDistanceSquared = 500 * 500
    foreach ($polygon in $polygons) {
        $latitudes = @($polygon | ForEach-Object { $_ | ForEach-Object { $_[1] } } | Sort-Object -Unique)
        for ($row = 1; $row -lt $latitudes.Count; $row++) {
            # At a latitude between vertices, pairs of crossings bound interior segments.
            $y = ($latitudes[$row - 1] + $latitudes[$row]) / 2
            if ([Math]::Abs($y - $Near[0]) * 111195 -ge 500) { continue }
            $crossings = @(foreach ($ring in $polygon) {
                for ($i = 1; $i -lt $ring.Count; $i++) {
                    $a = $ring[$i - 1]; $b = $ring[$i]
                    if (($a[1] -gt $y) -ne ($b[1] -gt $y)) {
                        $a[0] + ($y - $a[1]) * ($b[0] - $a[0]) / ($b[1] - $a[1])
                    }
                }
            })
            $orderedCrossings = @($crossings | Sort-Object)
            for ($i = 1; $i -lt $orderedCrossings.Count; $i += 2) {
                $west = $orderedCrossings[$i - 1]; $east = $orderedCrossings[$i]
                if ($east -le $west) { continue }
                $point = @($y, (($west + $east) / 2))
                $distanceSquared = Get-DistanceSquared $point $Near
                if ($distanceSquared -lt $bestDistanceSquared) {
                    $best = $point
                    $bestDistanceSquared = $distanceSquared
                }
            }
        }
    }
    $best
}
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$inventory = Join-Path $root 'docs/inventory'
$output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputFile)
$dataPrefix = (Join-Path $root 'data') + [IO.Path]::DirectorySeparatorChar
if ($output.StartsWith($dataPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Choose a review output outside the app data directory.'
}
$summary = Get-Content (Join-Path $inventory 'mainland-shoreline-comparison-summary.json') -Raw -Encoding utf8 | ConvertFrom-Json
if ((Get-FileHash -LiteralPath $ShorelineFile).Hash -ne $summary.shorelineSha256) {
    throw 'The shoreline snapshot must match the comparison report.'
}
$pointFile = Join-Path $inventory 'mainland-point-review.csv'
if ((Get-FileHash -LiteralPath $pointFile).Hash -ne $summary.pointReviewSha256) {
    throw 'The point review must match the shoreline comparison report.'
}
$registry = Get-Content (Join-Path $PSScriptRoot 'pilot-registry.json') -Raw -Encoding utf8 | ConvertFrom-Json
$feedbackBySite = Get-Content (Join-Path $PSScriptRoot 'municipal-pin-feedback.json') -Raw -Encoding utf8 | ConvertFrom-Json
$identityReviews = Get-Content (Join-Path $PSScriptRoot 'mainland-review.json') -Raw -Encoding utf8 | ConvertFrom-Json
$identityBySite = @{}
foreach ($decision in $identityReviews.siteIdentityReviews) { $identityBySite.Add($decision.siteId, $decision) }
$area = $registry.areas | Where-Object areaId -eq $AreaId
if (!$Mainland -and (!$area -or $area.municipality -ne $Municipality)) { throw 'Choose a matching registry area and municipality.' }
$waters = @{}
foreach ($row in (Import-Csv (Join-Path $inventory 'mainland-water-reconciliation.csv') -Encoding utf8)) {
    $waters.Add($row.gis_code, $row)
}
$points = @{}
foreach ($row in (Import-Csv $pointFile -Encoding utf8)) { $points.Add($row.siteId, $row) }
$shapes = @{}
$boundedPolygons = [Collections.Generic.List[object]]::new()
$geo = Get-Content -LiteralPath $ShorelineFile -Raw -Encoding utf8 | ConvertFrom-Json
foreach ($shape in $geo.features) {
    $id = [string]$shape.properties.osmId
    if (!$id) { $id = [string]$shape.properties.'@osmId' }
    if (!$id) { $id = [string]$shape.properties.osm_id }
    if (!$id) { $id = [string]$shape.id }
    $shapes.Add($id, $shape)
    if ($Mainland) {
        $polygons = $shape.geometry.coordinates
        if ($shape.geometry.type -eq 'Polygon') { $polygons = ,$polygons }
        foreach ($polygon in $polygons) {
            $west = 180.0; $east = -180.0; $south = 90.0; $north = -90.0
            foreach ($vertex in $polygon[0]) {
                $west = [Math]::Min($west, $vertex[0]); $east = [Math]::Max($east, $vertex[0])
                $south = [Math]::Min($south, $vertex[1]); $north = [Math]::Max($north, $vertex[1])
            }
            $boundedPolygons.Add(@{ id=$id; rings=$polygon; west=$west; east=$east; south=$south; north=$north })
        }
    }
}
$cases = @(Import-Csv (Join-Path $inventory 'mainland-shoreline-comparison.csv') -Encoding utf8 |
    Where-Object { $Mainland -or $_.municipality -eq $Municipality } | Sort-Object municipality, siteId)
if (!$cases.Count) { throw 'No reconciled sites for this municipality.' }
$shapeClaims = @{}
foreach ($case in $cases) {
    foreach ($shapeId in ($case.nearbySameNameIds -split '\|' | Where-Object { $_ })) {
        $shapeClaims[$shapeId]++
    }
}
$scopeWaters = @($waters.Values | Where-Object { $Mainland -or $_.municipality -eq $Municipality } |
    Sort-Object municipality, gis_code)

# Draft IDs are reproducible for review. Once accepted, persist the ID in the registry.
$hash = [Security.Cryptography.SHA256]::Create()
try {
    $review = @(foreach ($case in $cases) {
        $water = $waters[$case.waterCode]
        $apa = $points[$case.siteId]
        $links = @($registry.waterLinks | Where-Object code -eq $case.waterCode)
        $identity = $identityBySite[$case.siteId]
        $identityMatched = $identity -and $case.status -eq 'inside-different-label' -and
            $identity.waterCode -eq $case.waterCode -and $identity.municipality -eq $case.municipality -and
            $identity.apaName -ceq $case.name -and $identity.shorelineId -eq $case.apaPinShorelineIds -and
            $identity.shorelineLabel -ceq $case.apaPinLabels
        $automaticMatch = $case.status -eq 'name-and-polygon-agree' -and $case.apaPinShorelineIds -eq $case.nearbySameNameIds
        $clean = ($automaticMatch -or $identityMatched) -and $water.apa_beach_sites -eq '1' -and
            $water.municipality -eq $case.municipality
        $reason = $case.status
        if ($identity -and !$identityMatched) { $reason = 'reviewed-identity-source-evidence-changed' }
        if ($case.status -eq 'name-and-polygon-agree' -and !$clean) { $reason = 'site-or-designation-scope-needs-review' }
        $apaSite = $(if ($apa.sourceLatitude -and $apa.sourceLongitude) { @([double]$apa.sourceLatitude, [double]$apa.sourceLongitude) })
        $sampling = $(if ($water.sampling_latitude -and $water.sampling_longitude) { @([double]$water.sampling_latitude, [double]$water.sampling_longitude) })
        $samplingDistanceSquared = $null
        if ($apaSite -and $sampling) {
            $samplingDistanceSquared = Get-DistanceSquared $apaSite $sampling
        }
        $status = 'review'
        $candidate = $null
        $shape = $null
        $existing = @($registry.beaches | Where-Object { $_.beachId -in $links.beachId })
        if ($clean) {
            $shape = $shapes[$case.apaPinShorelineIds]
            if (!$shape -or !$apa.sourceLatitude -or !$apa.sourceLongitude) { throw "Missing evidence for site $($case.siteId)." }
            if ($existing.Count -eq 1) {
                $status = 'retained'
                $reason = 'existing-registry-link'
            } elseif ($null -ne $samplingDistanceSquared -and $samplingDistanceSquared -lt 25) {
                $reason = 'apa-site-and-sampling-point-coincide-within-five-metres'
            } elseif ($Mainland -and $null -ne $samplingDistanceSquared -and $samplingDistanceSquared -gt 1000000) {
                $reason = 'apa-site-and-sampling-point-separated-by-more-than-one-kilometre'
            } elseif (!$existing.Count -and !($registry.beaches | Where-Object { $_.preferredName -eq $case.apaPinLabels })) {
                $status = 'candidate'
                $reason = 'unique-named-polygon-and-single-apa-site'
                $draftId = $null
                if (!$Mainland) {
                    $bytes = $hash.ComputeHash([Text.Encoding]::UTF8.GetBytes("PraiasPortugal/municipal-draft/APA-site/$($case.siteId)"))
                    $hex = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
                    $draftId = '{0}-{1}-8{2}-8{3}-{4}' -f $hex.Substring(0,8), $hex.Substring(8,4),
                        $hex.Substring(13,3), $hex.Substring(17,3), $hex.Substring(20,12)
                }
                $candidate = [ordered]@{
                    beachId = $draftId; preferredName = $case.apaPinLabels; placeKind = 'beach'; areaId = $AreaId
                    representativePoint = [ordered]@{
                        latitude = [double]$apa.sourceLatitude; longitude = [double]$apa.sourceLongitude
                        source = 'https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0'
                    }
                }
            } else {
                $reason = 'possible-existing-identity'
            }
        }
        $feedback = $feedbackBySite.PSObject.Properties[$case.siteId].Value
        $reviewNote = $null
        if ($feedback -and $candidate -and $feedback.waterCode -eq $case.waterCode -and
            $feedback.latitude -eq [Math]::Round($apaSite[0], 6) -and $feedback.longitude -eq [Math]::Round($apaSite[1], 6)) {
            $reviewNote = $feedback.note
        }
        $provisionalPoint = $null
        $nearbyShapeId = $case.nearbySameNameIds
        if ($Mainland -and $case.status -eq 'nearby-name-match-outside-polygon' -and !$existing.Count -and
            $apaSite -and $water.apa_beach_sites -eq '1' -and $water.municipality -eq $case.municipality -and
            $nearbyShapeId -and $shapeClaims[$nearbyShapeId] -eq 1 -and $shapes.ContainsKey($nearbyShapeId)) {
            $provisionalPoint = Get-InteriorPoint $shapes[$nearbyShapeId].geometry $apaSite
            if ($provisionalPoint) {
                $y, $x = $provisionalPoint
                $overlap = $boundedPolygons | Where-Object {
                    $_.id -ne $nearbyShapeId -and $x -ge $_.west -and $x -le $_.east -and
                    $y -ge $_.south -and $y -le $_.north -and (Test-Polygon $_.rings $x $y)
                } | Select-Object -First 1
                if ($overlap) {
                    $provisionalPoint = $null
                    $reason = 'proposed-point-intersects-another-shoreline-polygon'
                } else {
                    $status = 'geometry'
                    $reason = 'provisional-point-in-unique-nearby-named-polygon'
                }
            }
        }
        [ordered]@{
            siteId = $case.siteId; waterCode = $case.waterCode; waterName = $water.bathing_water
            municipality = $case.municipality; shorelineLabel = $case.apaPinLabels
            name = $case.name; status = $status; reason = $reason
            apaSite = $apaSite; sampling = $sampling
            samplingDistanceMetres = $(if ($null -ne $samplingDistanceSquared) { [Math]::Round([Math]::Sqrt($samplingDistanceSquared)) } else { $null })
            existing = $existing
            shorelineId = $case.apaPinShorelineIds
            nearbyShorelineIds = $case.nearbySameNameIds
            reviewNote = $reviewNote
            identityReview = $(if ($identityMatched) { $identity } else { $null })
            provisionalPoint = $provisionalPoint
            candidate = $candidate
        }
    })
} finally {
    $hash.Dispose()
}
$observedCodes = @{}
foreach ($entry in $review) {
    if ($entry.waterCode) { $observedCodes[$entry.waterCode] = $true }
}
$missing = @($scopeWaters | Where-Object { !$observedCodes.ContainsKey($_.gis_code) })
$queue = @($review | Where-Object status -eq 'review')
$queueGroups = @($queue | Group-Object { $_.reason } | Sort-Object @{Expression='Count';Descending=$true}, Name |
    ForEach-Object { [ordered]@{ reason = $_.Name; sites = $_.Count } })
$labelConflicts = @($queue | Where-Object { $_.reason -eq 'inside-different-label' -and $_.shorelineLabel } |
    Group-Object { $_.municipality }, { $_.name }, { $_.shorelineLabel } | Sort-Object @{Expression='Count';Descending=$true}, Name |
    ForEach-Object {
        $example = $_.Group[0]
        [ordered]@{
            municipality = $example.municipality; apaName = $example.name; shorelineLabel = $example.shorelineLabel
            reviewGroup = Get-LabelReviewGroup $example.name $example.shorelineLabel
            siteIds = @($_.Group | ForEach-Object { $_.siteId })
        }
    })
$candidates = @($review | Where-Object { $_.status -eq 'candidate' })
$existingApp = Get-Content (Join-Path $root 'data/mainland-catalogue.json') -Raw -Encoding utf8 | ConvertFrom-Json
$officialCodes = @($scopeWaters | ForEach-Object { $_.gis_code })
$inScopeLinkedCodes = @($registry.waterLinks | Where-Object code -in $officialCodes |
    Select-Object -ExpandProperty code -Unique)
$report = [ordered]@{
    municipality = $(if ($Mainland) { 'Mainland Portugal' } else { $Municipality }); areaId = $AreaId; sourceYear = 2026
    shorelineAttribution = 'OpenStreetMap contributors (ODbL), https://www.openstreetmap.org/copyright'
    shorelineSha256 = $summary.shorelineSha256
    counts = [ordered]@{
        sites = $review.Count; candidates = $candidates.Count
        provisionalGeometryPins = @($review | Where-Object { $_.status -eq 'geometry' }).Count
        reviewedLabelMatches = @($review | Where-Object { $_.identityReview }).Count
        retained = @($review | Where-Object { $_.status -eq 'retained' }).Count
        review = $queue.Count
        officialDesignations = $scopeWaters.Count
        designationsWithSite = $scopeWaters.Count - $missing.Count
        designationsWithoutSite = $missing.Count
        designationsLinkedInRegistry = $inScopeLinkedCodes.Count
        appBeachCount = $existingApp.identities.Count
    }
    exceptionGroups = $queueGroups
    possibleAliasOrSectionConflicts = $labelConflicts
    labelConflictGroups = @($labelConflicts | Group-Object { $_.reviewGroup } | Sort-Object Name |
        ForEach-Object {
            [ordered]@{ reason = $_.Name; sites = @($_.Group | ForEach-Object { $_.siteIds }).Count }
        })
    designationsWithoutSite = @($missing | ForEach-Object {
        [ordered]@{ waterCode = $_.gis_code; waterName = $_.bathing_water; municipality = $_.municipality }
    })
    batch = $(if ($Mainland) { $null } else { [ordered]@{
        beaches = @($candidates | ForEach-Object { $_.candidate })
        waterLinks = @($candidates | ForEach-Object {
            [ordered]@{ beachId = $_.candidate.beachId; code = $_.waterCode; expectedName = $_.waterName; scope = 'named-beach' }
        })
    } })
    cases = $review
}
[IO.File]::WriteAllText($output, ($report | ConvertTo-Json -Depth 35) + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
Write-Output ("{0}: {1} candidates, {2} retained, {3} exceptions" -f $report.municipality, $report.counts.candidates, $report.counts.retained, $report.counts.review)
