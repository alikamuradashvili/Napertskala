param([ValidateSet('Start','Restart','Stop','SiteWorker','TunnelWorker')][string]$Action='Start')
$ErrorActionPreference='Stop'
$root=$PSScriptRoot
if((Test-Path (Join-Path $root 'runtime\background.enabled')) -and $Action -in @('Start','Restart','Stop')){
 & (Join-Path $root 'Control-Background.ps1') $Action
 exit $LASTEXITCODE
}
$app=Join-Path $root 'site'
if(!(Test-Path (Join-Path $app 'package.json'))) { $app=Join-Path $root 'site\site' }
New-Item -ItemType Directory -Path (Join-Path $root 'runtime') -Force | Out-Null
$tunnelConfig=Join-Path $root 'Tunnel.local.yml'
if(!(Test-Path $tunnelConfig)) { $tunnelConfig=Join-Path $root 'Tunnel.example.yml' }
$state=Join-Path $root 'runtime'
$node=Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
if ($env:NAPERTSKALA_NODE) { $node=$env:NAPERTSKALA_NODE }
if (!(Test-Path $node)) { $node=(Get-Command node.exe -ErrorAction Stop).Source }
$env:PATH="$(Split-Path $node);$env:PATH"
$env:WRANGLER_SEND_METRICS='false'
$env:CI='true'
$env:WRANGLER_WRITE_LOGS='false'
$env:MINIFLARE_REGISTRY_PATH=Join-Path $state 'registry'
if ($Action -in @('SiteWorker','TunnelWorker')) {
 $workerMutex=New-Object System.Threading.Mutex($false,('Global\NapertskalaWorker_'+$Action))
 try { $workerLock=$workerMutex.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $workerLock=$true }
 if(!$workerLock) { Write-Host "$Action is already running. Use Start.bat or Restart.bat."; exit 0 }
 Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class NapertskalaJob {
 [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)] public static extern IntPtr CreateJobObject(IntPtr attributes,string name);
 [DllImport("kernel32.dll", SetLastError=true)] public static extern bool SetInformationJobObject(IntPtr job,int cls,IntPtr info,uint size);
 [DllImport("kernel32.dll", SetLastError=true)] public static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
}
"@
 $job=[NapertskalaJob]::CreateJobObject([IntPtr]::Zero,$null)
 if($job -eq [IntPtr]::Zero) { throw 'Cannot create isolated process job' }
 $info=[Runtime.InteropServices.Marshal]::AllocHGlobal(144)
 try {
  for($i=0;$i -lt 144;$i++) { [Runtime.InteropServices.Marshal]::WriteByte($info,$i,0) }
  [Runtime.InteropServices.Marshal]::WriteInt32($info,16,0x2000)
  if(![NapertskalaJob]::SetInformationJobObject($job,9,$info,144)) { throw 'Cannot configure isolated process job' }
 } finally { [Runtime.InteropServices.Marshal]::FreeHGlobal($info) }
 if(![NapertskalaJob]::AssignProcessToJobObject($job,[Diagnostics.Process]::GetCurrentProcess().Handle)) { throw 'Cannot isolate process tree; no server started' }
}
if ($Action -eq 'SiteWorker') {
 Set-Location $app
 $argsList=@('node_modules\wrangler\bin\wrangler.js','dev','--config','dist/server/wrangler.json','--local','--ip','127.0.0.1','--port','3000','--persist-to','.wrangler/state','--show-interactive-dev-session=false','--live-reload=false')
 if(Test-Path '.env.local') { $argsList+=@('--env-file','.env.local') }
 while($true) { & $node @argsList; Start-Sleep 5 }
}
if ($Action -eq 'TunnelWorker') {
 Set-Location $root
 if(!(Test-Path "$root\secrets\tunnel.token")) { throw 'Tunnel token file is missing.' }
 while($true) {
  $originReady=$false
  while(!$originReady) {
   try { $response=Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:3000' -TimeoutSec 3; $originReady=($response.StatusCode -eq 200) } catch {}
   if(!$originReady) { Write-Host 'Waiting for website at http://127.0.0.1:3000 ...'; Start-Sleep 3 }
  }
  Write-Host 'Website ready. Starting Cloudflare Tunnel...'
  & "$root\tools\cloudflared.exe" tunnel --config "$tunnelConfig" run --token-file "$root\secrets\tunnel.token" --dns-resolver-addrs '1.1.1.1:53' --dns-resolver-addrs '1.0.0.1:53'
  Start-Sleep 5
 }
}
function OwnedProcess($name) {
 $file=Join-Path $state "$name.json"
 if (!(Test-Path $file)) { return $null }
 $record=Get-Content -Raw $file | ConvertFrom-Json
 $proc=Get-Process -Id $record.Id -ErrorAction SilentlyContinue
 if($proc -and $proc.StartTime.ToUniversalTime().Ticks.ToString() -eq $record.StartTicks -and $proc.ProcessName -in @('powershell','cmd')) { return $proc }
 return $null
}
function StartOwned($name,$mode) {
 if(OwnedProcess $name) { Write-Host "$name already running"; return }
 $batch=if($name -eq 'site') { Join-Path $root 'Run-Site.bat' } else { Join-Path $root 'Run-Tunnel.bat' }
 $working=if($name -eq 'site') { $app } else { $root }
 $proc=Start-Process cmd.exe -WindowStyle Normal -WorkingDirectory $working -ArgumentList "/k `"`"$batch`"`"" -PassThru
 @{Id=$proc.Id;StartTicks=$proc.StartTime.ToUniversalTime().Ticks.ToString()} | ConvertTo-Json | Set-Content "$state\$name.json"
}
if($Action -in @('Stop','Restart')) {
 foreach($name in @('tunnel','site')) {
  $proc=OwnedProcess $name
  if($proc) {
   if($proc.ProcessName -eq 'cmd') { & taskkill.exe /PID $proc.Id /T /F | Out-Null; if($LASTEXITCODE -ne 0) { throw "Could not stop owned $name tree" } }
   else { Stop-Process -Id $proc.Id -ErrorAction Stop }
  }
 }
 Write-Host 'Owned Napertskala processes stopped.'
 if($Action -eq 'Stop') { exit 0 }
}
if(!(Test-Path "$app\dist\server\wrangler.json")) { throw 'Production build missing.' }
if(!(OwnedProcess 'site')) {
 $listener=[System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,3000)
 try { $listener.Start() } catch { throw 'Port 3000 is occupied by an unmanaged process; nothing stopped.' } finally { $listener.Stop() }
 StartOwned 'site' 'SiteWorker'
}
$ready=$false
for($i=0;$i -lt 45;$i++) {
 try { $r=Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3000 -TimeoutSec 2; if($r.StatusCode -eq 200) { $ready=$true;break } } catch {}
 Start-Sleep 2
}
if(!$ready) { throw "Website not ready; inspect $state\site.err.log" }
Write-Host 'Website: http://127.0.0.1:3000'
if((Test-Path "$root\tools\cloudflared.exe") -and (Test-Path $tunnelConfig)) {
 StartOwned 'tunnel' 'TunnelWorker'
 Write-Host 'Tunnel started; check public URL and runtime logs.'
} else { Write-Warning 'Tunnel not configured: tools\cloudflared.exe and Tunnel.local.yml required.' }