const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "../..");
const PROVINCES_JSON = path.join(__dirname, "province-adcodes.json");
const COLORS_TXT = path.join(__dirname, "colors.txt");
const DEM_PATH = path.join(ROOT, "data/raw/dem/china_dem.tif");
const RIVERS_SHP = path.join(ROOT, "data/raw/hydro/ne_10m_rivers_lake_centerlines.shp");
const LAKES_SHP = path.join(ROOT, "data/raw/hydro/ne_10m_lakes.shp");
const MANIFEST_PATH = path.join(ROOT, "src/data/terrainAssetManifest.json");

const provinces = JSON.parse(fs.readFileSync(PROVINCES_JSON, "utf-8"));

function run(cmd) {
  console.log(`  > ${cmd}`);
  try {
    execSync(cmd, { stdio: "inherit", cwd: ROOT });
  } catch (e) {
    console.error(`  [ERROR] Command failed: ${cmd}`);
    throw e;
  }
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function fileExists(p) {
  return fs.existsSync(p);
}

function updateManifest(scopeKey, assets) {
  let manifest = {};
  if (fileExists(MANIFEST_PATH)) {
    manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
  }
  manifest[scopeKey] = { ...(manifest[scopeKey] || {}), ...assets };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), "utf-8");
  console.log(`  [OK] Updated manifest for "${scopeKey}"`);
}

function prepareScope(scopeKey) {
  const info = provinces[scopeKey];
  if (!info) {
    console.error(`Unknown scope: ${scopeKey}`);
    process.exit(1);
  }

  const isChina = scopeKey === "china";
  const boundaryPath = path.join(ROOT, info.boundary);

  if (!fileExists(boundaryPath)) {
    console.error(`Boundary file not found: ${boundaryPath}`);
    process.exit(1);
  }

  console.log(`\n=== Preparing terrain for: ${info.name} (${scopeKey}) ===\n`);

  const terrainDir = isChina
    ? path.join(ROOT, "public/assets/terrain/china")
    : path.join(ROOT, "public/assets/terrain/provinces");
  const hydroDir = isChina
    ? path.join(ROOT, "public/assets/hydro/china")
    : path.join(ROOT, "public/assets/hydro/provinces");

  ensureDir(terrainDir);
  ensureDir(hydroDir);

  const prefix = isChina ? "china" : scopeKey;
  const clipTif = path.join(terrainDir, `${prefix}_clip.tif`);
  const hillshadePng = path.join(terrainDir, `${prefix}_hillshade.png`);
  const reliefTif = path.join(terrainDir, `${prefix}_relief.tif`);
  const reliefJpg = path.join(terrainDir, `${prefix}_relief.jpg`);
  const riversGeojson = path.join(hydroDir, `${prefix}_rivers.geojson`);
  const lakesGeojson = path.join(hydroDir, `${prefix}_lakes.geojson`);

  if (!fileExists(DEM_PATH)) {
    console.error(`\nDEM file not found: ${DEM_PATH}`);
    console.error("Please download SRTM DEM data and place it at the above path.");
    console.error("See README.md for download instructions.\n");
    process.exit(1);
  }

  console.log("[1/7] Clipping DEM...");
  run(`gdalwarp -cutline "${boundaryPath}" -crop_to_cutline -dstalpha "${DEM_PATH}" "${clipTif}"`);

  console.log("\n[2/7] Generating hillshade...");
  run(`gdaldem hillshade "${clipTif}" "${hillshadePng}" -z 1.5 -az 315 -alt 45 -of PNG`);

  console.log("\n[3/7] Generating color relief...");
  run(`gdaldem color-relief "${clipTif}" "${COLORS_TXT}" "${reliefTif}" -alpha`);

  console.log("\n[4/7] Converting relief to JPG...");
  run(`gdal_translate -of JPEG -co QUALITY=85 "${reliefTif}" "${reliefJpg}"`);

  if (fileExists(reliefTif)) {
    fs.unlinkSync(reliefTif);
  }

  if (fileExists(RIVERS_SHP)) {
    console.log("\n[5/7] Clipping rivers...");
    const riversRaw = path.join(hydroDir, `${prefix}_rivers_raw.geojson`);
    run(`ogr2ogr -f GeoJSON "${riversRaw}" "${RIVERS_SHP}" -clipsrc "${boundaryPath}"`);
    
    console.log("  Simplifying rivers...");
    run(`npx mapshaper "${riversRaw}" -simplify dp 20% keep-shapes -o force "${riversGeojson}"`);
    
    if (fileExists(riversRaw)) {
      fs.unlinkSync(riversRaw);
    }
  } else {
    console.log("\n[5/7] Skipping rivers (source not found)...");
  }

  if (fileExists(LAKES_SHP)) {
    console.log("\n[6/7] Clipping lakes...");
    const lakesRaw = path.join(hydroDir, `${prefix}_lakes_raw.geojson`);
    run(`ogr2ogr -f GeoJSON "${lakesRaw}" "${LAKES_SHP}" -clipsrc "${boundaryPath}"`);
    
    console.log("  Simplifying lakes...");
    run(`npx mapshaper "${lakesRaw}" -simplify dp 20% keep-shapes -o force "${lakesGeojson}"`);
    
    if (fileExists(lakesRaw)) {
      fs.unlinkSync(lakesRaw);
    }
  } else {
    console.log("\n[6/7] Skipping lakes (source not found)...");
  }

  console.log("\n[7/7] Updating manifest...");
  const manifestAssets = {};
  
  if (fileExists(reliefJpg)) {
    manifestAssets.relief = isChina
      ? `/assets/terrain/china/${prefix}_relief.jpg`
      : `/assets/terrain/provinces/${prefix}_relief.jpg`;
  }
  if (fileExists(hillshadePng)) {
    manifestAssets.hillshade = isChina
      ? `/assets/terrain/china/${prefix}_hillshade.png`
      : `/assets/terrain/provinces/${prefix}_hillshade.png`;
  }
  if (fileExists(riversGeojson)) {
    manifestAssets.rivers = isChina
      ? `/assets/hydro/china/${prefix}_rivers.geojson`
      : `/assets/hydro/provinces/${prefix}_rivers.geojson`;
  }
  if (fileExists(lakesGeojson)) {
    manifestAssets.lakes = isChina
      ? `/assets/hydro/china/${prefix}_lakes.geojson`
      : `/assets/hydro/provinces/${prefix}_lakes.geojson`;
  }

  updateManifest(scopeKey, manifestAssets);

  if (fileExists(clipTif)) {
    fs.unlinkSync(clipTif);
  }

  console.log(`\n=== Done: ${info.name} ===\n`);
}

const args = process.argv.slice(2);
const scope = args[0];

if (!scope) {
  console.log("Usage: node prepare-terrain.js <adcode|china>");
  console.log("Examples:");
  console.log("  node prepare-terrain.js china");
  console.log("  node prepare-terrain.js 330000");
  process.exit(0);
}

if (scope === "all") {
  const keys = Object.keys(provinces);
  for (const key of keys) {
    prepareScope(key);
  }
} else {
  prepareScope(scope);
}
