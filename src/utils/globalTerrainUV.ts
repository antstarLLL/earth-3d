import * as THREE from "three";
import type { ChinaProjection } from "@/utils/geoProjection";
import { lngLatToXY } from "@/utils/geoProjection";

export type LonLatUV = {
  lon: number;
  lat: number;
  u: number;
  v: number;
};

export function lonLatToGlobalUV(lon: number, lat: number): { u: number; v: number } {
  return {
    u: (lon + 180) / 360,
    v: (90 - lat) / 180,
  };
}

export function buildGlobalUVBuffer(
  ring: number[][],
  projection: ChinaProjection,
): { projected: THREE.Vector2[]; uvs: Float32Array } {
  const projected: THREE.Vector2[] = [];
  const uvs = new Float32Array(ring.length * 2);

  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    const xy = lngLatToXY(projection, lon, lat);
    if (xy) {
      projected.push(new THREE.Vector2(xy[0], xy[1]));
    } else {
      projected.push(new THREE.Vector2(0, 0));
    }
    const { u, v } = lonLatToGlobalUV(lon, lat);
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }

  return { projected, uvs };
}

export function applyGlobalUVToExtrudeGeometry(
  geometry: THREE.ExtrudeGeometry,
  originalRing: number[][],
  projection: ChinaProjection,
): void {
  const posAttr = geometry.getAttribute("position") as THREE.BufferAttribute;
  if (!posAttr) return;

  const uvArray = new Float32Array(posAttr.count * 2);
  const positions = posAttr.array as Float32Array;

  for (let i = 0; i < posAttr.count; i++) {
    const px = positions[i * 3];
    const py = positions[i * 3 + 1];

    let bestIdx = 0;
    let bestDist = Infinity;
    for (let j = 0; j < originalRing.length; j++) {
      const [lon, lat] = originalRing[j];
      const xy = lngLatToXY(projection, lon, lat);
      if (!xy) continue;
      const dx = px - xy[0];
      const dy = py - xy[1];
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = j;
      }
    }

    const [lon, lat] = originalRing[bestIdx];
    const { u, v } = lonLatToGlobalUV(lon, lat);
    uvArray[i * 2] = u;
    uvArray[i * 2 + 1] = v;
  }

  geometry.setAttribute("uv", new THREE.BufferAttribute(uvArray, 2));
}

export function applyGlobalUVByProjection(
  geometry: THREE.ExtrudeGeometry,
  projection: ChinaProjection,
): void {
  const posAttr = geometry.getAttribute("position") as THREE.BufferAttribute;
  if (!posAttr) return;

  const uvArray = new Float32Array(posAttr.count * 2);
  const positions = posAttr.array as Float32Array;
  const translateX = projection.translate()[0];
  const translateY = projection.translate()[1];

  for (let i = 0; i < posAttr.count; i++) {
    const px = positions[i * 3] * 100 + translateX;
    const py = -(positions[i * 3 + 1] * 100) + translateY;

    let lon = 0;
    let lat = 0;
    try {
      const inv = projection.invert?.([px, py]);
      if (inv) {
        lon = inv[0];
        lat = inv[1];
      }
    } catch {
      // fallback
    }

    const { u, v } = lonLatToGlobalUV(lon, lat);
    uvArray[i * 2] = u;
    uvArray[i * 2 + 1] = v;
  }

  geometry.setAttribute("uv", new THREE.BufferAttribute(uvArray, 2));
}
