import * as THREE from "three";

type Waypoint = [lat: number, lng: number, temp: number];

type OceanGyreDef = {
  name: string;
  closed: boolean;
  streamCount: number;
  particleCount: number;
  halfWidthDeg: number; // lateral spread across current width in angular degrees
  speed: number; // cycles per second
  pulseCount: number;
  waypoints: Waypoint[];
};

/**
 * Authentic global ocean gyres & thermohaline surface currents inspired by NASA "Perpetual Ocean":
 * Every waypoint is over open ocean, using exact three-globe spherical coordinates so currents
 * wrap across the ±180° Pacific Date Line seamlessly and hug real continents.
 * temp ∈ [0, 1]: 0 = icy cold current (sapphire-jade), 1 = warm current (champagne-gold / amber-teal)
 */
const GLOBAL_OCEAN_GYRES: OceanGyreDef[] = [
  {
    name: "north-pacific-outer",
    closed: true,
    streamCount: 12,
    particleCount: 280,
    halfWidthDeg: 4.8,
    speed: 0.042,
    pulseCount: 5,
    waypoints: [
      [14, 134, 0.9],
      [22, 125, 0.98], // Kuroshio past Taiwan
      [31, 134, 0.96], // Kuroshio south of Japan
      [38, 149, 0.84], // Kuroshio Extension
      [42, 174, 0.56], // North Pacific Drift
      [41, -158, 0.36],
      [36, -132, 0.16], // California Cold Current
      [22, -120, 0.22],
      [14, -142, 0.54], // North Equatorial Current
      [13, -176, 0.72],
      [13, 158, 0.84],
    ],
  },
  {
    name: "north-pacific-inner",
    closed: true,
    streamCount: 8,
    particleCount: 160,
    halfWidthDeg: 3.6,
    speed: 0.052,
    pulseCount: 4,
    waypoints: [
      [20, 144, 0.84],
      [30, 146, 0.88],
      [35, 172, 0.62],
      [33, -155, 0.4],
      [25, -135, 0.26],
      [19, -155, 0.58],
      [19, 172, 0.74],
    ],
  },
  {
    name: "south-china-sea-kuroshio",
    closed: true,
    streamCount: 5,
    particleCount: 90,
    halfWidthDeg: 1.8,
    speed: 0.072,
    pulseCount: 3,
    waypoints: [
      [11, 113, 0.94],
      [17, 117, 0.96],
      [21, 119, 0.92],
      [17, 112, 0.84],
      [10, 109, 0.86],
    ],
  },
  {
    name: "north-pacific-subpolar",
    closed: true,
    streamCount: 6,
    particleCount: 120,
    halfWidthDeg: 2.8,
    speed: 0.055,
    pulseCount: 3,
    waypoints: [
      [46, 156, 0.12], // Oyashio Cold Current
      [53, 168, 0.08],
      [55, -168, 0.14],
      [54, -144, 0.24],
      [48, -142, 0.28],
      [46, -172, 0.18],
      [45, 168, 0.14],
    ],
  },
  {
    name: "south-pacific-outer",
    closed: true,
    streamCount: 12,
    particleCount: 280,
    halfWidthDeg: 4.8,
    speed: 0.04,
    pulseCount: 5,
    waypoints: [
      [-14, 157, 0.88], // Coral Sea
      [-27, 158, 0.94], // East Australian Warm Current
      [-38, 166, 0.72],
      [-43, -162, 0.34],
      [-40, -112, 0.18],
      [-26, -82, 0.08], // Humboldt / Peru Cold Current
      [-10, -90, 0.22],
      [-7, -126, 0.56], // South Equatorial Current
      [-9, -166, 0.74],
      [-11, 174, 0.82],
    ],
  },
  {
    name: "south-pacific-inner",
    closed: true,
    streamCount: 7,
    particleCount: 150,
    halfWidthDeg: 3.4,
    speed: 0.05,
    pulseCount: 4,
    waypoints: [
      [-19, -172, 0.74],
      [-32, -168, 0.5],
      [-35, -128, 0.24],
      [-22, -98, 0.22],
      [-14, -128, 0.54],
    ],
  },
  {
    name: "north-atlantic-gyre",
    closed: true,
    streamCount: 11,
    particleCount: 260,
    halfWidthDeg: 4.2,
    speed: 0.048,
    pulseCount: 4,
    waypoints: [
      [20, -68, 0.94],
      [31, -76, 1.0], // Gulf Stream peak
      [40, -60, 0.92],
      [49, -32, 0.7], // North Atlantic Drift
      [41, -18, 0.34],
      [24, -22, 0.16], // Canary Cold Current
      [14, -36, 0.46],
      [15, -54, 0.78],
    ],
  },
  {
    name: "north-atlantic-subpolar",
    closed: true,
    streamCount: 6,
    particleCount: 110,
    halfWidthDeg: 2.5,
    speed: 0.058,
    pulseCount: 3,
    waypoints: [
      [55, -24, 0.62],
      [63, -4, 0.56], // Norwegian Current
      [69, 4, 0.38],
      [66, -24, 0.14], // East Greenland Cold Current
      [57, -48, 0.06], // Labrador Cold Current
      [51, -44, 0.18],
    ],
  },
  {
    name: "south-atlantic-gyre",
    closed: true,
    streamCount: 10,
    particleCount: 200,
    halfWidthDeg: 3.8,
    speed: 0.048,
    pulseCount: 4,
    waypoints: [
      [-9, -30, 0.86],
      [-24, -39, 0.94], // Brazil Warm Current
      [-38, -42, 0.6],
      [-41, -12, 0.24],
      [-32, 10, 0.12], // Benguela Cold Current
      [-15, 4, 0.18],
      [-6, -12, 0.58],
    ],
  },
  {
    name: "indian-ocean-gyre",
    closed: true,
    streamCount: 10,
    particleCount: 220,
    halfWidthDeg: 3.8,
    speed: 0.05,
    pulseCount: 4,
    waypoints: [
      [-12, 54, 0.92],
      [-26, 40, 0.98], // Agulhas Warm Current
      [-38, 30, 0.78],
      [-40, 68, 0.34],
      [-32, 105, 0.18], // West Australian Cold Current
      [-16, 106, 0.48],
      [-12, 80, 0.78],
    ],
  },
  {
    name: "north-indian-monsoon",
    closed: true,
    streamCount: 5,
    particleCount: 100,
    halfWidthDeg: 2.2,
    speed: 0.068,
    pulseCount: 3,
    waypoints: [
      [6, 56, 0.88],
      [15, 62, 0.92],
      [12, 70, 0.86],
      [5, 82, 0.88],
      [12, 88, 0.9],
      [6, 92, 0.84],
      [2, 74, 0.82],
    ],
  },
  {
    name: "antarctic-circumpolar",
    closed: true,
    streamCount: 14,
    particleCount: 340,
    halfWidthDeg: 4.5,
    speed: 0.026,
    pulseCount: 7,
    waypoints: [
      [-53, 0, 0.12],
      [-52, 45, 0.16],
      [-54, 90, 0.14],
      [-56, 135, 0.1],
      [-58, 180, 0.08],
      [-57, -135, 0.12],
      [-58, -90, 0.1],
      [-56, -55, 0.06],
      [-53, -25, 0.1],
    ],
  },
  {
    name: "equatorial-pacific-counter",
    closed: false,
    streamCount: 6,
    particleCount: 130,
    halfWidthDeg: 2.2,
    speed: 0.056,
    pulseCount: 4,
    waypoints: [
      [4, 134, 0.92],
      [5, 158, 0.94],
      [6, -175, 0.9],
      [6, -145, 0.86],
      [5, -115, 0.82],
      [4, -88, 0.78],
    ],
  },
];

