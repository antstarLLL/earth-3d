import gsap from "gsap";
import * as THREE from "three";
import { createLandmark } from "./landmarkScenes";
import { isLandmark } from "./landmarkStops";
import {
  buildTotemPointCloud,
  getProvinceTotemMeta,
  PROVINCE_TOTEMS,
  type ProvinceTotemMeta,
} from "@/utils/totemSculptures";

export type TotemDisplayMode = "all" | "focus" | "off";

export type ProvinceAnchorInput = {
  name: string;
  anchor: THREE.Vector3;
};

export type ProvinceParticleTotemHandle = {
  group: THREE.Group;
  setProvinces: (anchors: ProvinceAnchorInput[]) => void;
  setActiveProvince: (provinceName: string | null) => ProvinceTotemMeta | null;
  setDisplayMode: (mode: TotemDisplayMode) => void;
  setVisible: (visible: boolean) => void;
  update: (timeSec: number, flyby: boolean, touring: boolean, lift: number) => void;
  dispose: () => void;
};

/* ---------- Ambient Batched Micro-Totem Shaders (1 Draw Call!) ---------- */

const AMBIENT_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aAnchor;
  attribute float aTotemId;

  uniform float uTime;
  uniform float uScale;
  uniform float uHiddenId;
  uniform float uOpacity;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    float hidden = 1.0 - step(0.25, abs(aTotemId - uHiddenId));
    vAlpha = (1.0 - hidden) * uOpacity;

    // Spin each landmark around its own vertical Z axis
    float angle = uTime * 0.42 + aTotemId * 1.15;
    float c = cos(angle);
    float s = sin(angle);
    vec3 localPos = position * uScale;
    vec3 spun = vec3(
      localPos.x * c - localPos.y * s,
      localPos.x * s + localPos.y * c,
      localPos.z + sin(uTime * 1.5 + aTotemId * 0.9) * 0.018
    );

    vec3 worldLocal = aAnchor + spun;
    vec4 mvPos = modelViewMatrix * vec4(worldLocal, 1.0);
    float depth = max(-mvPos.z, 0.8);
    float twinkle = 0.88 + 0.12 * sin(uTime * 2.6 + aSeed * 18.0);
    gl_PointSize = clamp(aSize * twinkle * (46.0 / depth), 1.2, 5.2) * (1.0 - hidden);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const AMBIENT_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.01) discard;
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;

    float halo = smoothstep(0.5, 0.06, d);
    float core = exp(-d * d * 22.0);
    // vColor is already Linear from THREE.Color — keep sculpted jewel contrast without whiteout
    vec3 col = vColor * (0.56 + core * 0.30);
    gl_FragColor = vec4(col, pow(halo, 1.45) * vAlpha);
  }
