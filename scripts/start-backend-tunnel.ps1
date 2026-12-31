# ==============================================================================
# Khởi chạy nhanh Backend NestJS (:4000) + Cloudflare HTTPS Tunnel cho Vercel
# Cách chạy: pnpm tunnel:api  (hoặc chuột phải -> Run with PowerShell)
# ==============================================================================
$ErrorActionPreference = 'Stop'
$rootDir = Resolve-Path (Join-Path $PSScriptRoot '..')
$apiDir = Join-Path $rootDir 'apps\api'

Write-Host ''
Write-Host '=== 1. KIEM TRA CLOUDFLARED ===' -ForegroundColor Cyan
$cloudflared = @(
  (Get-Command cloudflared -ErrorAction SilentlyContinue).Source,
  'C:\Program Files (x86)\cloudflared\cloudflared.exe',
  'C:\Program Files\cloudflared\cloudflared.exe'
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if (-not $cloudflared) {
  Write-Host 'Chua cai cloudflared. Dang cai tu dong bang winget...' -ForegroundColor Yellow
  winget install --id Cloudflare.cloudflared -e --accept-source-agreements --accept-package-agreements
  $cloudflared = @(
    'C:\Program Files (x86)\cloudflared\cloudflared.exe',
    'C:\Program Files\cloudflared\cloudflared.exe'
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1
}

Write-Host "Da tim thay cloudflared: $cloudflared" -ForegroundColor Green

Write-Host ''
Write-Host '=== 2. KHOI DONG BACKEND NESTJS (:4000) ===' -ForegroundColor Cyan
$apiRunning = $false
try {
  $res = Invoke-WebRequest -Uri 'http://127.0.0.1:4000/api/health' -UseBasicParsing -TimeoutSec 2
  if ($res.StatusCode -eq 200) { $apiRunning = $true }
} catch {}

if (-not $apiRunning) {
  if (-not (Test-Path (Join-Path $apiDir 'dist\main.js'))) {
    Write-Host 'Chua co dist/main.js -> dang build Backend...' -ForegroundColor Yellow
    Set-Location $rootDir
    pnpm --filter shared build
    pnpm --filter api build
  }
  Start-Process -FilePath 'node' -ArgumentList 'dist/main.js' -WorkingDirectory $apiDir -WindowStyle Minimized
  Write-Host 'Dang cho Backend san sang tren cong 4000...' -ForegroundColor Yellow
  for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    try {
      $r = Invoke-WebRequest -Uri 'http://127.0.0.1:4000/api/health' -UseBasicParsing -TimeoutSec 2
      if ($r.StatusCode -eq 200) { $apiRunning = $true; break }
    } catch {}
  }
}

if (-not $apiRunning) {
  throw 'Khong khoi dong duoc Backend tren cong 4000. Kiem tra apps/api/.env!'
}
Write-Host 'Backend API dang chay khoe tai http://127.0.0.1:4000/api' -ForegroundColor Green

Write-Host ''
Write-Host '=== 3. MO CLOUDFLARE HTTPS TUNNEL CHO VERCEL ===' -ForegroundColor Cyan
Write-Host 'Copy link https://xxxx.trycloudflare.com ben duoi dan vao NEXT_PUBLIC_API_URL tren Vercel' -ForegroundColor Yellow
Write-Host '(hoac bam nut "Doi dia chi Backend" ngay tren web Vercel de test tuc thi!)' -ForegroundColor Yellow
Write-Host 'Giu cua so nay mo trong suot thoi gian muon Vercel goi ve PC local.' -ForegroundColor Gray
Write-Host ''

& $cloudflared tunnel --url http://127.0.0.1:4000 --no-autoupdate
