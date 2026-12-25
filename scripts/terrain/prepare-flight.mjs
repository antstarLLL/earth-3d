// Build the local flight atlases. Usage and attribution in docs/DEVELOPMENT.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import sharp from "sharp";

const northern = process.argv.includes("--north");
const cache = ".tmp/flight-data", dest = "public/assets/flight" + (northern ? "/north" : "");
mkdirSync(cache, { recursive: true });
mkdirSync(dest, { recursive: true });
const plan = JSON.parse(readFileSync(northern ? "scripts/terrain/north-tiles.json" : "scripts/terrain/flight-tiles.json", "utf8"));
const [x0, x1, y0, y1] = plan.d;
plan.d = Array.from({length: x1 - x0 + 1}, (_,i) => [x0 + i, y0, y1]);
const coastTiles = northern
  ? [[117,36], [117,39], [120,36], [120,39]]
  : [[120,27], [120,30], [120,33]];
const coastFile = (lng, lat) => lng === 120 ? `${cache}/coast${lat}.tif` : `${cache}/coast${lng}-${lat}.tif`;
const radians = Math.PI / 180;
const clamp = (v, max = 1) => Math.max(0, Math.min(max, v));
const west = northern ? 87 : 88, north = northern ? 45 : 36;
const pixels = 336, size = pixels * 12;
// Fraction of open water per elevation texel, spanning all three land tiles.
const waterPixels = pixels / 3;
const waterMask = Buffer.alloc(size * size / 3);
const file = (type, x, y) => `${cache}/${type}${x}-${y}.${type === "d" ? "png" : "tif"}`;

if (process.argv.includes("--fetch")) {
  const requests = [];
  for (const [type, columns] of Object.entries(plan)) {
    for (const [x, first, last] of columns) for (let y = first; y <= last; ++y) {
      const path = file(type, x, y);
      if (existsSync(path)) continue;
      const tile = "N" + y + "E" + String(x).padStart(3, "0");
      const url = type === "s"
        ? `https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N${y}/ESA_WorldCover_10m_2021_v200_${tile}_S2RGBNIR.tif`
        : `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/8/${x}/${y}.png`;
      requests.push({ url, path, type });
    }
  }
  for (const [lng, lat] of coastTiles) {
    const path = coastFile(lng, lat);
    const url = `https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N${lat}E${lng}_Map.tif`;
    if (!existsSync(path)) requests.push({ url, path, type: "coast" });
  }
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (requests.length) {
      const { url, path, type } = requests.pop();
      const range = type === "s" ? "bytes=0-3749999" : "bytes=0-1048575";
      for (let attempt = 1; ; attempt++) {
        try {
          const res = await fetch(url, {
            headers: type === "d" ? {} : { Range: range },
            signal: AbortSignal.timeout(60000),
          });
          if (!res.ok || (type !== "d" && res.status !== 206)) {
            await res.body?.cancel();
            throw Error(url + " " + res.status);
          }
          writeFileSync(path, new Uint8Array(await res.arrayBuffer()));
          break;
        } catch (error) {
          if (attempt >= 6) throw new Error(url, { cause: error });
          await new Promise(resolve => setTimeout(resolve, attempt * 1000));
        }
      }
      if (requests.length > 0 && requests.length % 50 === 0) console.log(requests.length, "tiles queued");
    }
  }));
}

// Only the smallest (750 x 750) overview of each one-degree RGBNIR COG is used.
// Interleaved uint16 with horizontal prediction and DEFLATE compression.
function overview(path, coast = false) {
  const tiff = readFileSync(path);
  for (let off = tiff.readUInt32LE(4); off;) {
    const tags = {};
    const end = off + 2 + 12 * tiff.readUInt16LE(off);
    for (let i = off + 2; i < end; i += 12) tags[tiff.readUInt16LE(i)] = tiff.readUInt32LE(i + 8);
    if (coast && tags[256] === 1125 && tags[322] === 1024 && tags[259] === 8) {
      return Array.from({ length: 4 }, (_, i) => {
        const offset = tiff.readUInt32LE(tags[324] + 4 * i);
        return inflateSync(tiff.subarray(offset));
      });
    }
    if (!coast && tags[256] === 750 && tags[322] === 1024 && tags[259] === 8 && tags[317] === 2) {
      const bytes = inflateSync(tiff.subarray(tags[324], tags[324] + tags[325]));
      const samples = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
      for (let y = 0; y < 750; ++y) {
        for (let i = y * 4096 + 4; i < y * 4096 + 3000; i++) samples[i] += samples[i - 4];
      }
      return samples;
    }
    off = tiff.readUInt32LE(end);
  }
  throw Error("Unknown WorldCover tile " + path);
}

