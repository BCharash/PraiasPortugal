[CmdletBinding()]
param(
    [string]$RegistryFile = (Join-Path $PSScriptRoot 'pilot-registry.json'),
    [string]$AnnexFile = (Join-Path $PSScriptRoot '../../docs/inventory/mainland-annex-i-2026-draft.csv'),
    [Parameter(Mandatory)][string]$OutputFile,
    [string]$AppCatalogueFile
)

$ErrorActionPreference = 'Stop'
$repository = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$registryPath = (Resolve-Path -LiteralPath $RegistryFile).Path
$annexPath = (Resolve-Path -LiteralPath $AnnexFile).Path
$outputPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputFile)
$legacyPath = Join-Path $repository 'data/beaches.json'
$protectedPaths = @($registryPath, $annexPath, $legacyPath, (Join-Path $repository 'data/areas.json'))
if ($outputPath -in $protectedPaths) {
    throw 'Choose a pilot output path separate from catalogue inputs and app data.'
}

$registry = Get-Content -LiteralPath $registryPath -Encoding utf8 -Raw | ConvertFrom-Json
if ($registry.schemaVersion -ne 1 -or $registry.sourceYear -ne 2026) {
    throw 'The pilot expects registry schema 1 and the 2026 Annex I snapshot.'
}

$legacyById = @{}
foreach ($beach in (Get-Content -LiteralPath $legacyPath -Encoding utf8 -Raw | ConvertFrom-Json)) {
    $legacyById.Add($beach.id, $beach)
}
$waterByCode = @{}
foreach ($row in (Import-Csv -LiteralPath $annexPath -Encoding utf8)) {
    if ($row.row_type -eq 'coded_water') {
        $waterByCode.Add($row.printed_water_code, $row)
    }
}
if (!$waterByCode.Count) { throw 'Annex I contains no coded bathing-water records.' }

$areaById = @{}
foreach ($area in $registry.areas) {
    if (($area.regionId -in @('algarve', 'lisboa') -or $null -ne $area.coastDirection) -and
        $area.coastDirection -cnotin @('south', 'east', 'mixed')) {
        throw "Invalid coast direction for area $($area.areaId)."
    }
    $areaById.Add($area.areaId, $area)
}

$identityById = @{}
$legacyClaims = @{}
$review = [Collections.Generic.List[object]]::new()
$identities = @(foreach ($beach in ($registry.beaches | Sort-Object beachId)) {
    $id = [guid]::Empty
    if (![guid]::TryParseExact($beach.beachId, 'D', [ref]$id) -or $id -eq [guid]::Empty) {
        throw "Invalid permanent ID for $($beach.preferredName)."
    }
    $area = $areaById[$beach.areaId]
    if (!$area -or !$beach.preferredName -or $beach.placeKind -notin @('beach', 'section')) {
        throw "Invalid discovery fields for $id."
    }
    if ($area.coastDirection -eq 'mixed') {
        if ($beach.coastDirection -cnotin @('south', 'east')) {
            throw "Choose south or east for $($beach.preferredName) in mixed area $($area.areaId)."
        }
    } elseif ($null -ne $beach.coastDirection) {
        throw "Set the coast direction on area $($area.areaId). Only mixed areas use beach-level directions."
    }
    if ($beach.legacyId) {
        $legacy = $legacyById[$beach.legacyId]
        if (!$legacy -or $legacy.municipality -ne $area.municipality) {
            throw "Unknown or conflicting legacy beach $($beach.legacyId)."
        }
        $legacyClaims.Add($beach.legacyId, $id)
    }
    $point = $beach.representativePoint
    if ($point) {
        if ($point.latitude -isnot [ValueType] -or $point.longitude -isnot [ValueType] -or
            $point.latitude -is [bool] -or $point.longitude -is [bool] -or
            [Math]::Abs($point.latitude) -gt 90 -or [Math]::Abs($point.longitude) -gt 180 -or !$point.source) {
            throw "Invalid representative point for $id."
        }
    } else {
        $review.Add([ordered]@{
            type = 'representative-point'; beachId = "$id"
            reason = 'Verify a representative beach pin before enabling discovery.'
        })
    }
    $identity = [ordered]@{
        beachId = "$id"; preferredName = $beach.preferredName; placeKind = $beach.placeKind
        areaId = $area.areaId; municipality = $area.municipality; timeZone = 'Europe/Lisbon'
        legacyId = $beach.legacyId; representativePoint = $point; discoverable = [bool]$point
    }
    if ($beach.coastDirection) {
        $identity.coastDirection = $beach.coastDirection
    }
    if ($beach.aliases) {
        $identity.aliases = @($beach.aliases)
    }
    if ($point) {
        $identity.representativePoint = [ordered]@{
            latitude = $point.latitude; longitude = $point.longitude
            source = $point.source; role = 'representative-beach'
        }
    }
    $identityById.Add("$id", $identity)
    $identity
})

