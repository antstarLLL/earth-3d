import * as THREE from "three";
import type { Feature, GeoJsonProperties, Geometry, MultiPolygon, Polygon } from "geojson";
import type { ChinaProjection } from "@/utils/geoProjection";
import { lngLatToXY } from "@/utils/geoProjection";

export type ProjectedBoundsXY = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
};

export type GeoJsonRasterMask = {
  bounds: ProjectedBoundsXY;
  texture: THREE.CanvasTexture;
  width: number;
  height: number;
  isInsideXY: (x: number, y: number) => boolean;
  dispose: () => void;
};

function drawRing(
  ctx: CanvasRenderingContext2D,
  ring: number[][],
  projection: ChinaProjection,
  bounds: ProjectedBoundsXY,
  canvasW: number,
  canvasH: number,
) {
  let started = false;
  for (let i = 0; i < ring.length; i += 1) {
    const xy = lngLatToXY(projection, ring[i][0], ring[i][1]);
    if (!xy) continue;
    const px = ((xy[0] - bounds.minX) / bounds.width) * canvasW;
    const py = ((bounds.maxY - xy[1]) / bounds.height) * canvasH;
    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else {
      ctx.lineTo(px, py);
    }
  }
  if (started) ctx.closePath();
}

export function computeProjectedBoundsXY(
  features: Feature<Geometry, GeoJsonProperties>[],
  projection: ChinaProjection,
  paddingRatio = 0.04,
): ProjectedBoundsXY {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const visitRing = (ring: number[][]) => {
    for (let i = 0; i < ring.length; i += 1) {
      const xy = lngLatToXY(projection, ring[i][0], ring[i][1]);
      if (!xy) continue;
      if (xy[0] < minX) minX = xy[0];
      if (xy[0] > maxX) maxX = xy[0];
      if (xy[1] < minY) minY = xy[1];
      if (xy[1] > maxY) maxY = xy[1];
    }
  };

  for (const f of features) {
    const geom = f.geometry;
    if (!geom) continue;
    if (geom.type === "Polygon") {
      for (const ring of (geom as Polygon).coordinates) visitRing(ring);
    } else if (geom.type === "MultiPolygon") {
      for (const poly of (geom as MultiPolygon).coordinates) {
        for (const ring of poly) visitRing(ring);
      }
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
    minX = -3.6;
    maxX = 3.6;
    minY = -2.6;
    maxY = 2.6;
  }

  const rawW = Math.max(0.01, maxX - minX);
  const rawH = Math.max(0.01, maxY - minY);
  const padX = rawW * paddingRatio;
  const padY = rawH * paddingRatio;

  minX -= padX;
  maxX += padX;
  minY -= padY;
  maxY += padY;

  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * Rasterizes GeoJSON polygon features into a crisp offscreen mask texture + O(1) lookup grid.
 * Red channel = crisp interior mask, Green channel = blurred coastal rim mask for edge highlights.
 */
export function createGeoJsonRasterMask(
  features: Feature<Geometry, GeoJsonProperties>[],
  projection: ChinaProjection,
  resolution = 1024,
): GeoJsonRasterMask {
  const bounds = computeProjectedBoundsXY(features, projection, 0.045);
  const aspect = bounds.height / Math.max(bounds.width, 0.001);
  const width = resolution;
  const height = Math.max(256, Math.min(1024, Math.round(resolution * aspect)));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  const drawAllFeatures = (targetCtx: CanvasRenderingContext2D) => {
    targetCtx.beginPath();
    for (const f of features) {
      const geom = f.geometry;
      if (!geom) continue;
      if (geom.type === "Polygon") {
        for (const ring of (geom as Polygon).coordinates) {
          drawRing(targetCtx, ring, projection, bounds, width, height);
        }
      } else if (geom.type === "MultiPolygon") {
        for (const poly of (geom as MultiPolygon).coordinates) {
          for (const ring of poly) {
            drawRing(targetCtx, ring, projection, bounds, width, height);
          }
        }
      }
    }
  };

  let maskBytes: Uint8ClampedArray | null = null;

  if (ctx) {
    ctx.clearRect(0, 0, width, height);

    // Fill crisp silhouette in white
    ctx.fillStyle = "#ffffff";
    drawAllFeatures(ctx);
    ctx.fill("evenodd");

    // Grab interior lookup before painting border rim into green channel
    const interiorData = ctx.getImageData(0, 0, width, height);
    maskBytes = interiorData.data;

    // Encode crisp interior in R, soft coastal border stroke in G
    const rimCanvas = document.createElement("canvas");
    rimCanvas.width = width;
    rimCanvas.height = height;
    const rimCtx = rimCanvas.getContext("2d", { willReadFrequently: true });
    if (rimCtx) {
      rimCtx.clearRect(0, 0, width, height);
      rimCtx.strokeStyle = "#ffffff";
      rimCtx.lineWidth = Math.max(3, Math.round(width / 220));
      rimCtx.lineJoin = "round";
      drawAllFeatures(rimCtx);
      rimCtx.stroke();
      const rimData = rimCtx.getImageData(0, 0, width, height).data;
      const out = ctx.createImageData(width, height);
      const dst = out.data;
      for (let i = 0; i < dst.length; i += 4) {
        const inside = maskBytes[i + 3];
        const edge = rimData[i + 3];
        dst[i] = inside; // R: silhouette alpha
        dst[i + 1] = inside > 20 ? edge : 0; // G: interior coastal rim
        dst[i + 2] = 0;
        dst[i + 3] = 255;
      }
      ctx.putImageData(out, 0, 0);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  const isInsideXY = (x: number, y: number): boolean => {
    if (!maskBytes) return false;
    const u = (x - bounds.minX) / bounds.width;
    const v = (bounds.maxY - y) / bounds.height;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
    const px = Math.floor(u * width);
    const py = Math.floor(v * height);
    const idx = (py * width + px) * 4;
    return maskBytes[idx + 3] > 96;
  };

  return {
    bounds,
    texture,
    width,
    height,
    isInsideXY,
    dispose: () => {
      texture.dispose();
    },
  };
}
