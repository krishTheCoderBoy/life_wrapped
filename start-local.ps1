# Run from PowerShell with .\start-local.ps1.
$ErrorActionPreference = 'Stop'
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
$frontend = Join-Path $PSScriptRoot 'frontend'
if (!(Test-Path -LiteralPath $python)) { throw 'Set up the Python environment using README.md first.' }
if (!(Test-Path -LiteralPath (Join-Path $frontend 'node_modules\next'))) { throw 'Run npm ci in frontend first.' }
Push-Location $PSScriptRoot
$apiProcess = $null
try {
    if (!(Test-NetConnection 127.0.0.1 -Port 8000 -InformationLevel Quiet -WarningAction SilentlyContinue)) {
        & $python -m alembic upgrade head
        if ($LASTEXITCODE -ne 0) { throw 'Database migration failed.' }
        $apiProcess = Start-Process -WindowStyle Hidden -PassThru -WorkingDirectory $PSScriptRoot -FilePath $python -ArgumentList '-m','uvicorn','app:app','--host','127.0.0.1','--port','8000'
    }
    Write-Host 'Open http://127.0.0.1:3000 for Life Wrapped.'
    if (!(Test-NetConnection 127.0.0.1 -Port 3000 -InformationLevel Quiet -WarningAction SilentlyContinue)) {
        Set-Location -LiteralPath $frontend
        & npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
    } elseif ($apiProcess) {
        Wait-Process -Id $apiProcess.Id
    }
} finally {
    if ($apiProcess -and !$apiProcess.HasExited) { $apiProcess.Kill() }
    Pop-Location
}
