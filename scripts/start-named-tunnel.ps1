# ==============================================================================
# PA 2: Cloudflare Zero Trust Named Tunnel ($0 - Domain HTTPS co dinh vinh vien)
# Khoi chay Backend NestJS (:4000) + Cloudflare Named Tunnel tro ve 127.0.0.1:4000
#
# Cach dung:
#   pnpm tunnel:named
#   powershell -ExecutionPolicy Bypass -File scripts/start-named-tunnel.ps1 -Token "<TOKEN>"
#   powershell -ExecutionPolicy Bypass -File scripts/start-named-tunnel.ps1 -Protocol http2
# ==============================================================================
param(
  [string]$Token = '',
  [ValidateSet('', 'auto', 'quic', 'http2')]
  [string]$Protocol = '',
  [switch]$NoSave,
  [switch]$Headless
)

$ErrorActionPreference = 'Stop'
$rootDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$apiDir = Join-Path $rootDir 'apps\api'
$apiEnvPath = Join-Path $apiDir '.env'

function Get-DotEnvValue {
  param([string]$FilePath, [string]$Key)
  if (-not (Test-Path $FilePath)) { return '' }
  foreach ($line in (Get-Content -Path $FilePath -Encoding UTF8)) {
    $trimmed = $line.Trim()
    if (-not $trimmed -or $trimmed.StartsWith('#')) { continue }
    if ($trimmed -match "^$([regex]::Escape($Key))\s*=\s*(.*)$") {
      $val = $Matches[1].Trim()
      if (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'"))) {
        $val = $val.Substring(1, $val.Length - 2)
      }
      return $val.Trim()
    }
  }
  return ''
}