`;

/* ---------- Hero Holographic Vortex-Assembly Shaders ---------- */

const HERO_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;

  uniform float uTime;
  uniform float uMorph;
  uniform float uScale;
  uniform float uSpin;
  uniform float uParticleFade;

  varying vec3 vColor;
  varying float vEnergy;
  varying float vAlpha;

  void main() {
    // Individual staggered assembly progress from vortex -> crisp 3D sculpture
    float startDelay = aSeed * 0.34;
    float p = smoothstep(startDelay, startDelay + 0.66, uMorph);
    float invP = 1.0 - p;

    // Starting vortex swirl position at the holographic base disc
    float baseAngle = aSeed * 31.415926 + uTime * 2.2;
    float baseRadius = 0.16 + fract(aSeed * 7.31) * 0.34;
    vec3 vortexPos = vec3(
      cos(baseAngle) * baseRadius,
      sin(baseAngle) * baseRadius,
      0.01 + fract(aSeed * 13.7) * 0.05
    );

    // Target 3D sculpture coordinate with gentle spin
    float spinAngle = uSpin + invP * 4.6;
    float cs = cos(spinAngle);
    float sn = sin(spinAngle);
    vec3 target = position * uScale;
    vec3 spunTarget = vec3(
      target.x * cs - target.y * sn,
      target.x * sn + target.y * cs,
      target.z
    );

    vec3 pos = mix(vortexPos, spunTarget, p);
    // Outward helical arc mid-flight
    float arcBoost = sin(p * 3.14159265) * 0.14 * (0.4 + aSeed);
    pos.x += cos(baseAngle) * arcBoost;
    pos.y += sin(baseAngle) * arcBoost;
    pos.z += 0.06 + sin(uTime * 1.65) * 0.022 * p;

    vColor = color;
    vEnergy = invP;
    vAlpha = smoothstep(0.0, 0.12, uMorph) * uParticleFade;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float depth = max(-mvPos.z, 0.7);
    float twinkle = 0.88 + 0.12 * sin(uTime * 3.2 + aSeed * 25.0);
    gl_PointSize = clamp(aSize * twinkle * (1.0 + invP * 0.45) * (60.0 / depth), 1.4, 7.2);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HERO_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vEnergy;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.01) discard;
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;

    float glow = smoothstep(0.5, 0.05, d);
    float hotCore = exp(-d * d * 24.0);
    // Linear warm gold flash during vortex assembly; calibrated to prevent bloom blowout
    vec3 goldFlash = vec3(0.72, 0.50, 0.18);
    vec3 col = mix(vColor * 0.64, goldFlash, vEnergy * 0.48) + vColor * hotCore * 0.24;
    float alpha = pow(glow, 1.38) * vAlpha * (0.84 - vEnergy * 0.14);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`;

/* ---------- Holographic Projection Base Ring & Beam Cone ---------- */

const PEDESTAL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PEDESTAL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);

    float outerRing = exp(-pow((r - 0.88) * 26.0, 2.0));
    float dashedRing = exp(-pow((r - 0.68) * 24.0, 2.0)) * smoothstep(0.0, 0.35, sin(a * 12.0 - uTime * 2.0));
    float innerRing = exp(-pow((r - 0.42) * 22.0, 2.0)) * 0.7;
    float scanWave = exp(-pow((r - fract(uTime * 0.55)) * 14.0, 2.0)) * (1.0 - fract(uTime * 0.55));
    float coreGlow = exp(-r * r * 5.2) * 0.18;

    vec3 col = mix(uColor, uAccent, dashedRing + scanWave * 0.4) * 0.52;
    float alpha = (outerRing * 0.65 + dashedRing * 0.48 + innerRing * 0.34 + scanWave * 0.42 + coreGlow) * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.55));
  }
`;

const BEAM_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BEAM_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float verticalFade = pow(1.0 - vUv.y, 1.85) * smoothstep(0.0, 0.1, vUv.y);
    float edgeFade = pow(abs(dot(vNormal, vViewDir)), 0.75);
    float scanLine = 0.78 + 0.22 * sin(vUv.y * 20.0 - uTime * 3.8);
    float alpha = verticalFade * edgeFade * scanLine * uOpacity * 0.14;
    gl_FragColor = vec4(uColor * 0.48, clamp(alpha, 0.0, 0.30));
  }
`;

