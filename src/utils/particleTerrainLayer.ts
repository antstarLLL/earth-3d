import * as THREE from "three";
import { createAtmosphere, type MapAtmosphere } from "./mapAtmosphere";
import { seasonalTerrain } from "./mapSeasons";
import type { Feature, FeatureCollection, GeoJsonProperties, Geometry } from "geojson";
import type { ChinaProjection } from "@/utils/geoProjection";
import { calculateTerrainHeight } from "@/utils/terrainHeightFunction";
import { createGeoJsonRasterMask } from "@/utils/geojsonMask";

export type ParticleTerrainConfig = {
  enabled: boolean;
  particleCount: number;
  heightScale: number;
  heightExponent: number;
  baseZ: number;
  baseParticleSize: number;
  sizeByHeight: number;
  sizeJitter: number;
  opacity: number;
  densityByHeight: number;
  animationEnabled: boolean;
  waveAmplitude: number;
  waveSpeed: number;
};

export const DEFAULT_PARTICLE_CONFIG: ParticleTerrainConfig = {
  enabled: true,
  particleCount: 80000,
  heightScale: 22,
  heightExponent: 1.38,
  baseZ: 0.2,
  baseParticleSize: 0.62,
  sizeByHeight: 1.15,
  sizeJitter: 0.2,
  opacity: 0.78,
  densityByHeight: 0.35,
  animationEnabled: true,
  waveAmplitude: 0.26,
  waveSpeed: 0.75,
};

const MAX_PARTICLE_CAPACITY = 150000;

// Celestial Hypsometric Particle Ramp (Deep Sapphire -> Glacial Jade -> Emerald -> Champagne Gold -> Snow Peak)
const PARTICLE_STOPS: { t: number; r: number; g: number; b: number }[] = [
  { t: 0.0, r: 0.14, g: 0.38, b: 0.56 },
  { t: 0.18, r: 0.22, g: 0.58, b: 0.64 },
  { t: 0.36, r: 0.32, g: 0.70, b: 0.58 },
  { t: 0.56, r: 0.64, g: 0.66, b: 0.40 },
  { t: 0.76, r: 0.78, g: 0.60, b: 0.36 },
  { t: 0.9, r: 0.82, g: 0.68, b: 0.46 },
  { t: 1.0, r: 0.86, g: 0.78, b: 0.64 },
];

function sampleCelestialRamp(h: number): [number, number, number] {
  const c = h < 0 ? 0 : h > 1 ? 1 : h;
  for (let i = 0; i < PARTICLE_STOPS.length - 1; i += 1) {
    const a = PARTICLE_STOPS[i];
    const b = PARTICLE_STOPS[i + 1];
    if (c >= a.t && c <= b.t) {
      const t = (c - a.t) / (b.t - a.t);
      const s = t * t * (3 - 2 * t);
      return [
        a.r + (b.r - a.r) * s,
        a.g + (b.g - a.g) * s,
        a.b + (b.b - a.b) * s,
      ];
    }
  }
  const last = PARTICLE_STOPS[PARTICLE_STOPS.length - 1];
  return [last.r, last.g, last.b];
}

