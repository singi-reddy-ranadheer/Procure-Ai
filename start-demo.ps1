$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root 'backend'
$government = Join-Path $root 'frontend'
$vendor = Join-Path $root 'procureai-vendor-portal'
$demoStorage = Join-Path $root 'demo-storage'

if (-not (Get-Command python -ErrorAction SilentlyContinue)) { throw 'Python is not available on PATH.' }
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw 'npm is not available on PATH.' }
if (-not (Test-Path -LiteralPath $backend)) { throw "Backend directory not found: $backend" }
if (-not (Test-Path -LiteralPath $government)) { throw "Government frontend directory not found: $government" }
if (-not (Test-Path -LiteralPath $vendor)) { throw "Vendor frontend directory not found: $vendor" }
if (-not (Test-Path -LiteralPath (Join-Path $government 'node_modules'))) { throw 'Government frontend dependencies are missing. Run npm install in frontend first.' }
if (-not (Test-Path -LiteralPath (Join-Path $vendor 'node_modules'))) { throw 'Vendor frontend dependencies are missing. Run npm install in procureai-vendor-portal first.' }

& (Join-Path $root 'stop-demo.ps1')

$env:APP_ENV = 'test'
$env:EXTRACTOR_PROVIDER = 'gemini'
$env:GEMINI_TIMEOUT_SECONDS = '4'
$env:DEMO_FALLBACK_ENABLED = 'true'
$env:STORAGE_ROOT = $demoStorage
$env:API_CORS_ORIGINS = 'http://localhost:4174,http://localhost:4175'

$backendCommand = "`$env:APP_ENV='test'; `$env:EXTRACTOR_PROVIDER='gemini'; `$env:GEMINI_TIMEOUT_SECONDS='4'; `$env:DEMO_FALLBACK_ENABLED='true'; `$env:STORAGE_ROOT='$demoStorage'; `$env:API_CORS_ORIGINS='http://localhost:4174,http://localhost:4175'; Set-Location -LiteralPath '$root'; python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000"
$governmentCommand = "Set-Location -LiteralPath '$government'; npm run dev -- --port 4174 --strictPort"
$vendorCommand = "Set-Location -LiteralPath '$vendor'; npm run dev -- --port 4175 --strictPort"

Start-Process powershell.exe -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $backendCommand
Start-Process powershell.exe -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $governmentCommand
Start-Process powershell.exe -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $vendorCommand

$deadline = (Get-Date).AddSeconds(30)
do {
    try {
        $health = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/health' -TimeoutSec 2
        if ($health.status -eq 'ok') { break }
    } catch {
        Start-Sleep -Milliseconds 500
    }
} while ((Get-Date) -lt $deadline)

if (-not $health -or $health.status -ne 'ok') {
    & (Join-Path $root 'stop-demo.ps1')
    throw 'Backend did not become healthy on port 8000.'
}

Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/v1/demo/reset' -Method Post | Out-Null
Write-Host 'ProcureAI demo services started.'
Write-Host 'Government: http://localhost:4174'
Write-Host 'Vendor:     http://localhost:4175'
Write-Host 'Backend:    http://localhost:8000/health'
Write-Host 'The demo state was reset. Gemini is attempted first with deterministic fallback enabled.'
