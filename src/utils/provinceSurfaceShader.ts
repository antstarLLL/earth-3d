import * as THREE from "three";
import { seasonalTerrain } from "./mapSeasons";
import type { ChinaProjection } from "@/utils/geoProjection";
import type { ProjectedBoundsXY } from "@/utils/geojsonMask";
import { calculateTerrainHeight } from "@/utils/terrainHeightFunction";

export type ChinaTopoDataMap = {
  texture: THREE.DataTexture;
  boundsMin: THREE.Vector2;
  boundsSize: THREE.Vector2;
  dispose: () => void;
};

/**
 * Bakes a 512x384 RGBA DataTexture across China's exact projected XY bounds:
 *   R = normalized elevation [0..1]
 *   G = encoded analytical ∂h/∂x slope for per-pixel 3D normal-mapped hillshade
 *   B = encoded analytical ∂h/∂y slope for per-pixel 3D normal-mapped hillshade
 *   A = local ridge / slope steepness [0..1]
 *
 * Sampling this via interpolated local XY coordinates gives razor-sharp per-pixel
 * mountains, basins, ridges, and contour lines across even huge flat ExtrudeGeometry caps!
 */
export function bakeChinaTopoDataMap(
  projection: ChinaProjection,
  bounds: ProjectedBoundsXY,
  width = 512,
  height = 384,
): ChinaTopoDataMap {
  const heights = new Float32Array(width * height);
  let minH = Infinity;
  let maxH = -Infinity;

  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    const wy = bounds.minY + v * bounds.height;
    for (let x = 0; x < width; x += 1) {
      const u = x / (width - 1);
      const wx = bounds.minX + u * bounds.width;
      let h = 0.25;
      try {
        const inv = projection.invert?.([wx * 100, -wy * 100]);
        if (inv && Number.isFinite(inv[0]) && Number.isFinite(inv[1])) {
          h = calculateTerrainHeight(inv[0], inv[1]);
        }
      } catch {
        /* keep default */
      }
      heights[y * width + x] = h;
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;
    }
  }

  const range = Math.max(0.0001, maxH - minH);
  for (let i = 0; i < heights.length; i += 1) {
    heights[i] = (heights[i] - minH) / range;
  }

  const data = new Uint8Array(width * height * 4);
  const gradGain = 14.0; // crisp sculpted relief normal contrast

  for (let y = 0; y < height; y += 1) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x += 1) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(width - 1, x + 1);

      const hC = heights[y * width + x];
      const gx = (heights[y * width + xp] - heights[y * width + xm]) * 0.5 * gradGain;
      const gy = (heights[yp * width + x] - heights[ym * width + x]) * 0.5 * gradGain;
      const slope = Math.min(1, Math.hypot(gx, gy) * 1.45);

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(Math.max(0, Math.min(1, hC)) * 255);
      data[idx + 1] = Math.round(Math.max(0, Math.min(1, 0.5 + gx * 0.5)) * 255);
      data[idx + 2] = Math.round(Math.max(0, Math.min(1, 0.5 + gy * 0.5)) * 255);
      data[idx + 3] = Math.round(slope * 255);
    }
  }

  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  return {
    texture,
    boundsMin: new THREE.Vector2(bounds.minX, bounds.minY),
    boundsSize: new THREE.Vector2(bounds.width, bounds.height),
    dispose: () => {
      texture.dispose();
    },
  };
}

/* ==========================================================================
   PROVINCE TOP SURFACE SHADER — Song-Dynasty Mineral Relief & Gilded Porcelain
   (青绿山水 · 鎏金浮雕瓷釉)
   ========================================================================== */

