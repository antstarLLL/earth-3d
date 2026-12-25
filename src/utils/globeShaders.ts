import * as THREE from "three";
import { createOceanCurrentsLayer } from "@/utils/oceanCurrentsLayer";

export type GlobeLightingMode = "cinematic" | "daylight";

/* ==========================================================================
   1. EARTH SURFACE SHADER — Photorealistic 3D Mountain Relief, Soft Cloud
      Underglow, Ocean Sun Glint, Molten Terminator & Sparkling Night Cities
   ========================================================================== */

const EARTH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalDir;

  void main() {
    vUv = uv;
    vLocalDir = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const EARTH_FRAGMENT = /* glsl */ `
  uniform sampler2D uDayMap;
  uniform sampler2D uNightMap;
  uniform sampler2D uBumpMap;
  uniform sampler2D uCloudMap;
  uniform float uHasCloudMap;
  uniform vec3 uSunDir;
  uniform float uCinematicMix;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalDir;

  void main() {
    vec3 geomN = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    vec3 dayCol = texture2D(uDayMap, vUv).rgb;
    vec3 nightCol = texture2D(uNightMap, vUv).rgb;
    float bump = texture2D(uBumpMap, vUv).r;

    // Reconstruct subtle 3D tangent-space mountain relief normal from bump finite differences
    vec2 texel = vec2(1.0 / 2048.0, 1.0 / 1024.0);
    float bL = texture2D(uBumpMap, vUv - vec2(texel.x, 0.0)).r;
    float bR = texture2D(uBumpMap, vUv + vec2(texel.x, 0.0)).r;
    float bD = texture2D(uBumpMap, vUv - vec2(0.0, texel.y)).r;
    float bU = texture2D(uBumpMap, vUv + vec2(0.0, texel.y)).r;

    vec3 upRef = abs(geomN.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 T = normalize(cross(upRef, geomN));
    vec3 B = normalize(cross(geomN, T));
    vec3 N = normalize(geomN + T * (bL - bR) * 4.2 + B * (bD - bU) * 4.2);

    // Clean ocean mask (deep blue dominance + near-zero elevation)
    float oceanScore = clamp((dayCol.b - max(dayCol.r, dayCol.g) * 0.80) * 4.8, 0.0, 1.0)
                     * (1.0 - smoothstep(0.12, 0.36, bump));

    // Smooth macro sun illumination (geomN) + crisp micro relief shading (N)
    float macroNdl = dot(geomN, L);
    float microNdl = dot(N, L);
    float dayFactor = smoothstep(-0.14, 0.24, macroNdl);
    float twilightBand = exp(-pow((macroNdl + 0.015) * 5.8, 2.0));

    // Silky cinematic color grading (Linear space — textures are SRGB8_ALPHA8)
    vec3 landGrade = dayCol * (0.86 + bump * 0.32);
    vec3 oceanGrade = dayCol * vec3(0.54, 0.78, 1.06) + vec3(0.002, 0.008, 0.022);
    vec3 surfaceAlbedo = mix(landGrade, oceanGrade, oceanScore);

    // Dual-lobe solar specular reflection over oceans
    vec3 H = normalize(L + V);
    float ndh = max(dot(geomN, H), 0.0);
    float specSharp = pow(ndh, 72.0) * 0.42;
    float specBroad = pow(ndh, 14.0) * 0.08;
    float oceanSpec = (specSharp + specBroad) * oceanScore * dayFactor;

    float diffuse = 0.08 + 0.94 * max(microNdl, 0.0);
    // Subtle surface cloud shadow offset opposite sun tangent (synced to cloud deck rotation!)
    float cloudShadow = 1.0;
    if (uHasCloudMap > 0.5 && dayFactor > 0.02) {
      float cloudU = fract(vUv.x - uTime * 0.00175 + dot(T, L) * 0.0055);
      float cloudV = clamp(vUv.y - dot(B, L) * 0.0055, 0.002, 0.998);
      vec4 cTex = texture2D(uCloudMap, vec2(cloudU, cloudV));
      float cDens = cTex.a * max(cTex.r, max(cTex.g, cTex.b));
      cloudShadow = 1.0 - cDens * 0.34 * dayFactor;
    }
    vec3 litDay = surfaceAlbedo * diffuse * cloudShadow + vec3(0.95, 0.86, 0.68) * oceanSpec * cloudShadow;

    // Night hemisphere: velvety midnight ocean + warm champagne-amber city constellations
    vec3 ambientNight = surfaceAlbedo * vec3(0.015, 0.028, 0.062);
    float nightMask = smoothstep(0.12, -0.22, macroNdl);
    float cityLum = pow(max(nightCol.r, max(nightCol.g, nightCol.b)), 0.74);
    float cityTwinkle = 0.93 + 0.07 * sin(uTime * 1.6 + vUv.x * 150.0 + vUv.y * 80.0);
    vec3 cityGold = mix(vec3(0.88, 0.32, 0.06), vec3(1.0, 0.74, 0.30), smoothstep(0.08, 0.65, cityLum));
    vec3 cityLights = cityGold * (nightCol * 1.30 + cityLum * 0.20) * nightMask * cityTwinkle;

    // Ultra-subtle dusk transition along the day-night terminator (no harsh red stripe!)
    vec3 twilightDeep = vec3(0.14, 0.10, 0.16);
    vec3 twilightGold = vec3(0.46, 0.30, 0.18);
    vec3 twilightTint = mix(twilightDeep, twilightGold, smoothstep(-0.08, 0.06, macroNdl)) * twilightBand * 0.055;

    vec3 cinematicColor = mix(ambientNight, litDay, dayFactor) + cityLights + twilightTint;

    // Full daylight mode
    float softLight = 0.36 + 0.66 * max(microNdl, -0.15);
    vec3 daylightColor = surfaceAlbedo * softLight
                       + vec3(0.95, 0.86, 0.68) * oceanSpec * 0.40
                       + cityGold * nightCol * 0.26;

    vec3 finalCol = mix(daylightColor, cinematicColor, uCinematicMix);

    // Soft atmospheric vapor haze hugging Earth's front horizon (blends smoothly into outer mist)
    float viewGrazing = 1.0 - max(dot(geomN, V), 0.0);
    float softMistLimb = pow(viewGrazing, 2.8) * 0.34 + pow(viewGrazing, 6.2) * 0.28;
    vec3 dayLimb = vec3(0.24, 0.58, 0.92);
    vec3 nightLimb = vec3(0.025, 0.055, 0.14);
    vec3 sunsetLimb = vec3(0.52, 0.38, 0.26);

    float limbSun = mix(0.80, smoothstep(-0.30, 0.42, macroNdl), uCinematicMix);
    vec3 rimCol = mix(nightLimb, dayLimb, limbSun);
    rimCol = mix(rimCol, sunsetLimb, twilightBand * 0.16 * uCinematicMix);
    finalCol = mix(finalCol, finalCol + rimCol * 0.92, clamp(softMistLimb, 0.0, 0.68));

    gl_FragColor = vec4(finalCol, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* ==========================================================================
   2. VOLUMETRIC MULTI-TIER EARTH CLOUDS — Satellite Clouds Blended With
      Organic Flowing 3D FBM Wisps (Zero Seam, Sunlit & Sunset-Edged)
   ========================================================================== */

const CLOUD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  void main() {
    vUv = uv;
    vLocalDir = normalize(position);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CLOUD_FRAGMENT = /* glsl */ `
  uniform sampler2D uCloudMap;
  uniform vec3 uSunDir;
  uniform float uCinematicMix;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uMistBlend;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
          mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
          mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += noise3(p) * a;
      p = p * 2.04 + vec3(1.7, -2.3, 1.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec4 tex = texture2D(uCloudMap, vUv);
    float satCloud = tex.a * max(tex.r, max(tex.g, tex.b));

    // Flowing 3D procedural cloud wisps blended generously with real satellite clouds
    vec3 flow = vec3(uTime * 0.018, uTime * 0.006, -uTime * 0.014);
    float wisp = fbm3(vLocalDir * 4.0 + flow);
    float fineWisp = fbm3(vLocalDir * 8.2 - flow * 1.3 + vec3(wisp * 1.4));
    float proceduralMist = smoothstep(0.28, 0.72, wisp * 0.62 + fineWisp * 0.38);

    float density = mix(satCloud * (0.95 + wisp * 0.55) + proceduralMist * 0.18, proceduralMist, uMistBlend);
    if (density < 0.015) discard;

    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunDir);
    float ndl = dot(N, L);

    float daySide = smoothstep(-0.20, 0.34, ndl);
    float terminator = exp(-pow((ndl + 0.02) * 5.0, 2.0));

    vec3 dayCloud = vec3(0.86, 0.91, 0.98) * (0.30 + 0.72 * max(ndl, 0.0));
    vec3 nightCloud = vec3(0.028, 0.052, 0.12);
    vec3 sunsetCloud = vec3(0.56, 0.42, 0.32);

    vec3 col = mix(nightCloud, dayCloud, mix(0.86, daySide, uCinematicMix));
    col = mix(col, sunsetCloud, terminator * 0.12 * uCinematicMix);

    float alpha = density * uOpacity * mix(0.92, 0.42 + 0.58 * daySide, uCinematicMix);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.84));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* ==========================================================================
   3. STRATOSPHERIC VAPOR VEIL (FrontSide Horizon Cloud-Mist Shell)
      Wraps Earth's silhouette in soft breathing cloud vapor so edges feel dreamy
   ========================================================================== */

