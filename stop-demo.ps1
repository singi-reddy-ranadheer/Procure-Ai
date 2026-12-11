$ErrorActionPreference = 'SilentlyContinue'

foreach ($port in @(8000, 4174, 4175)) {
    $connections = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq $port })
    foreach ($connection in $connections) {
        Stop-Process -Id $connection.OwningProcess -Force
    }
}

Write-Host 'ProcureAI demo ports stopped: 8000, 4174, 4175.'