const TOP_VERTEX = /* glsl */ `
  varying vec2 vLocalXY;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vLocalXY = position.xy;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const TOP_FRAGMENT = /* glsl */ `
  ${seasonalTerrain}
  uniform sampler2D uTopoMap;
  uniform vec2 uBoundsMin;
  uniform vec2 uBoundsSize;

  uniform vec3 uRegionTint;
  uniform vec3 uEmissiveTint;
  uniform float uVisited;
  uniform float uHover;
  uniform float uSelected;
  uniform float uPhotoMode;
  uniform float uHideSurface;
  uniform float uOpacity;
  uniform float uGroupOpacity;
  uniform float uTime;

  varying vec2 vLocalXY;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  // Song-dynasty "千里江山图" inspired celadon-jade-ochre-bronze mineral ramp (no harsh whiteout)
  vec3 mineralLandscapeColor(float h, float slope) {
    vec3 basin     = vec3(0.08, 0.23, 0.33); // Deep sapphire-jade river basin
    vec3 plain     = vec3(0.12, 0.35, 0.37); // Celadon lowland
    vec3 valley    = vec3(0.18, 0.45, 0.40); // Malachite emerald hills
    vec3 loess     = vec3(0.38, 0.40, 0.28); // Antique olive-ochre plateau
    vec3 alpine    = vec3(0.47, 0.37, 0.25); // Warm gilded bronze mountain stone
    vec3 highRidge = vec3(0.39, 0.32, 0.28); // Deep weathered alpine slate
    vec3 snowPeak  = vec3(0.58, 0.53, 0.45); // Antique warm champagne frost (narrow crest only)

    vec3 c;
    if (h < 0.16) {
      c = mix(basin, plain, smoothstep(0.0, 0.16, h));
    } else if (h < 0.34) {
      c = mix(plain, valley, smoothstep(0.16, 0.34, h));
    } else if (h < 0.54) {
      c = mix(valley, loess, smoothstep(0.34, 0.54, h));
    } else if (h < 0.74) {
      c = mix(loess, alpine, smoothstep(0.54, 0.74, h));
    } else if (h < 0.90) {
      c = mix(alpine, highRidge, smoothstep(0.74, 0.90, h));
    } else {
      c = mix(highRidge, snowPeak, smoothstep(0.90, 1.0, h));
    }

    // Steep cliff faces catch antique mineral bronze edge grain
    c = mix(c, vec3(0.58, 0.49, 0.35), slope * smoothstep(0.35, 0.85, h) * 0.24);
    return c;
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    if (uHideSurface > 0.5) {
      // Invisible pickable shell in Terrain/Particle modes (only faint hover/select tint)
      float ghostAlpha = (uSelected * 0.22 + uHover * 0.13) * uGroupOpacity;
      if (ghostAlpha < 0.01) discard;
      vec3 ghostCol = mix(vec3(0.41, 0.83, 0.91), vec3(0.91, 0.78, 0.51), uSelected);
      gl_FragColor = vec4(ghostCol, ghostAlpha);
      return;
    }

    vec2 topoUv = clamp((vLocalXY - uBoundsMin) / max(uBoundsSize, vec2(0.001)), 0.001, 0.999);
    vec4 topo = texture2D(uTopoMap, topoUv);
    float elev = topo.r;
    float gx = (topo.g - 0.5) * 2.0;
    float gy = (topo.b - 0.5) * 2.0;
    float slope = topo.a;

    // Reconstruct per-pixel sculpted 3D terrain normal with museum carving sharpness!
    vec3 reliefN = normalize(vec3(-gx * 1.42, -gy * 1.42, 1.0));
    vec3 N = normalize(mix(vWorldNormal, reliefN, 0.86));
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Classic Swiss-cartography NW studio key light + SE warm jade bounce
    vec3 L1 = normalize(vec3(-0.52, 0.54, 0.66));
    vec3 L2 = normalize(vec3(0.58, -0.42, 0.56));
    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);

    // mineralLandscapeColor is authored in sRGB -> convert to Linear; uRegionTint is already Linear from THREE.Color
    vec3 landscape = pow(max(mineralLandscapeColor(elev, slope), vec3(1e-5)), vec3(2.2));
    vec3 regionLin = uRegionTint * 0.72;
    vec3 pigment = mix(landscape, regionLin * (0.56 + elev * 0.24), 0.30);
    pigment = seasonalColor(pigment, elev, slope, vLocalXY);

    // Tactile porcelain / mineral silk micro-grain
    float grain = (hash12(floor(vLocalXY * 140.0)) - 0.5) * 0.014;
    pigment = max(pigment + grain, vec3(0.0));

    // Fine anti-aliased watchmaker topographic contour lines via fwidth()
    float minorC = elev * 18.0;
    float majorC = elev * 6.0;
    float minorDist = abs(fract(minorC - 0.5) - 0.5) / max(fwidth(minorC), 0.0018);
    float majorDist = abs(fract(majorC - 0.5) - 0.5) / max(fwidth(majorC), 0.0018);
    float minorLine = 1.0 - min(minorDist, 1.0);
    float majorLine = 1.0 - min(majorDist, 1.0);

    // Delicate latitude/longitude micro-graticule etched faintly onto porcelain glaze
    vec2 gratCoord = vLocalXY * 2.8;
    vec2 gratDist = abs(fract(gratCoord - 0.5) - 0.5) / max(fwidth(gratCoord), 0.001);
    float gratLine = 1.0 - min(min(gratDist.x, gratDist.y), 1.0);

    // Refined studio hillshade contrast + valley cavity AO (deepens basins & mountain creases)
    float cavityAO = mix(0.76, 1.04, smoothstep(0.05, 0.72, elev)) * (1.0 - slope * 0.24);
    float refinedShade = (0.24 + diff1 * 0.78 + diff2 * 0.22) * cavityAO;
    vec3 col = pigment * refinedShade;

    // Translucent carved Hetian jade subsurface scattering (SSS) bleeding through ridges
    vec3 sssDir = normalize(L1 + N * 0.42);
    float sssBack = pow(max(1e-5, clamp(dot(V, -sssDir), 0.0, 1.0)), 2.6);
    float sssWrap = clamp((dot(N, L1) + 0.45) / 1.45, 0.0, 1.0);
    vec3 jadeSSS = mix(vec3(0.04, 0.34, 0.32), vec3(0.24, 0.52, 0.44), elev);
    col += jadeSSS * (sssBack * 0.22 + sssWrap * slope * 0.14) * (0.45 + elev * 0.55);

    // Etch subtle dark contour grooves & understated warm gold ridge hairlines
    vec3 goldLin = vec3(0.84, 0.60, 0.24);
    col = mix(col, col * 0.64, minorLine * 0.30);
    col = mix(col, goldLin, majorLine * (0.16 + uVisited * 0.09 + uHover * 0.14));
    col += vec3(0.14, 0.30, 0.38) * gratLine * 0.048;

    // Dual-lobe porcelain lacquer clearcoat specular + grazing jade-gold Fresnel sheen
    vec3 H = normalize(L1 + V);
    float ndh = max(dot(N, H), 0.0);
    float specBroad = pow(max(1e-5, ndh), 20.0) * (0.045 + elev * 0.04);
    float specCoat = pow(max(1e-5, ndh), 96.0) * (0.14 + elev * 0.09);
    float fresnel = pow(max(1e-5, 1.0 - max(dot(N, V), 0.0)), 3.2);
    col += vec3(0.82, 0.72, 0.52) * (specBroad + specCoat);
    col += mix(vec3(0.16, 0.48, 0.58), goldLin, uVisited * 0.62 + uSelected * 0.38) * fresnel * 0.18;

    // Visited province: subtle "金缮/描金" gold-leaf warmth without blowing out
    if (uVisited > 0.5) {
      float goldBreath = 0.5 + 0.5 * sin(uTime * 1.2 + vLocalXY.x * 1.4 - vLocalXY.y * 1.1);
      col = mix(col, col * 1.06 + goldLin * 0.09, 0.36 + goldBreath * 0.12);
    }

    // Footprint / Photo Mode: dim unvisited provinces into deep obsidian relief, gild visited ones
    if (uPhotoMode > 0.5) {
      vec3 smokedObsidian = vec3(0.012, 0.020, 0.038) * refinedShade + vec3(0.05, 0.09, 0.14) * majorLine * 0.2;
      vec3 gildedVisited = mix(col, goldLin * refinedShade * 0.95, 0.36);
      col = mix(smokedObsidian, gildedVisited, uVisited);
    }

    col = lightSurface(col, vLocalXY);

    // Restrained hover & selection liquid-gold shimmer (NaN-safe squared distance)
    float sw = fract((vLocalXY.x * 0.38 - vLocalXY.y * 0.24) - uTime * 0.42) - 0.5;
    float sweepWave = exp(-sw * sw * 28.0);
    if (uHover > 0.01) {
      col = mix(col, col * 1.22 + vec3(0.08, 0.24, 0.32), uHover * 0.68);
      col += vec3(0.75, 0.58, 0.28) * sweepWave * uHover * 0.16;
    }
    if (uSelected > 0.01) {
      col = mix(col, col * 1.18 + vec3(0.32, 0.22, 0.08), uSelected * 0.72);
      col += vec3(0.88, 0.70, 0.34) * (sweepWave * 0.18 + majorLine * 0.2) * uSelected;
    }

    float finalAlpha = uOpacity * uGroupOpacity;
    gl_FragColor = vec4(col, clamp(finalAlpha, 0.0, 1.0));
  }
