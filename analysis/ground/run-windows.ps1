param(
    [Parameter(Mandatory)][string]$Workspace,
    [Parameter(Mandatory)][string]$RunDirectory,
    [Parameter(Mandatory)][string]$Python,
    [Parameter(Mandatory)][string]$HfHome,
    [string]$Distro = 'Ubuntu'
)

$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
public static class DeepfryWake {
    [DllImport("kernel32.dll")]
    public static extern uint SetThreadExecutionState(uint flags);
}
'@

$continuous = [uint32]2147483648
$systemRequired = [uint32]1
if ([DeepfryWake]::SetThreadExecutionState($continuous -bor $systemRequired) -eq 0) {
    throw 'Windows rejected the request to stay awake.'
}
try {
    $wsl = @('-d', $Distro, '--cd', $Workspace, '--exec')
    & wsl.exe @wsl env "HF_HOME=$HfHome" HF_HUB_OFFLINE=1 `
        $Python analysis/ground/batch.py run --manifest "$RunDirectory/run.json" --worker gpu --python $Python `
        --state "$RunDirectory/state" --backup "$RunDirectory/snapshots" --backup-seconds 1800
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    & wsl.exe @wsl $Python analysis/ground/batch.py assemble --manifest "$RunDirectory/run.json" `
        --state "$RunDirectory/state" --out "$RunDirectory/proposals"
    exit $LASTEXITCODE
}
finally {
    [void][DeepfryWake]::SetThreadExecutionState($continuous)
}