const VAPOR_VEIL_VERTEX = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalDir;

  void main() {
    vLocalDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const VAPOR_VEIL_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uCinematicMix;
  uniform float uTime;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
          mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
          mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += noise3(p) * a;
      p = p * 2.06 + vec3(-1.4, 2.1, 0.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    float ndv = clamp(dot(N, V), 0.0, 1.0);
    // Feather both toward center AND tightly to 0 at the outer horizon silhouette (eliminates hard bubble rim!)
    float limb = pow(1.0 - ndv, 2.2) * smoothstep(0.0, 0.42, ndv);

    // Subtle organic cloud-vapor FBM matching Earth's surface cloud layer
    vec3 drift = vec3(uTime * 0.018, -uTime * 0.006, uTime * 0.014);
    float n1 = fbm3(vLocalDir * 3.8 + drift);
    float n2 = fbm3(vLocalDir * 7.6 - drift * 1.2 + vec3(n1 * 1.4));
    float cloudWisp = smoothstep(0.28, 0.80, n1 * 0.58 + n2 * 0.42);

    float ndl = dot(N, L);
    float sunSide = smoothstep(-0.28, 0.46, ndl);
    float twilight = exp(-pow((ndl + 0.02) * 4.4, 2.0));

    vec3 pearlMist = vec3(0.56, 0.76, 0.94);
    vec3 nightMist = vec3(0.06, 0.12, 0.24);
    vec3 sunsetMist = vec3(0.58, 0.46, 0.36);

    vec3 col = mix(nightMist, pearlMist, mix(0.84, sunSide, uCinematicMix));
    col = mix(col, sunsetMist, twilight * 0.10 * uCinematicMix);

    float alpha = limb * (0.14 + cloudWisp * 0.58) * mix(0.42, 0.22 + 0.36 * sunSide, uCinematicMix);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.36));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* ==========================================================================
   4. BILLOWING OUTER CLOUD-MIST ATMOSPHERE (BackSide Volumetric Shells)
      Replaces rigid uniform halos with organic swirling FBM mist & vapor!
   ========================================================================== */

