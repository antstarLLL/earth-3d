import * as THREE from "three";
import { seasonalTerrain } from "./mapSeasons";
import type { MapTheme } from "@/theme/mapThemes";

const TERRAIN_VERTEX = /* glsl */ `
  attribute float aNormElev;
  attribute vec2 aGeoUv;

  uniform float uBaseZ;
  uniform float uElevationScale;
  uniform float uExaggeration;

  varying float vElev;
  varying vec2 vMaskUv;
  varying vec2 vGeoUv;
  varying vec3 vWorldPos;
  varying vec2 vMapXY;

  void main() {
    vMapXY = position.xy;
    vElev = aNormElev;
    vMaskUv = uv;
    vGeoUv = aGeoUv;

    // Non-linear sculptural curve makes Himalayas / Kunlun / Tianshan read clearly
    float sculpted = pow(clamp(aNormElev, 0.0, 1.0), 1.18);
    vec3 displaced = position;
    displaced.z = uBaseZ + sculpted * uElevationScale * uExaggeration;

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const TERRAIN_FRAGMENT = /* glsl */ `
  ${seasonalTerrain}
  uniform sampler2D uMaskMap;
  uniform sampler2D uHillshadeMap;
  uniform float uHasMask;
  uniform float uHasHillshade;

  uniform vec3 uLightDir;
  uniform vec3 uLightDir2;
  uniform vec3 uRimLightDir;
  uniform vec3 uRimColor;
  uniform float uRimIntensity;
  uniform float uHillshadeStrength;
  uniform float uContourStrength;
  uniform float uTime;

  varying float vElev;
  varying vec2 vMaskUv;
  varying vec2 vGeoUv;
  varying vec3 vWorldPos;
  varying vec2 vMapXY;

  vec3 hypsometricPalette(float hn, float slope) {
    // Museum-grade topographic mineral palette (deep coastal jade -> emerald valley ->
    // warm loess plateau -> terracotta alpine ridge -> slate rock cliff -> glacial snow peak)
    vec3 coastal   = vec3(0.08, 0.25, 0.30);
    vec3 lowland   = vec3(0.14, 0.36, 0.27);
    vec3 valley    = vec3(0.27, 0.48, 0.31);
    vec3 foothill  = vec3(0.51, 0.56, 0.34);
    vec3 plateau   = vec3(0.68, 0.59, 0.39);
    vec3 mountain  = vec3(0.55, 0.41, 0.29);
    vec3 alpine    = vec3(0.45, 0.38, 0.34);
    vec3 rock      = vec3(0.35, 0.33, 0.34);
    vec3 snow      = vec3(0.68, 0.65, 0.60);
    vec3 peakSnow  = vec3(0.78, 0.75, 0.69);

    vec3 col;
    if (hn < 0.08) {
      col = mix(coastal, lowland, smoothstep(0.0, 0.08, hn));
    } else if (hn < 0.22) {
      col = mix(lowland, valley, smoothstep(0.08, 0.22, hn));
    } else if (hn < 0.38) {
      col = mix(valley, foothill, smoothstep(0.22, 0.38, hn));
    } else if (hn < 0.54) {
      col = mix(foothill, plateau, smoothstep(0.38, 0.54, hn));
    } else if (hn < 0.70) {
      col = mix(plateau, mountain, smoothstep(0.54, 0.70, hn));
    } else if (hn < 0.84) {
      col = mix(mountain, alpine, smoothstep(0.70, 0.84, hn));
    } else if (hn < 0.93) {
      col = mix(alpine, snow, smoothstep(0.84, 0.93, hn));
    } else {
      col = mix(snow, peakSnow, smoothstep(0.93, 1.0, hn));
    }

    // Steep slopes expose slate mountain rock, while gentler alpine crests retain snow
    float rockExpose = smoothstep(0.26, 0.68, slope) * smoothstep(0.18, 0.72, hn) * (1.0 - smoothstep(0.86, 0.96, hn));
    col = mix(col, rock, rockExpose * 0.55);

    return col;
  }

  void main() {
    float maskAlpha = 1.0;
    float rimEdge = 0.0;
    if (uHasMask > 0.5) {
      vec4 maskSample = texture2D(uMaskMap, vMaskUv);
      maskAlpha = smoothstep(0.12, 0.48, maskSample.r);
      if (maskAlpha < 0.02) discard;
      rimEdge = maskSample.g;
    }

    // Real-time displaced geometric normal from screen-space derivatives (stays accurate at any exaggeration!)
    vec3 dx = dFdx(vWorldPos);
    vec3 dy = dFdy(vWorldPos);
    vec3 N = normalize(cross(dx, dy));
    if (N.z < 0.0) N = -N;

    vec3 V = normalize(cameraPosition - vWorldPos);
    float slope = 1.0 - clamp(N.z, 0.0, 1.0);

    // Convert sRGB hypsometric palette into Linear space for OutputPass ACES + gamma accuracy
    vec3 baseColor = pow(hypsometricPalette(clamp(vElev, 0.0, 1.0), slope), vec3(2.2));
    baseColor = seasonalColor(baseColor, vElev, slope, vWorldPos.xy);

    // Subtle Natural Earth shaded relief texture detail (sampled via true geographic UV)
    if (uHasHillshade > 0.5) {
      vec3 neSample = texture2D(uHillshadeMap, clamp(vGeoUv, 0.001, 0.999)).rgb;
      float neLum = dot(neSample, vec3(0.299, 0.587, 0.114));
      baseColor = mix(baseColor, baseColor * mix(0.72, 1.22, neLum), 0.42);
    }

    // Dual-light studio topographic hillshade (deep valleys, sculpted sunlit ridges)
    vec3 L1 = normalize(uLightDir);
    vec3 L2 = normalize(uLightDir2);
    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    float ambient = 0.26;
    float shade = ambient + diff1 * uHillshadeStrength + diff2 * 0.22;
    shade *= 1.0 - slope * 0.18;

    // Crisp anti-aliased topographic contour lines via fwidth()
    float elevStepsMinor = vElev * 24.0;
    float elevStepsMajor = vElev * 6.0;
    float minorDist = abs(fract(elevStepsMinor - 0.5) - 0.5) / max(fwidth(elevStepsMinor), 0.0015);
    float majorDist = abs(fract(elevStepsMajor - 0.5) - 0.5) / max(fwidth(elevStepsMajor), 0.0015);
    float minorLine = 1.0 - min(minorDist, 1.0);
    float majorLine = 1.0 - min(majorDist, 1.0);

    vec3 color = baseColor * shade;

    // Subtle dark gold-umber etched contours + restrained alpine snow specular
    color = mix(color, color * 0.65, minorLine * uContourStrength * 0.45);
    color = mix(color, vec3(0.72, 0.54, 0.24), majorLine * uContourStrength * 0.24);

    vec3 H = normalize(L1 + V);
    float snowMask = smoothstep(0.84, 0.97, vElev);
    float snowSpec = pow(max(dot(N, H), 0.0), 38.0) * snowMask * 0.12;
    color += vec3(0.76, 0.72, 0.64) * snowSpec;

    // Rim atmospheric highlight along ridges
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
    float rimAlign = max(dot(N, normalize(uRimLightDir)), 0.0);
    color += uRimColor * fresnel * (0.20 + rimAlign * 0.65) * uRimIntensity * 0.45;

    color = lightSurface(color, vMapXY);

    // Understated champagne-gold border bevel along the clipped GeoJSON coastline/frontier
    float borderShimmer = 0.85 + 0.15 * sin(uTime * 1.4 + vWorldPos.x * 2.5);
    color = mix(color, vec3(0.68, 0.50, 0.22) * borderShimmer, rimEdge * 0.38);

    gl_FragColor = vec4(color, maskAlpha);
  }
