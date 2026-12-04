$ErrorActionPreference='Stop'
$root=$PSScriptRoot
$state=Join-Path $root 'runtime'
$env:NAPERTSKALA_NODE=(Get-Content -Raw (Join-Path $state 'server-settings.json') | ConvertFrom-Json).NodePath
$mutex=New-Object Threading.Mutex($false,'Global\NapertskalaSupervisor')
try{$held=$mutex.WaitOne(0)}catch [Threading.AbandonedMutexException]{$held=$true}
if(!$held){exit 0}
function Log($text){Add-Content -LiteralPath (Join-Path $state 'supervisor.log') -Value ((Get-Date).ToString('o')+' '+$text)}
function Alive($p){return ($null -ne $p -and !$p.HasExited)}
function Restore($name){
 $file=Join-Path $state ("background-$name.json")
 if(Test-Path $file){try{$r=Get-Content -Raw $file|ConvertFrom-Json;$p=Get-Process -Id $r.Id -ErrorAction Stop;if($p.ProcessName -eq 'powershell' -and $p.StartTime.ToUniversalTime().Ticks.ToString() -eq $r.StartTicks){return $p}}catch{}}
 return $null
}
function StopOwned($p){if(Alive $p){Stop-Process -Id $p.Id -ErrorAction Stop;$p.WaitForExit(10000)|Out-Null}}
function Spawn($name,$mode){
 foreach($suffix in @('out','err')){$log=Join-Path $state "$name.$suffix.log";if(Test-Path $log){Move-Item -LiteralPath $log -Destination ($log+'.previous') -Force}}
 $p=Start-Process powershell.exe -WindowStyle Hidden -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "'+(Join-Path $root 'Manage.ps1')+'" '+$mode) -RedirectStandardOutput (Join-Path $state "$name.out.log") -RedirectStandardError (Join-Path $state "$name.err.log") -PassThru
 @{Id=$p.Id;StartTicks=$p.StartTime.ToUniversalTime().Ticks.ToString()}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $state "background-$name.json")
 Log "Started $name PID $($p.Id)"
 return $p
}
function Healthy(){try{return ((Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:3000' -TimeoutSec 3).StatusCode -eq 200)}catch{return $false}}
$site=Restore 'site';$tunnel=Restore 'tunnel';$lastRestart='';$failures=0;$started=Get-Date
Log 'Background supervisor started.'
while($true){
 $stop=Test-Path (Join-Path $state 'server-stopped.flag')
 $request=Join-Path $state 'server-restart.request'
 $restart=if(Test-Path $request){[IO.File]::ReadAllText($request)}else{''}
 if($stop -or $restart -ne $lastRestart){StopOwned $tunnel;$tunnel=$null;StopOwned $site;$site=$null;$lastRestart=$restart;$failures=0}
 $ready=$false
 if(!$stop){
  if(!(Alive $site)){$site=Spawn 'site' 'SiteWorker';$started=Get-Date;$failures=0}
  $ready=Healthy
  if($ready){$failures=0}else{if(((Get-Date)-$started).TotalSeconds -ge 90){$failures++}}
  if($failures -ge 3){Log 'Website health failed; restarting owned workers.';StopOwned $tunnel;$tunnel=$null;StopOwned $site;$site=$null;$failures=0}
  if($ready -and !(Alive $tunnel)){$tunnel=Spawn 'tunnel' 'TunnelWorker'}
 }
 @{Updated=(Get-Date).ToString('o');SupervisorPID=$PID;Stopped=$stop;SiteReady=$ready;SitePID=$(if(Alive $site){$site.Id}else{$null});TunnelPID=$(if(Alive $tunnel){$tunnel.Id}else{$null})}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $state 'server-status.json')
 Start-Sleep 5
}