const OUTER_MIST_VERTEX = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalDir;

  void main() {
    vLocalDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OUTER_MIST_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uCinematicMix;
  uniform float uTime;
  uniform float uLimbScale;
  uniform float uNoiseFreq;
  uniform float uFlowSpeed;
  uniform float uStrength;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
          mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
          mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += noise3(p) * a;
      p = p * 2.02 + vec3(2.3, -1.7, 1.5);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    // BackSide shell: dot(-N, V) peaks at Earth's horizon and falls smoothly to 0 at outer edge
    float viewDot = clamp(dot(-N, V), 0.0, 1.0);
    float limbProx = clamp(viewDot / uLimbScale, 0.0, 1.0);

    // Domain-warped 3D FBM gives delicate surface-like cloud-mist wisps hugging Earth's horizon
    vec3 flow = vec3(uTime * uFlowSpeed, uTime * uFlowSpeed * 0.35, -uTime * uFlowSpeed * 0.72);
    float warp = fbm3(vLocalDir * uNoiseFreq + flow);
    float billow = fbm3(vLocalDir * (uNoiseFreq * 1.9) - flow * 1.2 + vec3(warp * 1.55));
    float mistTex = smoothstep(0.24, 0.82, warp * 0.54 + billow * 0.46);

    // Delicate horizon atmospheric veil (no thick smoky blob!)
    float innerCore = pow(limbProx, 5.2) * (0.48 + mistTex * 0.52);
    float outerBillow = pow(limbProx, 2.8) * mistTex * 0.36;
    float density = innerCore + outerBillow;

    float ndl = dot(N, L);
    float sunFacing = smoothstep(-0.34, 0.52, ndl);
    float twilight = exp(-pow((ndl + 0.02) * 3.6, 2.0));

    // Clean atmospheric cloud-mist palette (Linear space)
    vec3 dayMist = mix(vec3(0.20, 0.52, 0.88), vec3(0.76, 0.88, 0.98), mistTex * 0.68);
    vec3 nightMist = mix(vec3(0.03, 0.08, 0.19), vec3(0.09, 0.19, 0.35), mistTex * 0.62);
    vec3 warmMist = vec3(0.56, 0.44, 0.34);

    float lightMix = mix(0.78, sunFacing, uCinematicMix);
    vec3 col = mix(nightMist, dayMist, lightMix);
    col = mix(col, warmMist, twilight * 0.09 * uCinematicMix);

    float alpha = density * uStrength * mix(0.72, 0.28 + 0.64 * sunFacing + twilight * 0.05, uCinematicMix);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.44));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* ==========================================================================
   5. 3D VOLUMETRIC DRIFTING CLOUD-MIST PUFFS (True Parallax Space Fog!)
      Hundreds of silky FBM procedural cloud puffs swirling lazily around Earth
   ========================================================================== */

