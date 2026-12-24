param(
    [Parameter(Mandatory)][int]$WorkerId,
    [Parameter(Mandatory)][string]$RunDirectory,
    [ValidateRange(1, 86400)][int]$IntervalSeconds = 3600
)

$ErrorActionPreference = 'Stop'
$worker = Get-Process -Id $WorkerId
$started = $worker.StartTime
$statusPath = Join-Path $RunDirectory 'state/status.json'
$proposalPath = Join-Path $RunDirectory 'proposals'
$runId = ([IO.File]::ReadAllText((Join-Path $RunDirectory 'run.json')) | ConvertFrom-Json).id

while ($true) {
    $current = Get-Process -Id $WorkerId -ErrorAction SilentlyContinue
    $alive = $current -and $current.StartTime -eq $started
    $stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz'
    try {
        $status = [IO.File]::ReadAllText($statusPath) | ConvertFrom-Json
        if ($status.run -ne $runId) { throw 'Status belongs to a different run.' }
        $views = $status.views.PSObject.Properties
        $done = ($views.Value.completed | Measure-Object -Sum).Sum
        $total = ($views.Value.total | Measure-Object -Sum).Sum
        $age = [int]([DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - $status.updatedAt)
        $state = if ($alive) {
            if ($age -gt 300) { 'stale status; check detector logs' } else { 'running' }
        } elseif ($done -eq $total -and (Test-Path -LiteralPath $proposalPath -PathType Container)) {
            'complete; proposals assembled'
        } else {
            'worker exited without assembled proposals; check detector logs'
        }
        $details = ($views | ForEach-Object { "$($_.Name) $($_.Value.completed)/$($_.Value.total)" }) -join ', '
        Write-Output "$stamp | $state | $done/$total complete | $details | status age ${age}s"
    }
    catch {
        Write-Output "$stamp | worker alive: $([bool]$alive) | cannot read progress: $($_.Exception.Message)"
        if (-not $alive) { exit 1 }
    }
    if (-not $alive) {
        if ($state -ne 'complete; proposals assembled') { exit 1 }
        break
    }
    # Wait for worker exit or the next hourly sample, whichever comes first.
    [void]$worker.WaitForExit($IntervalSeconds * 1000)
}
