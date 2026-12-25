import * as THREE from "three";
import type { BBox } from "@/utils/hydroFilter";

const MAPTILER_HILLSHADE_URL =
  "https://api.maptiler.com/tiles/hillshade/{z}/{x}/{y}.webp?key={key}";
const TILE_SIZE = 256;

function lonLatToTile(lon: number, lat: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { x: Math.max(0, Math.min(n - 1, x)), y: Math.max(0, Math.min(n - 1, y)) };
}

function bboxToTiles(bbox: BBox, zoom: number): { x: number; y: number }[] {
  const min = lonLatToTile(bbox[0], bbox[3], zoom);
  const max = lonLatToTile(bbox[2], bbox[1], zoom);

  const tiles: { x: number; y: number }[] = [];
  for (let x = min.x; x <= max.x; x++) {
    for (let y = min.y; y <= max.y; y++) {
      tiles.push({ x, y });
    }
  }
  return tiles;
}

async function fetchTileImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function getMapTilerHillshadeTexture(
  bbox: BBox,
  apiKey: string,
  zoom: number = 5,
): Promise<THREE.CanvasTexture | null> {
  const tiles = bboxToTiles(bbox, zoom);
  if (!tiles.length) return null;

  const minTile = lonLatToTile(bbox[0], bbox[3], zoom);
  const maxTile = lonLatToTile(bbox[2], bbox[1], zoom);
  const cols = maxTile.x - minTile.x + 1;
  const rows = maxTile.y - minTile.y + 1;

  const canvas = document.createElement("canvas");
  canvas.width = cols * TILE_SIZE;
  canvas.height = rows * TILE_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#0a1a2a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tilePromises = tiles.map(async (tile) => {
    const url = MAPTILER_HILLSHADE_URL.replace("{z}", String(zoom))
      .replace("{x}", String(tile.x))
      .replace("{y}", String(tile.y))
      .replace("{key}", apiKey);
    const img = await fetchTileImage(url);
    return { tile, img };
  });

  const results = await Promise.all(tilePromises);

  for (const { tile, img } of results) {
    if (!img) continue;
    const dx = (tile.x - minTile.x) * TILE_SIZE;
    const dy = (tile.y - minTile.y) * TILE_SIZE;
    ctx.drawImage(img, dx, dy, TILE_SIZE, TILE_SIZE);
  }

  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "rgba(15, 40, 60, 0.6)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "source-over";

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipMapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  return texture;
}

export function getMapTilerApiKey(): string | null {
  if (typeof window !== "undefined") {
    const fromWindow = (window as unknown as Record<string, unknown>).__MAPTILER_KEY__;
    if (typeof fromWindow === "string" && fromWindow) return fromWindow;
  }
  return null;
}