export function createProvinceParticleTotems(): ProvinceParticleTotemHandle {
  const group = new THREE.Group();
  group.name = "province-particle-totems";
  group.renderOrder = 44;

  const anchorMap = new Map<string, THREE.Vector3>();
  const flagshipIdMap = new Map<string, number>();
  const heroGeomCache = new Map<string, THREE.BufferGeometry>();

  let ambientPoints: THREE.Points | null = null;
  let ambientMat: THREE.ShaderMaterial | null = null;

  // Hero stage container positioned dynamically above active province
  const heroGroup = new THREE.Group();
  heroGroup.name = "hero-particle-totem";
  heroGroup.visible = false;
  heroGroup.renderOrder = 47;
  group.add(heroGroup);

  const heroMat = new THREE.ShaderMaterial({
    vertexShader: HERO_VERTEX,
    fragmentShader: HERO_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uScale: { value: 1.15 },
      uSpin: { value: 0 },
      uParticleFade: { value: 1 },
    },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const placeholderGeom = new THREE.BufferGeometry();
  const heroPoints = new THREE.Points(placeholderGeom, heroMat);
  heroPoints.renderOrder = 49;
  heroGroup.add(heroPoints);

  // Holographic projector base disc
  const pedestalGeom = new THREE.PlaneGeometry(0.95, 0.95);
  const pedestalMat = new THREE.ShaderMaterial({
    vertexShader: PEDESTAL_VERTEX,
    fragmentShader: PEDESTAL_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color("#e8c682") },
      uAccent: { value: new THREE.Color("#68d4e8") },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const pedestalMesh = new THREE.Mesh(pedestalGeom, pedestalMat);
  pedestalMesh.position.z = 0.025;
  pedestalMesh.renderOrder = 46;
  heroGroup.add(pedestalMesh);

  // Volumetric upward projection light cone
  const beamGeom = new THREE.CylinderGeometry(0.48, 0.14, 1.12, 24, 1, true);
  beamGeom.rotateX(Math.PI / 2);
  beamGeom.translate(0, 0, 0.58);
  const beamMat = new THREE.ShaderMaterial({
    vertexShader: BEAM_VERTEX,
    fragmentShader: BEAM_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color("#e8c682") },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const beamMesh = new THREE.Mesh(beamGeom, beamMat);
  beamMesh.renderOrder = 47;
  heroGroup.add(beamMesh);

  let displayMode: TotemDisplayMode = "all";
  let externalVisible = true;
  let activeProvince: string | null = null;
  let spinAccumulator = 0;
  let lastTime = 0;
  let focusTime = 0, age = 0, reveal = 0;
  let landmark: ReturnType<typeof createLandmark> | null = null;

  function releaseLandmark() {
    landmark?.dispose();
    landmark = null;
    reveal = age = 0;
  }

  const syncVisibility = () => {
    group.visible = externalVisible && displayMode !== "off";
    if (!group.visible) releaseLandmark();
    if (ambientPoints) {
      ambientPoints.visible = displayMode === "all";
    }
    if (displayMode === "off") {
      heroGroup.visible = false;
    } else if (activeProvince) {
      heroGroup.visible = true;
    }
  };

  const setProvinces = (anchors: ProvinceAnchorInput[]) => {
    releaseLandmark();
    anchorMap.clear();
    flagshipIdMap.clear();

    if (ambientPoints) {
      group.remove(ambientPoints);
      ambientPoints.geometry.dispose();
      ambientMat?.dispose();
      ambientPoints = null;
      ambientMat = null;
    }

    const flagshipEntries: Array<{
      id: number;
      name: string;
      anchor: THREE.Vector3;
      meta: ProvinceTotemMeta;
    }> = [];

    for (const item of anchors) {
      anchorMap.set(item.name, item.anchor.clone());
      const meta = PROVINCE_TOTEMS[item.name];
      if (meta?.ambientFlagship) {
        const id = flagshipEntries.length;
        flagshipIdMap.set(item.name, id);
        flagshipEntries.push({ id, name: item.name, anchor: item.anchor, meta });
      }
    }

    if (!flagshipEntries.length) return;

    // Build ONE single batched BufferGeometry containing all flagship ambient micro-sculptures!
    const clouds = flagshipEntries.map((entry) => ({
      entry,
      cloud: buildTotemPointCloud(entry.meta, 320),
    }));

    const totalCount = clouds.reduce((sum, item) => sum + item.cloud.count, 0);
    const positions = new Float32Array(totalCount * 3);
    const colors = new Float32Array(totalCount * 3);
    const sizes = new Float32Array(totalCount);
    const seeds = new Float32Array(totalCount);
    const anchorArr = new Float32Array(totalCount * 3);
    const ids = new Float32Array(totalCount);

    let offset = 0;
    for (const { entry, cloud } of clouds) {
      positions.set(cloud.positions, offset * 3);
      colors.set(cloud.colors, offset * 3);
      sizes.set(cloud.sizes, offset);
      seeds.set(cloud.seeds, offset);

      for (let i = 0; i < cloud.count; i += 1) {
        const idx = offset + i;
        anchorArr[idx * 3] = entry.anchor.x;
        anchorArr[idx * 3 + 1] = entry.anchor.y;
        anchorArr[idx * 3 + 2] = entry.anchor.z + 0.04;
        ids[idx] = entry.id;
      }
      offset += cloud.count;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geom.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    geom.setAttribute("aAnchor", new THREE.BufferAttribute(anchorArr, 3));
    geom.setAttribute("aTotemId", new THREE.BufferAttribute(ids, 1));

    ambientMat = new THREE.ShaderMaterial({
      vertexShader: AMBIENT_VERTEX,
      fragmentShader: AMBIENT_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 0.44 },
        uHiddenId: { value: -1 },
        uOpacity: { value: 0.78 },
      },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    ambientPoints = new THREE.Points(geom, ambientMat);
    ambientPoints.renderOrder = 45;
    group.add(ambientPoints);
    syncVisibility();
  };

  const getOrBuildHeroGeometry = (provinceName: string): THREE.BufferGeometry => {
    const cached = heroGeomCache.get(provinceName);
    if (cached) return cached;

    const meta = getProvinceTotemMeta(provinceName);
    const cloud = buildTotemPointCloud(meta, 2700);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(cloud.positions, 3));
    geom.setAttribute("color", new THREE.BufferAttribute(cloud.colors, 3));
    geom.setAttribute("aSize", new THREE.BufferAttribute(cloud.sizes, 1));
    geom.setAttribute("aSeed", new THREE.BufferAttribute(cloud.seeds, 1));
    heroGeomCache.set(provinceName, geom);
    return geom;
  };

  const setActiveProvince = (provinceName: string | null): ProvinceTotemMeta | null => {
    if (provinceName === activeProvince) {
      return provinceName ? getProvinceTotemMeta(provinceName) : null;
    }
    activeProvince = provinceName;
    focusTime = 0;

    gsap.killTweensOf(heroMat.uniforms.uMorph);
    gsap.killTweensOf(pedestalMat.uniforms.uOpacity);
    gsap.killTweensOf(beamMat.uniforms.uOpacity);

    if (!provinceName || displayMode === "off") {
      if (ambientMat) ambientMat.uniforms.uHiddenId.value = -1;
      gsap.to(heroMat.uniforms.uMorph, {
        value: 0,
        duration: 0.32,
        ease: "power2.in",
        onComplete: () => {
          if (!activeProvince) heroGroup.visible = false;
        },
      });
      gsap.to(pedestalMat.uniforms.uOpacity, { value: 0, duration: 0.28 });
      gsap.to(beamMat.uniforms.uOpacity, { value: 0, duration: 0.28 });
      return null;
    }

    const anchor = anchorMap.get(provinceName);
    if (!anchor) return null;

    const meta = getProvinceTotemMeta(provinceName);
    heroPoints.geometry = getOrBuildHeroGeometry(provinceName);
    heroGroup.position.set(anchor.x, anchor.y, anchor.z + 0.08);
    heroGroup.visible = true;

    pedestalMat.uniforms.uColor.value.set(meta.primaryColor);
    pedestalMat.uniforms.uAccent.value.set(meta.secondaryColor);
    beamMat.uniforms.uColor.value.set(meta.primaryColor);

    if (ambientMat) {
      ambientMat.uniforms.uHiddenId.value = flagshipIdMap.has(provinceName)
        ? flagshipIdMap.get(provinceName)!
        : -1;
    }

    // Trigger dramatic GPU vortex-assembly materialization!
    heroMat.uniforms.uMorph.value = 0.01;
    gsap.to(heroMat.uniforms.uMorph, {
      value: 1,
      duration: 0.88,
      ease: "power3.out",
    });
    gsap.to(pedestalMat.uniforms.uOpacity, {
      value: 0.44,
      duration: 0.45,
      ease: "power2.out",
    });
    gsap.to(beamMat.uniforms.uOpacity, {
      value: 0.45,
      duration: 0.55,
      ease: "power2.out",
    });

    return meta;
  };

  const setDisplayMode = (mode: TotemDisplayMode) => {
    displayMode = mode;
    syncVisibility();
    if (mode !== "off" && activeProvince) {
      const current = activeProvince;
      activeProvince = null;
      setActiveProvince(current);
    }
  };

  const setVisible = (visible: boolean) => {
    externalVisible = visible;
    syncVisibility();
  };

  const update = (timeSec: number, flyby: boolean, touring: boolean, lift: number) => {
    if (!group.visible) return;
    const dt = lastTime ? Math.min(0.05, Math.max(0, timeSec - lastTime)) : 0.016;
    lastTime = timeSec;
    focusTime += dt;

    // Reuse the particle assembly while the pointer is moving. Only build a
    // detailed scene for a settled stop, after the last one has folded away.
    const name = isLandmark(activeProvince) ? activeProvince : null;
    if (landmark && landmark.name !== name) {
      reveal = Math.max(0, reveal - dt / .32);
      if (!reveal) releaseLandmark();
    }
    if (name && !landmark && focusTime > (touring ? .8 : .18)) {
      const anchor = anchorMap.get(name);
      if (anchor) {
        landmark = createLandmark(name);
        landmark.group.position.copy(anchor);
        group.add(landmark.group);
      }
    }
    if (landmark && landmark.name === name) {
      reveal = Math.min(1, reveal + dt / .58);
      age += dt * (flyby ? 1.8 : 1);
      landmark.group.position.z = heroGroup.position.z + .06 + lift;
    }
    const detail = THREE.MathUtils.smootherstep(reveal, 0, 1);
    const scale = THREE.MathUtils.damp(heroGroup.scale.x, flyby ? .63 : 1, 7, dt);
    heroGroup.scale.setScalar(scale);
    if (landmark) {
      landmark.group.scale.setScalar(scale * (.001 + .999 * detail));
      landmark.update(age, detail);
    }
    const presence = landmark && (landmark.name === name || !activeProvince) ? detail : 0;
    heroMat.uniforms.uParticleFade.value = 1 - presence;
    heroPoints.visible = presence < .999;

    if (ambientMat) {
      ambientMat.uniforms.uTime.value = timeSec;
    }
    if (ambientPoints) ambientPoints.visible = !touring && displayMode === "all";
    if (heroGroup.visible) {
      spinAccumulator += dt * 0.56;
      heroMat.uniforms.uTime.value = timeSec;
      heroMat.uniforms.uSpin.value = spinAccumulator;
      pedestalMat.uniforms.uTime.value = timeSec;
      beamMat.uniforms.uTime.value = timeSec;
    }
  };

  const dispose = () => {
    releaseLandmark();
    gsap.killTweensOf(heroMat.uniforms.uMorph);
    gsap.killTweensOf(pedestalMat.uniforms.uOpacity);
    gsap.killTweensOf(beamMat.uniforms.uOpacity);

    if (ambientPoints) {
      ambientPoints.geometry.dispose();
      ambientMat?.dispose();
    }
    placeholderGeom.dispose();
    heroGeomCache.forEach((g) => g.dispose());
    heroGeomCache.clear();
    heroMat.dispose();
    pedestalGeom.dispose();
    pedestalMat.dispose();
    beamGeom.dispose();
    beamMat.dispose();
    group.clear();
  };

  return {
    group,
    setProvinces,
    setActiveProvince,
    setDisplayMode,
    setVisible,
    update,
    dispose,
  };
}
