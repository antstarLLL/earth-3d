import * as THREE from "three";

type FlylineHandle = {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  flow: THREE.Mesh;
  curve: THREE.QuadraticBezierCurve3;
  progress: number;
  speed: number;
};

export type FlylineLayer = {
  group: THREE.Group;
  setSource: (from: THREE.Vector3, targets: THREE.Vector3[]) => void;
  clear: () => void;
  update: (dt: number) => void;
  dispose: () => void;
};

export type OutlineChaseLayer = {
  group: THREE.Group;
  setRings: (rings: THREE.Vector3[][]) => void;
  setNationalPath: (points: THREE.Vector3[]) => void;
  clearProvince: () => void;
  update: (timeSec: number) => void;
  dispose: () => void;
};

const FLYLINE_VERTEX = /* glsl */ `
  varying float vT;
  void main() {
    vT = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLYLINE_FRAGMENT = /* glsl */ `
  uniform float uProgress;
  uniform vec3 uColorStart;
  uniform vec3 uColorEnd;
  varying float vT;

  void main() {
    // Distance behind the traveling comet head (wrapping cleanly around [0, 1])
    float distBehind = fract(uProgress - vT);
    float tail = exp(-distBehind * 8.5) * smoothstep(0.0, 0.03, 1.0 - distBehind);
    float arcEnvelope = sin(vT * 3.14159265);
    float baseLine = 0.14 * arcEnvelope;
    vec3 col = mix(uColorStart, uColorEnd, vT) * 0.62;
    col += vec3(0.24, 0.19, 0.10) * tail;
    float alpha = clamp(baseLine * 0.72 + tail * 0.62, 0.0, 0.78);
    gl_FragColor = vec4(col, alpha);
  }
`;

const CHASE_VERTEX = /* glsl */ `
  varying float vT;
  void main() {
    vT = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CHASE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uOpacity;
  varying float vT;

  void main() {
    float head1 = fract(vT - uTime * 0.28);
    float head2 = fract(vT - uTime * 0.28 + 0.5);
    float band1 = smoothstep(0.0, 0.05, head1) * (1.0 - smoothstep(0.12, 0.34, head1));
    float band2 = smoothstep(0.0, 0.04, head2) * (1.0 - smoothstep(0.09, 0.24, head2));
    float energy = clamp(band1 + band2 * 0.72, 0.0, 1.0);
    vec3 col = mix(uColor, uAccent, energy) * 0.58;
    float alpha = (0.10 + energy * 0.64) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

function disposeObject(object: THREE.Object3D) {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else if (mat) (mat as THREE.Material).dispose();
  });
}

function createFlowDot(color: number) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(0.019, 12, 12),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
}

export function createFlylineLayer(): FlylineLayer {
  const group = new THREE.Group();
  group.renderOrder = 40;
  const lines: FlylineHandle[] = [];

  const clear = () => {
    for (const item of lines) {
      group.remove(item.mesh);
      group.remove(item.flow);
      item.mesh.geometry.dispose();
      item.material.dispose();
      item.flow.geometry.dispose();
      (item.flow.material as THREE.Material).dispose();
    }
    lines.length = 0;
  };

  const setSource = (from: THREE.Vector3, targets: THREE.Vector3[]) => {
    clear();
    for (let i = 0; i < targets.length; i += 1) {
      const to = targets[i];
      const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
      const dist = from.distanceTo(to);
      mid.z += 0.38 + dist * 0.32;
      const curve = new THREE.QuadraticBezierCurve3(from.clone(), mid, to.clone());
      const tube = new THREE.TubeGeometry(curve, 52, 0.0095, 6, false);
      const initialProgress = (i * 0.17) % 1;
      const material = new THREE.ShaderMaterial({
        vertexShader: FLYLINE_VERTEX,
        fragmentShader: FLYLINE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uProgress: { value: initialProgress },
          uColorStart: { value: new THREE.Color(i % 2 === 0 ? "#f5d792" : "#7adcf0") },
          uColorEnd: { value: new THREE.Color(i % 2 === 0 ? "#68d4e8" : "#f4a18d") },
        },
      });
      const mesh = new THREE.Mesh(tube, material);
      mesh.renderOrder = 41;
      const flow = createFlowDot(i % 2 === 0 ? 0xfff3d1 : 0xcdf6ff);
      flow.renderOrder = 42;
      curve.getPoint(initialProgress, flow.position);
      group.add(mesh, flow);
      lines.push({
        mesh,
        material,
        flow,
        curve,
        progress: initialProgress,
        speed: 0.28 + (i % 4) * 0.06,
      });
    }
  };

  const update = (dt: number) => {
    for (const item of lines) {
      item.progress = (item.progress + dt * item.speed) % 1;
      item.material.uniforms.uProgress.value = item.progress;
      item.curve.getPoint(item.progress, item.flow.position);
    }
  };

  const dispose = () => {
    clear();
    disposeObject(group);
  };

  return { group, setSource, clear, update, dispose };
}

