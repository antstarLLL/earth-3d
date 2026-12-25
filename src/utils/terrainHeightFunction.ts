function hash21(px: number, py: number): number {
  const n = Math.sin(px * 127.1 + py * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hash21(ix, iy);
  const n10 = hash21(ix + 1, iy);
  const n01 = hash21(ix, iy + 1);
  const n11 = hash21(ix + 1, iy + 1);

  return (
    n00 * (1 - sx) * (1 - sy) +
    n10 * sx * (1 - sy) +
    n01 * (1 - sx) * sy +
    n11 * sx * sy
  );
}

function fbmNoise(x: number, y: number): number {
  let value = 0;
  let amp = 0.5;
  let fx = x;
  let fy = y;
  for (let i = 0; i < 5; i++) {
    value += smoothNoise(fx, fy) * amp;
    fx *= 2.03;
    fy *= 1.97;
    amp *= 0.5;
  }
  return value;
}

function gaussian2D(
  x: number,
  y: number,
  cx: number,
  cy: number,
  sx: number,
  sy: number,
  amp: number,
): number {
  const dx = (x - cx) / sx;
  const dy = (y - cy) / sy;
  return amp * Math.exp(-0.5 * (dx * dx + dy * dy));
}

function distanceToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const ab2 = abx * abx + aby * aby;
  if (ab2 === 0) return Math.sqrt(apx * apx + apy * apy);
  let t = (apx * abx + apy * aby) / ab2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * abx - px;
  const cy = ay + t * aby - py;
  return Math.sqrt(cx * cx + cy * cy);
}

function ridge(
  lng: number,
  lat: number,
  points: [number, number][],
  width: number,
  amp: number,
): number {
  let minDist = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const d = distanceToSegment(
      lng,
      lat,
      points[i][0],
      points[i][1],
      points[i + 1][0],
      points[i + 1][1],
    );
    if (d < minDist) minDist = d;
  }
  return amp * Math.exp(-0.5 * (minDist / width) * (minDist / width));
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function calculateTerrainHeight(lng: number, lat: number): number {
  const nx = clamp01((lng - 73) / (135 - 73));
  // Gentle continental tilt so western basins (Tarim / Junggar) stay distinct from alpine peaks
  let h = 0.05 + (1.0 - nx) * 0.14;

  // First Step: Qinghai-Tibet Plateau core (distinct step below the sharp Himalayan/Karakoram crests)
  h += gaussian2D(lng, lat, 88.5, 32.6, 8.2, 3.6, 0.22);
  h += gaussian2D(lng, lat, 95.0, 33.8, 4.8, 2.5, 0.08);

  // Sculpted major alpine mountain chains (narrow crests stand dramatically above the plateau)
  h += ridge(lng, lat, [[76.0, 28.0], [82.0, 29.0], [88.0, 28.2], [94.0, 27.9], [97.5, 29.0]], 0.95, 0.46); // Himalayas
  h += ridge(lng, lat, [[74.0, 38.5], [76.2, 36.2], [80.0, 34.6]], 1.0, 0.36); // Karakoram / Pamir
  h += ridge(lng, lat, [[76.5, 36.2], [83.5, 36.0], [90.5, 36.8], [97.5, 35.8]], 1.15, 0.24); // Kunlun / Altun
  h += ridge(lng, lat, [[76.0, 41.2], [82.0, 42.6], [88.0, 43.4], [94.0, 42.8]], 1.1, 0.30); // Tianshan
  h += ridge(lng, lat, [[85.5, 48.6], [88.5, 47.6], [91.5, 46.2]], 1.05, 0.22); // Altai
  h += ridge(lng, lat, [[95.0, 39.2], [99.0, 38.4], [103.0, 37.2]], 1.0, 0.21); // Qilian
  h += ridge(lng, lat, [[97.5, 24.5], [99.2, 28.0], [101.2, 31.8], [102.5, 33.5]], 1.15, 0.24); // Hengduan
  h += ridge(lng, lat, [[103.5, 33.4], [108.0, 33.8], [112.5, 33.6]], 1.1, 0.19); // Qinling
  h += ridge(lng, lat, [[112.8, 35.2], [113.8, 37.8], [115.2, 40.2], [118.0, 40.6]], 1.1, 0.16); // Taihang / Yan
  h += ridge(lng, lat, [[118.5, 43.5], [120.5, 47.0], [122.5, 50.5], [121.5, 53.0]], 1.3, 0.18); // Greater Khingan
  h += ridge(lng, lat, [[126.5, 41.2], [128.2, 42.2], [129.8, 43.5]], 1.05, 0.20); // Changbai
  h += ridge(lng, lat, [[110.5, 25.2], [114.5, 25.5], [117.8, 27.6], [119.5, 29.2]], 1.45, 0.14); // Nanling / Wuyi
  h += ridge(lng, lat, [[120.8, 22.4], [121.1, 23.6], [121.4, 24.7]], 0.55, 0.24); // Taiwan Central Range

  // Second Step plateaus
  h += gaussian2D(lng, lat, 111.0, 42.5, 8.2, 2.9, 0.14); // Inner Mongolia Plateau
  h += gaussian2D(lng, lat, 108.5, 36.8, 4.2, 2.5, 0.12); // Loess Plateau
  h += gaussian2D(lng, lat, 104.2, 25.6, 4.8, 2.8, 0.16); // Yunnan-Guizhou Plateau

  // Major carved valleys, basins & alluvial plains
  h -= ridge(lng, lat, [[84.0, 29.5], [88.5, 29.4], [91.5, 29.4], [94.8, 29.6]], 0.75, 0.10); // Yarlung Tsangpo Valley
  h -= gaussian2D(lng, lat, 83.0, 39.5, 5.2, 2.2, 0.17); // Tarim Basin (Xinjiang)
  h -= gaussian2D(lng, lat, 86.2, 45.2, 3.8, 1.8, 0.13); // Junggar Basin (N. Xinjiang)
  h -= gaussian2D(lng, lat, 94.5, 37.2, 2.8, 1.4, 0.14); // Qaidam Basin (Qinghai)
  h -= gaussian2D(lng, lat, 105.6, 30.4, 2.6, 1.8, 0.18); // Sichuan Basin
  h -= gaussian2D(lng, lat, 116.5, 36.2, 4.5, 3.4, 0.10); // North China Plain
  h -= gaussian2D(lng, lat, 117.5, 31.2, 5.2, 2.6, 0.10); // Yangtze Plain
  h -= gaussian2D(lng, lat, 125.0, 45.2, 4.2, 3.2, 0.10); // Northeast Plain

  // Organic multi-scale FBM + ridged mountain veins across every elevation band
  const fbm = fbmNoise(lng * 0.16, lat * 0.16);
  const ridged = 1.0 - Math.abs(fbmNoise(lng * 0.34 + 7.3, lat * 0.34 - 3.1) * 2.0 - 1.0);
  h += (fbm - 0.45) * 0.10 + (ridged - 0.5) * 0.08 * (0.45 + Math.max(0, h));

  // Smooth ceiling compression keeps extreme crests crisp without flat saturation
  if (h > 0.82) {
    h = 0.82 + 0.16 * Math.tanh((h - 0.82) / 0.22);
  }
  return clamp01(h);
}
