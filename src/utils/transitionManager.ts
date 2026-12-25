import gsap from "gsap";
import * as THREE from "three";

function toMaterialArray(material: THREE.Material | THREE.Material[]) {
  return Array.isArray(material) ? material : [material];
}

export function setGroupOpacity(group: THREE.Object3D, opacity: number) {
  group.traverse((obj) => {
    const meshLike = obj as THREE.Mesh;
    if (!meshLike.material) return;
    const mats = toMaterialArray(meshLike.material);
    for (const mat of mats) {
      const shaderMat = mat as THREE.ShaderMaterial;
      if (shaderMat.isShaderMaterial && shaderMat.uniforms?.uGroupOpacity) {
        shaderMat.uniforms.uGroupOpacity.value = opacity;
      } else {
        mat.transparent = true;
        mat.opacity = opacity;
        mat.needsUpdate = true;
      }
    }
  });
}

export function animateGroupVisibility(
  group: THREE.Object3D,
  options: {
    fromOpacity: number;
    toOpacity: number;
    fromScale: number;
    toScale: number;
    fromZ: number;
    toZ: number;
    duration: number;
    ease: string;
  },
) {
  const state = { opacity: options.fromOpacity };
  group.scale.setScalar(options.fromScale);
  group.position.z = options.fromZ;
  setGroupOpacity(group, options.fromOpacity);

  return new Promise<void>((resolve) => {
    gsap
      .timeline({
        onComplete: () => resolve(),
      })
      .to(
        group.scale,
        {
          x: options.toScale,
          y: options.toScale,
          z: options.toScale,
          duration: options.duration,
          ease: options.ease,
        },
        0,
      )
      .to(
        group.position,
        {
          z: options.toZ,
          duration: options.duration,
          ease: options.ease,
        },
        0,
      )
      .to(
        state,
        {
          opacity: options.toOpacity,
          duration: options.duration,
          ease: options.ease,
          onUpdate: () => setGroupOpacity(group, state.opacity),
        },
        0,
      );
  });
}
