# ============================================================
# Excel 解析器依赖安装脚本（Windows PowerShell）
# ============================================================
# 策略：下载浏览器版 xlsx.full.min.js，无需任何修改。
# 安装位置：Excel 分包 pkg-excel\utils\，避开主包 2MB 限制（Excel 页与引擎已拆入 subPackages）。
#
# 原理：
#   浏览器版的 UMD 包装器在 CommonJS 环境中会检测到 exports 对象，
#   自动调用 make_xlsx_lib(exports)，将 read/write/utils 等方法
#   挂载到 exports 上。而 module.exports 与 exports 指向同一对象，
#   所以 require() 自然返回填充好的完整库。
#
#   注意：不要追加 module.exports = XLSX！var XLSX = {} 是空对象，
#   追加这行反而会覆盖已填充的 exports，导致 require 返回空对象。
# ============================================================

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Target = Join-Path $ScriptDir "pkg-excel\utils\xlsx.min.js"
New-Item -ItemType Directory -Force -Path (Join-Path $ScriptDir "pkg-excel\utils") | Out-Null
$Url = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"

Write-Host "[1/2] Downloading xlsx.full.min.js (browser bundle)..." -ForegroundColor Cyan
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Invoke-WebRequest -Uri $Url -UseBasicParsing -OutFile $Target

Write-Host "[2/2] Verifying..." -ForegroundColor Cyan
$content = [System.IO.File]::ReadAllText($Target)
$checks = @{
    "var XLSX"        = $content.Contains("var XLSX")
    "make_xlsx_lib"   = $content.Contains("make_xlsx_lib")
    "e.read="         = $content.Contains("e.read=")
}
$allOk = $true
foreach ($key in ($checks.Keys | Sort-Object)) {
    $val = $checks[$key]
    $color = if ($val) { 'Green' } else { 'Red' }
    $mark = if ($val) { 'PASS' } else { 'FAIL' }
    Write-Host "  [$mark] $key" -ForegroundColor $color
    if (-not $val) { $allOk = $false }
}

Write-Host ""
if ($allOk) {
    Write-Host "SheetJS installed successfully!" -ForegroundColor Green
    Write-Host "Excel parser is now ready to use." -ForegroundColor Green
} else {
    Write-Host "Installation may have issues. Please check the file." -ForegroundColor Red
}
