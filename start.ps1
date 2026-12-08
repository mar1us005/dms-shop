$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
& "$PSScriptRoot/.runtime/node.exe" "$PSScriptRoot/server.cjs"