const VERTEX_SHADER = /* glsl */ `
  ${seasonalTerrain}
  attribute float aElev;
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uBaseZ;
  uniform float uHeightScale;
  uniform float uHeightExponent;
  uniform float uWaveAmplitude;
  uniform float uWaveSpeed;
  uniform vec2 uPointerXY;
  uniform float uPointerActive;

  varying vec3 vColor;
  varying float vElev;
  varying float vHighlight;
  varying float vDepth;

  void main() {
    vColor = lightSurface(seasonalColor(color, aElev, 0., position.xy), position.xy);
    vElev = aElev;

    float visualH = pow(clamp(aElev, 0.0, 1.0), uHeightExponent);
    vec3 pos = position;
    pos.z = uBaseZ + visualH * uHeightScale * 0.022;

    // Harmonic mountain wave breathing
    float wave = sin(uTime * uWaveSpeed + aPhase + pos.x * 1.4 + pos.y * 1.1);
    pos.z += wave * uWaveAmplitude * 0.045 * (0.35 + visualH * 0.95);

    // Interactive pointer energy ripple on the GPU
    float pointerDist = distance(pos.xy, uPointerXY);
    float rippleMask = exp(-pointerDist * pointerDist * 3.8) * uPointerActive;
    float rippleWave = sin(pointerDist * 14.0 - uTime * 5.2) * 0.5 + 0.5;
    pos.z += rippleMask * (0.09 + rippleWave * 0.05);
    vHighlight = rippleMask;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vDepth = max(-mvPosition.z, 0.5);
    float twinkle = 0.90 + 0.10 * sin(uTime * 2.2 + aPhase * 3.0);
    gl_PointSize = clamp(aSize * twinkle * (1.0 + rippleMask * 0.5) * (66.0 / vDepth), 1.0, 6.4);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vElev;
  varying float vHighlight;
  varying float vDepth;

  uniform float uOpacity;

  void main() {
    vec2 uv = gl_PointCoord.xy - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Convert sRGB hypsometric particle ramp into true Linear space & avoid additive white-out
    float core = smoothstep(0.5, 0.06, d);
    float hotCenter = exp(-d * d * 24.0) * 0.22;
    vec3 linCol = pow(max(vColor, vec3(0.0)), vec3(2.2));

    vec3 col = linCol * (0.64 + vElev * 0.24 + hotCenter);
    col = mix(col, vec3(0.76, 0.56, 0.22), vHighlight * 0.52);

    float depthFade = clamp(1.0 - (vDepth - 3.0) / 24.0, 0.35, 1.0);
    float alpha = pow(core, 1.42) * uOpacity * depthFade;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`;

export type ParticleTerrainLayer = {
  group: THREE.Group;
  points: THREE.Points | null;
  dispose: () => void;
  updateAnimation: (time: number) => void;
  updateConfig: (patch: Partial<ParticleTerrainConfig>) => void;
  setPointerLocal: (x: number, y: number, active: boolean) => void;
  getParticleCount: () => number;
};

/**
 * Generates up to 150,000 elevation-weighted terrain particles in < 25ms using O(1)
 * offscreen GeoJSON raster mask sampling + Fisher-Yates shuffling for instant
 * GPU draw-range density switching and real-time GPU height morphing.
 */
