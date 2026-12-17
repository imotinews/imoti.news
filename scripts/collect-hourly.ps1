# Часово събиране на новини (без Claude, без кредити). Пуска се от задача на Windows.
# Ръчно: powershell -File scripts\collect-hourly.ps1
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Set-Location "E:\Claude Imoti.news"

$log = "drafts\inbox\collect.log"
New-Item -ItemType Directory -Force "drafts\inbox" | Out-Null
"=== $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ===" | Add-Content -Path $log -Encoding utf8
& npx.cmd tsx scripts/collect.ts --news-only 2>&1 | Add-Content -Path $log -Encoding utf8

# Дневникът не расте безкрайно: пазим последните 2000 реда.
$lines = Get-Content -Path $log -Encoding utf8
if ($lines.Count -gt 2000) {
  $lines | Select-Object -Last 2000 | Set-Content -Path $log -Encoding utf8
}
