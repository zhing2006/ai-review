# Forward arguments unchanged so both launchers use identical install semantics.
$ErrorActionPreference = 'Stop'
$installer = Join-Path $PSScriptRoot 'tools/install.py'
$forwarded = foreach ($argument in $args) {
    if ($argument -is [array]) { $argument -join ',' } else { $argument }
}
foreach ($name in @('py', 'python3', 'python')) {
    $command = Get-Command $name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (!$command) { continue }
    $options = @()
    if ($name -eq 'py') { $options = @('-3') }
    & $command.Source @options -c 'import sys; sys.exit(sys.version_info < (3, 9))' 2>$null
    if ($LASTEXITCODE -ne 0) { continue }
    & $command.Source @options $installer @forwarded
    exit $LASTEXITCODE
}
throw 'Install Python 3.9 or later to run the installer.'
