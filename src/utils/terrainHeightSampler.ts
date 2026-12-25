import { calculateTerrainHeight } from "@/utils/terrainHeightFunction";

export type HeightSampler = (lon: number, lat: number) => number;

let cachedGrayscaleData: ImageData | null = null;
let cachedCanvas: HTMLCanvasElement | null = null;

export async function loadReliefCanvas(
  reliefPath: string = "/assets/terrain/global/ne2_shaded_relief.jpg",
): Promise<HTMLCanvasElement | null> {
  if (cachedCanvas) return cachedCanvas;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0);
      cachedCanvas = canvas;
      cachedGrayscaleData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    img.onerror = () => resolve(null);
    img.src = reliefPath;
  });
}

function sampleGrayscale(lon: number, lat: number): number {
  if (!cachedGrayscaleData) return 0;
  const { width, height, data } = cachedGrayscaleData;

  const u = (lon + 180) / 360;
  const v = (90 - lat) / 180;

  const px = Math.max(0, Math.min(width - 1, Math.floor(u * width)));
  const py = Math.max(0, Math.min(height - 1, Math.floor(v * height)));

  const idx = (py * width + px) * 4;
  const r = data[idx];
  const g = data[idx + 1];
  const b = data[idx + 2];

  return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function isInsideChina(lon: number, lat: number): boolean {
  return lon >= 73 && lon <= 135 && lat >= 17 && lat <= 54;
}

export function createPseudoHeightSampler(): HeightSampler {
  return (lon: number, lat: number): number => {
    if (!isInsideChina(lon, lat)) return 0;

    const procedural = calculateTerrainHeight(lon, lat);
    const proceduralMeters = procedural * 8000;

    const raw = sampleGrayscale(lon, lat);
    const reliefHeight = smoothstep(0.05, 0.95, raw) * 5000;

    const blended = proceduralMeters * 0.7 + reliefHeight * 0.3;

    return Math.max(0, blended);
  };
}

export function createFallbackHeightSampler(): HeightSampler {
  return (lon: number, lat: number): number => {
    if (!isInsideChina(lon, lat)) return 0;

    const procedural = calculateTerrainHeight(lon, lat);
    return procedural * 8000;
  };
}

export function createHeightSamplerDomain(
  heightSampler: HeightSampler,
  bounds: [number, number, number, number],
  samples: number = 64,
): { min: number; max: number; range: number } {
  const [minLon, minLat, maxLon, maxLat] = bounds;
  let min = Infinity;
  let max = -Infinity;

  for (let y = 0; y <= samples; y++) {
    for (let x = 0; x <= samples; x++) {
      const u = x / samples;
      const v = y / samples;
      const lon = minLon + (maxLon - minLon) * u;
      const lat = maxLat - (maxLat - minLat) * v;
      const h = heightSampler(lon, lat);
      if (h < min) min = h;
      if (h > max) max = h;
    }
  }

  return { min, max, range: max - min || 1 };
}

export function createNormalizedHeightSampler(
  inner: HeightSampler,
  domain: { min: number; max: number; range: number },
): HeightSampler {
  return (lon: number, lat: number): number => {
    const raw = inner(lon, lat);
    return (raw - domain.min) / domain.range;
  };
}

export function clearHeightSamplerCache(): void {
  cachedGrayscaleData = null;
  cachedCanvas = null;
}
