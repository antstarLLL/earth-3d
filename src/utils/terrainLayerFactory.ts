import * as THREE from "three";
import type { TerrainAssets } from "@/utils/terrainAssetResolver";
import {
  createTerrainMaterialSet,
  createNoiseTerrainTexture,
  type TerrainMaterialSet,
} from "@/utils/terrainMaterialFactory";
import type { ChinaProjection } from "@/utils/geoProjection";
import {
  createHydroLayer,
  setHydroLayerVisibility,
  disposeHydroLayer,
  type HydroLayerGroup,
} from "@/utils/hydroLayerFactory";
import {
  filterHydroByBBox,
  simplifyShortLines,
  getCurrentChinaBBox,
  type BBox,
} from "@/utils/hydroFilter";

export type TerrainLayerState = {
  isActive: boolean;
  materialSet: TerrainMaterialSet | null;
  hydroLayer: HydroLayerGroup | null;
  noiseTexture: THREE.CanvasTexture | null;
  reliefTexture: THREE.Texture | null;
};

export function createTerrainLayerState(): TerrainLayerState {
  return {
    isActive: false,
    materialSet: null,
    hydroLayer: null,
    noiseTexture: null,
    reliefTexture: null,
  };
}

export function applyTerrainMaterialsToMeshes(
  meshes: THREE.Mesh[],
  materialSet: TerrainMaterialSet,
): void {
  for (const mesh of meshes) {
    const materials = mesh.material as THREE.Material[];
    if (Array.isArray(materials) && materials.length >= 2) {
      mesh.material = [materialSet.topMaterial.clone(), materialSet.sideMaterial.clone()];
    }
  }
}

export function restoreStandardMaterialsToMeshes(
  meshes: THREE.Mesh[],
  standardTopMat: THREE.Material,
  standardSideMat: THREE.Material,
): void {
  for (const mesh of meshes) {
    mesh.material = [standardTopMat.clone(), standardSideMat.clone()];
  }
}

export function activateTerrainLayer(
  state: TerrainLayerState,
  terrainAssets: TerrainAssets,
  projection: ChinaProjection,
  parentGroup: THREE.Group,
  regionBBox?: BBox,
): void {
  if (state.isActive) return;

  if (!state.noiseTexture) {
    state.noiseTexture = createNoiseTerrainTexture();
  }

  const reliefTexture = terrainAssets.reliefTexture ?? state.noiseTexture;
  state.reliefTexture = reliefTexture;
  state.materialSet = createTerrainMaterialSet(reliefTexture);

  const bbox = regionBBox ?? getCurrentChinaBBox();

  const filteredRivers = terrainAssets.riversGeoJson
    ? simplifyShortLines(filterHydroByBBox(terrainAssets.riversGeoJson, bbox))
    : null;
  const filteredLakes = terrainAssets.lakesGeoJson
    ? filterHydroByBBox(terrainAssets.lakesGeoJson, bbox)
    : null;

  state.hydroLayer = createHydroLayer(filteredRivers, filteredLakes, projection);
  parentGroup.add(state.hydroLayer.group);

  state.isActive = true;
}

export function deactivateTerrainLayer(
  state: TerrainLayerState,
  parentGroup: THREE.Group,
): void {
  if (!state.isActive) return;

  if (state.hydroLayer) {
    disposeHydroLayer(state.hydroLayer);
    parentGroup.remove(state.hydroLayer.group);
    state.hydroLayer = null;
  }

  state.materialSet = null;
  state.reliefTexture = null;
  state.isActive = false;
}

export function setTerrainLayerVisibility(
  state: TerrainLayerState,
  visible: boolean,
): void {
  if (state.hydroLayer) {
    setHydroLayerVisibility(state.hydroLayer, visible);
  }
}

export function getTerrainMaterialSet(
  state: TerrainLayerState,
): TerrainMaterialSet | null {
  return state.materialSet;
}
