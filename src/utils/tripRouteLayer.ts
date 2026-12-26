import * as THREE from "three";
import { createChinaProjection, lngLatToXY } from "@/utils/geoProjection";
import type { TripRouteResult } from "@/lib/mapProvider";

export type TripRouteLayerHandle = {
  group: THREE.Group;
  setRoute: (route: TripRouteResult | null) => void;
  update: (timeSec: number) => void;
  clear: () => void;
  dispose: () => void;
};

const ROUTE_VERTEX = /* glsl */ `
  attribute float aT;
  varying float vT;
  void main() {
    vT = aT;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ROUTE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vT;

  void main() {
    float flow = fract(vT * 3.0 - uTime * 0.55);
    float band = smoothstep(0.0, 0.25, flow) * smoothstep(1.0, 0.55, flow);
    float pulse = band * sqrt(max(band, 0.0));
    float hd = fract(vT - uTime * 0.26) - 0.5;
    float head = exp(-hd * hd * 140.0);
    vec3 col = mix(uColorA, uColorB, vT);
    col = col * (0.95 + 0.55 * pulse) + vec3(1.5, 1.2, 0.65) * head * 0.95;
    float alpha = 0.85 + 0.15 * pulse;
    gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(2.8)), clamp(alpha, 0.0, 1.0));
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
    float d = length(vUv - 0.5) * 2.0;
    float wave = fract(uTime * 0.62 + uPhase);
    float dw = d - wave;
    float ring = exp(-dw * dw * 90.0) * (1.0 - wave);
    float core = exp(-d * d * 18.0) * 0.85;
    float alpha = clamp(ring * 0.85 + core, 0.0, 1.0);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(clamp(uColor * (1.0 + 0.35 * core), vec3(0.0), vec3(2.8)), alpha);
  }
`;

function createStopLabelSprite(text: string, isEndpoint: boolean): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = "600 24px system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif";
    const metrics = ctx.measureText(text);
    const padX = 18;
    const w = Math.min(244, Math.max(76, metrics.width + padX * 2));
    const h = 42;
    const x = (canvas.width - w) / 2;
    const y = (canvas.height - h) / 2;

    ctx.fillStyle = isEndpoint ? "rgba(18, 28, 36, 0.90)" : "rgba(14, 24, 32, 0.82)";
    ctx.strokeStyle = isEndpoint ? "rgba(244, 200, 108, 0.85)" : "rgba(94, 224, 198, 0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 21);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isEndpoint ? "#ffe8b4" : "#b9fff0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.68, 0.17, 1);
  sprite.renderOrder = 65;
  return sprite;
}

/**
 * Renders an animated 3D glowing trip route (polyline + start/waypoint/end beacons + label sprites)
 * projected directly onto China's relief map local coordinates.
 */
