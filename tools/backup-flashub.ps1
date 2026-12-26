# Uma cópia de segurança por dia. Com -Install, agenda no Windows. Sem nada, faz a cópia agora.
param([switch]$Install, [string]$At = '13:00')
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$node = (Get-Command node.exe).Source
$name = 'Flashub Copia'
if ($Install) {
    if (!(Test-Path -LiteralPath "$root\apps\web\.env")) { throw 'Fill apps/web/.env first' }
    $existing = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
    if ($existing -and !$existing.Actions.Arguments.Contains($PSCommandPath)) { throw 'Task name in use' }
    $shell = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
    $action = New-ScheduledTaskAction -Execute $shell -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSCommandPath`"" -WorkingDirectory $root
    $trigger = New-ScheduledTaskTrigger -Daily -At $At
    $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 1)
    $principal = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
    Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
    return
}
Set-Location -LiteralPath $root
# The internet may take a while to come back after the computer wakes up.
for ($try = 1; $try -le 3; $try++) {
    & $node --env-file-if-exists=apps/web/.env tools/supabase/backup.mjs
    if ($LASTEXITCODE -eq 0) { exit 0 }
    if ($try -lt 3) { Start-Sleep -Seconds 300 }
}
[void](New-Object -ComObject WScript.Shell).Popup("A cópia de segurança do Flashub não foi feita hoje. Veja o motivo no arquivo copias.log, na pasta das cópias.", 0, 'Flashub', 48)
exit 1
