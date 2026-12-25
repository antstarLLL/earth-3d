import gsap from "gsap";
import * as THREE from "three";
import type { Feature, GeoJsonProperties, Geometry } from "geojson";
import type { ChinaProjection } from "@/utils/geoProjection";
import { createDioramaTerrainMaterial } from "@/utils/dioramaTerrainMaterial";
import { createGeoJsonRasterMask, type GeoJsonRasterMask } from "@/utils/geojsonMask";
import type { MapTheme } from "@/theme/mapThemes";

export type TerrainBounds = {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
};

export type TerrainMeshConfig = {
  features: Feature<Geometry, GeoJsonProperties>[];
  heightSampler: ((lon: number, lat: number) => number) | null;
  reliefTexture?: THREE.Texture | null;
  segments?: number;
  baseZ?: number;
  elevationScale?: number;
  exaggeration?: number;
  projection: ChinaProjection;
  theme: MapTheme;
};

export type TerrainMeshResult = {
  mesh: THREE.Group;
  geometry: THREE.PlaneGeometry;
  material: THREE.ShaderMaterial;
  mask: GeoJsonRasterMask;
  setExaggeration: (value: number, animate?: boolean) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
};

/**
 * Builds a high-resolution, GeoJSON-silhouette-clipped 3D topographic relief mesh
 * directly in ChinaProjection XY space — 100% pixel-aligned with provincial/city borders,
 * with real-time GPU exaggeration morphing and zero Z-fighting.
 */
export function createTerrainMesh(config: TerrainMeshConfig): TerrainMeshResult {
  const {
    features,
    heightSampler,
    reliefTexture = null,
    segments = 240,
    baseZ = 0.16,
    elevationScale = 0.26,
    exaggeration = 2,
    projection,
    theme,
  } = config;

  const mask = createGeoJsonRasterMask(features, projection, 1024);
  const { minX, maxX, minY, maxY, width, height } = mask.bounds;
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;

  const aspect = height / Math.max(width, 0.001);
  const widthSegments = segments;
  const heightSegments = Math.max(48, Math.min(240, Math.round(segments * aspect)));

  const geometry = new THREE.PlaneGeometry(width, height, widthSegments, heightSegments);
  const posAttr = geometry.attributes.position as THREE.BufferAttribute;
  const uvAttr = geometry.attributes.uv as THREE.BufferAttribute;
  const count = posAttr.count;

  const normElevations = new Float32Array(count);
  const geoUvs = new Float32Array(count * 2);

  // First pass: sample raw heights & track min/max across interior vertices for full dynamic range
  const rawHeights = new Float32Array(count);
  let minH = Infinity;
  let maxH = -Infinity;

  for (let i = 0; i < count; i += 1) {
    const localX = posAttr.getX(i);
    const localY = posAttr.getY(i);
    const worldX = centerX + localX;
    const worldY = centerY + localY;

    // Position geometry in exact mapGroup local coordinates
    posAttr.setXY(i, worldX, worldY);

    // Mask UV matching canvas orientation (Y-flipped relative to plane)
    const mu = (worldX - minX) / width;
    const mv = (worldY - minY) / height;
    uvAttr.setXY(i, mu, mv);

    let lon = 104;
    let lat = 35;
    try {
      const inv = projection.invert?.([worldX * 100, -worldY * 100]);
      if (inv && Number.isFinite(inv[0]) && Number.isFinite(inv[1])) {
        lon = inv[0];
        lat = inv[1];
      }
    } catch {
      /* fallback */
    }

    // Equirectangular global UV for Natural Earth shaded relief texture
    geoUvs[i * 2] = (lon + 180) / 360;
    geoUvs[i * 2 + 1] = (lat + 90) / 180;

    const inside = mask.isInsideXY(worldX, worldY);
    const h = heightSampler ? heightSampler(lon, lat) : 0;
    rawHeights[i] = h;
    if (inside && Number.isFinite(h)) {
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;
    }
  }

  const range = Math.max(0.0001, maxH - minH);
  for (let i = 0; i < count; i += 1) {
    normElevations[i] = Number.isFinite(minH)
      ? THREE.MathUtils.clamp((rawHeights[i] - minH) / range, 0, 1)
      : 0;
  }

  geometry.setAttribute("aNormElev", new THREE.BufferAttribute(normElevations, 1));
  geometry.setAttribute("aGeoUv", new THREE.BufferAttribute(geoUvs, 2));
  posAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;

  const material = createDioramaTerrainMaterial({
    theme,
    maskTexture: mask.texture,
    hillshadeTexture: reliefTexture,
    baseZ,
    elevationScale,
    exaggeration,
  });

  const surfaceMesh = new THREE.Mesh(geometry, material);
  surfaceMesh.name = "terrain-surface";
  surfaceMesh.renderOrder = 16;

  const group = new THREE.Group();
  group.name = "terrain-mesh";
  group.add(surfaceMesh);

  const setExaggeration = (value: number, animate = true) => {
    gsap.killTweensOf(material.uniforms.uExaggeration);
    if (animate) {
      gsap.to(material.uniforms.uExaggeration, {
        value,
        duration: 0.65,
        ease: "power2.out",
      });
    } else {
      material.uniforms.uExaggeration.value = value;
    }
  };

  const update = (timeSec: number) => {
    material.uniforms.uTime.value = timeSec;
  };

  const dispose = () => {
    gsap.killTweensOf(material.uniforms.uExaggeration);
    geometry.dispose();
    material.dispose();
    mask.dispose();
  };

  return {
    mesh: group,
    geometry,
    material,
    mask,
    setExaggeration,
    update,
    dispose,
  };
}

export function disposeTerrainMesh(result: TerrainMeshResult): void {
  result.dispose();
}
