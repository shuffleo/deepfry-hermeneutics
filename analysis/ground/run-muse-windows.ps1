param(
    [Parameter(Mandatory)][string]$Proposals,
    [Parameter(Mandatory)][string]$Output,
    [int]$WaitForDetectorId
)

$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
public static class DeepfryMuseWake {
    [DllImport("kernel32.dll")]
    public static extern uint SetThreadExecutionState(uint flags);
}
'@

$model = 'deepfry-muse-144'
$quality = Join-Path $PSScriptRoot 'quality.py'
$handoff = Join-Path $PSScriptRoot 'review-budget.py'
function Invoke-Quality {
    & uv run --offline --no-project --python 3.12 --with pillow python -B $quality @args
    if ($LASTEXITCODE -ne 0) { throw "Quality command $($args[0]) exited $LASTEXITCODE." }
}

function Invoke-Handoff {
    & uv run --offline --no-project --python 3.12 --with pillow python -B $handoff `
        --proposals $Proposals --work $Output @args
    if ($LASTEXITCODE -ne 0) { throw "Review handoff exited $LASTEXITCODE." }
}

$continuous = [uint32]2147483648
if ([DeepfryMuseWake]::SetThreadExecutionState($continuous -bor [uint32]1) -eq 0) {
    throw 'Windows rejected the request to stay awake.'
}
$loaded = $false
try {
    if ($WaitForDetectorId) {
        $detector = Get-Process -Id $WaitForDetectorId -ErrorAction SilentlyContinue
        if ($detector) {
            Write-Output "Waiting for detector supervisor $WaitForDetectorId."
            $detector.WaitForExit()
        }
    }
    Invoke-Handoff --verify-stage
    & "$PSScriptRoot/prepare-windows-review.ps1" -Proposals $Proposals -Output $Output -FramePacks
    lms load meta/muse-glimmer-1.5 --gpu 0.7 -c 8192 --parallel 1 --identifier $model -y
    if ($LASTEXITCODE -ne 0) { throw 'Could not load Muse Glimmer 1.5.' }
    $loaded = $true
    foreach ($view in 'hk.nano-banana-pro', 'hk.gpt-image', 'hk.krea') {
        $stage = Join-Path $Proposals $view
        $work = Join-Path $Output $view
        $muse = Join-Path $work 'muse'
        $fallback = Join-Path $work 'fallback.json'
        Invoke-Quality classify --view $view --stage $stage --queue (Join-Path $work 'queue.json') `
            --layout 9 --model $model --out $muse
        if (-not (Test-Path -LiteralPath $fallback)) {
            Invoke-Quality queue --view $view --stage $stage --evidence $muse --budget 60 --out $fallback
        }
        Invoke-Quality classify --view $view --stage $stage --queue $fallback `
            --full-taxonomy --model $model --out (Join-Path $work 'muse-fallback')
    }
    Invoke-Handoff
    Write-Output "Muse and the bounded review handoff are staged at $Output."
    Write-Output 'Production annotations are unchanged: staged suggestions do not constitute a complete reviewed result.'
}
finally {
    if ($loaded) { lms unload $model }
    [void][DeepfryMuseWake]::SetThreadExecutionState($continuous)
}