const MIST_PUFF_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute float aOrbitRadius;
  attribute float aOrbitSpeed;
  attribute float aOrbitAngle;
  attribute float aTilt;
  attribute float aAlpha;

  uniform float uTime;

  varying float vSeed;
  varying float vRot;
  varying float vAlpha;
  varying vec3 vWorldPos;
  varying float vCamDist;

  void main() {
    // Organic 360° spherical atmospheric cloud-mist drift around the entire planet (no rigid ring shape!)
    float ang = aOrbitAngle + uTime * aOrbitSpeed;
    float lat = clamp(aTilt + sin(uTime * 0.12 + aSeed * 19.0) * 0.14, -1.35, 1.35);
    float cosLat = cos(lat);

    vec3 local = vec3(
      cosLat * cos(ang) * aOrbitRadius,
      sin(lat) * aOrbitRadius,
      cosLat * sin(ang) * aOrbitRadius
    );

    vec4 wp = modelMatrix * vec4(local, 1.0);
    vWorldPos = wp.xyz;
    vec4 mvPos = viewMatrix * wp;
    vCamDist = max(-mvPos.z, 1.0);

    vSeed = aSeed;
    vRot = aSeed * 6.2831853 + uTime * (0.035 + fract(aSeed * 5.7) * 0.03) * (aSeed > 0.5 ? 1.0 : -1.0);
    vAlpha = aAlpha;

    gl_PointSize = clamp(aSize * (520.0 / vCamDist), 26.0, 235.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MIST_PUFF_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uCinematicMix;
  uniform float uTime;

  varying float vSeed;
  varying float vRot;
  varying float vAlpha;
  varying vec3 vWorldPos;
  varying float vCamDist;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float amp = 0.54;
    for (int i = 0; i < 4; i++) {
      v += noise2(p) * amp;
      p = p * 2.05 + vec2(3.1, -2.4);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;

    // Rotate UV smoothly per cloud puff so every wisp looks completely unique & organic
    float c = cos(vRot);
    float s = sin(vRot);
    vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);

    // Extra-soft radial envelope & feathering so horizon wisps merge seamlessly with Earth's surface clouds
    float radial = smoothstep(0.5, 0.0, d);
    radial = radial * radial * radial;

    vec2 drift = vec2(uTime * 0.02, -uTime * 0.015);
    float wisp1 = fbm2(rp * 2.8 + vec2(vSeed * 19.3, vSeed * 7.7) + drift);
    float wisp2 = fbm2(rp * 5.2 - drift * 1.3 + vec2(wisp1 * 1.2));
    float cloudShape = smoothstep(0.24, 0.84, wisp1 * 0.6 + wisp2 * 0.4);

    // Fade out gently if user zooms very close into Earth so fog never blocks view
    float nearFade = smoothstep(55.0, 140.0, vCamDist);

    // Sun-directional lighting on each volumetric mist puff
    vec3 dir = normalize(vWorldPos);
    float ndl = dot(dir, normalize(uSunDir));
    float sunSide = smoothstep(-0.36, 0.5, ndl);
    float twilight = exp(-pow((ndl + 0.02) * 3.8, 2.0));

    vec3 dayVapor = mix(vec3(0.4, 0.68, 0.92), vec3(0.86, 0.92, 0.98), wisp2);
    vec3 nightVapor = mix(vec3(0.06, 0.13, 0.27), vec3(0.14, 0.26, 0.44), wisp2);
    vec3 goldVapor = vec3(0.56, 0.46, 0.36);

    vec3 col = mix(nightVapor, dayVapor, mix(0.78, sunSide, uCinematicMix));
    col = mix(col, goldVapor, twilight * 0.09 * uCinematicMix);

    float alpha = radial * cloudShape * vAlpha * nearFade * mix(0.85, 0.48 + 0.52 * sunSide, uCinematicMix);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.18));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* ==========================================================================
   6. SOFT POLAR AURORA MIST CURTAINS (极地轻雾极光)
   ========================================================================== */

const AURORA_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURORA_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform float uCinematicMix;
  uniform float uPhaseOffset;

  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    float vFade = smoothstep(0.0, 0.28, vUv.y) * pow(1.0 - vUv.y, 1.9);
    float a = vUv.x * 6.2831853;
    float wave1 = sin(a * 4.0 + uTime * 0.38 + uPhaseOffset);
    float wave2 = sin(a * 9.0 - uTime * 0.62 + wave1 * 1.4);
    float rays = smoothstep(-0.25, 0.92, wave1 * 0.55 + wave2 * 0.45);
    float arcBreak = smoothstep(-0.3, 0.55, sin(a * 2.0 - uTime * 0.15 + uPhaseOffset));

    vec3 N = normalize(vWorldNormal);
    float nightBoost = mix(0.22, smoothstep(0.22, -0.35, dot(N, normalize(uSunDir))) * 0.85 + 0.15, uCinematicMix);

    vec3 jadeMist = vec3(0.18, 0.78, 0.64);
    vec3 lilacMist = vec3(0.36, 0.44, 0.88);
    vec3 col = mix(jadeMist, lilacMist, smoothstep(0.30, 0.90, vUv.y));

    float alpha = vFade * rays * arcBreak * nightBoost * 0.32;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.38));
  }
