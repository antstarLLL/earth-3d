import * as THREE from "three";

export type FootprintNode = {
  name: string;
  position: THREE.Vector3;
  photoCount: number;
  lastVisit: string | null;
};

export type FootprintBeaconLayer = {
  group: THREE.Group;
  setNodes: (nodes: FootprintNode[]) => void;
  setVisible: (visible: boolean) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
};

const PILLAR_VERTEX = /* glsl */ `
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

const PILLAR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uColorBase;
  uniform vec3 uColorTop;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    // Cylinder UV.y goes 0 at bottom to 1 at top
    float verticalFade = pow(1.0 - vUv.y, 1.65) * smoothstep(0.0, 0.08, vUv.y);
    float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 1.4);
    float scan = 0.65 + 0.35 * sin(vUv.y * 14.0 - uTime * 3.2 + uPhase);
    float pulse = 0.85 + 0.15 * sin(uTime * 2.1 + uPhase);
    vec3 col = mix(uColorBase, uColorTop, vUv.y) * (0.54 + fresnel * 0.42);
    float alpha = verticalFade * (0.22 + fresnel * 0.28) * scan * pulse;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.56));
  }
`;

const RING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float wave1 = fract(uTime * 0.42 + uPhase);
    float wave2 = fract(uTime * 0.42 + uPhase + 0.5);

    float ring1 = exp(-pow((r - wave1) * 14.0, 2.0)) * (1.0 - wave1);
    float ring2 = exp(-pow((r - wave2) * 14.0, 2.0)) * (1.0 - wave2);
    float core = exp(-r * r * 18.0) * 0.48;

    float alpha = clamp((ring1 + ring2) * 0.56 + core, 0.0, 0.85);
    gl_FragColor = vec4(uColor * (0.58 + core * 0.25), alpha * 0.52);
  }