export function createTripRouteLayer(): TripRouteLayerHandle {
  const group = new THREE.Group();
  group.name = "china-trip-route-layer";
  group.renderOrder = 52;

  const projection = createChinaProjection();
  let geometries: THREE.BufferGeometry[] = [];
  let materials: THREE.Material[] = [];
  let textures: THREE.Texture[] = [];
  let routeMat: THREE.ShaderMaterial | null = null;
  let ringMats: THREE.ShaderMaterial[] = [];
  let travellerMesh: THREE.Mesh | null = null;
  let activeCurve: THREE.CatmullRomCurve3 | null = null;

  const clear = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    geometries = [];
    materials = [];
    textures = [];
    ringMats = [];
    routeMat = null;
    travellerMesh = null;
    activeCurve = null;
    group.clear();
  };

  const setRoute = (route: TripRouteResult | null) => {
    clear();
    if (!route || route.path.length < 2) return;

    const baseHeight = 0.50;
    const pts3: THREE.Vector3[] = [];
    for (let i = 0; i < route.path.length; i += 1) {
      const p = route.path[i];
      const xy = lngLatToXY(projection, p.lng, p.lat);
      if (!xy) continue;
      const frac = i / Math.max(1, route.path.length - 1);
      // Graceful arch clearing Yunnan/Sichuan/Qinghai peaks
      const arcLift = Math.sin(frac * Math.PI) * Math.min(0.36, Math.max(0.14, route.distanceKm / 3600));
      pts3.push(new THREE.Vector3(xy[0], xy[1], baseHeight + arcLift));
    }
    if (pts3.length < 2) return;

    const curve = new THREE.CatmullRomCurve3(pts3, false, "catmullrom", 0.45);
    activeCurve = curve;

    // Main glowing energy tube
    const segs = Math.min(220, Math.max(64, pts3.length * 2));
    const tubeGeom = new THREE.TubeGeometry(curve, segs, 0.036, 8, false);
    const posAttr = tubeGeom.attributes.position;
    const aT = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i += 1) {
      aT[i] = Math.floor(i / 9) / segs;
    }
    tubeGeom.setAttribute("aT", new THREE.BufferAttribute(aT, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: ROUTE_VERTEX,
      fragmentShader: ROUTE_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color("#4ee6c4") },
        uColorB: { value: new THREE.Color("#f8cb6a") },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const tubeMesh = new THREE.Mesh(tubeGeom, mat);
    tubeMesh.renderOrder = 52;
    group.add(tubeMesh);
    geometries.push(tubeGeom);
    materials.push(mat);
    routeMat = mat;

    // Soft travelling comet beacon along the route
    const orbGeom = new THREE.SphereGeometry(0.052, 16, 12);
    const orbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#fff0c0"),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const orb = new THREE.Mesh(orbGeom, orbMat);
    orb.renderOrder = 56;
    group.add(orb);
    geometries.push(orbGeom);
    materials.push(orbMat);
    travellerMesh = orb;

    // Stop beacons: vertical light pillar + pulsing base ring + label sprite
    route.stops.forEach((stop, idx) => {
      const xy = lngLatToXY(projection, stop.location.lng, stop.location.lat);
      if (!xy) return;
      const isStart = idx === 0;
      const isEnd = idx === route.stops.length - 1;
      const isEndpoint = isStart || isEnd;
      const hex = isStart ? "#4ee6c4" : isEnd ? "#f8c860" : "#8fdfff";
      const pillarH = isEndpoint ? 0.68 : 0.48;

      const pillarGeom = new THREE.CylinderGeometry(0.012, 0.028, pillarH, 10, 1, true);
      pillarGeom.rotateX(Math.PI / 2);
      const pillarMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex),
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const pillar = new THREE.Mesh(pillarGeom, pillarMat);
      pillar.position.set(xy[0], xy[1], baseHeight + pillarH * 0.5 - 0.16);
      pillar.renderOrder = 53;
      group.add(pillar);
      geometries.push(pillarGeom);
      materials.push(pillarMat);

      const ringGeom = new THREE.PlaneGeometry(isEndpoint ? 0.48 : 0.34, isEndpoint ? 0.48 : 0.34);
      const ringMat = new THREE.ShaderMaterial({
        vertexShader: RING_VERTEX,
        fragmentShader: RING_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: idx * 0.31 },
          uColor: { value: new THREE.Color(hex) },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.position.set(xy[0], xy[1], baseHeight + 0.01);
      ring.renderOrder = 54;
      group.add(ring);
      geometries.push(ringGeom);
      materials.push(ringMat);
      ringMats.push(ringMat);

      const tag = isStart ? `起 · ${stop.name}` : isEnd ? `终 · ${stop.name}` : stop.name;
      const sprite = createStopLabelSprite(tag, isEndpoint);
      sprite.position.set(xy[0], xy[1], baseHeight + pillarH + 0.14);
      group.add(sprite);
      if (sprite.material.map) textures.push(sprite.material.map);
      materials.push(sprite.material);
    });
  };

  const update = (timeSec: number) => {
    if (routeMat) routeMat.uniforms.uTime.value = timeSec;
    for (const rm of ringMats) rm.uniforms.uTime.value = timeSec;
    if (travellerMesh && activeCurve) {
      const u = (timeSec * 0.22) % 1;
      activeCurve.getPointAt(u, travellerMesh.position);
    }
  };

  return {
    group,
    setRoute,
    update,
    clear,
    dispose: clear,
  };
}
