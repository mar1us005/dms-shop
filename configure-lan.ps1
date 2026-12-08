$ErrorActionPreference = 'Stop'
try {
    $ruleName = 'DemoTrade-LAN-3000'
    $nodePath = Join-Path $PSScriptRoot '.runtime\node.exe'
    if (-not (Test-Path -LiteralPath $nodePath)) { throw 'Node nu a fost gasit in folderul proiectului.' }
    $rule = Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue
    if ($rule) {
        Set-NetFirewallRule -Name $ruleName -Enabled True -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000 -RemoteAddress LocalSubnet -Profile Any -Program $nodePath | Out-Null
    } else {
        New-NetFirewallRule -Name $ruleName -DisplayName 'DemoTrade - reteaua locala TCP 3000' -Enabled True -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000 -RemoteAddress LocalSubnet -Profile Any -Program $nodePath | Out-Null
    }
    'Accesul DemoTrade este permis pentru calculatoarele din reteaua locala.' | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'lan-setup-result.txt')
    exit 0
} catch {
    ('Eroare: '+$_.Exception.Message) | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'lan-setup-result.txt')
    Write-Host $_.Exception.Message
    exit 1
}