`;

const JOURNEY_ARC_VERTEX = /* glsl */ `
  varying float vT;
  void main() {
    vT = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const JOURNEY_ARC_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform vec3 uStartColor;
  uniform vec3 uEndColor;
  varying float vT;

  void main() {
    float cometHead = fract(uTime * 0.34 + uPhase);
    float dist = fract(cometHead - vT);
    float comet = exp(-dist * 9.5) * smoothstep(0.0, 0.02, 1.0 - dist);
    float baseArc = 0.10 + 0.06 * sin(vT * 3.14159);
    vec3 col = mix(uStartColor, uEndColor, vT) * 0.60;
    col += vec3(0.24, 0.19, 0.10) * comet;
    float alpha = clamp(baseArc + comet * 0.62, 0.0, 0.80);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Volumetric-style vertical light pillars, pulsing footprint ripples, and
 * chronological travel journey arcs for the Footprint ("photo") display mode.
 */
export function createFootprintBeaconLayer(): FootprintBeaconLayer {
  const group = new THREE.Group();
  group.name = "footprint-beacon-layer";
  group.renderOrder = 45;
  group.visible = false;

  const shaderMaterials: THREE.ShaderMaterial[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const otherMaterials: THREE.Material[] = [];

  const clear = () => {
    for (const g of geometries) g.dispose();
    for (const m of shaderMaterials) m.dispose();
    for (const m of otherMaterials) m.dispose();
    geometries.length = 0;
    shaderMaterials.length = 0;
    otherMaterials.length = 0;
    group.clear();
  };

  const setNodes = (nodes: FootprintNode[]) => {
    clear();
    if (!nodes.length) return;

    const maxPhotos = Math.max(1, ...nodes.map((n) => n.photoCount));
    const baseGold = new THREE.Color("#f3c978");
    const topJade = new THREE.Color("#88ecff");
    const coral = new THREE.Color("#f49b89");

    nodes.forEach((node, idx) => {
      const weight = Math.sqrt(Math.max(node.photoCount, 1) / maxPhotos);
      const pillarHeight = 0.42 + weight * 0.95;
      const pillarRadius = 0.028 + weight * 0.024;
      const phase = idx * 0.67;

      // Cylinder oriented along +Z (map up-axis)
      const cylGeom = new THREE.CylinderGeometry(
        pillarRadius * 0.32,
        pillarRadius,
        pillarHeight,
        16,
        1,
        true,
      );
      cylGeom.rotateX(Math.PI / 2);
      cylGeom.translate(0, 0, pillarHeight * 0.5);
      geometries.push(cylGeom);

      const pillarMat = new THREE.ShaderMaterial({
        vertexShader: PILLAR_VERTEX,
        fragmentShader: PILLAR_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: phase },
          uColorBase: { value: baseGold.clone() },
          uColorTop: { value: idx % 2 === 0 ? topJade.clone() : coral.clone() },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      shaderMaterials.push(pillarMat);

      const pillarMesh = new THREE.Mesh(cylGeom, pillarMat);
      pillarMesh.position.copy(node.position);
      pillarMesh.renderOrder = 46;
      group.add(pillarMesh);

      // Crown starlight orb at tip of light pillar
      const orbGeom = new THREE.SphereGeometry(0.032 + weight * 0.018, 14, 14);
      geometries.push(orbGeom);
      const orbMat = new THREE.MeshBasicMaterial({
        color: 0xe8c987,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      otherMaterials.push(orbMat);
      const orbMesh = new THREE.Mesh(orbGeom, orbMat);
      orbMesh.position.set(
        node.position.x,
        node.position.y,
        node.position.z + pillarHeight * 0.92,
      );
      orbMesh.renderOrder = 48;
      group.add(orbMesh);

      // Animated ground pulse ring
      const ringSize = 0.34 + weight * 0.28;
      const ringGeom = new THREE.PlaneGeometry(ringSize, ringSize);
      geometries.push(ringGeom);
      const ringMat = new THREE.ShaderMaterial({
        vertexShader: RING_VERTEX,
        fragmentShader: RING_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: phase * 0.31 },
          uColor: { value: baseGold.clone() },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      shaderMaterials.push(ringMat);
      const ringMesh = new THREE.Mesh(ringGeom, ringMat);
      ringMesh.position.set(node.position.x, node.position.y, node.position.z + 0.015);
      ringMesh.renderOrder = 45;
      group.add(ringMesh);
    });

    // Chronological journey arcs connecting visited nodes
    const sorted = [...nodes].sort((a, b) =>
      (a.lastVisit ?? "0000").localeCompare(b.lastVisit ?? "0000"),
    );

    for (let i = 0; i < sorted.length - 1; i += 1) {
      const from = sorted[i].position;
      const to = sorted[i + 1].position;
      const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
      const dist = from.distanceTo(to);
      mid.z += 0.42 + dist * 0.32;

      const curve = new THREE.QuadraticBezierCurve3(from.clone(), mid, to.clone());
      const arcGeom = new THREE.TubeGeometry(curve, 56, 0.012, 8, false);
      geometries.push(arcGeom);

      const arcMat = new THREE.ShaderMaterial({
        vertexShader: JOURNEY_ARC_VERTEX,
        fragmentShader: JOURNEY_ARC_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: i * 0.27 },
          uStartColor: { value: baseGold.clone() },
          uEndColor: { value: topJade.clone() },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      shaderMaterials.push(arcMat);

      const arcMesh = new THREE.Mesh(arcGeom, arcMat);
      arcMesh.renderOrder = 47;
      group.add(arcMesh);
    }
  };

  const setVisible = (visible: boolean) => {
    group.visible = visible;
  };

  const update = (timeSec: number) => {
    if (!group.visible) return;
    for (const mat of shaderMaterials) {
      if (mat.uniforms.uTime) {
        mat.uniforms.uTime.value = timeSec;
      }
    }
  };

  const dispose = () => {
    clear();
  };

  return { group, setNodes, setVisible, update, dispose };
}
