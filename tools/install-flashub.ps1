param([switch]$InteractiveOnly, [string]$Account)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$node = (Get-Command node.exe).Source
$user = if ($Account) { $Account } else { [Security.Principal.WindowsIdentity]::GetCurrent().Name }
$script = Join-Path $PSScriptRoot 'flashub-local.mjs'
$name = 'Flashub Local'
$existing = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
if ($existing -and !$existing.Actions.Arguments.Contains($script)) { throw 'Task name in use' }
if (!(Test-Path -LiteralPath "$root\apps\pocketbase\pb_data\data.db")) { throw 'Initialize PocketBase first' }
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 50 -RestartInterval (New-TimeSpan -Minutes 1)
$logon = New-ScheduledTaskTrigger -AtLogOn -User $user
$retry = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 1)
$triggers = @($logon, $retry)
if ($InteractiveOnly) {
    $shell = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
    $argsLine = '-NoProfile -NonInteractive -WindowStyle Hidden -Command "& ''{0}'' ''{1}''; exit $LASTEXITCODE"' -f $node.Replace("'","''"), $script.Replace("'","''")
    $action = New-ScheduledTaskAction -Execute $shell -Argument $argsLine -WorkingDirectory $root
    $principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
} else {
    $triggers += New-ScheduledTaskTrigger -AtStartup
    $action = New-ScheduledTaskAction -Execute $node -Argument ('"' + $script + '"') -WorkingDirectory $root
    $principal = New-ScheduledTaskPrincipal -UserId $user -LogonType S4U -RunLevel Limited
}
$wasRunning = $existing -and $existing.State -eq 'Running'
if ($wasRunning) {
    Stop-ScheduledTask -TaskName $name
    Start-Sleep -Seconds 2
}
try {
    Register-ScheduledTask -TaskName $name -Action $action -Trigger $triggers -Principal $principal -Settings $settings -Force | Out-Null
} catch {
    if ($wasRunning) { Start-ScheduledTask -TaskName $name }
    throw
}
Start-ScheduledTask -TaskName $name
