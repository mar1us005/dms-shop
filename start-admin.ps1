param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
$projectDirectory = $PSScriptRoot
$adminAddress = 'http://127.0.0.1:3000/admin.html'

function Test-DemoTrade {
    try {
        $status = Invoke-RestMethod -Uri 'http://127.0.0.1:3000/api/auth/status' -TimeoutSec 2
        return ($null -ne $status.setupRequired)
    } catch { return $false }
}

try {
    if (-not (Test-DemoTrade)) {
        $nodeExecutable = Join-Path $projectDirectory '.runtime\node.exe'
        $serverFile = Join-Path $projectDirectory 'server.cjs'
        if (-not (Test-Path -LiteralPath $nodeExecutable)) { throw 'Lipseste .runtime\node.exe din folderul proiectului.' }
        if (-not (Test-Path -LiteralPath $serverFile)) { throw 'Lipseste server.cjs din folderul proiectului.' }
        Start-Process -FilePath $nodeExecutable -ArgumentList 'server.cjs' -WorkingDirectory $projectDirectory -WindowStyle Hidden -RedirectStandardOutput (Join-Path $projectDirectory 'server-output.log') -RedirectStandardError (Join-Path $projectDirectory 'server-error.log')
        $ready = $false
        for ($attempt = 0; $attempt -lt 20; $attempt++) {
            if (Test-DemoTrade) { $ready = $true; break }
            Start-Sleep -Milliseconds 500
        }
        if (-not $ready) { throw 'Serverul nu a pornit. Verifica server-error.log din folderul proiectului.' }
    }
    if ($CheckOnly) { Write-Output 'DemoTrade este pornit. Administrare: http://127.0.0.1:3000/admin.html' }
    else { Start-Process -FilePath $adminAddress }
    exit 0
} catch {
    Write-Host ('Eroare: ' + $_.Exception.Message) -ForegroundColor Red
    exit 1
}
