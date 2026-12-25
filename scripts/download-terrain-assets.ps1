# Terrain Assets Download Script
# This script provides examples for downloading terrain data assets
# Note: Some assets require manual processing with QGIS/GDAL

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$terrainDir = Join-Path $projectRoot "public\assets\terrain"
$hydroDir = Join-Path $projectRoot "public\assets\hydro"

Write-Host "=== Terrain Assets Download Script ===" -ForegroundColor Cyan
Write-Host ""

# Create directories
$dirs = @(
    "$terrainDir\china",
    "$terrainDir\provinces",
    "$hydroDir",
    "$hydroDir\provinces"
)

foreach ($dir in $dirs) {
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
        Write-Host "Created: $dir" -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "=== Download Sources ===" -ForegroundColor Yellow
Write-Host ""

Write-Host "1. DEM / Height Data Sources:" -ForegroundColor Cyan
Write-Host "   - MapTiler Terrain RGB: https://www.maptiler.com/terrain/" -ForegroundColor White
Write-Host "   - NASA SRTM: https://www.earthdata.nasa.gov/data/instruments/srtm" -ForegroundColor White
Write-Host "   - Copernicus DEM: https://registry.opendata.aws/copernicus-dem/" -ForegroundColor White
Write-Host ""

Write-Host "2. Shaded Relief (Quick Visual):" -ForegroundColor Cyan
Write-Host "   - Natural Earth 10m: https://www.naturalearthdata.com/downloads/10m-raster-data/10m-shaded-relief/" -ForegroundColor White
Write-Host ""

Write-Host "3. Rivers & Lakes:" -ForegroundColor Cyan
Write-Host "   - Natural Earth: https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/" -ForegroundColor White
Write-Host "   - HydroSHEDS: https://www.hydrosheds.org/products" -ForegroundColor White
Write-Host ""

Write-Host "4. Administrative Boundaries:" -ForegroundColor Cyan
Write-Host "   - DataV GeoAtlas: https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json" -ForegroundColor White
Write-Host ""

Write-Host "=== Processing Instructions ===" -ForegroundColor Yellow
Write-Host ""

Write-Host "To process DEM data with QGIS:" -ForegroundColor Cyan
Write-Host "  1. Download DEM GeoTIFF" -ForegroundColor White
Write-Host "  2. Load China boundary GeoJSON" -ForegroundColor White
Write-Host "  3. Use Raster > Extraction > Clip Raster by Mask Layer" -ForegroundColor White
Write-Host "  4. Export as PNG for height/hillshade" -ForegroundColor White
Write-Host ""

Write-Host "To generate hillshade:" -ForegroundColor Cyan
Write-Host "  1. Raster > Analysis > Hillshade" -ForegroundColor White
Write-Host "  2. Or use GDAL: gdaldem hillshade input.tif output.png" -ForegroundColor White
Write-Host ""

Write-Host "To convert rivers shapefile to GeoJSON:" -ForegroundColor Cyan
Write-Host '  ogr2ogr -f GeoJSON china_rivers.geojson ne_10m_rivers.shp -clipsrc china.geojson' -ForegroundColor White
Write-Host ""

Write-Host "=== Example Download Commands ===" -ForegroundColor Yellow
Write-Host ""

Write-Host "# Download Natural Earth rivers (example)" -ForegroundColor Gray
Write-Host 'Invoke-WebRequest -Uri "https://naciscdn.org/naturalearth/10m/physical/ne_10m_rivers_lake_centerlines.zip" -OutFile "$hydroDir\ne_10m_rivers.zip"' -ForegroundColor White
Write-Host ""

Write-Host "# Download Natural Earth lakes (example)" -ForegroundColor Gray
Write-Host 'Invoke-WebRequest -Uri "https://naciscdn.org/naturalearth/10m/physical/ne_10m_lakes.zip" -OutFile "$hydroDir\ne_10m_lakes.zip"' -ForegroundColor White
Write-Host ""

Write-Host "=== Asset Manifest ===" -ForegroundColor Yellow
Write-Host ""
Write-Host "The terrain asset manifest is located at:" -ForegroundColor Cyan
Write-Host "  src/data/terrainAssetManifest.json" -ForegroundColor White
Write-Host ""
Write-Host "Update this file when adding new province terrain assets." -ForegroundColor Cyan
Write-Host ""

Write-Host "=== Script Complete ===" -ForegroundColor Green
Write-Host ""
Write-Host "Note: Most terrain assets require manual processing with QGIS or GDAL." -ForegroundColor Yellow
Write-Host "The script provides download URLs and processing instructions." -ForegroundColor Yellow