export async function createParticleTerrainLayer(
  geojson: FeatureCollection<Geometry, GeoJsonProperties>,
  projection: ChinaProjection,
  config: Partial<ParticleTerrainConfig> = {},
  seasons = new THREE.Vector4(0,0,0,0),
  lighting: MapAtmosphere["surface"] = createAtmosphere().surface,
): Promise<ParticleTerrainLayer> {
  const fullConfig: ParticleTerrainConfig = { ...DEFAULT_PARTICLE_CONFIG, ...config };
  const group = new THREE.Group();
  group.name = "particle-terrain-layer";
  group.renderOrder = 36;

  const features = geojson.features as Feature<Geometry, GeoJsonProperties>[];
  const mask = createGeoJsonRasterMask(features, projection, 1024);
  const { minX, minY, width, height } = mask.bounds;

  // Build uniform jittered grid over projected bounds & filter via O(1) mask lookup
  const aspect = height / Math.max(width, 0.001);
  const candidateBudget = Math.round(MAX_PARTICLE_CAPACITY * 2.4);
  const cols = Math.ceil(Math.sqrt(candidateBudget / Math.max(aspect, 0.25)));
  const rows = Math.ceil(cols * aspect);
  const stepX = width / cols;
  const stepY = height / rows;

  const rawPts: Array<{ x: number; y: number; h: number }> = [];
  let minH = Infinity;
  let maxH = -Infinity;

  for (let r = 0; r < rows; r += 1) {
    const baseY = minY + (r + 0.5) * stepY;
    for (let c = 0; c < cols; c += 1) {
      const x = minX + (c + 0.5) * stepX + (Math.random() - 0.5) * stepX * 0.92;
      const y = baseY + (Math.random() - 0.5) * stepY * 0.92;
      if (!mask.isInsideXY(x, y)) continue;

      let lon = 104;
      let lat = 35;
      try {
        const inv = projection.invert?.([x * 100, -y * 100]);
        if (inv && Number.isFinite(inv[0]) && Number.isFinite(inv[1])) {
          lon = inv[0];
          lat = inv[1];
        }
      } catch {
        continue;
      }

      const h = calculateTerrainHeight(lon, lat);
      if (Math.random() > 1.0 - fullConfig.densityByHeight * (1.0 - h)) continue;

      rawPts.push({ x, y, h });
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;
    }
  }

  // Mask is no longer needed after sampling
  mask.dispose();

  // Fisher-Yates shuffle so setDrawRange(0, particleCount) always spans the entire map uniformly!
  for (let i = rawPts.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = rawPts[i];
    rawPts[i] = rawPts[j];
    rawPts[j] = tmp;
  }

  const totalBuilt = Math.min(rawPts.length, MAX_PARTICLE_CAPACITY);
  const positions = new Float32Array(totalBuilt * 3);
  const colors = new Float32Array(totalBuilt * 3);
  const elevs = new Float32Array(totalBuilt);
  const sizes = new Float32Array(totalBuilt);
  const phases = new Float32Array(totalBuilt);

  const range = Math.max(0.0001, maxH - minH);
  for (let i = 0; i < totalBuilt; i += 1) {
    const pt = rawPts[i];
    const normH = Number.isFinite(minH) ? Math.max(0, Math.min(1, (pt.h - minH) / range)) : pt.h;
    const [r, g, b] = sampleCelestialRamp(normH);

    positions[i * 3] = pt.x;
    positions[i * 3 + 1] = pt.y;
    positions[i * 3 + 2] = 0;

    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;

    elevs[i] = normH;
    sizes[i] = Math.max(
      0.35,
      fullConfig.baseParticleSize +
        normH * fullConfig.sizeByHeight +
        (Math.random() - 0.5) * 2 * fullConfig.sizeJitter,
    );
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aElev", new THREE.BufferAttribute(elevs, 1));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geometry.setDrawRange(0, Math.min(fullConfig.particleCount, totalBuilt));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: THREE.NormalBlending,
    uniforms: {
      ...lighting,
      uSeasons: { value: seasons },
      uTime: { value: 0 },
      uBaseZ: { value: fullConfig.baseZ },
      uHeightScale: { value: fullConfig.heightScale },
      uHeightExponent: { value: fullConfig.heightExponent },
      uWaveAmplitude: { value: fullConfig.waveAmplitude },
      uWaveSpeed: { value: fullConfig.waveSpeed },
      uOpacity: { value: fullConfig.opacity },
      uPointerXY: { value: new THREE.Vector2(999, 999) },
      uPointerActive: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  const points = new THREE.Points(geometry, material);
  points.renderOrder = 36;
  group.add(points);

  let disposed = false;
  let activeCount = Math.min(fullConfig.particleCount, totalBuilt);
  let targetPointerActive = 0;

  const updateAnimation = (time: number) => {
    if (disposed) return;
    if (fullConfig.animationEnabled) {
      material.uniforms.uTime.value = time;
    }
    const curr = material.uniforms.uPointerActive.value as number;
    material.uniforms.uPointerActive.value = curr + (targetPointerActive - curr) * 0.12;
  };

  const updateConfig = (patch: Partial<ParticleTerrainConfig>) => {
    Object.assign(fullConfig, patch);
    material.uniforms.uOpacity.value = fullConfig.opacity;
    material.uniforms.uHeightScale.value = fullConfig.heightScale;
    material.uniforms.uHeightExponent.value = fullConfig.heightExponent;
    material.uniforms.uWaveAmplitude.value = fullConfig.waveAmplitude;
    material.uniforms.uWaveSpeed.value = fullConfig.waveSpeed;
    activeCount = Math.min(fullConfig.particleCount, totalBuilt);
    geometry.setDrawRange(0, activeCount);
  };

  const setPointerLocal = (x: number, y: number, active: boolean) => {
    if (active) {
      (material.uniforms.uPointerXY.value as THREE.Vector2).set(x, y);
    }
    targetPointerActive = active ? 1 : 0;
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    points.geometry.dispose();
    material.dispose();
    group.remove(points);
  };

  return {
    group,
    points,
    dispose,
    updateAnimation,
    updateConfig,
    setPointerLocal,
    getParticleCount: () => activeCount,
  };
}