async function elevation() {
  const tiles = new Map();
  for (const [x, first, last] of plan.d) for (let y = first; y <= last; ++y) {
    const data = await sharp(file("d", x, y)).removeAlpha().raw().toBuffer();
    tiles.set(x * 256 + y, data);
  }
  function height(x, y) {
    const block = tiles.get((x >> 8) * 256 + (y >> 8));
    if (!block) return 0;
    const i = ((y & 255) * 256 + (x & 255)) * 3;
    return block[i] * 256 + block[i + 1] + block[i + 2] / 256 - 32768;
  }
  // Reproject Terrarium, zoom 8, to the same geographic grid as the imagery.
  const data = Buffer.alloc(size * size / 3);
  for (let y = 0; y < size / 3; ++y) {
    const lat = north - (y + 0.5) / 112;
    const v = 32768 * (1 - Math.asinh(Math.tan(lat * radians)) / Math.PI) - 0.5;
    const j = Math.floor(v), t = v - j;
    for (let x = 0; x < size; ++x) {
      const u = (west + (x + 0.5) / 112 + 180) * 65536 / 360 - 0.5;
      const i = Math.floor(u), s = u - i;
      const h = (1 - t) * ((1 - s) * height(i, j) + s * height(i + 1, j))
        + t * ((1 - s) * height(i, j + 1) + s * height(i + 1, j + 1));
      data[y * size + x] = Math.round(clamp(h / 28, 255));
    }
  }
  await sharp(data, { raw: { width: size, height: size / 3, channels: 1 } })
    .toColourspace("b-w").png().toFile(dest + "/height.png");
}

// The Sentinel composite includes rectangular no-data blocks over the sea.
// WorldCover class 80 and offshore no-data delimit a continuous water surface.
function fillCoast(base) {
  for (const [lng, lat] of coastTiles) {
    const tiles = overview(coastFile(lng, lat), true);
    for (let j = 0; j < 3 * pixels; j++) for (let i = 0; i < (northern ? 3 : 4) * pixels; i++) {
      const x = Math.floor(i * 375 / pixels), y = Math.floor(j * 375 / pixels);
      const code = x >= 1125 ? 0 : tiles[(y >> 10)*2 + (x >> 10)][(y%1024)*1024 + x%1024];
      // The same classification that paints the estuary also covers gaps
      // in the near-infrared imagery out to sea.
      if (i % 3 === 1 && j % 3 === 1) {
        const row = (north-lat-3)*waterPixels + Math.floor(j/3);
        waterMask[row*size + (lng-west)*waterPixels + Math.floor(i/3)] = code === 0 || code === 80 ? 255 : 0;
      }
      if (code !== 0 && code !== 80) continue;
      const k = (((north-lat-3)*pixels + j)*size + pixels*(lng-west-24) + i)*3;
      const depth = northern ? .46 : clamp((i / pixels - 1.5) / 1.8);
      base[k] = 38 - depth * 12;
      base[k+1] = 103 - depth * 28;
      base[k+2] = 126 - depth * 20;
    }
  }
}

