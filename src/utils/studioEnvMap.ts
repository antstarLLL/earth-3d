import * as THREE from "three";

/**
 * Generates a procedural celestial studio environment map using PMREMGenerator.
 * Gives MeshPhysicalMaterial (clearcoat / sheen / metalness) authentic luxury specular reflections
 * without requiring external HDR assets.
 */
export function createCelestialStudioEnvMap(
  renderer: THREE.WebGLRenderer,
): { envMap: THREE.Texture; dispose: () => void } {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x070b16);

  // Overhead warm champagne softbox (richer AgX key specular strip)
  const keyPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 10),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffecd0).multiplyScalar(1.65),
      side: THREE.DoubleSide,
    }),
  );
  keyPanel.position.set(5, 7, 8);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  // Pinpoint molten-gold sun disc for crisp specular glints on dragon horns, scales & jade bevels
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.65, 32),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfff4d8).multiplyScalar(3.4),
      side: THREE.DoubleSide,
    }),
  );
  sunDisc.position.set(-6.5, 6.2, 8.8);
  sunDisc.lookAt(0, 0, 0);
  envScene.add(sunDisc);

  // Cool glacial cerulean rim strip
  const rimPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 4.5),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x7ae2f8).multiplyScalar(1.35),
      side: THREE.DoubleSide,
    }),
  );
  rimPanel.position.set(-8, 4, 5);
  rimPanel.lookAt(0, 0, 0);
  envScene.add(rimPanel);

  // Subtle jade under-bounce
  const bouncePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x286e7a).multiplyScalar(0.85),
      side: THREE.DoubleSide,
    }),
  );
  bouncePanel.position.set(0, -8, 2);
  bouncePanel.lookAt(0, 0, 0);
  envScene.add(bouncePanel);

  // Delicate warm gold accent ring behind camera
  const accentRing = new THREE.Mesh(
    new THREE.RingGeometry(4.5, 5.2, 48),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xf6cf86).multiplyScalar(1.25),
      side: THREE.DoubleSide,
    }),
  );
  accentRing.position.set(0, 1.5, 10);
  accentRing.lookAt(0, 0, 0);
  envScene.add(accentRing);

  const renderTarget = pmremGenerator.fromScene(envScene, 0.04);

  // Dispose temporary env scene geometries & materials
  envScene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    mesh.geometry?.dispose();
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose());
    } else if (mesh.material) {
      mesh.material.dispose();
    }
  });
  pmremGenerator.dispose();

  return {
    envMap: renderTarget.texture,
    dispose: () => {
      renderTarget.dispose();
    },
  };
}
