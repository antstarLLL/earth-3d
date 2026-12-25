import * as THREE from "three";

export type TerrainProvider = "naturalearth" | "maptiler";

export type FallbackLevel = "maptiler" | "naturalearth" | "noise";

export type ResolvedTerrainPaths = {
  reliefPath: string;
  colorReliefPath: string | null;
  riversPath: string | null;
  lakesPath: string | null;
  provider: TerrainProvider;
  fallbackLevel: FallbackLevel;
  fallbackMessage?: string;
};

export type TerrainAssets = {
  reliefTexture: THREE.Texture | null;
  colorReliefTexture: THREE.Texture | null;
  riversGeoJson: unknown | null;
  lakesGeoJson: unknown | null;
  provider: TerrainProvider;
  fallbackLevel: FallbackLevel;
  fallbackMessage?: string;
};

const GLOBAL_RELIEF_PATH = "/assets/terrain/global/ne2_shaded_relief.jpg";
const GLOBAL_COLOR_RELIEF_PATH: string | null = null;
const GLOBAL_RIVERS_PATH = "/assets/hydro/global/rivers.geojson";
const GLOBAL_LAKES_PATH = "/assets/hydro/global/lakes.geojson";
const NOISE_TEXTURE_PATH = "/assets/textures/terrain_noise_dark.png";

const textureLoader = new THREE.TextureLoader();
let cachedAssets: TerrainAssets | null = null;
let cachedRiversGeoJson: unknown | null = null;
let cachedLakesGeoJson: unknown | null = null;

function getMapTilerKey(): string | null {
  if (typeof window !== "undefined") {
    const fromWindow = (window as unknown as Record<string, unknown>).__MAPTILER_KEY__;
    if (typeof fromWindow === "string" && fromWindow) return fromWindow;
  }
  if (typeof process !== "undefined" && process.env) {
    return process.env.MAPTILER_KEY ?? process.env.NEXT_PUBLIC_MAPTILER_KEY ?? null;
  }
  return null;
}

function isMapTilerAvailable(): boolean {
  return !!getMapTilerKey();
}

async function loadTextureSafe(path: string): Promise<THREE.Texture | null> {
  return new Promise((resolve) => {
    textureLoader.load(
      path,
      (texture) => {
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = 1;
        resolve(texture);
      },
      undefined,
      () => resolve(null),
    );
  });
}

async function loadGeoJsonSafe(path: string): Promise<unknown | null> {
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export function resolveTerrainPaths(): ResolvedTerrainPaths {
  if (isMapTilerAvailable()) {
    return {
      reliefPath: GLOBAL_RELIEF_PATH,
      colorReliefPath: GLOBAL_COLOR_RELIEF_PATH,
      riversPath: GLOBAL_RIVERS_PATH,
      lakesPath: GLOBAL_LAKES_PATH,
      provider: "maptiler",
      fallbackLevel: "maptiler",
      fallbackMessage: "当前使用 MapTiler 在线地形增强。",
    };
  }

  return {
    reliefPath: GLOBAL_RELIEF_PATH,
    colorReliefPath: GLOBAL_COLOR_RELIEF_PATH,
    riversPath: GLOBAL_RIVERS_PATH,
    lakesPath: GLOBAL_LAKES_PATH,
    provider: "naturalearth",
    fallbackLevel: "naturalearth",
    fallbackMessage: "当前使用 Natural Earth 彩色阴影地貌底图。",
  };
}

export async function loadReliefOnly(): Promise<{
  reliefTexture: THREE.Texture | null;
  fallbackLevel: FallbackLevel;
  fallbackMessage?: string;
}> {
  if (cachedAssets?.reliefTexture) {
    return {
      reliefTexture: cachedAssets.reliefTexture,
      fallbackLevel: cachedAssets.fallbackLevel,
      fallbackMessage: cachedAssets.fallbackMessage,
    };
  }
  const resolved = resolveTerrainPaths();
  let reliefTexture = await loadTextureSafe(resolved.reliefPath);
  let fallbackLevel = resolved.fallbackLevel;
  let fallbackMessage = resolved.fallbackMessage;
  if (!reliefTexture) {
    reliefTexture = await loadTextureSafe(NOISE_TEXTURE_PATH);
    fallbackLevel = "noise";
    fallbackMessage = "暂无真实地形资产，当前使用程序地形纹理。";
  }
  return { reliefTexture, fallbackLevel, fallbackMessage };
}

export async function loadHydroAssets(): Promise<{
  riversGeoJson: unknown | null;
  lakesGeoJson: unknown | null;
}> {
  if (cachedRiversGeoJson || cachedLakesGeoJson) {
    return { riversGeoJson: cachedRiversGeoJson, lakesGeoJson: cachedLakesGeoJson };
  }
  const [riversGeoJson, lakesGeoJson] = await Promise.all([
    loadGeoJsonSafe(GLOBAL_RIVERS_PATH),
    loadGeoJsonSafe(GLOBAL_LAKES_PATH),
  ]);
  cachedRiversGeoJson = riversGeoJson;
  cachedLakesGeoJson = lakesGeoJson;
  return { riversGeoJson, lakesGeoJson };
}

export async function loadTerrainAssets(): Promise<TerrainAssets> {
  if (cachedAssets) return cachedAssets;

  const resolved = resolveTerrainPaths();

  const [reliefTexture, colorReliefTexture, riversGeoJson, lakesGeoJson] = await Promise.all([
    loadTextureSafe(resolved.reliefPath),
    resolved.colorReliefPath ? loadTextureSafe(resolved.colorReliefPath) : Promise.resolve(null),
    resolved.riversPath ? loadGeoJsonSafe(resolved.riversPath) : Promise.resolve(null),
    resolved.lakesPath ? loadGeoJsonSafe(resolved.lakesPath) : Promise.resolve(null),
  ]);

  let finalRelief = reliefTexture;
  let finalFallback = resolved.fallbackLevel;
  let finalMessage = resolved.fallbackMessage;

  if (!finalRelief && !colorReliefTexture) {
    finalRelief = await loadTextureSafe(NOISE_TEXTURE_PATH);
    finalFallback = "noise";
    finalMessage = "暂无真实地形资产，当前使用程序地形纹理。";
  } else if (!finalRelief && colorReliefTexture) {
    finalFallback = "naturalearth";
    finalMessage = "当前使用 Natural Earth 彩色地貌底图。";
  }

  cachedRiversGeoJson = riversGeoJson;
  cachedLakesGeoJson = lakesGeoJson;

  cachedAssets = {
    reliefTexture: finalRelief,
    colorReliefTexture,
    riversGeoJson,
    lakesGeoJson,
    provider: resolved.provider,
    fallbackLevel: finalFallback,
    fallbackMessage: finalMessage,
  };

  return cachedAssets;
}

export function getCachedRiversGeoJson(): unknown | null {
  return cachedRiversGeoJson;
}

export function getCachedLakesGeoJson(): unknown | null {
  return cachedLakesGeoJson;
}

export function clearTerrainCache(): void {
  if (cachedAssets) {
    cachedAssets.reliefTexture?.dispose();
    cachedAssets.colorReliefTexture?.dispose();
    cachedAssets = null;
  }
  cachedRiversGeoJson = null;
  cachedLakesGeoJson = null;
}