$seenLinks = @{}
$codeCorrections = (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'mainland-review.json') -Raw -Encoding utf8 | ConvertFrom-Json).codeCorrections
$waterLinks = @(foreach ($link in ($registry.waterLinks | Sort-Object beachId, code)) {
    $identity = $identityById[$link.beachId]
    if (!$identity -or !$link.code -or !$link.expectedName -or !$link.scope) {
        throw "Invalid reviewed bathing-water link for $($link.beachId)."
    }
    $seenLinks.Add("$($link.beachId)/$($link.code)", $true)
    $correction = $codeCorrections | Where-Object { $_.gis -ceq $link.code -and $_.municipality -ceq $identity.municipality }
    $row = $waterByCode[$link.code]
    $usedCorrection = !$row -and $correction -and $waterByCode.ContainsKey($correction.printed)
    if ($usedCorrection) { $row = $waterByCode[$correction.printed] }
    $status = if (!$row) { 'missing-from-source' }
        elseif ($row.bathing_water_name -cne $link.expectedName -or $row.municipality -cne $identity.municipality) { 'source-conflict' }
        else { 'matched' }
    if ($status -ne 'matched') {
        $review.Add([ordered]@{ type = $status; beachId = $link.beachId; code = $link.code })
    }
    $resultLink = [ordered]@{
        beachId = $link.beachId; code = $link.code; year = $registry.sourceYear
        source = 'https://diariodarepublica.pt/dr/detalhe/portaria/204-a-2026-1102518728'
        scope = $link.scope; status = $status; observation = $row
    }
    if ($usedCorrection) {
        $resultLink.printedCode = $correction.printed
        $resultLink.codeCorrectionSource = $correction.source
    }
    $resultLink
})

$caseIds = @{}
foreach ($case in ($registry.identityReviews | Sort-Object caseId)) {
    $caseIds.Add($case.caseId, $true)
    foreach ($id in $case.legacyIds) {
        if (!$legacyById.ContainsKey($id) -or $legacyClaims.ContainsKey($id)) {
            throw "Invalid or already assigned legacy candidate $id in $($case.caseId)."
        }
    }
    $review.Add([ordered]@{
        type = 'identity'; caseId = $case.caseId; legacyIds = $case.legacyIds
        candidateWaterCodes = $case.candidateWaterCodes; candidates = $case.candidates
        reason = $case.reason; source = $case.source
    })
}

$result = [ordered]@{
    schemaVersion = 1; scope = 'mainland-pilot'; sourceYear = $registry.sourceYear
    counts = [ordered]@{
        identities = $identities.Count
        discoverable = @($identities | Where-Object { $_.discoverable }).Count
        matchedWaterLinks = @($waterLinks | Where-Object { $_.status -eq 'matched' }).Count
        reviewItems = $review.Count
    }
    areas = @($registry.areas | Sort-Object areaId)
    identities = $identities
    waterLinks = $waterLinks
    samplingPoints = @($registry.samplingPoints | Sort-Object pointKey)
    review = $review.ToArray()
}

function Write-CatalogueJson($Value, [string]$Path) {
    $json = $Value | ConvertTo-Json -Depth 16
    $temporary = "$Path.$([guid]::NewGuid()).tmp"
    try {
        [IO.File]::WriteAllText($temporary, "$json`n", [Text.UTF8Encoding]::new($false))
        if ([IO.File]::Exists($Path)) {
            [IO.File]::Replace($temporary, $Path, [System.Management.Automation.Language.NullString]::Value)
        } else {
            [IO.File]::Move($temporary, $Path)
        }
    } finally {
        if ([IO.File]::Exists($temporary)) { [IO.File]::Delete($temporary) }
    }
}

if ($AppCatalogueFile) {
    $appPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($AppCatalogueFile)
    if ($appPath -in $protectedPaths -or $appPath -eq $outputPath) {
        throw 'Choose an app catalogue path separate from the inputs and review output.'
    }
    $publicBeaches = @($identities | Where-Object { $_.discoverable })
    if (!$publicBeaches.Count -or @($legacyById.Keys | Where-Object { $_ -notin $publicBeaches.legacyId }).Count) {
        throw 'The app catalogue must cover every legacy beach before replacing it.'
    }
    $appCatalogue = [ordered]@{
        schemaVersion = $result.schemaVersion
        areas = @($result.areas | Where-Object { $_.areaId -in $publicBeaches.areaId })
        identities = $publicBeaches
    }
    Write-CatalogueJson $appCatalogue $appPath
}
Write-CatalogueJson $result $outputPath
Write-Output "Wrote $($identities.Count) pilot identities and $($review.Count) review items to $outputPath"
