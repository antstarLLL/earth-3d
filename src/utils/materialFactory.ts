import * as THREE from "three";

/**
 * Celestial Porcelain & Jade Diorama PBR Materials.
 * Engineered to respond cleanly to PMREM studio reflections + subtle rim bloom.
 */
export function createChinaMapMaterials(texture?: THREE.Texture | null) {
  const topMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x3b6e9c,
    map: texture ?? null,
    emissive: new THREE.Color(0x284e6e),
    emissiveIntensity: 0.22,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    roughness: 0.26,
    metalness: 0.14,
    clearcoat: 0.92,
    clearcoatRoughness: 0.16,
    reflectivity: 0.72,
    envMapIntensity: 1.15,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xf5dca8),
    sheenRoughness: 0.42,
  });

  const sideMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x162742,
    emissive: new THREE.Color(0x0c1930),
    emissiveIntensity: 0.18,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    roughness: 0.44,
    metalness: 0.28,
    clearcoat: 0.35,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.95,
  });

  const lineMaterial = new THREE.LineBasicMaterial({
    color: 0xe8c682,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    depthTest: true,
  });

  const glowLineMaterial = new THREE.LineBasicMaterial({
    color: 0xf5dca8,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });

  return { topMaterial, sideMaterial, lineMaterial, glowLineMaterial };
}
