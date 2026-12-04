[CmdletBinding(DefaultParameterSetName = 'Live')]
param(
    [Parameter(ParameterSetName = 'Live')]
    [ValidateRange(1, 1440)]
    [int]$Samples = 1,

    [Parameter(ParameterSetName = 'Live')]
    [ValidateRange(60, 3600)]
    [int]$IntervalSeconds = 120,

    [Parameter(Mandatory, ParameterSetName = 'Offline')]
    [string[]]$SnapshotFiles,

    [string]$LogPath,

    [Parameter(ParameterSetName = 'Live')]
    [switch]$PublishLocal
)

$ErrorActionPreference = 'Stop'
$viewerUrl = 'https://www.ipma.pt/pt/otempo/obs.dea/'
$seen = @{}
$previousFetch = $null
$previousUpdate = $null
$style = [Globalization.DateTimeStyles]::AssumeUniversal -bor [Globalization.DateTimeStyles]::AdjustToUniversal

function Read-LightningSnapshot($html) {
    $match = [regex]::Match($html, '(?m)^\s*var data = (?<json>\{[^\r\n]*\});\s*$')
    if (!$match.Success) { throw 'IPMA viewer did not contain its embedded lightning snapshot.' }
    $snapshot = $match.Groups['json'].Value | ConvertFrom-Json
    if ($snapshot.type -ne 'FeatureCollection' -or $snapshot.features -isnot [array] -or !$snapshot.update_date) {
        throw 'Unexpected IPMA lightning snapshot structure.'
    }
    return $snapshot
}

$offline = $PSCmdlet.ParameterSetName -eq 'Offline'
if ($offline) { $Samples = $SnapshotFiles.Count }
for ($sample = 0; $sample -lt $Samples; $sample++) {
    $report = [ordered]@{
        checkedAtUtc = $null
        mode = if ($offline) { 'offline' } else { 'live' }
        status = 'unavailable'
    }
    $localEvents = @{}
    try {
        if ($offline) {
            $html = Get-Content -LiteralPath $SnapshotFiles[$sample] -Raw
        } else {
            $html = curl.exe --fail --silent --show-error --max-time 20 $viewerUrl | Out-String
            if ($LASTEXITCODE -ne 0) { throw "IPMA request failed (curl exit $LASTEXITCODE)." }
        }
        $checked = [DateTimeOffset]::UtcNow
        $report.checkedAtUtc = $checked.ToString('o')
        $snapshot = Read-LightningSnapshot $html
        $updated = [DateTimeOffset]::Parse([string]$snapshot.update_date, [Globalization.CultureInfo]::InvariantCulture, $style)
        $newEvents = @(
            foreach ($feature in $snapshot.features) {
                if ($feature.geometry.type -ne 'Point' -or $feature.geometry.coordinates.Count -lt 2 -or !$feature.properties.time) {
                    continue
                }
                $occurred = [DateTimeOffset]::MinValue
                if (![DateTimeOffset]::TryParse([string]$feature.properties.time,
                    [Globalization.CultureInfo]::InvariantCulture, $style, [ref]$occurred)) { continue }
                $lon, $lat = $feature.geometry.coordinates[0..1]
                $key = "$($occurred.ToString('o'))|$lon|$lat|$($feature.properties.amplitude)"
                if ($PublishLocal -and $occurred -gt $checked.AddHours(-1) -and $occurred -le $checked) {
                    $localEvents[$key] = @{
                        instantMs = $occurred.ToUnixTimeMilliseconds()
                        latitude = $lat
                        longitude = $lon
                    }
                }
                if ($seen.ContainsKey($key)) { continue }
                $seen[$key] = $occurred
                [ordered]@{
                    occurredAtUtc = $occurred.ToString('o')
                    latitude = $lat
                    longitude = $lon
                    amplitudeKa = $feature.properties.amplitude
                    # The initial snapshot is historical. Subsequent samples bound first appearance between checks.
                    ageWhenFirstSeenSeconds = if (!$offline -and $null -ne $previousFetch -and $occurred -le $checked) {
                        [math]::Round(($checked - $occurred).TotalSeconds)
                    } else { $null }
                }
            }
        )
        $report.status = 'snapshot'
        $report.sourceUpdatedAtUtc = $updated.ToString('o')
        $report.sourceTimestampAdvanced = if ($null -ne $previousUpdate) { $updated -gt $previousUpdate }
        $report.sourceAgeSeconds = if (!$offline) { [math]::Round(($checked - $updated).TotalSeconds) }
        $report.previousSuccessfulCheckUtc = if ($null -ne $previousFetch) { $previousFetch.ToString('o') }
        $report.eventCount = $snapshot.features.Count
        $report.newEvents = $newEvents
        $previousFetch = $checked
        $previousUpdate = $updated
        foreach ($key in @($seen.Keys)) {
            if ($seen[$key] -lt $updated.AddHours(-25)) { $seen.Remove($key) }
        }
    } catch {
        $report.error = $_.Exception.Message
    }
    if (!$report.checkedAtUtc) { $report.checkedAtUtc = [DateTimeOffset]::UtcNow.ToString('o') }
    if ($PublishLocal) {
        $local = [ordered]@{
            status = $report.status
            checkedAtUtc = $report.checkedAtUtc
            sourceUpdatedAtUtc = $report.sourceUpdatedAtUtc
            events = @($localEvents.Values)
        }
        $target = Join-Path $PSScriptRoot 'lightning-local-current.json'
        $pending = Join-Path $PSScriptRoot ('.lightning-local-' + [guid]::NewGuid() + '.json')
        $backup = $pending + '.backup.json'
        try {
            $local | ConvertTo-Json -Compress -Depth 4 | Set-Content -LiteralPath $pending -Encoding utf8
            if ([IO.File]::Exists($target)) { [IO.File]::Replace($pending, $target, $backup) }
            else { [IO.File]::Move($pending, $target) }
        } finally {
            if ([IO.File]::Exists($pending)) { [IO.File]::Delete($pending) }
            if ([IO.File]::Exists($backup)) { [IO.File]::Delete($backup) }
        }
    }
    $line = $report | ConvertTo-Json -Compress -Depth 6
    if ($LogPath) { Add-Content -LiteralPath $LogPath -Value $line -Encoding utf8 }
    $line
    if ($sample + 1 -lt $Samples -and !$offline) { Start-Sleep -Seconds $IntervalSeconds }
}