function createChaseLine(
  points: THREE.Vector3[],
  color: number,
  accent: number,
  opacity: number,
  radius = 0.011,
) {
  if (points.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.5);
  const tube = new THREE.TubeGeometry(
    curve,
    Math.min(240, Math.max(36, points.length * 3)),
    radius,
    6,
    false,
  );
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uAccent: { value: new THREE.Color(accent) },
      uOpacity: { value: opacity },
    },
    vertexShader: CHASE_VERTEX,
    fragmentShader: CHASE_FRAGMENT,
  });
  const mesh = new THREE.Mesh(tube, material);
  mesh.renderOrder = 43;
  return { mesh, material, curve };
}

export function createOutlineChaseLayer(): OutlineChaseLayer {
  const group = new THREE.Group();
  group.renderOrder = 39;
  const provinceMeshes: THREE.Mesh[] = [];
  const provinceMats: THREE.ShaderMaterial[] = [];
  let nationalMesh: THREE.Mesh | null = null;
  let nationalMat: THREE.ShaderMaterial[] = [];
  let traveler: THREE.Mesh | null = null;
  let nationalCurve: THREE.CatmullRomCurve3 | null = null;

  const clearProvince = () => {
    for (const mesh of provinceMeshes) {
      group.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    provinceMeshes.length = 0;
    provinceMats.length = 0;
  };

  const setRings = (rings: THREE.Vector3[][]) => {
    clearProvince();
    for (const ring of rings) {
      if (ring.length < 3) continue;
      const closed =
        ring[0].distanceTo(ring[ring.length - 1]) < 1e-4
          ? ring
          : [...ring, ring[0].clone()];
      const created = createChaseLine(closed, 0xe8c682, 0xfff5db, 0.62, 0.011);
      if (!created) continue;
      group.add(created.mesh);
      provinceMeshes.push(created.mesh);
      provinceMats.push(created.material);
    }
  };

  const setNationalPath = (points: THREE.Vector3[]) => {
    if (nationalMesh) {
      group.remove(nationalMesh);
      nationalMesh.geometry.dispose();
      (nationalMesh.material as THREE.Material).dispose();
      nationalMesh = null;
      nationalMat = [];
    }
    if (traveler) {
      group.remove(traveler);
      traveler.geometry.dispose();
      (traveler.material as THREE.Material).dispose();
      traveler = null;
    }
    nationalCurve = null;
    if (points.length < 4) return;
    const closed =
      points[0].distanceTo(points[points.length - 1]) < 1e-4
        ? points
        : [...points, points[0].clone()];
    const created = createChaseLine(closed, 0x5ecae0, 0xf5dca8, 0.24, 0.008);
    if (!created) return;
    nationalMesh = created.mesh;
    nationalMat = [created.material];
    nationalCurve = created.curve;
    group.add(nationalMesh);
    traveler = createFlowDot(0xfff5dc);
    traveler.scale.setScalar(1.05);
    traveler.renderOrder = 44;
    group.add(traveler);
  };

  const update = (timeSec: number) => {
    for (const mat of provinceMats) {
      mat.uniforms.uTime.value = timeSec;
    }
    for (const mat of nationalMat) {
      mat.uniforms.uTime.value = timeSec * 0.55;
    }
    if (traveler && nationalCurve) {
      const t = (timeSec * 0.07) % 1;
      nationalCurve.getPoint(t, traveler.position);
    }
  };

  const dispose = () => {
    clearProvince();
    if (nationalMesh) {
      group.remove(nationalMesh);
      nationalMesh.geometry.dispose();
      (nationalMesh.material as THREE.Material).dispose();
    }
    if (traveler) {
      group.remove(traveler);
      traveler.geometry.dispose();
      (traveler.material as THREE.Material).dispose();
    }
    disposeObject(group);
  };

  return { group, setRings, setNationalPath, clearProvince, update, dispose };
}

/** Convex hull in XY for stylized national chase path. */
export function buildConvexHullPath(points: THREE.Vector3[], z = 0.2): THREE.Vector3[] {
  if (points.length < 3) return points.map((p) => p.clone().setZ(z));
  const pts = points
    .map((p) => ({ x: p.x, y: p.y, ref: p }))
    .sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));

  const cross = (
    o: { x: number; y: number },
    a: { x: number; y: number },
    b: { x: number; y: number },
  ) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: typeof pts = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: typeof pts = [];
  for (let i = pts.length - 1; i >= 0; i -= 1) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper].map((p) => new THREE.Vector3(p.x, p.y, z));
}
