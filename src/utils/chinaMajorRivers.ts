import * as THREE from "three";
import type { ChinaProjection } from "@/utils/geoProjection";
import { lngLatToXY } from "@/utils/geoProjection";
import type { GeoJsonRasterMask } from "@/utils/geojsonMask";

type RiverRoute = {
  name: string;
  color: string;
  accent: string;
  radius: number;
  speed: number;
  coords: [number, number][];
};

/**
 * Curated major arteries of China (Zero-latency vector paths — no 20MB JSON stall!):
 * Flowing liquid-jade & champagne-gold veins directly over the sculpted 3D diorama!
 */
export const YANGTZE_COORDS: [number, number][] = [
  [91.1, 33.4], [94.8, 33.8], [97.2, 32.5], [99.1, 29.8], [100.0, 27.1],
  [102.6, 26.5], [104.6, 28.7], [106.6, 29.6], [109.5, 31.0], [111.3, 30.7],
  [113.1, 29.5], [114.3, 30.6], [116.2, 29.8], [118.4, 31.3], [119.5, 32.2],
  [121.6, 31.4],
];

const MAJOR_CHINESE_RIVERS: RiverRoute[] = [
  {
    name: "长江",
    color: "#52d4ec",
    accent: "#dcfaff",
    radius: 0.0115,
    speed: 0.24,
    coords: YANGTZE_COORDS,
  },
  {
    name: "黄河",
    color: "#f0c874",
    accent: "#fff4d2",
    radius: 0.0105,
    speed: 0.21,
    coords: [
      [96.0, 34.8], [99.2, 34.4], [102.1, 33.8], [103.8, 36.0], [106.3, 38.5],
      [107.4, 40.7], [110.8, 40.3], [110.5, 37.6], [110.3, 34.6], [113.6, 34.9],
      [116.3, 36.2], [118.8, 37.7],
    ],
  },
  {
    name: "珠江",
    color: "#58e0c8",
    accent: "#e2fff8",
    radius: 0.0082,
    speed: 0.28,
    coords: [
      [104.2, 25.4], [106.6, 24.4], [108.4, 23.8], [110.2, 23.4], [111.3, 23.5],
      [112.9, 23.1], [113.7, 22.6],
    ],
  },
  {
    name: "黑龙江",
    color: "#6bc6f5",
    accent: "#e6f6ff",
    radius: 0.0085,
    speed: 0.19,
    coords: [
      [121.4, 53.3], [124.2, 53.1], [126.9, 51.3], [127.6, 50.2], [129.6, 49.4],
      [131.5, 47.8], [134.5, 48.3],
    ],
  },
  {
    name: "松花江",
    color: "#6ad2ec",
    accent: "#dff8ff",
    radius: 0.0072,
    speed: 0.23,
    coords: [
      [128.0, 42.1], [126.5, 43.8], [124.8, 45.2], [126.6, 45.8], [129.6, 46.3],
      [132.5, 47.7],
    ],
  },
  {
    name: "雅鲁藏布江",
    color: "#80e0ff",
    accent: "#ffffff",
    radius: 0.0085,
    speed: 0.25,
    coords: [
      [82.2, 30.3], [85.6, 29.4], [88.9, 29.3], [91.5, 29.3], [94.4, 29.5],
      [95.4, 29.8], [95.0, 28.4],
    ],
  },
  {
    name: "塔里木河",
    color: "#e6c47e",
    accent: "#fff4d6",
    radius: 0.0075,
    speed: 0.18,
    coords: [
      [77.5, 39.5], [80.4, 40.6], [83.2, 41.1], [86.0, 41.2], [87.9, 40.4],
    ],
  },
  {
    name: "澜沧江",
    color: "#64d8d0",
    accent: "#e4fffb",
    radius: 0.0072,
    speed: 0.24,
    coords: [
      [94.8, 33.0], [97.2, 31.1], [98.9, 28.5], [99.4, 25.6], [100.4, 22.8],
      [101.2, 21.5],
    ],
  },
];

