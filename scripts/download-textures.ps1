# Downloads earth textures into public/textures/
$ErrorActionPreference = "Stop"
$dir = Join-Path $PSScriptRoot "..\public\textures"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

$sources = [ordered]@{
  "land.jpg"   = @(
    "https://unpkg.com/three-globe@2.37.1/example/img/earth-blue-marble.jpg"
  )
  "clouds.png" = @(
    "https://www.solarsystemscope.com/textures/download/2k_earth_clouds.jpg",
    "https://eoimages.gsfc.nasa.gov/images/imagerecords/57000/57730/cloud.201430.3x5400x2700.jpg"
  )
  "night.jpg"  = @(
    "https://unpkg.com/three-globe@2.37.1/example/img/earth-night.jpg"
  )
  "stars.jpg"  = @(
    "https://cdn.jsdelivr.net/npm/three-globe@2.37.1/example/img/night-sky.png"
  )
}

foreach ($entry in $sources.GetEnumerator()) {
  $out = Join-Path $dir $entry.Key
  $ok = $false
  foreach ($url in $entry.Value) {
    Write-Host "Downloading $($entry.Key) from $url"
    try {
      curl.exe -fsSL --connect-timeout 30 --max-time 600 -o $out $url
      if ((Get-Item $out).Length -gt 5000) {
        Write-Host "  OK ($((Get-Item $out).Length) bytes)"
        $ok = $true
        break
      }
    } catch {
      Remove-Item $out -Force -ErrorAction SilentlyContinue
    }
  }
  if (-not $ok) {
    throw "Failed to download $($entry.Key)"
  }
}

Write-Host "All textures saved to $dir"
