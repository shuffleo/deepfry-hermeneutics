param(
    [Parameter(Mandatory)][string]$Workspace,
    [Parameter(Mandatory)][string]$RunDirectory,
    [Parameter(Mandatory)][string]$Python,
    [int]$WorkerId,
    [string]$Distro = 'Ubuntu'
)

$ErrorActionPreference = 'Stop'
if ($WorkerId) {
    $worker = Get-Process -Id $WorkerId -ErrorAction SilentlyContinue
    if ($worker) {
        Write-Output "Waiting for detector supervisor $WorkerId before verifying and assembling proposals."
        $worker.WaitForExit()
    }
}
& wsl.exe -d $Distro --cd $Workspace --exec $Python analysis/ground/batch.py assemble `
    --manifest "$RunDirectory/run.json" --state "$RunDirectory/state" --out "$RunDirectory/proposals"
exit $LASTEXITCODE
