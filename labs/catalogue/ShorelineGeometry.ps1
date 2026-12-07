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