function Set-DotEnvValue {
  param([string]$FilePath, [string]$Key, [string]$Value)
  if (-not (Test-Path $FilePath)) {
    Set-Content -Path $FilePath -Value "$Key=`"$Value`"" -Encoding UTF8
    return
  }
  $lines = Get-Content -Path $FilePath -Encoding UTF8
  $updated = $false
  $result = New-Object System.Collections.Generic.List[string]
  foreach ($line in $lines) {
    if ($line.Trim() -match "^$([regex]::Escape($Key))\s*=") {
      $result.Add("$Key=`"$Value`"")
      $updated = $true
    } else {
      $result.Add($line)
    }
  }
  if (-not $updated) {
    $result.Add('')
    $result.Add("# Cloudflare Zero Trust Named Tunnel Token (khong commit len Git)")
    $result.Add("$Key=`"$Value`"")
  }
  Set-Content -Path $FilePath -Value $result -Encoding UTF8
}

function Find-NodeExe {
  $exe = @(
    (Get-Command node -ErrorAction SilentlyContinue).Source,
    'C:\nvm4w\nodejs\node.exe',
    'C:\Program Files\nodejs\node.exe',
    "$env:LOCALAPPDATA\Programs\nodejs\node.exe"
  ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  return $exe
}

function Find-Cloudflared {
  $exe = @(
    (Get-Command cloudflared -ErrorAction SilentlyContinue).Source,
    'C:\Program Files (x86)\cloudflared\cloudflared.exe',
    'C:\Program Files\cloudflared\cloudflared.exe'
  ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  return $exe
}

Write-Host ''
Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host '  LIVESTREAM MANAGER - CLOUDFLARE NAMED TUNNEL (DOMAIN CO DINH $0)' -ForegroundColor Cyan
Write-Host '======================================================================' -ForegroundColor Cyan

# 1. Resolve cloudflared binary
$cloudflared = Find-Cloudflared
if (-not $cloudflared) {
  Write-Host '[1/4] Chua cai cloudflared -> dang cai tu dong qua winget...' -ForegroundColor Yellow
  winget install --id Cloudflare.cloudflared -e --accept-source-agreements --accept-package-agreements
  $cloudflared = Find-Cloudflared
}
if (-not $cloudflared) {
  throw 'Khong tim thay cloudflared.exe sau khi cai dat. Hay cai thu cong: winget install Cloudflare.cloudflared'
}
$cfVersion = (& $cloudflared --version 2>&1 | Select-Object -First 1)
Write-Host "[1/4] cloudflared san sang: $cloudflared ($cfVersion)" -ForegroundColor Green

# 2. Resolve Tunnel Token (CLI param -> Env var -> apps/api/.env -> Interactive prompt)
$tokenSource = 'parameter'
$resolvedToken = $Token.Trim()
if (-not $resolvedToken -and $env:CLOUDFLARE_TUNNEL_TOKEN) {
  $resolvedToken = $env:CLOUDFLARE_TUNNEL_TOKEN.Trim()
  $tokenSource = 'environment'
}
if (-not $resolvedToken) {
  $resolvedToken = Get-DotEnvValue -FilePath $apiEnvPath -Key 'CLOUDFLARE_TUNNEL_TOKEN'
  $tokenSource = 'apps/api/.env'
}

# Strip accidental "cloudflared service install " prefix if user pasted full command from Cloudflare Dashboard
if ($resolvedToken -match '--token\s+([A-Za-z0-9_=-]+)') {
  $resolvedToken = $Matches[1]
} elseif ($resolvedToken -match 'service\s+install\s+([A-Za-z0-9_=-]+)') {
  $resolvedToken = $Matches[1]
}

if (-not $resolvedToken) {
  if ($Headless) {
    throw 'Thieu CLOUDFLARE_TUNNEL_TOKEN trong apps/api/.env (che do -Headless khong the hoi tuong tac).'
  }
  Write-Host ''
  Write-Host '[2/4] Chua co CLOUDFLARE_TUNNEL_TOKEN trong apps/api/.env.' -ForegroundColor Yellow
  Write-Host '      Hay mo https://one.dash.cloudflare.com -> Networks -> Tunnels -> Create a tunnel (Cloudflared)' -ForegroundColor Gray
  Write-Host '      Copy chuoi Token (bat dau bang eyJ...) hoac dan nguyen lenh "cloudflared service install eyJ..."' -ForegroundColor Gray
  $rawInput = Read-Host 'Dan Tunnel Token vao day'
  $resolvedToken = ($rawInput + '').Trim()
  if ($resolvedToken -match '--token\s+([A-Za-z0-9_=-]+)') {
    $resolvedToken = $Matches[1]
  } elseif ($resolvedToken -match 'service\s+install\s+([A-Za-z0-9_=-]+)') {
    $resolvedToken = $Matches[1]
  }
  if (-not $resolvedToken) {
    throw 'Ban chua nhap Cloudflare Tunnel Token. Huy khoi chay.'
  }
  $tokenSource = 'prompt'
}

if ($resolvedToken.Length -lt 40) {
  throw 'Cloudflare Tunnel Token co ve qua ngan/khong hop le. Hay copy lai dung chuoi token (eyJ...) tu Cloudflare Zero Trust.'
}

if (-not $NoSave -and ($tokenSource -eq 'parameter' -or $tokenSource -eq 'prompt')) {
  Set-DotEnvValue -FilePath $apiEnvPath -Key 'CLOUDFLARE_TUNNEL_TOKEN' -Value $resolvedToken
  Write-Host '[2/4] Da luu CLOUDFLARE_TUNNEL_TOKEN vao apps/api/.env (da duoc .gitignore bao ve).' -ForegroundColor Green
} else {
  $masked = $resolvedToken.Substring(0, 10) + '...' + $resolvedToken.Substring($resolvedToken.Length - 6)
  Write-Host "[2/4] Da nap Tunnel Token tu $tokenSource ($masked)" -ForegroundColor Green
}

# Resolve optional protocol override (http2 useful when corporate firewall blocks QUIC UDP 7844)
$resolvedProtocol = $Protocol.Trim()
if (-not $resolvedProtocol) {
  $resolvedProtocol = Get-DotEnvValue -FilePath $apiEnvPath -Key 'CLOUDFLARE_TUNNEL_PROTOCOL'
}

function Test-ApiHealth {
  try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $async = $tcp.BeginConnect('127.0.0.1', 4000, $null, $null)
    $connected = $async.AsyncWaitHandle.WaitOne(250, $false)
    if (-not $connected -or -not $tcp.Connected) {
      $tcp.Close()
      return $false
    }
    $tcp.EndConnect($async)
    $tcp.Close()
    $res = Invoke-WebRequest -Uri 'http://127.0.0.1:4000/api/health' -UseBasicParsing -TimeoutSec 2
    return ($res.StatusCode -eq 200)
  } catch {
    return $false
  }
}

# 3. Ensure NestJS Backend API is running on 127.0.0.1:4000
Write-Host '[3/4] Kiem tra Backend NestJS tren cong 4000...' -ForegroundColor Cyan
$apiRunning = Test-ApiHealth

if (-not $apiRunning) {
  if (-not (Test-Path (Join-Path $apiDir 'dist\main.js'))) {
    Write-Host '      Chua co dist/main.js -> dang build shared & api...' -ForegroundColor Yellow
    Push-Location $rootDir
    try {
      pnpm --filter shared build
      if ($LASTEXITCODE -ne 0) { throw 'Build shared that bai.' }
      pnpm --filter api build
      if ($LASTEXITCODE -ne 0) { throw 'Build api that bai.' }
    } finally {
      Pop-Location
    }
  }
  $nodeExe = Find-NodeExe
  if (-not $nodeExe) {
    throw 'Khong tim thay node.exe. Hay cai Node.js LTS hoac them vao PATH.'
  }
  if ($Headless) {
    $logDir = Join-Path $apiDir 'logs'
    if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
    $apiOutLog = Join-Path $logDir 'backend.log'
    $apiErrLog = Join-Path $logDir 'backend.err.log'
    Start-Process -FilePath $nodeExe -ArgumentList 'dist/main.js' -WorkingDirectory $apiDir -WindowStyle Hidden -RedirectStandardOutput $apiOutLog -RedirectStandardError $apiErrLog
  } else {
    Start-Process -FilePath $nodeExe -ArgumentList 'dist/main.js' -WorkingDirectory $apiDir -WindowStyle Minimized
  }
  Write-Host '      Dang cho Backend khoi dong tren http://127.0.0.1:4000/api/health...' -ForegroundColor Yellow
  for ($i = 0; $i -lt 120; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-ApiHealth) { $apiRunning = $true; break }
  }
}

if (-not $apiRunning) {
  throw 'Khong the khoi dong Backend NestJS tren cong 4000. Kiem tra lai apps/api/.env va Neon DB!'
}
Write-Host '[3/4] Backend NestJS dang hoat dong khoe tai http://127.0.0.1:4000/api' -ForegroundColor Green

# 4. Launch Cloudflare Named Tunnel
$cfArgs = @('tunnel', '--no-autoupdate')
if ($resolvedProtocol -and $resolvedProtocol -ne 'auto') {
  $cfArgs += @('--protocol', $resolvedProtocol)
}
$cfArgs += @('run', '--token', $resolvedToken)

Write-Host ''
Write-Host '[4/4] Dang ket noi Cloudflare Zero Trust Named Tunnel...' -ForegroundColor Cyan
Write-Host '      Domain co dinh da cau hinh trong Public Hostname tren one.dash.cloudflare.com' -ForegroundColor Gray
Write-Host '      (Nhan Ctrl+C de dung tunnel. De tu khoi dong cung Windows, chay: pnpm tunnel:install)' -ForegroundColor Gray
Write-Host ''

if ($Headless) {
  $logDir = Join-Path $apiDir 'logs'
  if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
  $tunnelOutLog = Join-Path $logDir 'tunnel.log'
  $tunnelErrLog = Join-Path $logDir 'tunnel.err.log'
  $cfProc = Start-Process `
    -FilePath $cloudflared `
    -ArgumentList $cfArgs `
    -WorkingDirectory $rootDir `
    -WindowStyle Hidden `
    -RedirectStandardOutput $tunnelOutLog `
    -RedirectStandardError $tunnelErrLog `
    -PassThru `
    -Wait
  exit $cfProc.ExitCode
} else {
  $ErrorActionPreference = 'Continue'
  & $cloudflared @cfArgs
}
