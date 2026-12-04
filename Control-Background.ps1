param([ValidateSet('Start','Restart','Stop')][string]$Action='Start')
$ErrorActionPreference='Stop'
$state=Join-Path $PSScriptRoot 'runtime'
$requested=Get-Date
$stop=Join-Path $state 'server-stopped.flag'
if($Action -eq 'Stop'){'stopped'|Set-Content -LiteralPath $stop}else{
 Remove-Item -LiteralPath $stop -Force -ErrorAction SilentlyContinue
 if($Action -eq 'Restart'){[guid]::NewGuid().ToString()|Set-Content -LiteralPath (Join-Path $state 'server-restart.request')}
}
for($i=0;$i -lt 45;$i++){
 $file=Join-Path $state 'server-status.json'
 if(Test-Path $file){
  try{
   $s=Get-Content -Raw $file|ConvertFrom-Json
   if([datetime]$s.Updated -gt $requested){
    if($Action -eq 'Stop' -and $s.Stopped){Write-Host 'Website and Tunnel intentionally stopped. Background supervisor stays available.';exit 0}
    if($Action -ne 'Stop' -and !$s.Stopped -and $s.SiteReady -and $s.TunnelPID){Write-Host 'Website and Tunnel running in the background: https://napertskala.ge';exit 0}
   }
  }catch{}
 }
 Start-Sleep 2
}
throw 'Background supervisor did not confirm the request. Check runtime logs and install/start the scheduled task as administrator.'