`;

/* ==========================================================================
   PROVINCE SIDE WALL SHADER — Layered Architectural Crystal & Gilded Chamfer
   ========================================================================== */

const SIDE_VERTEX = /* glsl */ `
  uniform float uDepth;
  varying float vHeightNorm;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vHeightNorm = clamp(position.z / max(uDepth, 0.05), 0.0, 1.0);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SIDE_FRAGMENT = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uAccentColor;
  uniform float uVisited;
  uniform float uHover;
  uniform float uSelected;
  uniform float uPhotoMode;
  uniform float uHideSurface;
  uniform float uOpacity;
  uniform float uGroupOpacity;

  varying float vHeightNorm;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    if (uHideSurface > 0.5) discard;

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(vec3(0.55, -0.65, 0.52));

    float ndl = 0.44 + 0.56 * max(dot(N, L), 0.0);
    float fresnel = pow(max(1e-5, 1.0 - max(dot(N, V), 0.0)), 2.4);

    // Architectural obsidian-to-translucent-jade crystal wall gradient
    vec3 plinthBase = vec3(0.006, 0.012, 0.024);
    vec3 baseLin = uBaseColor * 0.72;
    vec3 accentLin = uAccentColor * 0.80;
    vec3 wallCol = mix(plinthBase, baseLin, smoothstep(0.0, 0.86, vHeightNorm));

    // Delicate architectural glass strata grooves + internal jade backlit translucency
    float strata = smoothstep(0.85, 0.98, abs(sin(vHeightNorm * 18.84955)));
    float innerGlow = smoothstep(0.18, 0.88, vHeightNorm) * (1.0 - smoothstep(0.88, 1.0, vHeightNorm));
    wallCol += accentLin * (strata * 0.09 + innerGlow * 0.11);

    // Crisp gilded chamfer rim right at the top shoulder
    float topBevel = smoothstep(0.85, 0.995, vHeightNorm);
    vec3 bevelCol = mix(
      accentLin,
      vec3(0.86, 0.62, 0.26),
      clamp(0.28 + uVisited * 0.52 + uSelected + uHover * 0.45, 0.0, 1.0)
    );
    wallCol = wallCol * ndl + bevelCol * topBevel * 0.36 + accentLin * fresnel * 0.16;

    if (uPhotoMode > 0.5 && uVisited < 0.5) {
      wallCol = mix(plinthBase, vec3(0.02, 0.032, 0.055), vHeightNorm * 0.6);
    }

    if (uSelected > 0.01) {
      wallCol = mix(wallCol, vec3(0.45, 0.31, 0.11) * ndl + vec3(0.82, 0.64, 0.28) * topBevel * 0.42, uSelected * 0.7);
    } else if (uHover > 0.01) {
      wallCol = mix(wallCol, wallCol * 1.2 + vec3(0.14, 0.42, 0.52) * topBevel * 0.28, uHover * 0.65);
    }

    float finalAlpha = uOpacity * uGroupOpacity;
    gl_FragColor = vec4(wallCol, clamp(finalAlpha, 0.0, 1.0));
  }