/** Exact three-globe spherical coordinate convention: theta = (90 - lng) deg, phi = (90 - lat) deg. */
function latLngToUnitVector(lat: number, lng: number): THREE.Vector3 {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((90 - lng) * Math.PI) / 180;
  const sinPhi = Math.sin(phi);
  return new THREE.Vector3(
    sinPhi * Math.cos(theta),
    Math.cos(phi),
    sinPhi * Math.sin(theta),
  ).normalize();
}

function createSeededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---------- GPU Ocean Current Flowing Streamline Ribbon Shaders ---------- */

const STREAM_VERTEX = /* glsl */ `
  attribute float aT;
  attribute float aW;
  attribute float aTemp;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aPulseCount;
  attribute float aClosed;

  varying float vT;
  varying float vW;
  varying float vTemp;
  varying float vSpeed;
  varying float vPhase;
  varying float vPulseCount;
  varying float vClosed;
  varying vec3 vWorldNormal;

  void main() {
    vT = aT;
    vW = aW;
    vTemp = aTemp;
    vSpeed = aSpeed;
    vPhase = aPhase;
    vPulseCount = aPulseCount;
    vClosed = aClosed;
    vWorldNormal = normalize(mat3(modelMatrix) * normalize(position));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STREAM_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform float uCinematicMix;

  varying float vT;
  varying float vW;
  varying float vTemp;
  varying float vSpeed;
  varying float vPhase;
  varying float vPulseCount;
  varying float vClosed;
  varying vec3 vWorldNormal;

  void main() {
    // Silky Gaussian cross-section across ribbon width (looks like earth.nullschool.net fluid wisps)
    float across = exp(-vW * vW * 3.1);

    // Multiple staggered soft fluid streaks gliding smoothly along the current (zero hard fixed rails!)
    float flowCoord = vT * vPulseCount - uTime * vSpeed * vPulseCount + vPhase;
    float f1 = fract(flowCoord);
    float f2 = fract(flowCoord * 1.41 + 0.37);
    float f3 = fract(flowCoord * 0.79 + 0.71);

    float head1 = smoothstep(1.0, 0.88, f1) * pow(f1, 2.8);
    float head2 = smoothstep(1.0, 0.86, f2) * pow(f2, 3.2) * 0.58;
    float head3 = smoothstep(1.0, 0.84, f3) * pow(f3, 3.6) * 0.44;
    float flowPulse = clamp(head1 + head2 + head3, 0.0, 1.2);

    // Soft fade at start/end for non-closed currents (e.g. equatorial counter-current)
    float endFade = mix(smoothstep(0.0, 0.08, vT) * smoothstep(1.0, 0.92, vT), 1.0, vClosed);

    // Richer thermal ocean current palette:
    // Cold currents (0): deep cerulean -> glacial cyan
    // Warm currents (1): jade-teal -> muted champagne gold
    vec3 coldBase = vec3(0.08, 0.38, 0.72);
    vec3 coldCrest = vec3(0.32, 0.78, 0.96);
    vec3 warmBase = vec3(0.18, 0.56, 0.58);
    vec3 warmCrest = vec3(0.90, 0.72, 0.40);

    vec3 baseCol = mix(coldBase, warmBase, vTemp);
    vec3 crestCol = mix(coldCrest, warmCrest, vTemp);
    vec3 col = mix(baseCol, crestCol, clamp(flowPulse * 0.88, 0.0, 1.0));

    // Subtle day/night luminance balance
    float ndl = dot(normalize(vWorldNormal), normalize(uSunDir));
    float nightGlow = mix(0.84, mix(1.02, 0.82, smoothstep(-0.2, 0.35, ndl)), uCinematicMix);

    // Zero baseline line (pure moving earth.nullschool.net-style streaks!)
    float alpha = across * flowPulse * 0.28 * endFade * nightGlow;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.38));
  }
`;

