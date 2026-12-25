# Download & organize public/assets per project spec
$ErrorActionPreference = "Stop"
$root = Join-Path $PSScriptRoot ".."
$assets = Join-Path $root "public\assets"
$dirs = @("textures", "geo", "flags", "icons", "previews")
foreach ($d in $dirs) { New-Item -ItemType Directory -Force -Path (Join-Path $assets $d) | Out-Null }

$legacyTex = Join-Path $root "public\textures"
$tex = Join-Path $assets "textures"

# Migrate existing textures to canonical names
$copyMap = @{
  "earth_day_8k.jpg"    = @("$legacyTex\land.jpg", "https://unpkg.com/three-globe@2.37.1/example/img/earth-blue-marble.jpg")
  "earth_night_8k.jpg"  = @("$legacyTex\night.jpg", "https://unpkg.com/three-globe@2.37.1/example/img/earth-night.jpg")
  "earth_clouds_4k.png" = @("$legacyTex\clouds.png", "https://www.solarsystemscope.com/textures/download/2k_earth_clouds.jpg")
  "stars_8k.jpg"        = @("$legacyTex\stars.jpg", "https://cdn.jsdelivr.net/npm/three-globe@2.37.1/example/img/night-sky.png")
  "earth_bump_4k.jpg"   = @($null, "https://www.solarsystemscope.com/textures/download/4k_earth_bump.jpg")
}

foreach ($entry in $copyMap.GetEnumerator()) {
  $dest = Join-Path $tex $entry.Key
  if ((Test-Path $dest) -and (Get-Item $dest).Length -gt 5000) { continue }
  $ok = $false
  foreach ($src in $entry.Value) {
    if (-not $src) { continue }
    if ($src.StartsWith("http")) {
      Write-Host "Download $($entry.Key) <- $src"
      try {
        curl.exe -fsSL --connect-timeout 25 --max-time 600 -o $dest $src
        if ((Test-Path $dest) -and (Get-Item $dest).Length -gt 5000) { $ok = $true; break }
      } catch { Remove-Item $dest -Force -ErrorAction SilentlyContinue }
    } elseif (Test-Path $src) {
      Copy-Item $src $dest -Force
      Write-Host "Copy $($entry.Key) <- $src"
      $ok = $true
      break
    }
  }
  if (-not $ok) { Write-Warning "Failed: $($entry.Key)" }
}

# Geo
$geoDest = Join-Path $assets "geo\countries-110m.json"
if (-not (Test-Path $geoDest)) {
  $legacyGeo = Join-Path $root "public\geo\countries-110m.json"
  if (Test-Path $legacyGeo) { Copy-Item $legacyGeo $geoDest -Force }
  else {
    curl.exe -fsSL -o $geoDest "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json"
  }
}

# Flags (flagcdn ISO alpha-2)
$flags = @("cn","us","jp","in","gr","ly","mx","no","gb","fr","de","br","au","ca","ru")
foreach ($f in $flags) {
  $fp = Join-Path $assets "flags\$f.svg"
  if ((Test-Path $fp) -and (Get-Item $fp).Length -gt 100) { continue }
  curl.exe -fsSL -o $fp "https://flagcdn.com/$f.svg"
}

# Icons (minimal SVG)
$iconDir = Join-Path $assets "icons"
@{
  "mouse.svg" = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="#7dd3fc" stroke-width="1.5"><path d="M12 3v11M8 8l4-4 4 4"/><rect x="7" y="11" width="10" height="10" rx="2"/></svg>'
  "zoom.svg" = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="#7dd3fc" stroke-width="1.5"><circle cx="11" cy="11" r="6"/><path d="M16 16l5 5M8 11h6M11 8v6"/></svg>'
  "click.svg" = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="#7dd3fc" stroke-width="1.5"><path d="M5 3l4 14 3-6 6-3L5 3z"/></svg>'
  "info.svg" = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="#7dd3fc" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M12 10v6M12 7h.01"/></svg>'
}.GetEnumerator() | ForEach-Object {
  Set-Content -Path (Join-Path $iconDir $_.Key) -Value $_.Value -Encoding utf8
}

# Preview placeholders (SVG as PNG substitute - simple colored cards)
$prev = Join-Path $assets "previews"
$states = @{
  "state-default.png" = "#1a2848"
  "state-hover.png" = "#0ea5e9"
  "state-selected.png" = "#f59e0b"
  "state-panel.png" = "#334155"
}
# Skip PNG generation without ImageMagick - copy a note; use CSS placeholders in RightCards instead

Write-Host "Assets ready under public/assets"