`;

export type DioramaTerrainMaterialOptions = {
  theme: MapTheme;
  maskTexture?: THREE.Texture | null;
  hillshadeTexture?: THREE.Texture | null;
  baseZ?: number;
  elevationScale?: number;
  exaggeration?: number;
};

function configureReliefTexture(tex: THREE.Texture): void {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
}

export function createDioramaTerrainMaterial(
  options: DioramaTerrainMaterialOptions,
): THREE.ShaderMaterial {
  const {
    theme,
    maskTexture = null,
    hillshadeTexture = null,
    baseZ = 0.16,
    elevationScale = 0.24,
    exaggeration = 2,
  } = options;

  if (hillshadeTexture) configureReliefTexture(hillshadeTexture);

  const lights = theme.lights;
  const lightDir = new THREE.Vector3(-0.55, 0.45, 0.72).normalize();
  const lightDir2 = new THREE.Vector3(0.65, -0.35, 0.55).normalize();

  return new THREE.ShaderMaterial({
    vertexShader: TERRAIN_VERTEX,
    fragmentShader: TERRAIN_FRAGMENT,
    uniforms: {
      uSeasons: { value: new THREE.Vector4(0,0,0,0) },
      uMaskMap: { value: maskTexture },
      uHillshadeMap: { value: hillshadeTexture },
      uHasMask: { value: maskTexture ? 1.0 : 0.0 },
      uHasHillshade: { value: hillshadeTexture ? 1.0 : 0.0 },
      uBaseZ: { value: baseZ },
      uElevationScale: { value: elevationScale },
      uExaggeration: { value: exaggeration },
      uLightDir: { value: lightDir },
      uLightDir2: { value: lightDir2 },
      uRimLightDir: { value: new THREE.Vector3(...lights.rimPosition).normalize() },
      uRimColor: { value: new THREE.Color("#f0d08a") },
      uRimIntensity: { value: 0.52 },
      uHillshadeStrength: { value: 0.88 },
      uContourStrength: { value: 0.65 },
      uTime: { value: 0 },
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true,
    depthTest: true,
  });
}

export function createDioramaTerrainSideMaterial(theme: MapTheme): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(theme.terrainLow).multiplyScalar(0.35),
    roughness: 0.88,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
}

export function createDioramaHydroMaterial(theme: MapTheme): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(theme.water),
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

export function createDioramaHydroBorderMaterial(theme: MapTheme): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: new THREE.Color(theme.water).lerp(new THREE.Color("#b4f0ff"), 0.35),
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
}

export function createDioramaRiverMaterial(theme: MapTheme): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: new THREE.Color(theme.water).lerp(new THREE.Color("#88e4fa"), 0.3),
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
}