async function imagery(index) {
  const base = await sharp("public/assets/textures/earth_day_4k.jpg")
    .extract({ left: Math.round((west + 12 * index + 180) * 4096 / 360), top: Math.round((90 - north) * 4096 / 360), width: 137, height: 137 })
    .resize(size, size).raw().toBuffer();
  const valid = (x, y) => plan.s.some(([col, first, last]) => col === x && y >= first && y <= last);
  for (let i = 0; i < base.length; i += 3) {
    base[i] = base[i] * 0.7 + 38;
    base[i+1] = base[i+1] * 0.7 + 50;
    base[i+2] = base[i+2] * 0.7 + 45;
  }
  // Feather the outer coverage, including diagonal tile corners, against the
  // distant low-resolution globe texture. Preserve full detail on the route.
  const mask = Buffer.alloc(36 * 12 * 32 * 32);
  for (const [x, first, last] of plan.s) {
    for (let y = first; y <= last; y++) for (let j = 0; j < 32; j++) {
      const start = ((north-1-y)*32+j)*36*32 + (x-west)*32;
      mask.fill(255, start, start+32);
    }
  }
  const falloff = await sharp(mask, { raw: { width: 36*32, height: 12*32, channels: 1 } })
    .blur(14).greyscale().raw().toBuffer();
  const curve = new Uint8Array(65536);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.round(255 * clamp(Math.pow(i / 3100, 0.57)));
  for (let col = 0; col < 12; ++col) for (let row = 0; row < 12; ++row) {
    const x = west + 12 * index + col, y = north - row - 1;
    if (!valid(x, y)) continue;
    const samples = overview(file("s", x, y));
    const rgb = Buffer.alloc(750 * 750 * 3);
    const surface = Buffer.alloc(750 * 750);
    for (let j = 0; j < 750; j++) for (let i = 0; i < 750; i++) {
      const k = (j * 1024 + i) * 4;
      const r = samples[k], g = samples[k+1], b = samples[k+2], nir = samples[k+3];
      const out = (750 * j + i) * 3;
      if (!r && !g && !b) {
        // The land composite omits some sea pixels and persistent snowfields.
        rgb.set(x > 119 ? [33, 87, 108] : [210, 221, 229], out);
      } else {
        const ndwi = (g - nir) / (g + nir + 1);
        const water = clamp(ndwi * 3.0);
        // Suppress snow and bright rock before averaging narrow channels.
        if (nir < 1100 && g < 2200 && ndwi > .15) surface[j*750+i] = 255;
        rgb[out] = curve[r] * (1 - 0.58 * water);
        rgb[out+1] = curve[g] * (1 - 0.09 * water);
        rgb[out+2] = clamp(curve[b] + 24 * water, 255);
      }
    }
    const coverage = await sharp(surface, { raw: { width: 750, height: 750, channels: 1 } })
      .resize(waterPixels).greyscale().raw().toBuffer();
    for (let j = 0; j < waterPixels; j++) {
      const start = (row*waterPixels+j)*size + (x-west)*waterPixels;
      coverage.copy(waterMask, start, j*waterPixels, (j+1)*waterPixels);
    }
    const tile = await sharp(rgb, { raw: { width: 750, height: 750, channels: 3 } }).resize(pixels).raw().toBuffer();
    const edges = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (!valid(x + a, y - b)) edges.push([a, b]);
    }
    for (let j = 0; j < pixels; j++) for (let i = 0; i < pixels; i++) {
      const dst = ((row * pixels + j) * size + col * pixels + i) * 3;
      const src = (j * pixels + i) * 3;
      let blend = 1;
      for (const [a, b] of edges) {
        const dx = a > 0 ? pixels - i : a < 0 ? i : 0;
        const dy = b > 0 ? pixels - j : b < 0 ? j : 0;
        blend = Math.min(blend, (dx * dx + dy * dy) / (pixels * pixels * 0.16));
      }
      const mx = Math.floor((x-west+i/pixels)*32), my = Math.floor((row+j/pixels)*32);
      const u = clamp((falloff[my*36*32+mx]-124)/128);
      blend = u*u*(3-2*u)*Math.sqrt(blend);
      for (let c = 0; c < 3; ++c) {
        base[dst+c] = tile[src+c] * blend + base[dst+c] * (1 - blend);
      }
    }
  }
  if (index === 2) fillCoast(base);
  await sharp(base, { raw: { width: size, height: size, channels: 3 } })
    .webp({ quality: 88, effort: 4 }).toFile(dest + "/land-" + index + ".webp");
}

await elevation();
for (let i = 0; i < 3; i++) await imagery(i);
await sharp(waterMask, { raw: { width: size, height: size / 3, channels: 1 } })
  .toColourspace("b-w").png().toFile(dest + "/water.png");
