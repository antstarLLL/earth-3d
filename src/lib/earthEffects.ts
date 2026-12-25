import * as THREE from "three";

const STAR_DOME_RADIUS = 92;
const STAR_PARTICLE_COUNT = 4200;

export type StarfieldHandle = {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
};

/** 星空背景球 + 随机星点粒子点缀 */
export function createStarfield(starTexture: THREE.Texture): StarfieldHandle {
  const group = new THREE.Group();

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(STAR_DOME_RADIUS, 48, 48),
    new THREE.MeshBasicMaterial({
      map: starTexture,
      side: THREE.BackSide,
      depthWrite: false,
      transparent: true,
      opacity: 0.88,
    }),
  );
  dome.raycast = () => {};
  group.add(dome);

  const positions = new Float32Array(STAR_PARTICLE_COUNT * 3);
  const colors = new Float32Array(STAR_PARTICLE_COUNT * 3);

  const colorWarm = new THREE.Color(0xfff4e0);
  const colorCool = new THREE.Color(0xc8e8ff);
  const colorBright = new THREE.Color(0xffffff);

  for (let i = 0; i < STAR_PARTICLE_COUNT; i++) {
    const r = 55 + Math.random() * 38;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);

    const tint = Math.random();
    const c =
      tint > 0.92
        ? colorBright
        : tint > 0.55
          ? colorWarm
          : colorCool;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;

  }

  const pointsGeom = new THREE.BufferGeometry();
  pointsGeom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  pointsGeom.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const pointsMat = new THREE.PointsMaterial({
    size: 0.55,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    map: createStarSpriteTexture(),
  });

  const accentStars = new THREE.Points(pointsGeom, pointsMat);
  accentStars.raycast = () => {};
  group.add(accentStars);

  const brightGeom = new THREE.BufferGeometry();
  const brightCount = 180;
  const bPos = new Float32Array(brightCount * 3);
  const bCol = new Float32Array(brightCount * 3);
  for (let i = 0; i < brightCount; i++) {
    const r = 48 + Math.random() * 42;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    bPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    bPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    bPos[i * 3 + 2] = r * Math.cos(phi);
    bCol[i * 3] = 1;
    bCol[i * 3 + 1] = 1;
    bCol[i * 3 + 2] = 1;
  }
  brightGeom.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
  brightGeom.setAttribute("color", new THREE.BufferAttribute(bCol, 3));
  const brightStars = new THREE.Points(
    brightGeom,
    new THREE.PointsMaterial({
      size: 1.2,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      map: createStarSpriteTexture(),
    }),
  );
  brightStars.raycast = () => {};
  group.add(brightStars);

  const update = (elapsed: number) => {
    group.rotation.y = elapsed * 0.012;
    group.rotation.x = Math.sin(elapsed * 0.08) * 0.02;

    const twinkle = 0.78 + 0.22 * Math.sin(elapsed * 1.6);
    pointsMat.opacity = twinkle;
    (brightStars.material as THREE.PointsMaterial).opacity =
      0.65 + 0.35 * Math.sin(elapsed * 2.1 + 0.5);
    pointsMat.size = 0.5 + Math.sin(elapsed * 0.9) * 0.08;
  };

  const dispose = () => {
    dome.geometry.dispose();
    (dome.material as THREE.Material).dispose();
    pointsGeom.dispose();
    pointsMat.dispose();
    pointsMat.map?.dispose();
    brightGeom.dispose();
    (brightStars.material as THREE.Material).dispose();
    (brightStars.material as THREE.PointsMaterial).map?.dispose();
  };

  return { group, update, dispose };
}

let starSpriteCache: THREE.CanvasTexture | null = null;

function createStarSpriteTexture(): THREE.CanvasTexture {
  if (starSpriteCache) return starSpriteCache;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.6)");
  g.addColorStop(0.5, "rgba(200,220,255,0.15)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  starSpriteCache = new THREE.CanvasTexture(canvas);
  starSpriteCache.colorSpace = THREE.SRGBColorSpace;
  return starSpriteCache;
}

const cloudVertexShader = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const cloudFragmentShader = /* glsl */ `
uniform sampler2D uCloudMap;
uniform float uTime;
uniform float uOpacity;
uniform float uDriftSpeed;
uniform float uPhase;
varying vec2 vUv;
varying vec3 vNormalView;
void main() {
  float pulse = 0.94 + 0.06 * sin(uTime * 0.45 + uPhase);
  vec2 drift = vec2(
    uTime * uDriftSpeed,
    sin(uTime * 0.22 + uPhase) * 0.012
  );
  vec2 uv = vUv + drift;
  vec4 tex = texture2D(uCloudMap, uv);
  float edge = smoothstep(0.0, 0.35, abs(vNormalView.z));
  float alpha = tex.a * uOpacity * pulse * edge;
  if (alpha < 0.03) discard;
  vec3 col = mix(vec3(0.92, 0.95, 1.0), vec3(1.0), tex.a);
  gl_FragColor = vec4(col, alpha);
}
`;

export type DynamicCloudsHandle = {
  primary: THREE.Mesh;
  secondary: THREE.Mesh;
  update: (elapsed: number, earthRotationY: number) => void;
  dispose: () => void;
};

export function createDynamicClouds(
  cloudTexture: THREE.Texture,
  radius: number,
  segments = 64,
): DynamicCloudsHandle {
  const geom = new THREE.SphereGeometry(radius, segments, segments);

  const makeMaterial = (opacity: number, driftSpeed: number, phase: number) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uCloudMap: { value: cloudTexture },
        uTime: { value: 0 },
        uOpacity: { value: opacity },
        uDriftSpeed: { value: driftSpeed },
        uPhase: { value: phase },
      },
      vertexShader: cloudVertexShader,
      fragmentShader: cloudFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

  const primaryMat = makeMaterial(0.58, 0.018, 0);
  const secondaryMat = makeMaterial(0.32, 0.028, 1.8);

  const primary = new THREE.Mesh(geom, primaryMat);
  primary.scale.setScalar(1.012);
  primary.raycast = () => {};

  const secondary = new THREE.Mesh(geom.clone(), secondaryMat);
  secondary.scale.setScalar(1.02);
  secondary.raycast = () => {};

  const update = (elapsed: number, earthRotationY: number) => {
    primaryMat.uniforms.uTime.value = elapsed;
    secondaryMat.uniforms.uTime.value = elapsed;
    primary.rotation.y = earthRotationY * 1.08 + elapsed * 0.04;
    secondary.rotation.y = earthRotationY * 1.14 + elapsed * 0.065;
    primary.rotation.x = Math.sin(elapsed * 0.15) * 0.008;
    secondary.rotation.x = Math.sin(elapsed * 0.11 + 0.5) * 0.012;
  };

  const dispose = () => {
    geom.dispose();
    primary.geometry.dispose();
    primaryMat.dispose();
    secondaryMat.dispose();
  };

  return { primary, secondary, update, dispose };
}
