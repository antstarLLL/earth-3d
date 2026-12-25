import * as THREE from "three";

export type TerrainMaterialSet = {
  topMaterial: THREE.MeshStandardMaterial;
  sideMaterial: THREE.MeshStandardMaterial;
  lineMaterial: THREE.LineBasicMaterial;
  glowLineMaterial: THREE.LineBasicMaterial;
};

export function createTerrainTopMaterial(
  reliefTexture?: THREE.Texture | null,
): THREE.MeshStandardMaterial {
  if (reliefTexture) {
    reliefTexture.colorSpace = THREE.SRGBColorSpace;
    reliefTexture.wrapS = THREE.ClampToEdgeWrapping;
    reliefTexture.wrapT = THREE.ClampToEdgeWrapping;
    reliefTexture.minFilter = THREE.LinearMipMapLinearFilter;
    reliefTexture.magFilter = THREE.LinearFilter;
    reliefTexture.anisotropy = 8;
    reliefTexture.needsUpdate = true;
  }

  return new THREE.MeshStandardMaterial({
    color: new THREE.Color("#8cb8cc"),
    map: reliefTexture ?? null,
    roughness: 0.85,
    metalness: 0.04,
    emissive: new THREE.Color("#0a2535"),
    emissiveIntensity: 0.18,
    transparent: true,
    opacity: 0.98,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
  });
}

export function createTerrainSideMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color("#0a2535"),
    roughness: 0.9,
    metalness: 0.05,
    emissive: new THREE.Color("#03131f"),
    emissiveIntensity: 0.15,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
  });
}

export function createTerrainLineMaterial(): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: new THREE.Color("#88b8c8"),
    transparent: true,
    opacity: 0.55,
    depthWrite: true,
    depthTest: true,
  });
}

export function createTerrainGlowLineMaterial(): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: new THREE.Color("#3fc8ff"),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    depthTest: true,
  });
}

export function createTerrainMaterialSet(
  reliefTexture?: THREE.Texture | null,
): TerrainMaterialSet {
  return {
    topMaterial: createTerrainTopMaterial(reliefTexture),
    sideMaterial: createTerrainSideMaterial(),
    lineMaterial: createTerrainLineMaterial(),
    glowLineMaterial: createTerrainGlowLineMaterial(),
  };
}

export function createTerrainHoverTopMaterial(
  baseMaterial: THREE.MeshStandardMaterial,
): THREE.MeshStandardMaterial {
  const mat = baseMaterial.clone();
  mat.emissive = new THREE.Color("#0d3a5a");
  mat.emissiveIntensity = 0.45;
  mat.opacity = 1;
  return mat;
}

export function createTerrainSelectedTopMaterial(
  baseMaterial: THREE.MeshStandardMaterial,
): THREE.MeshStandardMaterial {
  const mat = baseMaterial.clone();
  mat.emissive = new THREE.Color("#104a6e");
  mat.emissiveIntensity = 0.6;
  mat.opacity = 1;
  return mat;
}

export function createTerrainHoverLineMaterial(): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: new THREE.Color("#6fd8ff"),
    transparent: true,
    opacity: 0.9,
    depthWrite: true,
    depthTest: true,
  });
}

export function createTerrainSelectedLineMaterial(): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: new THREE.Color("#8ce4ff"),
    transparent: true,
    opacity: 1,
    depthWrite: true,
    depthTest: true,
  });
}

export function createNoiseTerrainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const nx = x / canvas.width;
      const ny = y / canvas.height;

      const ridge1 = Math.sin(nx * 12 + ny * 6) * 0.3;
      const ridge2 = Math.sin(nx * 24 - ny * 12) * 0.15;
      const ridge3 = Math.cos(nx * 8 + ny * 16) * 0.2;
      const noise = (ridge1 + ridge2 + ridge3 + 1) / 2;

      const baseR = 15 + noise * 50;
      const baseG = 35 + noise * 70;
      const baseB = 50 + noise * 80;

      ctx.fillStyle = `rgb(${Math.round(baseR)},${Math.round(baseG)},${Math.round(baseB)})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}
