$ErrorActionPreference='Stop'
$root=$PSScriptRoot
if(!([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'Open CMD as administrator, then run Install-Background.bat.'}
$state=Join-Path $root 'runtime'
$node=Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
if(!(Test-Path $node)){$node=(Get-Command node.exe -ErrorAction Stop).Source}
@{NodePath=$node}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $state 'server-settings.json')
$name='Napertskala Server Supervisor'
$action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -ExecutionPolicy Bypass -File "'+(Join-Path $root 'Server-Supervisor.ps1')+'"') -WorkingDirectory $root
$triggers=@((New-ScheduledTaskTrigger -AtStartup),(New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 1)))
$settings=New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$principal=New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$old=Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
if($old){Export-ScheduledTask -TaskName $name|Set-Content -LiteralPath (Join-Path $state ('task-before-'+(Get-Date -Format yyyyMMdd-HHmmss)+'.xml'));Stop-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue}
Register-ScheduledTask -TaskName $name -Action $action -Trigger $triggers -Settings $settings -Principal $principal -Force|Out-Null
if(!(Test-Path (Join-Path $state 'background.enabled'))){
 & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'Manage.ps1') Stop
 if($LASTEXITCODE -ne 0){throw 'Could not stop legacy workers; task not started'}
}
Remove-Item -LiteralPath (Join-Path $state 'server-stopped.flag') -Force -ErrorAction SilentlyContinue
'installed'|Set-Content -LiteralPath (Join-Path $state 'background.enabled')
$statusFile=Join-Path $state 'server-status.json'
if(Test-Path $statusFile){
 try {
  $status=Get-Content -Raw $statusFile|ConvertFrom-Json
  $existing=Get-CimInstance Win32_Process -Filter ("ProcessId="+$status.SupervisorPID)
  if($existing -and $existing.Name -eq 'powershell.exe' -and $existing.CommandLine.Contains((Join-Path $root 'Server-Supervisor.ps1'))){
   'stopped'|Set-Content -LiteralPath (Join-Path $state 'server-stopped.flag')
   Start-Sleep 7
   Stop-Process -Id $existing.ProcessId -ErrorAction Stop
  }
 }catch{Write-Warning 'Previous supervisor cleanup could not be completed; inspect runtime logs if task does not start.'}
}
Remove-Item -LiteralPath (Join-Path $state 'server-stopped.flag') -Force -ErrorAction SilentlyContinue
Start-ScheduledTask -TaskName $name
Write-Host 'INSTALLED: starts at Windows boot without sign-in. No Windows password is stored.'
Write-Host 'Start.bat, Restart.bat and Stop.bat control background workers. Logs: runtime.'