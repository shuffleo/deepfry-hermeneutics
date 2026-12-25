param(
    [Parameter(Mandatory)][string]$Workspace,
    [Parameter(Mandatory)][string]$BaseProposals,
    [Parameter(Mandatory)][string]$RunDirectory,
    [Parameter(Mandatory)][string]$Python,
    [Parameter(Mandatory)][string]$HfHome,
    [string]$Distro = 'Ubuntu'
)

$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
public static class DeepfryExtensionWake {
    [DllImport("kernel32.dll")]
    public static extern uint SetThreadExecutionState(uint flags);
}
'@

$continuous = [uint32]2147483648
if ([DeepfryExtensionWake]::SetThreadExecutionState($continuous -bor [uint32]1) -eq 0) {
    throw 'Windows rejected the request to stay awake.'
}
try {
    $wsl = @('-d', $Distro, '--cd', $Workspace, '--exec')
    foreach ($view in 'hk.nano-banana-pro', 'hk.gpt-image', 'hk.krea') {
        $out = "$RunDirectory/proposals/$view/proposals"
        & wsl.exe @wsl test -d $out
        if ($LASTEXITCODE -eq 0) {
            # The worker creates the output directory only when the whole source is complete.
            Write-Output "$view already staged at $out"
            continue
        }
        Write-Output "Extending $view"
        & wsl.exe @wsl env "HF_HOME=$HfHome" HF_HUB_OFFLINE=1 `
            $Python -B analysis/ground/run.py --view $view --device cuda --threads 4 `
            --extend-stage "$BaseProposals/$view" --out $out --checkpoint-dir "$RunDirectory/checkpoints"
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
    Write-Output "All three sources staged at $RunDirectory/proposals"
}
finally {
    [void][DeepfryExtensionWake]::SetThreadExecutionState($continuous)
}
