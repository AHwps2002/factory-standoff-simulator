param(
  [string]$Folder = (Split-Path -Parent $MyInvocation.MyCommand.Path)
)

$ErrorActionPreference = 'SilentlyContinue'
$folderPath = (Resolve-Path -LiteralPath $Folder).Path
Get-ChildItem -LiteralPath $folderPath -Recurse -File | ForEach-Object {
  Unblock-File -LiteralPath $_.FullName -ErrorAction SilentlyContinue
}
Write-Host "已解除以下文件夹中所有文件的网络来源标记：$folderPath"
Write-Host "请重新运行 Factory Standoff Simulator.exe；之后启动不应再询问 SmartScreen。"
