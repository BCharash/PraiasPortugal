$ErrorActionPreference = 'Stop'
$directory = Join-Path ([IO.Path]::GetTempPath()) "praias-catalogue-$([guid]::NewGuid())"
$null = New-Item -ItemType Directory -Path $directory
$output = Join-Path $directory 'result.json'
$registryFile = Join-Path $directory 'registry.json'
$annexFile = Join-Path $directory 'annex.csv'
$build = Join-Path $PSScriptRoot 'Build-PilotCatalogue.ps1'
$encoding = [Text.UTF8Encoding]::new($false)

function Read-Result {
    Get-Content -LiteralPath $output -Encoding utf8 -Raw | ConvertFrom-Json
}

try {
    $null = & $build -OutputFile $output
    $initial = Read-Result
    $initialHash = (Get-FileHash -LiteralPath $output).Hash
    $null = & $build -OutputFile $output
    if ((Get-FileHash -LiteralPath $output).Hash -ne $initialHash) {
        throw 'Identical inputs did not reproduce the same result.'
    }
    if ($initial.counts.identities -ne 173 -or $initial.counts.discoverable -ne 173 -or
        $initial.counts.matchedWaterLinks -ne 162 -or $initial.counts.reviewItems -ne 0) {
        throw 'Unexpected pilot coverage.'
    }
    $guincho = $initial.waterLinks | Where-Object code -eq 'PTCV7Q'
    if (@($initial.samplingPoints).Count -ne 1 -or $initial.samplingPoints[0].waterCodes.Count -ne 2 -or
        $guincho.printedCode -ne 'PTCV7' -or !$guincho.codeCorrectionSource) {
        throw 'Historical sampling evidence or the reviewed code correction was lost.'
    }

    $registry = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'pilot-registry.json') -Raw -Encoding utf8 | ConvertFrom-Json
    $rows = Import-Csv -LiteralPath (Join-Path $PSScriptRoot '../../docs/inventory/mainland-annex-i-2026-draft.csv') -Encoding utf8
    [Array]::Reverse($registry.beaches)
    [Array]::Reverse($rows)
    [IO.File]::WriteAllText($registryFile, ($registry | ConvertTo-Json -Depth 16), $encoding)
    $rows | Export-Csv -LiteralPath $annexFile -NoTypeInformation -Encoding utf8
    $null = & $build -RegistryFile $registryFile -AnnexFile $annexFile -OutputFile $output
    if ((Get-FileHash -LiteralPath $output).Hash -ne $initialHash) {
        throw 'Input row ordering changed the output.'
    }

    $duquesa = $registry.beaches | Where-Object legacyId -eq 'praia-da-duquesa'
    $duquesa.preferredName = 'Duquesa (test rename)'
    $duquesa.representativePoint.latitude += .00001
    [IO.File]::WriteAllText($registryFile, ($registry | ConvertTo-Json -Depth 16), $encoding)
    ($rows | Where-Object printed_water_code -ne 'PTCW2K') | Export-Csv -LiteralPath $annexFile -NoTypeInformation -Encoding utf8
    $null = & $build -RegistryFile $registryFile -AnnexFile $annexFile -OutputFile $output
    $changed = Read-Result
    $renamed = $changed.identities | Where-Object beachId -eq $duquesa.beachId
    $link = $changed.waterLinks | Where-Object code -eq 'PTCU7D'
    $missing = $changed.waterLinks | Where-Object code -eq 'PTCW2K'
    if ($renamed.preferredName -ne $duquesa.preferredName -or
        $renamed.representativePoint.latitude -ne $duquesa.representativePoint.latitude -or
        $link.beachId -ne $duquesa.beachId -or $link.status -ne 'matched') {
        throw 'The renamed beach or corrected pin lost its permanent identity or source link.'
    }
    if ($missing.status -ne 'missing-from-source' -or
        $missing.beachId -notin $changed.identities.beachId -or
        -not ($changed.review | Where-Object type -eq 'missing-from-source')) {
        throw 'An annual source omission retired an identity or escaped review.'
    }

    ($rows | Where-Object printed_water_code -eq 'PTCU7D').bathing_water_name = 'Conflicting source name'
    $rows | Export-Csv -LiteralPath $annexFile -NoTypeInformation -Encoding utf8
    $null = & $build -RegistryFile $registryFile -AnnexFile $annexFile -OutputFile $output
    $conflict = (Read-Result).waterLinks | Where-Object code -eq 'PTCU7D'
    if ($conflict.status -ne 'source-conflict' -or $conflict.beachId -ne $duquesa.beachId) {
        throw 'The source conflict was silently accepted or reassigned.'
    }
    'Pilot checks passed for repeat builds, row ordering, rename and coordinate changes, annual omission, and source conflict.'
} finally {
    foreach ($path in @($output, $registryFile, $annexFile)) {
        if ([IO.File]::Exists($path)) { [IO.File]::Delete($path) }
    }
    [IO.Directory]::Delete($directory)
}
