import * as THREE from "three";

export type ChinaDragonLayerHandle = {
  group: THREE.Group;
  setVisible: (visible: boolean) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
};

type CrimsonLoongInstance = {
  group: THREE.Group;
  update: (timeSec: number, viewer: THREE.Vector3, fov: number, height: number) => void;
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

    vec2 p1 = vLocalXY * 0.42 + vec2(uTime * 0.028, -uTime * 0.012);
    vec2 p2 = vLocalXY * 0.85 - vec2(uTime * 0.018, uTime * 0.016);
    float warp = fbm(p1);
    float cloud = fbm(p2 + vec2(warp * 1.45, -warp * 1.1));
    float wisps = smoothstep(0.28, 0.78, cloud);

    vec3 deepMist = vec3(0.016, 0.036, 0.068);
    vec3 jadeMist = vec3(0.055, 0.145, 0.195);
    vec3 moonGold = vec3(0.28, 0.21, 0.12);

    vec3 col = mix(deepMist, jadeMist, wisps * 0.85);
    col = mix(col, moonGold, smoothstep(0.54, 0.92, cloud) * 0.46);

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
    const geom = new THREE.PlaneGeometry(def.size, def.size);
    const mat = new THREE.ShaderMaterial({
      vertexShader: CLOUD_SEA_VERTEX,
      fragmentShader: CLOUD_SEA_FRAGMENT,
      uniforms: {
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
  group.add(dragonWrapper);

  // Barbels are built in dragon space. Measure their screen coverage with
  // the actual map camera, including orbit, zoom and device pixel ratio.
  const viewer = new THREE.Vector3();
  const poseDragon = (instance: CrimsonLoongInstance, time: number) => {
    dragonWrapper.worldToLocal(camera.getWorldPosition(viewer));
    instance.update(time, viewer, camera.fov, renderer.domElement.height);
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
  const update = (timeSec: number) => {
    lastTimeSec = timeSec;
    if (!group.visible) return;

    for (const layer of cloudLayers) {
      layer.mat.uniforms.uTime.value = timeSec;
    }

    if (dragon) {
      poseDragon(dragon, timeSec);
    }
  };

  update(0);

  const setVisible = (visible: boolean) => {
    group.visible = visible;
  };

  const dispose = () => {
    disposed = true;
    if (dragon) {
      dragon.dispose();
      dragon = null;
    }
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    group.clear();
  };

  return { group, setVisible, update, dispose };
}
