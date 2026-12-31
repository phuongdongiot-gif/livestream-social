# ==============================================================================
# Cai dat Tu Khoi Dong Backend NestJS (:4000) + Cloudflare Named Tunnel khi bat may Windows
#
# Cach dung:
#   pnpm tunnel:install                               (mac dinh: Windows Scheduled Task khi dang nhap)
#   powershell -ExecutionPolicy Bypass -File scripts/install-named-tunnel-service.ps1 -Token "<TOKEN>"
#   powershell -ExecutionPolicy Bypass -File scripts/install-named-tunnel-service.ps1 -Mode Service  (can Run as Administrator)
# ==============================================================================
param(
  [string]$Token = '',
  [ValidateSet('Task', 'Service')]
  [string]$Mode = 'Task'
)

$ErrorActionPreference = 'Stop'
$rootDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$apiEnvPath = Join-Path $rootDir 'apps\api\.env'
$runnerScript = Join-Path $rootDir 'scripts\start-named-tunnel.ps1'
$taskName = 'LivestreamManagerNamedTunnel'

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
    $result.Add('# Cloudflare Zero Trust Named Tunnel Token (khong commit len Git)')
    $result.Add("$Key=`"$Value`"")
  }
  Set-Content -Path $FilePath -Value $result -Encoding UTF8
}

$resolvedToken = $Token.Trim()
if ($resolvedToken -match '--token\s+([A-Za-z0-9_=-]+)') {
  $resolvedToken = $Matches[1]
} elseif ($resolvedToken -match 'service\s+install\s+([A-Za-z0-9_=-]+)') {
  $resolvedToken = $Matches[1]
}
if (-not $resolvedToken) {
  $resolvedToken = Get-DotEnvValue -FilePath $apiEnvPath -Key 'CLOUDFLARE_TUNNEL_TOKEN'
}
if (-not $resolvedToken) {
  $rawInput = Read-Host 'Dan Cloudflare Tunnel Token (eyJ...) tu one.dash.cloudflare.com'
  $resolvedToken = ($rawInput + '').Trim()
  if ($resolvedToken -match '--token\s+([A-Za-z0-9_=-]+)') {
    $resolvedToken = $Matches[1]
  } elseif ($resolvedToken -match 'service\s+install\s+([A-Za-z0-9_=-]+)') {
    $resolvedToken = $Matches[1]
  }
}
if (-not $resolvedToken -or $resolvedToken.Length -lt 40) {
  throw 'Thieu hoac sai dinh dang CLOUDFLARE_TUNNEL_TOKEN.'
}

Set-DotEnvValue -FilePath $apiEnvPath -Key 'CLOUDFLARE_TUNNEL_TOKEN' -Value $resolvedToken
Write-Host 'Da luu CLOUDFLARE_TUNNEL_TOKEN an toan vao apps/api/.env.' -ForegroundColor Green

if ($Mode -eq 'Service') {
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if (-not $isAdmin) {
    throw 'Che do -Mode Service can mo PowerShell bang quyen "Run as Administrator". Hoac dung mac dinh: pnpm tunnel:install'
  }
  $cloudflared = @(
    (Get-Command cloudflared -ErrorAction SilentlyContinue).Source,
    'C:\Program Files (x86)\cloudflared\cloudflared.exe',
    'C:\Program Files\cloudflared\cloudflared.exe'
  ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  if (-not $cloudflared) {
    throw 'Chua tim thay cloudflared.exe.'
  }
  Write-Host 'Dang cai cloudflared Windows Service...' -ForegroundColor Cyan
  & $cloudflared service install $resolvedToken
  Write-Host 'Da cai xong cloudflared Windows Service! Luu y van can chay Backend NestJS tren cong 4000.' -ForegroundColor Green
  exit 0
}

# Default: User-level Windows Scheduled Task (auto-starts BOTH NestJS API :4000 + Named Tunnel on logon, no UAC required)
$action = New-ScheduledTaskAction `
  -Execute 'powershell.exe' `
  -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$runnerScript`" -Headless" `
  -WorkingDirectory $rootDir

$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -RestartCount 3 `
  -RestartInterval (New-TimeSpan -Minutes 1) `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -MultipleInstances IgnoreNew
$settings.Priority = 4

Register-ScheduledTask `
  -TaskName $taskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Description 'Tu dong khoi dong Livestream Manager NestJS API (:4000) va Cloudflare Named Tunnel khi mo Windows.' `
  -Force | Out-Null

Write-Host ''
Write-Host "Da cai dat thanh cong Windows Autostart Task: $taskName" -ForegroundColor Green
Write-Host '- Moi khi bat may Windows, Backend (:4000) + Cloudflare Named Tunnel se tu dong chay ngam.' -ForegroundColor Gray
Write-Host '- De chay ngay bay gio ma khong can khoi dong lai may:' -ForegroundColor Yellow
Write-Host "  Start-ScheduledTask -TaskName $taskName" -ForegroundColor White
Write-Host '- De go bo bat ky luc nao: pnpm tunnel:uninstall' -ForegroundColor Gray
