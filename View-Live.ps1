param([ValidateSet('site','tunnel')][string]$Log='site',[switch]$Once)
$state=Join-Path $PSScriptRoot 'runtime'
$host.UI.RawUI.WindowTitle="Napertskala $Log - LIVE (viewer only)"
function ReadTail($path){
 if(!(Test-Path -LiteralPath $path)){return '(no log yet)'}
 $stream=$null;$reader=$null
 try{
  $sharing=[IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete
  $stream=[IO.File]::Open($path,[IO.FileMode]::Open,[IO.FileAccess]::Read,$sharing)
  $offset=[Math]::Max(0,$stream.Length-65536)
  $stream.Seek($offset,[IO.SeekOrigin]::Begin)|Out-Null
  $reader=New-Object IO.StreamReader($stream,[Text.Encoding]::UTF8)
  if($offset -gt 0){$reader.ReadLine()|Out-Null}
  return (($reader.ReadToEnd() -split '\r?\n'|Select-Object -Last 15)-join [Environment]::NewLine)
 }catch{return '(log temporarily unavailable)'}finally{if($reader){$reader.Dispose()}elseif($stream){$stream.Dispose()}}
}
do{
 if(!$Once){Clear-Host}
 Write-Host "NAPERTSKALA / $($Log.ToUpper()) / LIVE" -ForegroundColor Cyan
 Write-Host ('Updated: '+(Get-Date).ToString('yyyy-MM-dd HH:mm:ss'))
 Write-Host 'Viewer only. Closing this window does NOT stop the website.' -ForegroundColor Yellow
 $file=Join-Path $state 'server-status.json'
 try{
  $status=Get-Content -Raw -LiteralPath $file|ConvertFrom-Json
  $age=[Math]::Round(((Get-Date)-[datetime]$status.Updated).TotalSeconds)
  Write-Host "Supervisor: $($status.SupervisorPID) | Website ready: $($status.SiteReady) | Stopped: $($status.Stopped) | Heartbeat: ${age}s ago"
  Write-Host "Site PID: $($status.SitePID) | Tunnel worker PID: $($status.TunnelPID)"
 }catch{Write-Host 'Status unavailable.'}
 Write-Host "`n--- Recent output ---" -ForegroundColor Green
 Write-Host (ReadTail (Join-Path $state "$Log.out.log"))
 Write-Host "`n--- Recent errors (may include earlier failures) ---" -ForegroundColor Yellow
 Write-Host (ReadTail (Join-Path $state "$Log.err.log"))
 if(!$Once){Start-Sleep -Seconds 2}
}while(!$Once)