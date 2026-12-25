# Natural Earth 110m countries (GeoJSON) + optional TopoJSON mirror
$ErrorActionPreference = "Stop"
$dir = Join-Path $PSScriptRoot "..\public\geo"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

$sources = @(
  @{
    File = "countries-110m.geojson"
    Url  = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json"
    Topo = $true
  },
  @{
    File = "countries-110m.geojson"
    Url  = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson"
    Topo = $false
  }
)

$topoOut = Join-Path $dir "countries-110m.json"
if (Test-Path $topoOut) {
  Write-Host "countries-110m.json already exists ($((Get-Item $topoOut).Length) bytes)"
} else {
  Write-Host "Downloading world-atlas countries-110m ..."
  curl.exe -fsSL --connect-timeout 30 --max-time 300 -o $topoOut "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json"
  if (-not (Test-Path $topoOut) -or (Get-Item $topoOut).Length -lt 10000) {
    throw "Geo download failed. Check network and retry."
  }
}
Write-Host "Geo data ready: $topoOut"
