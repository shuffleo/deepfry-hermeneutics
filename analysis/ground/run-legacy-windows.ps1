param(
    [Parameter(Mandatory)][string]$Workspace,
    [Parameter(Mandatory)][string]$Python,
    [Parameter(Mandatory)][string]$HfHome,
    [Parameter(Mandatory)][string]$Proposals,
    [Parameter(Mandatory)][string]$WslOutput,
    [string]$Distro = 'Ubuntu',
    [switch]$MuseOnly
)

$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
public static class DeepfryLegacyWake {
    [DllImport("kernel32.dll")]
    public static extern uint SetThreadExecutionState(uint flags);
}
'@
$continuous = [uint32]2147483648
if ([DeepfryLegacyWake]::SetThreadExecutionState($continuous -bor [uint32]1) -eq 0) {
    throw 'Windows rejected the request to stay awake.'
}
$model = 'deepfry-muse-legacy'
$loaded = $false
try {
    if (-not $MuseOnly) {
        & wsl.exe -d $Distro --cd $Workspace --exec env "HF_HOME=$HfHome" HF_HUB_OFFLINE=1 `
            $Python -B analysis/ground/legacy-dino.py --out $WslOutput
        if ($LASTEXITCODE -ne 0) { throw "Legacy DINO exited $LASTEXITCODE." }
    }
    $output = "\\wsl.localhost\$Distro" + $WslOutput.Replace('/', '\')
    lms load meta/muse-glimmer-1.5 --gpu 0.7 -c 8192 --parallel 1 --identifier $model -y
    if ($LASTEXITCODE -ne 0) { throw 'Could not load Muse Glimmer 1.5.' }
    $loaded = $true
    foreach ($view in 'hk.nano-banana-pro', 'hk.gpt-image', 'hk.krea') {
        & uv run --offline --no-project --python 3.12 --with pillow python -B "$PSScriptRoot/legacy-pass.py" `
            --view $view --stage (Join-Path $Proposals $view) --work (Join-Path $output $view) --model $model
        if ($LASTEXITCODE -ne 0) { throw "$view classification exited $LASTEXITCODE." }
        if (-not (Test-Path -LiteralPath (Join-Path $output "$view/complete.json"))) {
            throw "$view is missing its completion record."
        }
    }
    Write-Output "Reduced-taxonomy advisory results complete at $output."
}
finally {
    if ($loaded) { lms unload $model }
    [void][DeepfryLegacyWake]::SetThreadExecutionState($continuous)
}
