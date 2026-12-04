$ErrorActionPreference='Stop'
$task=Get-ScheduledTask -TaskName 'Napertskala Server Supervisor'
$info=Get-ScheduledTaskInfo -TaskName $task.TaskName
$status=Get-Content -Raw (Join-Path $PSScriptRoot 'runtime\server-status.json')|ConvertFrom-Json
$process=Get-CimInstance Win32_Process -Filter ('ProcessId='+$status.SupervisorPID)
$owner=Invoke-CimMethod -InputObject $process -MethodName GetOwner
[pscustomobject]@{Verified=(Get-Date).ToString('o');Name=$task.TaskName;State=$task.State.ToString();Account=$task.Principal.UserId;Owner=($owner.Domain+'\'+$owner.User);AtBoot=[bool]($task.Triggers|Where-Object {$_.CimClass.CimClassName -eq 'MSFT_TaskBootTrigger'});Repeating=[bool]($task.Triggers|Where-Object {$_.Repetition.Interval -eq 'PT1M'});MultipleInstances=$task.Settings.MultipleInstances.ToString();TimeLimit=$task.Settings.ExecutionTimeLimit;RestartCount=$task.Settings.RestartCount;LastTaskResult=$info.LastTaskResult;LastRunTime=$info.LastRunTime;SupervisorPID=$status.SupervisorPID;SiteReady=$status.SiteReady}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $PSScriptRoot 'runtime\background-verification.json')