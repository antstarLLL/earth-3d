import * as THREE from "three";
import type { MapAtmosphere } from "@/utils/mapAtmosphere";

export type CelestialGodRaysHandle = {
  mesh: THREE.Mesh;
  update: (timeSec: number) => void;
  dispose: () => void;
};

const GODRAYS_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GODRAYS_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec4 uSeasons;
  uniform vec4 uDaylight;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 41.3);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    // Soft diagonal Tyndall shafts entering from upper-left NW studio sun across the map sky
    vec2 p = vUv - vec2(0.18, 0.92);
    float angle = atan(p.y, p.x);
    float dist = length(p);

    float ray1 = 0.5 + 0.5 * sin(angle * 15.0 + uTime * 0.16);
    float ray2 = 0.5 + 0.5 * sin(angle * 27.0 - uTime * 0.11 + 1.4);
    float shimmer = noise2(vec2(angle * 5.0 + uTime * 0.05, dist * 3.0));
    float shafts = (ray1 * 0.58 + ray2 * 0.42) * (0.65 + 0.35 * shimmer);
    shafts = smoothstep(0.32, 0.96, shafts);

    // Smooth radial and edge feathering so no plane boundary is ever visible
    float radialFade = smoothstep(0.04, 0.24, dist) * (1.0 - smoothstep(0.52, 1.18, dist));
    float edgeFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.80, vUv.x)
                   * smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.84, vUv.y);

    // Base warm champagne-gold + subtle celadon-jade scatter
    vec3 col = mix(vec3(0.18, 0.52, 0.54), vec3(0.95, 0.72, 0.36), 0.62);
    // Modulate gracefully by season and daylight state
    col = mix(col, vec3(0.36, 0.86, 0.62), uSeasons.x * 0.45);
    col = mix(col, vec3(1.05, 0.54, 0.20), uSeasons.z * 0.55);
    col = mix(col, vec3(0.56, 0.82, 1.05), uSeasons.w * 0.55);
    col = mix(col, vec3(1.10, 0.58, 0.30), (uDaylight.x + uDaylight.z) * 0.55);
    col = mix(col, vec3(0.32, 0.46, 0.74), uDaylight.w * 0.65);

    float alpha = shafts * radialFade * edgeFade * (0.095 - 0.035 * uDaylight.w);
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Adds understated cinematic volumetric Tyndall light shafts drifting behind the China 3D map.
 */
export function createCelestialGodRays(
  seasons: THREE.Vector4,
  air: MapAtmosphere,
): CelestialGodRaysHandle {
  const geom = new THREE.PlaneGeometry(16.5, 11.5);
  const mat = new THREE.ShaderMaterial({
    vertexShader: GODRAYS_VERTEX,
    fragmentShader: GODRAYS_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uSeasons: { value: seasons },
      uDaylight: { value: air.light },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = "celestial-volumetric-godrays";
  mesh.position.set(-0.6, 1.8, 1.35);
  mesh.rotation.x = Math.PI * 0.18;
  mesh.renderOrder = 6;
  mesh.frustumCulled = false;

  return {
    mesh,
    update(timeSec: number) {
      mat.uniforms.uTime.value = timeSec;
    },
    dispose() {
      geom.dispose();
      mat.dispose();
    },
  };
}
