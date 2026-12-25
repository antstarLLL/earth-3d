import * as THREE from "three";
import type { MapAtmosphere } from "./mapAtmosphere";
import { createDragonPearl, type DragonIntent } from "./dragonPearl";
import type { FlightPose } from "./dragonFlight";
import type { DragonTourPose } from "./dragonTour";

export type ChinaDragonLayerHandle = {
  pearl: ReturnType<typeof createDragonPearl>;
  group: THREE.Group;
  setVisible: (visible: boolean) => void;
  getHeadPosition: (out: THREE.Vector3, direction?: THREE.Vector3) => THREE.Vector3 | null;
  update: (timeSec: number, flight?: FlightPose | null, tour?: DragonTourPose, passing?: boolean) => void;
  dispose: () => void;
};

type CrimsonLoongInstance = {
  group: THREE.Group;
  head: THREE.Group;
  spine: Float32Array;
  update: (timeSec: number, viewer: THREE.Vector3, fov: number, height: number,
    intent: DragonIntent & { flight?: Omit<FlightPose, "world">; tour?: DragonTourPose; seasons?: THREE.Vector4; wind?: THREE.Vector2 }) => void;
  dispose: () => void;
};

type CrimsonLoongWindow = Window & {
  __TIANS_THREE__?: typeof THREE;
  createCrimsonLoongDragon?: (paletteName?: string) => CrimsonLoongInstance;
};

let crimsonLoongScriptPromise: Promise<void> | null = null;

function ensureCrimsonLoongScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Crimson Loong can only load in the browser."));
  }
  const win = window as CrimsonLoongWindow;
  win.__TIANS_THREE__ = THREE;
  if (typeof win.createCrimsonLoongDragon === "function") {
    return Promise.resolve();
  }
  if (crimsonLoongScriptPromise) return crimsonLoongScriptPromise;

  crimsonLoongScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-crimson-loong="true"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Failed to load crimson-loong bundle.")),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "/vendor/crimson-loong/crimson-loong-bundle.js";
    script.async = true;
    script.dataset.crimsonLoong = "true";
    script.onload = () => resolve();
    script.onerror = () => {
      crimsonLoongScriptPromise = null;
      reject(new Error("Failed to load /vendor/crimson-loong/crimson-loong-bundle.js"));
    };
    document.head.appendChild(script);
  });

  return crimsonLoongScriptPromise;
}

/* ---------- Sea of Clouds ("云海") Shaders Beneath & Around China Map ---------- */

const CLOUD_SEA_VERTEX = /* glsl */ `
  varying vec2 vLocalXY;
  void main() {
    vLocalXY = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CLOUD_SEA_FRAGMENT = /* glsl */ `
  uniform vec4 uSeasons;
  uniform vec2 uDrift;
  uniform vec4 uDaylight;
  uniform float uRain;
  uniform float uCloudBias;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vLocalXY;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 41.3);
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

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += noise2(p) * a;
      p = p * 2.03 + vec2(3.7, -2.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float r = length(vLocalXY * vec2(0.76, 1.05));
    float outerFade = 1.0 - smoothstep(4.2, 8.8, r);
    float innerClear = smoothstep(1.3, 3.6, r);
    float envelope = outerFade * (0.28 + 0.72 * innerClear);
    if (envelope < 0.005) discard;

    vec2 p1 = (vLocalXY - uDrift) * 0.42 + vec2(uTime * 0.028, -uTime * 0.012);
    vec2 p2 = (vLocalXY - uDrift) * 0.85 - vec2(uTime * 0.018, uTime * 0.016);
    float warp = fbm(p1);
    float cloud = fbm(p2 + vec2(warp * 1.45, -warp * 1.1));
    float wisps = smoothstep(0.28, 0.78, cloud + uCloudBias);

    vec3 deepMist = vec3(0.016, 0.036, 0.068);
    vec3 jadeMist = vec3(0.055, 0.145, 0.195);
    vec3 moonGold = vec3(0.28, 0.21, 0.12);

    vec3 col = mix(deepMist, jadeMist, wisps * 0.85);
    col = mix(col, moonGold, smoothstep(0.54, 0.92, cloud) * 0.46);
    col += uSeasons.x * vec3(.14,.38,.29) * wisps;
    col += uSeasons.z * vec3(.59,.19,.038) * wisps;
    col += uSeasons.w * vec3(.19,.41,.73) * wisps;
    if(uRain > .001) {
      float crest = smoothstep(.41,.65,cloud);
      float rim = smoothstep(.4,.62,fbm(p2*1.8 + vec2(warp,uTime*.024)));
      col += uRain * vec3(.27,.48,.67) * crest*(.28+.72*rim);
      wisps += uRain * .52 * crest;
    }

    col *= 1.-.65*uDaylight.w;
    col += wisps*(uDaylight.x*vec3(.56,.28,.23) + uDaylight.y*vec3(.63,.8,.96)
      + uDaylight.z*vec3(.85,.29,.075));
    float alpha = wisps * envelope * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.46));
  }
