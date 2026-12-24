param(
    [Parameter(Mandatory)][string]$Proposals,
    [Parameter(Mandatory)][string]$Output,
    [int]$WaitForAssemblyId,
    [switch]$FramePacks
)

$ErrorActionPreference = 'Stop'
if ($WaitForAssemblyId) {
    $assembly = Get-Process -Id $WaitForAssemblyId -ErrorAction SilentlyContinue
    if ($assembly) {
        Write-Output "Waiting for pinned assembly supervisor $WaitForAssemblyId."
        $assembly.WaitForExit()
    }
}
$quality = Join-Path $PSScriptRoot 'quality.py'
$allocation = [ordered]@{
    'hk.nano-banana-pro' = 600
    'hk.gpt-image' = 300
    'hk.krea' = 600
}

foreach ($view in $allocation.Keys) {
    $stage = Join-Path $Proposals $view
    if (-not (Test-Path -LiteralPath (Join-Path $stage 'proposals/stats.json') -PathType Leaf)) {
        throw "Missing assembled proposals for $view at $stage."
    }
}

function Invoke-Quality {
    param([string[]]$Arguments)
    & uv run --no-project --python 3.12 --with pillow python -B $quality @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Quality command $($Arguments[0]) exited $LASTEXITCODE." }
}

foreach ($view in $allocation.Keys) {
    $stage = Join-Path $Proposals $view
    $work = Join-Path $Output $view
    $queue = Join-Path $work 'queue.json'
    $frames = Join-Path $work 'frame-pack'
    $common = @('--view', $view, '--stage', $stage)
    if (-not (Test-Path -LiteralPath $queue)) {
        Invoke-Quality (@('queue') + $common + @('--budget', "$($allocation[$view])", '--out', $queue))
    }
    if ($FramePacks -and -not (Test-Path -LiteralPath $frames)) {
        Invoke-Quality (@('frames') + $common + @('--out', $frames))
    }
    Write-Output "$view queue: $queue"
}
