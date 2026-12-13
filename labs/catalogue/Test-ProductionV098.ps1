param(
    [Parameter(Mandatory = $true)]
    [string]$ArchivePath
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $ArchivePath).Path)
$sha = [Security.Cryptography.SHA256]::Create()
$errors = [Collections.Generic.List[string]]::new()

function Read-ArchiveJson($name) {
    $reader = [IO.StreamReader]::new($archive.GetEntry($name).Open())
    try { $reader.ReadToEnd() | ConvertFrom-Json }
    finally { $reader.Dispose() }
}

try {
    $manifest = Read-ArchiveJson 'manifest.json'
    $validation = Read-ArchiveJson 'validation.json'
    foreach ($entry in $manifest.PSObject.Properties) {
        $file = $archive.GetEntry($entry.Name)
        if (!$file -or $file.Length -ne $entry.Value.bytes) {
            $errors.Add("Missing file or size mismatch: $($entry.Name)")
            continue
        }
        $stream = $file.Open()
        try { $hash = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '') }
        finally { $stream.Dispose() }
        if ($hash -ne $entry.Value.sha256) { $errors.Add("Hash mismatch: $($entry.Name)") }
    }

    $identities = @{}
    $areas = @{}
    $coverage = foreach ($scope in 'mainland', 'mainland-inland', 'azores', 'madeira') {
        $catalogue = Read-ArchiveJson "$scope-catalogue.json"
        $resolved = (Read-ArchiveJson "$scope-resolved-attributes.json").byBeachId
        $hydrology = (Read-ArchiveJson "$scope-hydrology-consolidated-evidence.json").byBeachId
        $index = (Read-ArchiveJson "$scope-record-index.json").byBeachId
        $scopeIds = @{}
        foreach ($area in $catalogue.areas) {
            if ($areas.ContainsKey($area.areaId)) { $errors.Add("Duplicate area: $($area.areaId)") }
            $areas[$area.areaId] = $scope
        }
        $missingHydrology = foreach ($beach in $catalogue.identities) {
            $id = $beach.beachId
            $uuid = [guid]::Empty
            if (![guid]::TryParseExact($id, 'D', [ref]$uuid) -or $identities.ContainsKey($id)) {
                $errors.Add("Invalid or duplicate UUID: $id")
            }
            $identities[$id] = $beach
            $scopeIds[$id] = $true
            if ($areas[$beach.areaId] -ne $scope) { $errors.Add("Invalid area for $id") }
            $point = $beach.representativePoint
            if ($null -eq $point.latitude -or $null -eq $point.longitude -or
                !([math]::Abs($point.latitude) -le 90) -or !([math]::Abs($point.longitude) -le 180)) {
                $errors.Add("Invalid representative point for $id")
            }
            if (!$resolved.PSObject.Properties[$id]) { $errors.Add("Missing resolved attributes for $id") }
            $record = $index.PSObject.Properties[$id]
            if (!$record) { $errors.Add("Missing record index for $id") }
            $hasHydrology = $null -ne $hydrology.PSObject.Properties[$id]
            if ($record -and [bool]$record.Value.'hydrology-consolidated-evidence.json' -ne $hasHydrology) {
                $errors.Add("Hydrology index mismatch for $id")
            }
            if (!$hasHydrology) { $id }
        }
        foreach ($sidecar in $resolved, $hydrology, $index) {
            foreach ($record in $sidecar.PSObject.Properties) {
                if (!$scopeIds.ContainsKey($record.Name)) { $errors.Add("Orphan record in ${scope}: $($record.Name)") }
            }
        }
        if ($scopeIds.Count -ne $validation.counts.$scope.identities) {
            $errors.Add("Unexpected catalogue count for $scope")
        }
        [pscustomobject]@{
            catalogue = $scope
            identities = $scopeIds.Count
            resolved = @($resolved.PSObject.Properties).Count
            missingHydrology = @($missingHydrology)
        }
    }

    foreach ($beach in $identities.Values) {
        $id = $beach.beachId
        if ($beach.identityRole -eq 'section') {
            $parent = $identities[$beach.parentBeachId]
            if ($parent.identityRole -ne 'parent' -or $parent.sectionBeachIds -notcontains $id -or $beach.sectionBeachIds) {
                $errors.Add("Invalid section relationship for $id")
            }
        } elseif ($beach.identityRole -eq 'parent') {
            if ($beach.parentBeachId -or !$beach.sectionBeachIds -or
                @($beach.sectionBeachIds | Sort-Object -Unique).Count -ne $beach.sectionBeachIds.Count) {
                $errors.Add("Invalid parent relationship for $id")
            }
            foreach ($sectionId in $beach.sectionBeachIds) {
                $section = $identities[$sectionId]
                if ($section.identityRole -ne 'section' -or $section.parentBeachId -ne $id) {
                    $errors.Add("Invalid child $sectionId for $id")
                }
            }
        } elseif ($beach.parentBeachId -or $beach.sectionBeachIds -or
            ($beach.identityRole -and $beach.identityRole -ne 'independent')) {
            $errors.Add("Unexpected relationship or role for $id")
        }
    }

    $hydrologyGaps = @($coverage | ForEach-Object { $_.missingHydrology })
    if (Compare-Object @($validation.newSections | Sort-Object) @($hydrologyGaps | Sort-Object)) {
        $errors.Add('Hydrology gaps differ from the documented new sections.')
    }
    foreach ($id in $validation.newSections) {
        $section = $identities[$id]
        if ($section.identityRole -ne 'section' -or $section.representativePoint.verificationStatus -ne 'provisional-source-point') {
            $errors.Add("Expected a provisional section pin for $id")
        }
    }

    $shipped = Get-Content -Raw -Encoding UTF8 (Join-Path $root 'data/mainland-catalogue.json') | ConvertFrom-Json
    $pinDifferences = foreach ($existing in $shipped.identities) {
        $incoming = $identities[$existing.beachId]
        if (!$incoming -or $existing.legacyId -cne $incoming.legacyId) {
            $errors.Add("Missing UUID or changed legacy mapping for $($existing.beachId)")
            continue
        }
        $latitudeDelta = $incoming.representativePoint.latitude - $existing.representativePoint.latitude
        $longitudeDelta = $incoming.representativePoint.longitude - $existing.representativePoint.longitude
        if ($latitudeDelta -ne 0 -or $longitudeDelta -ne 0) {
            if ([math]::Max([math]::Abs($latitudeDelta), [math]::Abs($longitudeDelta)) -gt 1e-12) {
                $errors.Add("Coordinate difference requires review for $($existing.beachId)")
            }
            [pscustomobject]@{
                id = $existing.beachId
                name = $existing.preferredName
                latitudeDelta = $latitudeDelta
                longitudeDelta = $longitudeDelta
            }
        }
    }

    [pscustomobject]@{
        revision = git -C $root rev-parse HEAD
        manifestEntries = @($manifest.PSObject.Properties).Count
        currentIdentities = $shipped.identities.Count
        legacyMappings = @($shipped.identities | Where-Object legacyId).Count
        parentCount = @($identities.Values | Where-Object identityRole -eq 'parent').Count
        sectionCount = @($identities.Values | Where-Object identityRole -eq 'section').Count
        coverage = @($coverage)
        pinDifferences = @($pinDifferences)
        errors = @($errors.ToArray())
    } | ConvertTo-Json -Depth 6
    if ($errors.Count) { exit 1 }
}
finally {
    $sha.Dispose()
    $archive.Dispose()
}
