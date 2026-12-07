[CmdletBinding()]
param([Parameter(Mandatory)][string]$BaselineDirectory)

$ErrorActionPreference = 'Stop'
$work = Join-Path ([IO.Path]::GetTempPath()) "praias-catalogue-2c-$([guid]::NewGuid())"
$null = New-Item -ItemType Directory -Path $work
$compare = Join-Path $PSScriptRoot 'Compare-MainlandSnapshots.ps1'
$unchanged = Join-Path $work 'unchanged.json'
$changed = Join-Path $work 'changed.json'
$repeat = Join-Path $work 'repeat.json'

function Assert($Condition, [string]$Message) {
    if (!$Condition) { throw $Message }
}

function Read-Json([string]$Path) {
    Get-Content -LiteralPath $Path -Raw -Encoding utf8 | ConvertFrom-Json
}

function Write-Json([string]$Path, $Value) {
    $Value | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $Path -Encoding utf8
}

& $compare -BaselineDirectory $BaselineDirectory -CandidateDirectory $BaselineDirectory -CandidateDate 2026-12-05 -OutputFile $unchanged
$original = Read-Json $unchanged
Assert (!$original.changes.Count -and !$original.reviewQueue.Count) 'Unchanged snapshot reported differences.'

foreach ($file in 'apa-water.json', 'apa-beach.json', 'apa-beach-attributes.json', 'apa-beach-layer.json') {
    Copy-Item -LiteralPath (Join-Path $BaselineDirectory $file) -Destination $work
}
$annex = Import-Csv (Join-Path $PSScriptRoot '../../docs/inventory/mainland-annex-i-2026-draft.csv') -Encoding utf8
$duquesa = $annex | Where-Object printed_water_code -eq 'PTCU7D'
$duquesa.bathing_water_name = 'Duquesa corrected test name'
$duquesa.season_end = '2026-10-15'
$section = $annex | Where-Object row_type -eq 'named_continuation' | Select-Object -First 1
$parent = $annex | Where-Object {
    $_.row_type -eq 'coded_water' -and $_.municipality -eq $section.municipality -and
    $_.annex_i_row -ne $section.candidate_parent_row
} | Select-Object -First 1
Assert $parent 'Section fixture needs a second parent in the same municipality.'
$section.candidate_parent_row = $parent.annex_i_row
$section.candidate_parent_code = $parent.printed_water_code
$candidateAnnex = Join-Path $work 'candidate-annex.csv'
$annex | Where-Object printed_water_code -ne 'PTCT3X' | Export-Csv -LiteralPath $candidateAnnex -NoTypeInformation -Encoding utf8

$waterPath = Join-Path $work 'apa-water.json'
$water = Read-Json $waterPath
($water.features | Where-Object { $_.attributes.codigo -eq 'PTCU7D' }).geometry.x += .001
$guincho = ($water.features | Where-Object { $_.attributes.codigo -eq 'PTCV7Q' }) | ConvertTo-Json -Depth 10 | ConvertFrom-Json
$guincho.attributes.codigo = 'PTCV7'
$water.features += $guincho
Write-Json $waterPath $water

$beachPath = Join-Path $work 'apa-beach.json'
$attributePath = Join-Path $work 'apa-beach-attributes.json'
$beaches = Read-Json $beachPath
$attributes = Read-Json $attributePath
$site = $beaches.features | Where-Object { $_.attributes.codigo_agua_balnear -eq 'PTCU7D' } | Select-Object -First 1
$site.geometry.y += .001
$siteId = $site.attributes.codigo_praia
$addedSite = $site | ConvertTo-Json -Depth 10 | ConvertFrom-Json
$addedSite.attributes.codigo_praia = '2C-test-added-site'
$addedAttributes = ($attributes.features | Where-Object { $_.attributes.codigo_praia -eq $siteId }) | ConvertTo-Json -Depth 10 | ConvertFrom-Json
$addedAttributes.attributes.codigo_praia = $addedSite.attributes.codigo_praia
$beaches.features += $addedSite
$attributes.features += $addedAttributes
$removedSite = $beaches.features | Where-Object { $_.attributes.codigo_agua_balnear -eq 'PTCT3X' } | Select-Object -First 1
Assert $removedSite 'The removal fixture needs an existing APA beach site.'
$removedId = $removedSite.attributes.codigo_praia
$beaches.features = @($beaches.features | Where-Object { $_.attributes.codigo_praia -ne $removedId })
$attributes.features = @($attributes.features | Where-Object { $_.attributes.codigo_praia -ne $removedId })
Write-Json $beachPath $beaches
Write-Json $attributePath $attributes

$arguments = @{
    BaselineDirectory = $BaselineDirectory; CandidateDirectory = $work
    CandidateDate = '2026-12-07'; CandidateAnnexFile = $candidateAnnex
}
& $compare @arguments -OutputFile $changed
& $compare @arguments -OutputFile $repeat
$diff = Read-Json $changed
Assert ((Get-FileHash $changed).Hash -eq (Get-FileHash $repeat).Hash) 'Repeat report changed.'
$annual = $diff.changes | Where-Object record -eq 'annual:PTCU7D'
Assert (($annual.fields.field -contains 'name') -and ($annual.fields.field -contains 'seasonEnd')) 'Rename or season change was missed.'
Assert (($diff.changes | Where-Object record -eq 'annual:PTCT3X').action -eq 'absent-from-candidate') 'Annual omission was missed.'
Assert (!($diff.changes | Where-Object record -eq 'water:PTCT3X')) 'Annual omission affected the independent APA water record.'
Assert (($diff.changes | Where-Object record -eq 'water:PTCU7D').fields.field -contains 'samplingPoint') 'Sampling point change was missed.'
Assert (($diff.changes | Where-Object record -eq "site:$siteId").fields.field -contains 'sourcePoint') 'Source site point change was missed.'
Assert (($diff.changes | Where-Object record -eq 'site:2C-test-added-site').action -eq 'added-to-candidate') 'New source site was missed.'
Assert (($diff.changes | Where-Object record -eq "site:$removedId").action -eq 'absent-from-candidate') 'Removed source site was missed.'
Assert (($diff.reviewQueue | Where-Object record -eq "section:$($section.municipality)|$($section.named_bathing_beach)").reason -eq 'source-relationship-changed') 'Section move was missed.'
Assert (($diff.reviewQueue | Where-Object record -eq 'crosswalk:PTCV7').reason -eq 'source-code-conflict') 'Published code conflict was missed.'
Assert (($original.candidateReviewedPoints | ConvertTo-Json -Depth 8) -ceq ($diff.candidateReviewedPoints | ConvertTo-Json -Depth 8)) 'Reviewed points were overwritten.'
$registry = Read-Json (Join-Path $PSScriptRoot 'pilot-registry.json')
Assert ($diff.retainedPilotIdentities.Count -eq $registry.beaches.Count -and $diff.retainedPilotLinks.Count -eq $registry.waterLinks.Count) 'Pilot registry records were lost.'
Assert (($original.retainedPilotIdentities.beachId -join '|') -ceq ($diff.retainedPilotIdentities.beachId -join '|')) 'Permanent pilot IDs changed.'
Write-Output "Mainland maintenance checks passed. Reports: $work"
