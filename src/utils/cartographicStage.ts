import * as THREE from "three";

export type CartographicStageHandle = {
  group: THREE.Group;
  update: (timeSec: number) => void;
  setModeTint: (mode: "standard" | "terrain" | "particle" | "photo") => void;
  dispose: () => void;
};

const STAGE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vPos;
  void main() {
    vUv = uv;
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STAGE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform float uIntensity;
  varying vec2 vUv;
  varying vec2 vPos;

  void main() {
    vec2 p = vPos;
    float r = length(p);
    float angle = atan(p.y, p.x);

    // Smooth radial vignette falloff
    float vignette = 1.0 - smoothstep(1.2, 6.4, r);
    if (vignette <= 0.001) discard;

    // Fine cartesian micro-grid (anti-aliased via fwidth)
    vec2 gridCoord = p * 1.4;
    vec2 gridDist = abs(fract(gridCoord - 0.5) - 0.5) / max(fwidth(gridCoord), 0.0005);
    float fineGrid = 1.0 - min(min(gridDist.x, gridDist.y), 1.0);

    // Major astrolabe concentric rings
    float ringFreq = r * 1.15;
    float ringDist = abs(fract(ringFreq - 0.5) - 0.5) / max(fwidth(ringFreq), 0.001);
    float concentricRings = (1.0 - min(ringDist, 1.0)) * smoothstep(0.6, 1.1, r);

    // Outer calibrated compass degree ticks around r ~ 3.45 and r ~ 4.3
    float tickRing1 = exp(-pow((r - 3.35) * 16.0, 2.0));
    float tickRing2 = exp(-pow((r - 4.25) * 12.0, 2.0));
    float degTicks = smoothstep(0.86, 0.98, cos(angle * 72.0)) * tickRing1
                   + smoothstep(0.92, 0.99, cos(angle * 36.0)) * tickRing2;

    // 12 radial meridian lines
    float sector = abs(sin(angle * 6.0));
    float radialLine = (1.0 - smoothstep(0.0, 0.006 / max(r * 0.25, 0.2), sector)) * smoothstep(0.8, 1.8, r);

    // Expanding celestial pulse wave
    float pulseRadius = mod(uTime * 0.58, 5.8);
    float pulseBand = exp(-pow((r - pulseRadius) * 2.8, 2.0)) * (1.0 - smoothstep(3.8, 5.8, pulseRadius));

    // Soft glowing center pedestal under diorama
    float centerGlow = exp(-r * r * 0.16) * 0.13;

    // Rotating faint sweep arm
    float sweepAngle = mod(angle + uTime * 0.18, 6.2831853);
    float sweep = smoothstep(0.85, 0.0, sweepAngle) * exp(-abs(r - 2.6) * 0.5) * 0.09;

    vec3 col = vec3(0.0);
    col += uSecondaryColor * fineGrid * 0.055;
    col += uPrimaryColor * concentricRings * 0.14;
    col += uPrimaryColor * degTicks * 0.24;
    col += uSecondaryColor * radialLine * 0.08;
    col += uPrimaryColor * pulseBand * 0.18;
    col += mix(uSecondaryColor, uPrimaryColor, 0.55) * (centerGlow + sweep);
    col *= 0.65;

    float alpha = (
      fineGrid * 0.07 +
      concentricRings * 0.18 +
      degTicks * 0.30 +
      radialLine * 0.09 +
      pulseBand * 0.22 +
      centerGlow +
      sweep
    ) * vignette * uIntensity;

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
  }
`;

const DUST_VERTEX = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  varying float vAlpha;
  varying float vHue;

  void main() {
    vec3 pos = position;
    pos.x += sin(uTime * 0.22 + aPhase) * 0.14;
    pos.y += cos(uTime * 0.18 + aPhase * 1.3) * 0.12;
    pos.z += sin(uTime * 0.31 + aPhase * 0.7) * 0.08;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp(aScale * (76.0 / max(-mvPos.z, 1.0)), 1.0, 5.2);
    vAlpha = 0.13 + 0.15 * sin(uTime * 1.1 + aPhase * 2.1);
    vHue = fract(aPhase * 0.37);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const DUST_FRAGMENT = /* glsl */ `
  uniform vec3 uGold;
  uniform vec3 uCyan;
  varying float vAlpha;
  varying float vHue;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.05, d);
    core = pow(core, 1.9);
    vec3 col = mix(uGold, uCyan, smoothstep(0.35, 0.75, vHue)) * 0.58;
    gl_FragColor = vec4(col, core * vAlpha);
  }