`;

export function createProvinceTopShaderMaterial(params: {
  topoMap: ChinaTopoDataMap;
  regionTint: THREE.Color;
  emissiveTint: THREE.Color;
  visited: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: TOP_VERTEX,
    fragmentShader: TOP_FRAGMENT,
    uniforms: {
      uSeasons: { value: new THREE.Vector4(0,0,0,0) },
      uTopoMap: { value: params.topoMap.texture },
      uBoundsMin: { value: params.topoMap.boundsMin },
      uBoundsSize: { value: params.topoMap.boundsSize },
      uRegionTint: { value: params.regionTint.clone() },
      uEmissiveTint: { value: params.emissiveTint.clone() },
      uVisited: { value: params.visited ? 1.0 : 0.0 },
      uHover: { value: 0.0 },
      uSelected: { value: 0.0 },
      uPhotoMode: { value: 0.0 },
      uHideSurface: { value: 0.0 },
      uOpacity: { value: 0.96 },
      uGroupOpacity: { value: 1.0 },
      uTime: { value: 0.0 },
    },
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
  });
}

export function createProvinceSideShaderMaterial(params: {
  baseColor: THREE.Color;
  accentColor: THREE.Color;
  depth: number;
  visited: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SIDE_VERTEX,
    fragmentShader: SIDE_FRAGMENT,
    uniforms: {
      uDepth: { value: params.depth },
      uBaseColor: { value: params.baseColor.clone() },
      uAccentColor: { value: params.accentColor.clone() },
      uVisited: { value: params.visited ? 1.0 : 0.0 },
      uHover: { value: 0.0 },
      uSelected: { value: 0.0 },
      uPhotoMode: { value: 0.0 },
      uHideSurface: { value: 0.0 },
      uOpacity: { value: 0.98 },
      uGroupOpacity: { value: 1.0 },
    },
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
  });
}