`;

/* ==========================================================================
   7. DEEP-SPACE NEBULA MIST DOME & QUIET BOKEH STARFIELD
   ========================================================================== */

const COSMOS_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const COSMOS_FRAGMENT = /* glsl */ `
  varying vec3 vDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
          mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
          mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 galNormal = normalize(vec3(0.30, 0.80, -0.52));
    float galDist = abs(dot(vDir, galNormal));
    float milkyBand = exp(-galDist * galDist * 9.5);

    float n1 = noise3(vDir * 3.4);
    float n2 = noise3(vDir * 7.8 + vec3(4.2, -2.1, 1.7));
    float dustLane = smoothstep(0.38, 0.68, n2);
    float cloud = n1 * 0.65 + n2 * 0.35;

    vec3 voidCol = vec3(0.0035, 0.006, 0.015);
    vec3 nebulaBlue = vec3(0.014, 0.042, 0.105);
    vec3 nebulaGold = vec3(0.055, 0.032, 0.014);

    vec3 col = voidCol;
    col += nebulaBlue * milkyBand * cloud * (1.0 - dustLane * 0.40) * 0.85;
    col += nebulaGold * milkyBand * smoothstep(0.42, 0.86, n1) * 0.36;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const STARFIELD_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = color;
    vTwinkle = 0.74 + 0.26 * sin(uTime * (1.0 + fract(aPhase * 3.1) * 1.6) + aPhase * 25.0);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (310.0 / max(-mvPos.z, 60.0)), 1.0, 4.8);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STARFIELD_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;

    float core = exp(-d * d * 30.0);
    float halo = smoothstep(0.5, 0.06, d) * 0.34;
    float intensity = (core + halo) * vTwinkle;
    gl_FragColor = vec4(vColor * (0.88 + core * 0.35), clamp(intensity, 0.0, 0.9));
  }
