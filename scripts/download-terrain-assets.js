const fs = require("fs");
const path = require("path");
const https = require("https");
const { createWriteStream } = require("fs");
const { execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT, "public", "assets");

const ASSETS = [
  {
    name: "Natural Earth Shaded Relief (10m)",
    url: "https://naciscdn.org/naturalearth/10m/raster/NE1_HR_LC_SR_W_DR.zip",
    destDir: path.join(PUBLIC, "terrain", "global"),
    extractTo: "ne_shaded_relief.jpg",
    type: "raster",
  },
  {
    name: "Natural Earth II with Shaded Relief (10m)",
    url: "https://naciscdn.org/naturalearth/10m/raster/NE2_HR_LC_SR_W.zip",
    destDir: path.join(PUBLIC, "terrain", "global"),
    extractTo: "ne2_shaded_relief.jpg",
    type: "raster",
  },
  {
    name: "Natural Earth Rivers + Lake Centerlines (10m)",
    url: "https://naciscdn.org/naturalearth/10m/physical/ne_10m_rivers_lake_centerlines.zip",
    destDir: path.join(PUBLIC, "hydro", "global"),
    extractTo: "rivers.geojson",
    type: "shapefile",
  },
  {
    name: "Natural Earth Lakes (10m)",
    url: "https://naciscdn.org/naturalearth/10m/physical/ne_10m_lakes.zip",
    destDir: path.join(PUBLIC, "hydro", "global"),
    extractTo: "lakes.geojson",
    type: "shapefile",
  },
];

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const dir = path.dirname(destPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    if (fs.existsSync(destPath)) {
      console.log(`  Already exists: ${destPath}`);
      return resolve(destPath);
    }

    console.log(`  Downloading: ${url}`);
    const file = createWriteStream(destPath);

    const request = https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        const redirectUrl = response.headers.location;
        console.log(`  Redirect to: ${redirectUrl}`);
        file.close();
        fs.unlinkSync(destPath);
        downloadFile(redirectUrl, destPath).then(resolve).catch(reject);
        return;
      }

      if (response.statusCode !== 200) {
        file.close();
        fs.unlinkSync(destPath);
        reject(new Error(`HTTP ${response.statusCode} for ${url}`));
        return;
      }

      response.pipe(file);
      file.on("finish", () => {
        file.close();
        console.log(`  Saved: ${destPath}`);
        resolve(destPath);
      });
    });

    request.on("error", (err) => {
      file.close();
      if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
      reject(err);
    });
  });
}

function extractZip(zipPath, destDir) {
  const AdmZip = require("adm-zip");
  const zip = new AdmZip(zipPath);
  zip.extractAllTo(destDir, true);
  console.log(`  Extracted to: ${destDir}`);
}

function findShapefile(dir) {
  const files = fs.readdirSync(dir);
  const shp = files.find((f) => f.endsWith(".shp"));
  return shp ? path.join(dir, shp) : null;
}

function findImage(dir) {
  const files = fs.readdirSync(dir);
  const img = files.find((f) => /\.(jpg|jpeg|png|tif|tiff)$/i.test(f));
  return img ? path.join(dir, img) : null;
}

async function convertShapefileToGeoJson(shpPath, outputPath) {
  try {
    const shapefile = require("shapefile");
    const source = await shapefile.open(shpPath);
    const features = [];

    let result = await source.read();
    while (!result.done) {
      features.push(result.value);
      result = await source.read();
    }

    const geojson = {
      type: "FeatureCollection",
      features,
    };

    fs.writeFileSync(outputPath, JSON.stringify(geojson));
    console.log(`  Converted to GeoJSON: ${outputPath} (${features.length} features)`);
  } catch (err) {
    console.warn(`  shapefile package not available, trying shpjs...`);
    try {
      const shpjs = require("shpjs");
      const buffer = fs.readFileSync(shpPath);
      const geojson = await shpjs(buffer);
      const fc = Array.isArray(geojson) ? geojson[0] : geojson;
      fs.writeFileSync(outputPath, JSON.stringify(fc));
      console.log(`  Converted to GeoJSON: ${outputPath}`);
    } catch (err2) {
      console.error(`  Failed to convert shapefile: ${err2.message}`);
      console.error(`  Install 'shapefile' package: npm install -D shapefile`);
      throw err2;
    }
  }
}

async function processAsset(asset) {
  console.log(`\n--- ${asset.name} ---`);

  const tempDir = path.join(ROOT, ".tmp", "terrain-assets");
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  const zipFileName = path.basename(asset.url);
  const zipPath = path.join(tempDir, zipFileName);

  await downloadFile(asset.url, zipPath);

  const extractDir = path.join(tempDir, path.parse(zipFileName).name);
  if (!fs.existsSync(extractDir)) fs.mkdirSync(extractDir, { recursive: true });

  extractZip(zipPath, extractDir);

  if (!fs.existsSync(asset.destDir)) fs.mkdirSync(asset.destDir, { recursive: true });

  if (asset.type === "raster") {
    const imgPath = findImage(extractDir);
    if (imgPath) {
      const destPath = path.join(asset.destDir, asset.extractTo);
      fs.copyFileSync(imgPath, destPath);
      console.log(`  Installed: ${destPath}`);
    } else {
      console.warn(`  No image found in extracted archive`);
    }
  } else if (asset.type === "shapefile") {
    const shpPath = findShapefile(extractDir);
    if (shpPath) {
      const destPath = path.join(asset.destDir, asset.extractTo);
      await convertShapefileToGeoJson(shpPath, destPath);
    } else {
      console.warn(`  No shapefile found in extracted archive`);
    }
  }
}

async function main() {
  console.log("=== Terrain Asset Downloader ===");
  console.log("No GDAL required.\n");

  try {
    require("adm-zip");
  } catch {
    console.error("Missing dependency: adm-zip");
    console.error("Run: npm install -D adm-zip");
    process.exit(1);
  }

  for (const asset of ASSETS) {
    try {
      await processAsset(asset);
    } catch (err) {
      console.error(`  Error processing ${asset.name}: ${err.message}`);
    }
  }

  console.log("\n=== Done ===");
  console.log("Assets installed to public/assets/terrain/global/ and public/assets/hydro/global/");
}

main().catch(console.error);