`;

/**
 * Procedural GPU-rendered Celestial Observatory Cartographic Stage:
 * - Anti-aliased polar graticule, degree ticks, expanding radar pulse, pedestal bloom
 * - Subtle 3D drifting starlight dust particles
 */
export function createCartographicStage(options?: {
  radius?: number;
  center?: [number, number, number];
  dustCount?: number;
}): CartographicStageHandle {
  const radius = options?.radius ?? 7.2;
  const center = options?.center ?? [-0.45, -0.05, -0.18];
  const dustCount = options?.dustCount ?? 220;

  const group = new THREE.Group();
  group.name = "cartographic-stage";
  group.renderOrder = 3;

  const stageUniforms = {
    uTime: { value: 0 },
    uPrimaryColor: { value: new THREE.Color("#e8c682") },
    uSecondaryColor: { value: new THREE.Color("#5ecae0") },
    uIntensity: { value: 0.44 },
  };

  const stageGeom = new THREE.PlaneGeometry(radius * 2, radius * 2, 1, 1);
  const stageMat = new THREE.ShaderMaterial({
    vertexShader: STAGE_VERTEX,
    fragmentShader: STAGE_FRAGMENT,
    uniforms: stageUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const stageMesh = new THREE.Mesh(stageGeom, stageMat);
  stageMesh.position.set(center[0], center[1], center[2]);
  stageMesh.renderOrder = 4;
  group.add(stageMesh);

  // Subtle floating 3D starlight dust
  const positions = new Float32Array(dustCount * 3);
  const scales = new Float32Array(dustCount);
  const phases = new Float32Array(dustCount);

  for (let i = 0; i < dustCount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 0.6 + Math.pow(Math.random(), 0.65) * (radius * 0.88);
    positions[i * 3] = center[0] + Math.cos(angle) * dist;
    positions[i * 3 + 1] = center[1] + Math.sin(angle) * dist * 0.78;
    positions[i * 3 + 2] = center[2] - 0.5 + Math.random() * 2.2;
    scales[i] = 0.25 + Math.random() * 0.55;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const dustGeom = new THREE.BufferGeometry();
  dustGeom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  dustGeom.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
  dustGeom.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

  const dustUniforms = {
    uTime: { value: 0 },
    uGold: { value: new THREE.Color("#f5dca8") },
    uCyan: { value: new THREE.Color("#79d8ee") },
  };

  const dustMat = new THREE.ShaderMaterial({
    vertexShader: DUST_VERTEX,
    fragmentShader: DUST_FRAGMENT,
    uniforms: dustUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const dustPoints = new THREE.Points(dustGeom, dustMat);
  dustPoints.renderOrder = 6;
  group.add(dustPoints);

  const MODE_TINTS: Record<
    "standard" | "terrain" | "particle" | "photo",
    { primary: string; secondary: string; intensity: number }
  > = {
    standard: { primary: "#e8c682", secondary: "#5ecae0", intensity: 0.44 },
    terrain: { primary: "#d9b978", secondary: "#48a898", intensity: 0.36 },
    particle: { primary: "#f2c879", secondary: "#63c5e8", intensity: 0.38 },
    photo: { primary: "#f6cf84", secondary: "#f09986", intensity: 0.52 },
  };

  const update = (timeSec: number) => {
    stageUniforms.uTime.value = timeSec;
    dustUniforms.uTime.value = timeSec;
  };

  const setModeTint = (mode: "standard" | "terrain" | "particle" | "photo") => {
    const tint = MODE_TINTS[mode];
    stageUniforms.uPrimaryColor.value.set(tint.primary);
    stageUniforms.uSecondaryColor.value.set(tint.secondary);
    stageUniforms.uIntensity.value = tint.intensity;
  };

  const dispose = () => {
    stageGeom.dispose();
    stageMat.dispose();
    dustGeom.dispose();
    dustMat.dispose();
    group.clear();
  };

  return { group, update, setModeTint, dispose };
}