`;

export function createEarthDayNightMaterial(
  dayMap: THREE.Texture,
  nightMap: THREE.Texture,
  bumpMap: THREE.Texture,
  cloudMap?: THREE.Texture | null,
): THREE.ShaderMaterial {
  dayMap.colorSpace = THREE.SRGBColorSpace;
  nightMap.colorSpace = THREE.SRGBColorSpace;
  if (cloudMap) {
    cloudMap.colorSpace = THREE.SRGBColorSpace;
    cloudMap.wrapS = THREE.RepeatWrapping;
    cloudMap.wrapT = THREE.ClampToEdgeWrapping;
  }

  return new THREE.ShaderMaterial({
    vertexShader: EARTH_VERTEX,
    fragmentShader: EARTH_FRAGMENT,
    uniforms: {
      uDayMap: { value: dayMap },
      uNightMap: { value: nightMap },
      uBumpMap: { value: bumpMap },
      uCloudMap: { value: cloudMap ?? dayMap },
      uHasCloudMap: { value: cloudMap ? 1.0 : 0.0 },
      uSunDir: { value: new THREE.Vector3(0.76, 0.24, 0.6).normalize() },
      uCinematicMix: { value: 1.0 },
      uTime: { value: 0 },
    },
  });
}

export type GlobeCelestialRig = {
  group: THREE.Group;
  atmosphereMat: THREE.ShaderMaterial;
  setOceanFlowVisible: (visible: boolean) => void;
  update: (timeSec: number, sunDir: THREE.Vector3, cinematicMix: number) => void;
  dispose: () => void;
};

/**
 * Builds an ethereal, cinematic cloud-and-mist atmosphere around react-globe.gl
 * (zero heavy rings or mechanical hoops):
 * 1. Dual-tier volumetric satellite + procedural FBM flowing clouds
 * 2. FrontSide stratospheric horizon vapor veil
 * 3. Dual BackSide domain-warped FBM billowing cloud-mist outer atmosphere
 * 4. 260 true-3D parallax drifting FBM cloud-mist puffs swirling lazily around the Earth
 * 5. Soft polar aurora mist curtains + quiet Milky Way nebula & circular bokeh starfield
 */
export function createGlobeCelestialRig(
  globeRadius: number,
  cloudTexture: THREE.Texture | null,
): GlobeCelestialRig {
  const group = new THREE.Group();
  group.name = "tianshu-cloud-mist-rig";

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const initialSun = new THREE.Vector3(0.76, 0.24, 0.6).normalize();

  /* ---------- 0. Global Circulating Ocean Currents (NASA Perpetual Ocean Style!) ---------- */
  const oceanCurrents = createOceanCurrentsLayer(globeRadius);
  group.add(oceanCurrents.group);

  /* ---------- 1. Dual-Tier Volumetric Parallax Earth Clouds (above ocean currents) ---------- */
  let primaryClouds: THREE.Mesh | null = null;
  let secondaryClouds: THREE.Mesh | null = null;
  const cloudMats: THREE.ShaderMaterial[] = [];

  if (cloudTexture) {
    cloudTexture.colorSpace = THREE.SRGBColorSpace;
    cloudTexture.wrapS = THREE.RepeatWrapping;
    cloudTexture.wrapT = THREE.ClampToEdgeWrapping;

    // Lower deck: crisp satellite cloud patterns modulated by organic FBM flow
    const cloudGeom1 = new THREE.SphereGeometry(globeRadius * 1.01, 64, 48);
    const cloudMat1 = new THREE.ShaderMaterial({
      vertexShader: CLOUD_VERTEX,
      fragmentShader: CLOUD_FRAGMENT,
      uniforms: {
        uCloudMap: { value: cloudTexture },
        uSunDir: { value: initialSun.clone() },
        uCinematicMix: { value: 1.0 },
        uOpacity: { value: 0.64 },
        uTime: { value: 0 },
        uMistBlend: { value: 0.18 },
      },
      transparent: true,
      depthWrite: false,
    });
    primaryClouds = new THREE.Mesh(cloudGeom1, cloudMat1);
    primaryClouds.renderOrder = 4;
    group.add(primaryClouds);
    geometries.push(cloudGeom1);
    materials.push(cloudMat1);
    cloudMats.push(cloudMat1);

    // Upper deck: softer counter-drifting feathery cirrus & misty vapor layer
    const cloudGeom2 = new THREE.SphereGeometry(globeRadius * 1.019, 56, 40);
    const cloudMat2 = new THREE.ShaderMaterial({
      vertexShader: CLOUD_VERTEX,
      fragmentShader: CLOUD_FRAGMENT,
      uniforms: {
        uCloudMap: { value: cloudTexture },
        uSunDir: { value: initialSun.clone() },
        uCinematicMix: { value: 1.0 },
        uOpacity: { value: 0.38 },
        uTime: { value: 0 },
        uMistBlend: { value: 0.66 },
      },
      transparent: true,
      depthWrite: false,
    });
    secondaryClouds = new THREE.Mesh(cloudGeom2, cloudMat2);
    secondaryClouds.rotation.y = Math.PI * 0.54;
    secondaryClouds.rotation.x = 0.08;
    secondaryClouds.renderOrder = 5;
    group.add(secondaryClouds);
    geometries.push(cloudGeom2);
    materials.push(cloudMat2);
    cloudMats.push(cloudMat2);
  }

  /* ---------- 2. FrontSide Stratospheric Horizon Vapor Veil (Feathered, No Hard Rim) ---------- */
  const vaporGeom = new THREE.SphereGeometry(globeRadius * 1.028, 64, 48);
  const vaporMat = new THREE.ShaderMaterial({
    vertexShader: VAPOR_VEIL_VERTEX,
    fragmentShader: VAPOR_VEIL_FRAGMENT,
    uniforms: {
      uSunDir: { value: initialSun.clone() },
      uCinematicMix: { value: 1.0 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const vaporMesh = new THREE.Mesh(vaporGeom, vaporMat);
  vaporMesh.renderOrder = 6;
  group.add(vaporMesh);
  geometries.push(vaporGeom);
  materials.push(vaporMat);

  /* ---------- 3. Subtle Cloud-Like BackSide Outer Atmosphere ---------- */
  // Tight horizon vapor shell reminiscent of real orbital photography
  const innerMistGeom = new THREE.SphereGeometry(globeRadius * 1.115, 72, 54);
  const innerMistMat = new THREE.ShaderMaterial({
    vertexShader: OUTER_MIST_VERTEX,
    fragmentShader: OUTER_MIST_FRAGMENT,
    uniforms: {
      uSunDir: { value: initialSun.clone() },
      uCinematicMix: { value: 1.0 },
      uTime: { value: 0 },
      uLimbScale: { value: 0.44 },
      uNoiseFreq: { value: 3.4 },
      uFlowSpeed: { value: 0.018 },
      uStrength: { value: 0.48 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.NormalBlending,
  });
  const innerMistMesh = new THREE.Mesh(innerMistGeom, innerMistMat);
  innerMistMesh.renderOrder = 2;
  group.add(innerMistMesh);
  geometries.push(innerMistGeom);
  materials.push(innerMistMat);

  // Ultra-faint dissolving exosphere wisp
  const outerMistGeom = new THREE.SphereGeometry(globeRadius * 1.21, 64, 48);
  const outerMistMat = new THREE.ShaderMaterial({
    vertexShader: OUTER_MIST_VERTEX,
    fragmentShader: OUTER_MIST_FRAGMENT,
    uniforms: {
      uSunDir: { value: initialSun.clone() },
      uCinematicMix: { value: 1.0 },
      uTime: { value: 0 },
      uLimbScale: { value: 0.56 },
      uNoiseFreq: { value: 2.5 },
      uFlowSpeed: { value: -0.012 },
      uStrength: { value: 0.22 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.NormalBlending,
  });
  const outerMistMesh = new THREE.Mesh(outerMistGeom, outerMistMat);
  outerMistMesh.renderOrder = 1;
  group.add(outerMistMesh);
  geometries.push(outerMistGeom);
  materials.push(outerMistMat);

  /* ---------- 4. Subtle Horizon Cloud Wisps (96 Seamless Puffs Hugging Upper Atmosphere) ---------- */
  const puffCount = 96;
  const puffPos = new Float32Array(puffCount * 3); // placeholder; driven by orbital attributes in vertex shader
  const puffSizes = new Float32Array(puffCount);
  const puffSeeds = new Float32Array(puffCount);
  const puffRadii = new Float32Array(puffCount);
  const puffSpeeds = new Float32Array(puffCount);
  const puffAngles = new Float32Array(puffCount);
  const puffTilts = new Float32Array(puffCount);
  const puffAlphas = new Float32Array(puffCount);

  for (let i = 0; i < puffCount; i += 1) {
    // Keep puffs tucked smoothly near Earth's own cloud deck so no isolated blobs float in empty space
    const r = globeRadius * (1.032 + Math.random() * 0.088);

    puffRadii[i] = r;
    puffAngles[i] = Math.random() * Math.PI * 2;
    puffSpeeds[i] = (0.008 + Math.random() * 0.014) * (i % 2 === 0 ? 1 : -0.7);
    puffTilts[i] = Math.asin(Math.random() * 2 - 1) * 0.9;
    puffSizes[i] = 38 + Math.random() * 34;
    puffSeeds[i] = Math.random();
    puffAlphas[i] = 0.055 + Math.random() * 0.055;
  }

  const puffGeom = new THREE.BufferGeometry();
  puffGeom.setAttribute("position", new THREE.BufferAttribute(puffPos, 3));
  puffGeom.setAttribute("aSize", new THREE.BufferAttribute(puffSizes, 1));
  puffGeom.setAttribute("aSeed", new THREE.BufferAttribute(puffSeeds, 1));
  puffGeom.setAttribute("aOrbitRadius", new THREE.BufferAttribute(puffRadii, 1));
  puffGeom.setAttribute("aOrbitSpeed", new THREE.BufferAttribute(puffSpeeds, 1));
  puffGeom.setAttribute("aOrbitAngle", new THREE.BufferAttribute(puffAngles, 1));
  puffGeom.setAttribute("aTilt", new THREE.BufferAttribute(puffTilts, 1));
  puffGeom.setAttribute("aAlpha", new THREE.BufferAttribute(puffAlphas, 1));
  // Ensure frustum culling never drops the dynamically positioned cloud ring
  puffGeom.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), globeRadius * 2.6);

  const puffMat = new THREE.ShaderMaterial({
    vertexShader: MIST_PUFF_VERTEX,
    fragmentShader: MIST_PUFF_FRAGMENT,
    uniforms: {
      uSunDir: { value: initialSun.clone() },
      uCinematicMix: { value: 1.0 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
  });
  const mistPuffs = new THREE.Points(puffGeom, puffMat);
  mistPuffs.frustumCulled = false;
  mistPuffs.renderOrder = 7;
  group.add(mistPuffs);
  geometries.push(puffGeom);
  materials.push(puffMat);

  /* ---------- 5. Soft Polar Aurora Mist Curtains ---------- */
  const auroraMats: THREE.ShaderMaterial[] = [];
  const auroraLatRad = THREE.MathUtils.degToRad(71);
  const auroraRingR = Math.cos(auroraLatRad) * globeRadius * 1.018;
  const auroraY = Math.sin(auroraLatRad) * globeRadius * 1.018;

  for (const hemi of [1, -1]) {
    const topR = auroraRingR * (hemi > 0 ? 0.92 : 1.08);
    const botR = auroraRingR * (hemi > 0 ? 1.08 : 0.92);
    const aurGeom = new THREE.CylinderGeometry(topR, botR, globeRadius * 0.068, 72, 1, true);
    const aurMat = new THREE.ShaderMaterial({
      vertexShader: AURORA_VERTEX,
      fragmentShader: AURORA_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: initialSun.clone() },
        uCinematicMix: { value: 1.0 },
        uPhaseOffset: { value: hemi > 0 ? 0.0 : 2.7 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const aurMesh = new THREE.Mesh(aurGeom, aurMat);
    aurMesh.position.y = hemi * auroraY;
    aurMesh.rotation.z = hemi * THREE.MathUtils.degToRad(8.5);
    aurMesh.renderOrder = 6;
    group.add(aurMesh);
    geometries.push(aurGeom);
    materials.push(aurMat);
    auroraMats.push(aurMat);
  }

  /* ---------- 6. Deep-Space Milky Way Nebula Dome & Quiet Bokeh Starfield ---------- */
  const cosmosGeom = new THREE.SphereGeometry(globeRadius * 8.6, 40, 28);
  const cosmosMat = new THREE.ShaderMaterial({
    vertexShader: COSMOS_VERTEX,
    fragmentShader: COSMOS_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const cosmosDome = new THREE.Mesh(cosmosGeom, cosmosMat);
  cosmosDome.renderOrder = 0;
  group.add(cosmosDome);
  geometries.push(cosmosGeom);
  materials.push(cosmosMat);

  const starCount = 2400;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);

  const cGold = new THREE.Color("#f4dba6");
  const cBlue = new THREE.Color("#9edcff");
  const cPearl = new THREE.Color("#edf4ff");

  for (let i = 0; i < starCount; i += 1) {
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const r = globeRadius * (4.0 + Math.random() * 4.1);
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const pick = Math.random();
    const tint = pick < 0.22 ? cGold : pick < 0.52 ? cBlue : cPearl;
    const mag = Math.pow(Math.random(), 2.8);
    const brightness = 0.30 + mag * 0.65;
    starCol[i * 3] = tint.r * brightness;
    starCol[i * 3 + 1] = tint.g * brightness;
    starCol[i * 3 + 2] = tint.b * brightness;

    starSizes[i] = 0.85 + mag * 2.1;
    starPhases[i] = Math.random();
  }

  const starGeom = new THREE.BufferGeometry();
  starGeom.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starGeom.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
  starGeom.setAttribute("aSize", new THREE.BufferAttribute(starSizes, 1));
  starGeom.setAttribute("aPhase", new THREE.BufferAttribute(starPhases, 1));

  const starMat = new THREE.ShaderMaterial({
    vertexShader: STARFIELD_VERTEX,
    fragmentShader: STARFIELD_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const starPoints = new THREE.Points(starGeom, starMat);
  starPoints.renderOrder = 0;
  group.add(starPoints);
  geometries.push(starGeom);
  materials.push(starMat);

  /* ---------- Frame Update & Clean Disposal ---------- */
  const update = (timeSec: number, sunDir: THREE.Vector3, cinematicMix: number) => {
    oceanCurrents.update(timeSec, sunDir, cinematicMix);

    if (primaryClouds) {
      primaryClouds.rotation.y = timeSec * 0.011;
    }
    if (secondaryClouds) {
      secondaryClouds.rotation.y = Math.PI * 0.54 - timeSec * 0.007;
    }
    for (const cm of cloudMats) {
      cm.uniforms.uSunDir.value.copy(sunDir);
      cm.uniforms.uCinematicMix.value = cinematicMix;
      cm.uniforms.uTime.value = timeSec;
    }

    vaporMat.uniforms.uSunDir.value.copy(sunDir);
    vaporMat.uniforms.uCinematicMix.value = cinematicMix;
    vaporMat.uniforms.uTime.value = timeSec;

    innerMistMat.uniforms.uSunDir.value.copy(sunDir);
    innerMistMat.uniforms.uCinematicMix.value = cinematicMix;
    innerMistMat.uniforms.uTime.value = timeSec;

    outerMistMat.uniforms.uSunDir.value.copy(sunDir);
    outerMistMat.uniforms.uCinematicMix.value = cinematicMix;
    outerMistMat.uniforms.uTime.value = timeSec;

    puffMat.uniforms.uSunDir.value.copy(sunDir);
    puffMat.uniforms.uCinematicMix.value = cinematicMix;
    puffMat.uniforms.uTime.value = timeSec;

    for (const am of auroraMats) {
      am.uniforms.uTime.value = timeSec;
      am.uniforms.uSunDir.value.copy(sunDir);
      am.uniforms.uCinematicMix.value = cinematicMix;
    }

    starMat.uniforms.uTime.value = timeSec;
    starPoints.rotation.y = timeSec * 0.003;
    cosmosDome.rotation.y = timeSec * 0.0018;
  };

  const dispose = () => {
    oceanCurrents.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    group.clear();
  };

  return {
    group,
    atmosphereMat: innerMistMat,
    setOceanFlowVisible: (visible: boolean) => {
      oceanCurrents.group.visible = visible;
    },
    update,
    dispose,
  };
}