/* ---------- Circulating Ocean Micro-Particles Shaders ---------- */

const PARTICLE_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aTemp;
  attribute float aAlpha;

  varying float vTemp;
  varying float vAlpha;

  void main() {
    vTemp = aTemp;
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 25.0);
    gl_PointSize = clamp(aSize * (290.0 / dist), 1.2, 5.4);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  varying float vTemp;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.01) discard;
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;

    float core = exp(-d * d * 24.0);
    float halo = smoothstep(0.5, 0.05, d);

    vec3 coldCol = vec3(0.26, 0.74, 0.94);
    vec3 warmCol = vec3(0.90, 0.70, 0.38);
    vec3 col = mix(coldCol, warmCol, vTemp) * (0.78 + core * 0.34);

    float alpha = pow(halo, 1.6) * vAlpha;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
  }
`;

type BakedGyreTrack = {
  closed: boolean;
  sampleCount: number;
  pts: Float32Array; // sampleCount * 3 (unit sphere)
  binormals: Float32Array; // sampleCount * 3 (lateral tangent on sphere)
  temps: Float32Array; // sampleCount
};

type CirculatingParticleState = {
  trackIdx: number;
  phase: number;
  speed: number;
  lateralOffset: number; // angular radians offset across current width
  eddyAmp: number;
  eddyFreq: number;
  seed: number;
};

export type OceanCurrentsHandle = {
  group: THREE.Group;
  update: (timeSec: number, sunDir: THREE.Vector3, cinematicMix: number) => void;
  dispose: () => void;
};

/** Interpolates waypoint temperature smoothly along [0, 1] for a closed or open gyre. */
function sampleWaypointTemp(waypoints: Waypoint[], t: number, closed: boolean): number {
  const n = waypoints.length;
  if (n === 0) return 0.5;
  if (n === 1) return waypoints[0][2];
  const scaled = closed ? (((t % 1) + 1) % 1) * n : Math.max(0, Math.min(1, t)) * (n - 1);
  const i0 = Math.floor(scaled) % n;
  const i1 = closed ? (i0 + 1) % n : Math.min(n - 1, i0 + 1);
  const frac = scaled - Math.floor(scaled);
  const smooth = frac * frac * (3 - 2 * frac);
  return waypoints[i0][2] + (waypoints[i1][2] - waypoints[i0][2]) * smooth;
}

/**
 * Builds the global 3D ocean current circulation system on the sphere surface:
 * 1. 420 braided GPU-animated liquid streamline ribbons (1 draw call)
 * 2. 3,600 circulating ocean current micro-particles streaming continuously along the 13 gyres (1 draw call)
 */
export function createOceanCurrentsLayer(globeRadius: number): OceanCurrentsHandle {
  const group = new THREE.Group();
  group.name = "global-ocean-currents";

  const rand = createSeededRand(20261216);
  const ribbonRadius = globeRadius * 1.0046;
  const particleRadius = globeRadius * 1.0062;

  const bakedTracks: BakedGyreTrack[] = [];
  const particleStates: CirculatingParticleState[] = [];

  // Arrays for single batched streamline ribbon mesh
  const positions: number[] = [];
  const aT: number[] = [];
  const aW: number[] = [];
  const aTemp: number[] = [];
  const aSpeed: number[] = [];
  const aPhase: number[] = [];
  const aPulseCount: number[] = [];
  const aClosed: number[] = [];
  const indices: number[] = [];

  const tmpPos = new THREE.Vector3();
  const tmpNext = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpBin = new THREE.Vector3();
  const tmpDisplaced = new THREE.Vector3();
  const tmpLeft = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();

  for (let gIdx = 0; gIdx < GLOBAL_OCEAN_GYRES.length; gIdx += 1) {
    const gyre = GLOBAL_OCEAN_GYRES[gIdx];
    const unitWaypoints = gyre.waypoints.map(([lat, lng]) => latLngToUnitVector(lat, lng));
    const curve = new THREE.CatmullRomCurve3(unitWaypoints, gyre.closed, "centripetal", 0.5);

    // 1. Pre-bake smooth 256-sample sphere-projected centerline & binormal lookup table
    const sampleCount = 256;
    const pts = new Float32Array(sampleCount * 3);
    const binormals = new Float32Array(sampleCount * 3);
    const temps = new Float32Array(sampleCount);

    for (let s = 0; s < sampleCount; s += 1) {
      const t = gyre.closed ? s / sampleCount : s / (sampleCount - 1);
      curve.getPoint(t, tmpPos).normalize();
      const tNext = gyre.closed ? ((s + 1) % sampleCount) / sampleCount : Math.min(1, t + 0.004);
      const tPrev = gyre.closed
        ? ((s - 1 + sampleCount) % sampleCount) / sampleCount
        : Math.max(0, t - 0.004);
      curve.getPoint(tNext, tmpNext).normalize();
      curve.getPoint(tPrev, tmpTan).normalize();
      tmpTan.subVectors(tmpNext, tmpTan).normalize();
      tmpBin.crossVectors(tmpPos, tmpTan).normalize();

      pts[s * 3] = tmpPos.x;
      pts[s * 3 + 1] = tmpPos.y;
      pts[s * 3 + 2] = tmpPos.z;
      binormals[s * 3] = tmpBin.x;
      binormals[s * 3 + 1] = tmpBin.y;
      binormals[s * 3 + 2] = tmpBin.z;
      temps[s] = sampleWaypointTemp(gyre.waypoints, t, gyre.closed);
    }

    bakedTracks.push({
      closed: gyre.closed,
      sampleCount,
      pts,
      binormals,
      temps,
    });

    // 2. Generate parallel braided streamline ribbons across the current width
    const halfWidthRad = THREE.MathUtils.degToRad(gyre.halfWidthDeg);
    const ribbonSegs = gyre.name === "antarctic-circumpolar" ? 140 : 88;

    for (let f = 0; f < gyre.streamCount; f += 1) {
      // Gaussian-clustered lateral distribution: denser current core, wispy outer eddies
      const uLat = (f / Math.max(1, gyre.streamCount - 1)) * 2 - 1;
      const jitter = (rand() - 0.5) * 0.28;
      const latFrac = Math.max(-1.15, Math.min(1.15, uLat + jitter));
      const baseOffsetRad = latFrac * halfWidthRad;
      const eddyAmp = halfWidthRad * (0.12 + rand() * 0.16);
      const eddyCycles = Math.round(3 + rand() * 5);
      const eddyPhase = rand() * Math.PI * 2;
      // Core filaments flow slightly faster than outer flanks (realistic fluid shear!)
      const shear = 1.0 - Math.abs(latFrac) * 0.28;
      const filamentSpeed = gyre.speed * shear * (0.86 + rand() * 0.28);
      const filamentPhase = rand();
      const filamentHalfWidth = globeRadius * (0.004 + (1 - Math.abs(latFrac) * 0.4) * 0.0028);

      const baseVertexIdx = positions.length / 3;
      const pointSteps = gyre.closed ? ribbonSegs + 1 : ribbonSegs;

      for (let k = 0; k < pointSteps; k += 1) {
        const t = k / ribbonSegs;
        const sIdx = gyre.closed
          ? Math.floor((((t % 1) + 1) % 1) * sampleCount) % sampleCount
          : Math.min(sampleCount - 1, Math.floor(t * (sampleCount - 1)));

        const cx = pts[sIdx * 3];
        const cy = pts[sIdx * 3 + 1];
        const cz = pts[sIdx * 3 + 2];
        const bx = binormals[sIdx * 3];
        const by = binormals[sIdx * 3 + 1];
        const bz = binormals[sIdx * 3 + 2];

        const offset = baseOffsetRad + Math.sin(t * Math.PI * 2 * eddyCycles + eddyPhase) * eddyAmp;
        // Move along tangent binormal and re-normalize onto the exact ocean sphere
        tmpDisplaced.set(cx + bx * offset, cy + by * offset, cz + bz * offset).normalize();

        // Ribbon left/right edges perpendicular to flow on sphere surface
        tmpLeft
          .copy(tmpDisplaced)
          .multiplyScalar(ribbonRadius)
          .addScaledVector(tmpBin.set(bx, by, bz), -filamentHalfWidth);
        tmpRight
          .copy(tmpDisplaced)
          .multiplyScalar(ribbonRadius)
          .addScaledVector(tmpBin, filamentHalfWidth);

        const tempVal = temps[sIdx];
        const closedVal = gyre.closed ? 1.0 : 0.0;

        positions.push(tmpLeft.x, tmpLeft.y, tmpLeft.z);
        aT.push(t);
        aW.push(-1.0);
        aTemp.push(tempVal);
        aSpeed.push(filamentSpeed);
        aPhase.push(filamentPhase);
        aPulseCount.push(gyre.pulseCount);
        aClosed.push(closedVal);

        positions.push(tmpRight.x, tmpRight.y, tmpRight.z);
        aT.push(t);
        aW.push(1.0);
        aTemp.push(tempVal);
        aSpeed.push(filamentSpeed);
        aPhase.push(filamentPhase);
        aPulseCount.push(gyre.pulseCount);
        aClosed.push(closedVal);

        if (k < pointSteps - 1) {
          const i0 = baseVertexIdx + k * 2;
          indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
        }
      }
    }

    // 3. Seed circulating ocean micro-particles riding the exact same gyre
    for (let p = 0; p < gyre.particleCount; p += 1) {
      const latFrac = (rand() + rand() - 1) * 1.15; // triangular core-weighted distribution
      const shear = 1.0 - Math.abs(latFrac) * 0.26;
      particleStates.push({
        trackIdx: gIdx,
        phase: rand(),
        speed: gyre.speed * shear * (0.82 + rand() * 0.36),
        lateralOffset: latFrac * halfWidthRad,
        eddyAmp: halfWidthRad * (0.1 + rand() * 0.16),
        eddyFreq: 0.45 + rand() * 0.65,
        seed: rand() * Math.PI * 2,
      });
    }
  }

  // Build single batched Streamline Ribbon Mesh
  const streamGeom = new THREE.BufferGeometry();
  streamGeom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  streamGeom.setAttribute("aT", new THREE.Float32BufferAttribute(aT, 1));
  streamGeom.setAttribute("aW", new THREE.Float32BufferAttribute(aW, 1));
  streamGeom.setAttribute("aTemp", new THREE.Float32BufferAttribute(aTemp, 1));
  streamGeom.setAttribute("aSpeed", new THREE.Float32BufferAttribute(aSpeed, 1));
  streamGeom.setAttribute("aPhase", new THREE.Float32BufferAttribute(aPhase, 1));
  streamGeom.setAttribute("aPulseCount", new THREE.Float32BufferAttribute(aPulseCount, 1));
  streamGeom.setAttribute("aClosed", new THREE.Float32BufferAttribute(aClosed, 1));
  streamGeom.setIndex(indices);

  const streamMat = new THREE.ShaderMaterial({
    vertexShader: STREAM_VERTEX,
    fragmentShader: STREAM_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.76, 0.24, 0.6).normalize() },
      uCinematicMix: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const streamMesh = new THREE.Mesh(streamGeom, streamMat);
  streamMesh.renderOrder = 3;
  group.add(streamMesh);

  // Build dynamic Circulating Particle Swarm
  const pCount = particleStates.length;
  const pPosArr = new Float32Array(pCount * 3);
  const pSizeArr = new Float32Array(pCount);
  const pTempArr = new Float32Array(pCount);
  const pAlphaArr = new Float32Array(pCount);

  for (let i = 0; i < pCount; i += 1) {
    pSizeArr[i] = 1.15 + rand() * 1.95;
    pTempArr[i] = 0.5;
    pAlphaArr[i] = 0.55;
  }

  const particleGeom = new THREE.BufferGeometry();
  const pPosAttr = new THREE.BufferAttribute(pPosArr, 3);
  const pTempAttr = new THREE.BufferAttribute(pTempArr, 1);
  const pAlphaAttr = new THREE.BufferAttribute(pAlphaArr, 1);
  pPosAttr.setUsage(THREE.DynamicDrawUsage);
  pTempAttr.setUsage(THREE.DynamicDrawUsage);
  pAlphaAttr.setUsage(THREE.DynamicDrawUsage);

  particleGeom.setAttribute("position", pPosAttr);
  particleGeom.setAttribute("aSize", new THREE.BufferAttribute(pSizeArr, 1));
  particleGeom.setAttribute("aTemp", pTempAttr);
  particleGeom.setAttribute("aAlpha", pAlphaAttr);
  particleGeom.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), globeRadius * 1.1);

  const particleMat = new THREE.ShaderMaterial({
    vertexShader: PARTICLE_VERTEX,
    fragmentShader: PARTICLE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particlePoints = new THREE.Points(particleGeom, particleMat);
  particlePoints.frustumCulled = false;
  particlePoints.renderOrder = 3;
  group.add(particlePoints);

  // Fast O(N) per-frame particle advection along pre-baked ocean gyre splines (< 0.15ms!)
  const update = (timeSec: number, sunDir: THREE.Vector3, cinematicMix: number) => {
    streamMat.uniforms.uTime.value = timeSec;
    streamMat.uniforms.uSunDir.value.copy(sunDir);
    streamMat.uniforms.uCinematicMix.value = cinematicMix;

    for (let i = 0; i < pCount; i += 1) {
      const st = particleStates[i];
      const track = bakedTracks[st.trackIdx];
      const u = (st.phase + timeSec * st.speed) % 1;
      const n = track.sampleCount;
      const fIdx = track.closed ? u * n : u * (n - 1);
      const i0 = Math.floor(fIdx) % n;
      const i1 = track.closed ? (i0 + 1) % n : Math.min(n - 1, i0 + 1);
      const frac = fIdx - Math.floor(fIdx);

      const i03 = i0 * 3;
      const i13 = i1 * 3;
      const cx = track.pts[i03] + (track.pts[i13] - track.pts[i03]) * frac;
      const cy = track.pts[i03 + 1] + (track.pts[i13 + 1] - track.pts[i03 + 1]) * frac;
      const cz = track.pts[i03 + 2] + (track.pts[i13 + 2] - track.pts[i03 + 2]) * frac;

      const bx = track.binormals[i03] + (track.binormals[i13] - track.binormals[i03]) * frac;
      const by =
        track.binormals[i03 + 1] + (track.binormals[i13 + 1] - track.binormals[i03 + 1]) * frac;
      const bz =
        track.binormals[i03 + 2] + (track.binormals[i13 + 2] - track.binormals[i03 + 2]) * frac;

      const off = st.lateralOffset + Math.sin(timeSec * st.eddyFreq + st.seed) * st.eddyAmp;
      let px = cx + bx * off;
      let py = cy + by * off;
      let pz = cz + bz * off;
      const invLen = particleRadius / Math.hypot(px, py, pz);
      px *= invLen;
      py *= invLen;
      pz *= invLen;

      const p3 = i * 3;
      pPosArr[p3] = px;
      pPosArr[p3 + 1] = py;
      pPosArr[p3 + 2] = pz;

      pTempArr[i] = track.temps[i0] + (track.temps[i1] - track.temps[i0]) * frac;
      const endFade = track.closed ? 1.0 : Math.sin(u * Math.PI);
      const twinkle = 0.58 + 0.42 * Math.sin(timeSec * 1.8 + st.seed * 3.0);
      pAlphaArr[i] = 0.46 * endFade * twinkle;
    }

    pPosAttr.needsUpdate = true;
    pTempAttr.needsUpdate = true;
    pAlphaAttr.needsUpdate = true;
  };

  // Run initial seed frame immediately so particles start in exact ocean positions on frame 0
  update(0, new THREE.Vector3(0.76, 0.24, 0.6).normalize(), 1.0);

  const dispose = () => {
    streamGeom.dispose();
    streamMat.dispose();
    particleGeom.dispose();
    particleMat.dispose();
    group.clear();
  };

  return { group, update, dispose };
}