const RIVER_VERTEX = /* glsl */ `
  varying float vT;
  void main() {
    vT = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIVER_FRAGMENT = /* glsl */ `
  uniform vec4 uSeasons;
  uniform float uTime;
  uniform float uSpeed;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uOpacity;
  uniform float uGroupOpacity;
  varying float vT;

  void main() {
    // Flowing liquid-light pulses streaming from source (0) to estuary (1)
    float pulse1 = pow(0.5 + 0.5 * sin(vT * 18.0 - uTime * uSpeed * 12.0), 6.0);
    float pulse2 = exp(-pow(fract(vT - uTime * uSpeed) - 0.5, 2.0) * 32.0);
    float endsFade = smoothstep(0.0, 0.04, vT) * (1.0 - smoothstep(0.96, 1.0, vT));
    vec3 col = mix(uColor, uAccent, clamp(pulse1 * 0.32 + pulse2 * 0.60, 0.0, 1.0)) * 0.56;
    col = mix(col, vec3(.25,.87,1.28), uSeasons.w);
    float alpha = (0.24 + pulse1 * 0.18 + pulse2 * 0.34) * endsFade * uOpacity * uGroupOpacity;
    gl_FragColor = vec4(col, clamp(alpha * (1. + uSeasons.w), 0.0, 0.68));
  }
`;

export type ChinaRiversAndAuraHandle = {
  group: THREE.Group;
  setVisible: (visible: boolean) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
};

const AURA_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURA_FRAGMENT = /* glsl */ `
  uniform sampler2D uMaskMap;
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uGroupOpacity;
  varying vec2 vUv;

  void main() {
    vec4 m = texture2D(uMaskMap, vUv);
    float interior = smoothstep(0.1, 0.5, m.r);
    float rim = m.g;
    float pulse = 0.84 + 0.16 * sin(uTime * 1.4 + vUv.x * 8.0);
    float alpha = (interior * 0.16 + rim * 0.64) * pulse * uOpacity * uGroupOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uColor * 0.52, clamp(alpha, 0.0, 0.52));
  }
`;

/**
 * Builds:
 * 1. Animated shimmering major Chinese river veins flowing directly across the 3D diorama
 * 2. Stepped continental bathymetry & shadow plinth rings directly beneath China's silhouette
 */
export function createChinaRiversAndAura(
  projection: ChinaProjection,
  mask: GeoJsonRasterMask,
  seasons: THREE.Vector4,
): ChinaRiversAndAuraHandle {
  const group = new THREE.Group();
  group.name = "china-rivers-and-aura";
  group.renderOrder = 29;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.ShaderMaterial[] = [];

  // 1. Animated major rivers floating gracefully over the relief surface
  for (const river of MAJOR_CHINESE_RIVERS) {
    const pts: THREE.Vector3[] = [];
    for (const [lng, lat] of river.coords) {
      const xy = lngLatToXY(projection, lng, lat);
      if (!xy) continue;
      // Glide continuously just above architectural relief slabs
      pts.push(new THREE.Vector3(xy[0], xy[1], 0.285));
    }
    if (pts.length < 3) continue;

    const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
    const tube = new THREE.TubeGeometry(curve, pts.length * 7, river.radius, 6, false);
    const mat = new THREE.ShaderMaterial({
      vertexShader: RIVER_VERTEX,
      fragmentShader: RIVER_FRAGMENT,
      uniforms: {
        uSeasons: { value: seasons },
        uTime: { value: 0 },
        uSpeed: { value: river.speed },
        uColor: { value: new THREE.Color(river.color) },
        uAccent: { value: new THREE.Color(river.accent) },
        uOpacity: { value: 0.50 },
        uGroupOpacity: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(tube, mat);
    mesh.name = `river-${river.name}`;
    mesh.renderOrder = 30;
    group.add(mesh);
    geometries.push(tube);
    materials.push(mat);
  }

  // 2. Stepped floating continental bathymetry aura planes directly beneath China's silhouette
  const { minX, maxX, minY, maxY, width, height } = mask.bounds;
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  const auraLayers = [
    { scale: 1.028, z: -0.025, color: "#68d4e8", opacity: 0.22 },
    { scale: 1.062, z: -0.085, color: "#e8c682", opacity: 0.13 },
  ];

  for (const cfg of auraLayers) {
    const planeGeom = new THREE.PlaneGeometry(width * cfg.scale, height * cfg.scale);
    const planeMat = new THREE.ShaderMaterial({
      vertexShader: AURA_VERTEX,
      fragmentShader: AURA_FRAGMENT,
      uniforms: {
        uMaskMap: { value: mask.texture },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(cfg.color) },
        uOpacity: { value: cfg.opacity },
        uGroupOpacity: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(planeGeom, planeMat);
    plane.position.set(cx, cy, cfg.z);
    plane.renderOrder = 12;
    group.add(plane);
    geometries.push(planeGeom);
    materials.push(planeMat);
  }

  const update = (timeSec: number) => {
    if (!group.visible) return;
    for (const mat of materials) {
      mat.uniforms.uTime.value = timeSec;
    }
  };

  const setVisible = (visible: boolean) => {
    group.visible = visible;
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    group.clear();
  };

  return { group, setVisible, update, dispose };
}
