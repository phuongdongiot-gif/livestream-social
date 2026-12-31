# ==============================================================================
# Go bo Windows Autostart Task / cloudflared Service cua Livestream Manager
# Cach dung: pnpm tunnel:uninstall
# ==============================================================================
$ErrorActionPreference = 'Continue'
$taskName = 'LivestreamManagerNamedTunnel'

$existing = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($existing) {
  Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
  Write-Host "Da go bo Windows Scheduled Task: $taskName" -ForegroundColor Green
} else {
  Write-Host "Khong tim thay Scheduled Task: $taskName" -ForegroundColor Gray
}

$cfService = Get-Service -Name 'cloudflared' -ErrorAction SilentlyContinue
if ($cfService) {
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if ($isAdmin) {
    $cloudflared = @(
      (Get-Command cloudflared -ErrorAction SilentlyContinue).Source,
      'C:\Program Files (x86)\cloudflared\cloudflared.exe',
      'C:\Program Files\cloudflared\cloudflared.exe'
    ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
    if ($cloudflared) {
      & $cloudflared service uninstall
      Write-Host 'Da go bo Windows Service: cloudflared' -ForegroundColor Green
    }
  } else {
    Write-Host 'Phat hien Windows Service "cloudflared". Hay mo PowerShell bang quyen Administrator va chay lai de go service nay.' -ForegroundColor Yellow
  }
}