`;

/**
 * Integrates the open-source Three.js SDF-sculpted Chinese dragon engine
 *   ChetasLua/crimson-loong (MIT) — adapted to a pearl-ivory & champagne-gold palette
 *   (`whiteGold`) orbiting above the drifting ink-jade sea of clouds around China's 3D map.
 */
export function createChinaDragonLayer(
  camera: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer,
  onPearlActive: (active: boolean) => void,
  seasons: THREE.Vector4,
  air: MapAtmosphere,
): ChinaDragonLayerHandle {
  const group = new THREE.Group();
  group.name = "china-crimson-loong-and-clouds";
  group.renderOrder = 16;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  /* ---------- 1. Multi-Layered Ink-Jade & Moonlit Gold Sea of Clouds ---------- */
  const cloudLayers: Array<{ mat: THREE.ShaderMaterial }> = [];
  for (const def of [
    { z: -0.26, size: 17.5, opacity: 0.42 },
    { z: 0.02, size: 16.0, opacity: 0.24 },
  ]) {
    // At dragon height the horizon exposes the long axis of the mist.
    const geom = new THREE.PlaneGeometry(def.size / 0.76, def.size);
    const mat = new THREE.ShaderMaterial({
      vertexShader: CLOUD_SEA_VERTEX,
      fragmentShader: CLOUD_SEA_FRAGMENT,
      uniforms: {
        uSeasons: { value: seasons },
        uDaylight: { value: air.light },
        uDrift: { value: air.drift },
        uRain: { value: 0 },
        uCloudBias: air.cloudBias,
        uTime: { value: 0 },
        uOpacity: { value: def.opacity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(-0.32, 0.04, def.z);
    mesh.renderOrder = 7;
    group.add(mesh);
    geometries.push(geom);
    materials.push(mat);
    cloudLayers.push({ mat });
  }

  /* ---------- 2. Load Sculpted SDF Chinese Dragon (ChetasLua/crimson-loong) ---------- */
  const dragonWrapper = new THREE.Group();
  dragonWrapper.name = "crimson-loong-zup-wrapper";
  // Convert crimson-loong's native Y-up coordinates into ChinaMapScene's Z-up space
  dragonWrapper.rotation.x = Math.PI / 2;
  dragonWrapper.scale.setScalar(0.024);
  dragonWrapper.position.set(-0.26, 0.05, 0.02);
  let clearance = 0;
  const pearl = createDragonPearl(camera, renderer.domElement, onPearlActive);
  // Three sorts transparent groups before individual meshes. Keep the
  // draggable pearl above province labels and the selected landmark.
  const pearlOverlay = new THREE.Group();
  pearlOverlay.renderOrder = 60;
  pearlOverlay.add(pearl.mesh);
  group.add(dragonWrapper, pearlOverlay);

  // Barbels are built in dragon space. Measure their screen coverage with
  // the actual map camera, including orbit, zoom and device pixel ratio.
  const viewer = new THREE.Vector3();
  const tourNose = new THREE.Vector3(), tourFocus = new THREE.Vector3(), tourForward = new THREE.Vector3();
  const localFlight = { position: new THREE.Vector3(), heading: 0, bank: 0, boost: 0, scale: 1 };
  const poseDragon = (instance: CrimsonLoongInstance, time: number, flight?: FlightPose | null, tour?: DragonTourPose) => {
    const parent = flight?.world.scene ?? group;
    if (dragonWrapper.parent !== parent) parent.add(dragonWrapper);
    const view = flight?.world.camera ?? camera;
    dragonWrapper.worldToLocal(view.getWorldPosition(viewer));
    const intent: Parameters<CrimsonLoongInstance["update"]>[4] = pearl.update(instance, time);
    intent.wind = flight ? undefined : air.wind;
    intent.seasons = flight ? undefined : seasons;
    if (flight) {
      dragonWrapper.worldToLocal(localFlight.position.copy(flight.position));
      localFlight.heading = flight.heading;
      localFlight.bank = flight.bank;
      localFlight.boost = flight.boost;
      localFlight.scale = flight.scale;
    }
    intent.flight = flight ? localFlight : undefined;
    if (tour) {
      dragonWrapper.worldToLocal(tourNose.copy(tour.position));
      dragonWrapper.worldToLocal(tourFocus.copy(tour.focus));
      tourForward.set(tour.forward.x, tour.forward.z, -tour.forward.y);
      intent.tour = { ...tour, position: tourNose, focus: tourFocus, forward: tourForward };
    } else {
      intent.tour = undefined;
    }
    instance.update(time, viewer, view.fov, renderer.domElement.height, intent);
    if (flight) {
      instance.group.updateWorldMatrix(true, false);
      flight.world.follow(instance.spine, instance.group.matrixWorld, flight.boost);
    }
  };

  let dragon: CrimsonLoongInstance | null = null;
  let lastTimeSec = 0;
  let disposed = false;

  void ensureCrimsonLoongScript()
    .then(() => {
      if (disposed) return;
      const win = window as CrimsonLoongWindow;
      if (typeof win.createCrimsonLoongDragon !== "function") {
        throw new Error("createCrimsonLoongDragon factory missing after script load.");
      }
      const instance = win.createCrimsonLoongDragon("whiteGold");
      instance.group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.renderOrder = 40;
      });
      poseDragon(instance, lastTimeSec);
      dragon = instance;
      dragonWrapper.add(instance.group);
    })
    .catch((err) => {
      if (!disposed) {
        console.error("[chinaDragonLayer] Failed to initialize crimson-loong:", err);
      }
    });

  /* ---------- Frame Update ---------- */
  const update: ChinaDragonLayerHandle["update"] = (timeSec, flight, tour, passing) => {
    const dt = Math.min(.05, timeSec - lastTimeSec);
    lastTimeSec = timeSec;
    if (!group.visible && !tour) return;

    // Only free roaming needs extra altitude. The guided routes already
    // include clearance, and moving the entire rig would displace the tail.
    const climb = passing && !tour && !pearl.mesh.visible;
    clearance = flight ? 0 : THREE.MathUtils.damp(clearance, climb ? .49 : 0, 3.6, dt);
    dragonWrapper.position.z = .02 + clearance;

    for (const layer of cloudLayers) {
      layer.mat.uniforms.uTime.value = timeSec;
      layer.mat.uniforms.uRain.value = air.particles.y;
    }

    if (dragon) {
      poseDragon(dragon, timeSec, flight, tour);
    }
  };

  update(0);

  const setVisible = (visible: boolean) => {
    group.visible = visible;
  };

  const dispose = () => {
    disposed = true;
    pearl.dispose();
    if (dragon) {
      dragon.dispose();
      dragon = null;
    }
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    group.clear();
  };

  return {
    group, pearl, setVisible, update, dispose,
    getHeadPosition(out, direction) {
      if (!dragon || !group.visible) return null;
      if (direction) dragon.head.getWorldDirection(direction);
      return dragon.head.getWorldPosition(out);
    },
  };
}
