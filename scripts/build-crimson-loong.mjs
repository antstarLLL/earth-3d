import fs from "node:fs";

const util = fs.readFileSync("public/vendor/crimson-loong/00_util.js", "utf8");
const sdf = fs.readFileSync("public/vendor/crimson-loong/10_sdf.js", "utf8");
const dlook = fs.readFileSync("public/vendor/crimson-loong/58_dlook.js", "utf8");
const body = fs.readFileSync("scripts/loong-body.js", "utf8");
const guidance = fs.readFileSync("scripts/loong-guidance.js", "utf8");
const wake = fs.readFileSync("scripts/loong-wake.js", "utf8");

const shim = `
// Clean zero-side-effect GLSL shim (does NOT mutate global THREE.ShaderChunk or Material.prototype)
const GLSL_NOISE = \`
#ifndef CL_NOISE
#define CL_NOISE
#define SUN_DIR vec3(0.558, 0.423, 0.714)
float hash11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash31(vec3 p3){ p3 = fract(p3*.1031); p3 += dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3 hash33(vec3 p3){ p3 = fract(p3*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x), mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x), mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm2(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise3(p); p=p*2.03+vec3(17.1,9.2,5.3); a*=.5; } return s; }
#endif
\`;

const GLSL_WIND = \`
#ifndef CL_WIND
#define CL_WIND
uniform float uWind; uniform float uGust;
vec3 clWind(vec3 wp, float w){
  float ph = uWind, g = 0.30 + 1.5 * uGust;
  float a = sin(ph * 1.25 + wp.x * 0.11 + wp.z * 0.07) * 0.55 + sin(ph * 2.9 + wp.z * 0.33 + wp.y * 0.21) * 0.28;
  float fl = sin(ph * 7.3 + wp.x * 2.1 + wp.y * 1.7 + wp.z * 1.3) * 0.06 * (0.6 + 2.0 * uGust);
  return w * (vec3(-0.80, 0.06, 0.32) * (a * g + 0.35 * uGust) + vec3(fl, fl * 0.6, -fl));
}
#endif
\`;

const GLSL_FOG = \`
#ifndef CL_FOG_SHIM
#define CL_FOG_SHIM
float clSunAt(vec3 wp){ return 1.0; }
vec3 clSun(vec3 wp){ return vec3(1.0); }
vec3 clSunK(vec3 wp, out float so){ so = 0.0; return vec3(1.0); }
vec3 clFog(vec3 col, vec3 wp, vec3 cam){ return col; }
#endif
\`;

const Post = { H: 800 };
G.camera = { fov: 45, position: new THREE.Vector3(0, 140, 240) };

function patch(mat, fn, key) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = G.uTime;
    sh.uniforms.uWind = G.uWind;
    sh.uniforms.uGust = G.uGust;
    const api = {
      sh,
      v: (a, b) => { sh.vertexShader = sh.vertexShader.replace(a, b); },
      f: (a, b) => { sh.fragmentShader = sh.fragmentShader.replace(a, b); },
      vHead: s => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\\n" + s); },
      fHead: s => { sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\\n" + s); },
    };
    api.vHead("varying vec3 vFogW;");
    api.fHead("varying vec3 vFogW;\\n" + GLSL_FOG);
    sh.vertexShader = sh.vertexShader.replace(
      "#include <fog_vertex>",
      "#include <fog_vertex>\\n{ vec4 clFW = vec4(transformed, 1.0);\\n#ifdef USE_INSTANCING\\n clFW = instanceMatrix * clFW;\\n#endif\\n vFogW = (modelMatrix * clFW).xyz; }"
    );
    fn(api);
  };
  mat.customProgramCacheKey = () => "cl_" + key;
  return mat;
}
`;

const adapter = `
// Linear RGB for the map's moonlit jade and gilt palette
DragonLook.PAL.whiteGold = {
  name: "whiteGold",
  HS: 5.45,
  seed: 20261225,
  env: 1.0,
  body: [1.08, 1.06, 0.92],
  deep: [0.14, 0.43, 0.45],
  flank: [0.65, 0.84, 0.82],
  belly: [1.12, 0.76, 0.35],
  crest: [1.52, 0.60, 0.09],
  skin: [0.19, 0.095, 0.046],
  pit: [0.06, 0.03, 0.02],
  lid: [0.31, 0.13, 0.035],
  mouth: [0.34, 0.06, 0.08],
  gum: [0.54, 0.16, 0.18],
  tongue: [0.76, 0.20, 0.22],
  ivory: [0.98, 0.94, 0.84],
  ivoryRoot: [0.68, 0.52, 0.34],
  ivoryEmis: [0.08, 0.05, 0.02],
  horn0: [0.50, 0.16, 0.026],
  horn1: [2.35, 1.28, 0.33],
  claw: [1.52, 0.63, 0.11],
  clawTip: [1.86, 1.22, 0.53],
  groove: [0.19, 0.33, 0.33],
  accent: [1.22, 0.68, 0.20, 0.39],
  rim: [1.24, 0.62, 0.19, 0.58],
  ember: [0.75, 0.36, 0.09],
  flesh: [1.8, 0.9, 0.25],
  self: [0.17, 0.16, 0.12],
  pearl: [0.32, 0.85, 0.98, 0.45],
  mane: [[0.32, 0.082, 0.009], [1.42, 0.55, 0.088], [1.70, 1.26, 0.58]],
  maneEmis: 0.30,
  maneRim: [0.46, 0.22, 0.05],
  maneSelf: [0.36, 0.27, 0.12],
  maneSpec: 0.06,
  maneThru: 0.24,
  maneLen: 1.32,
  maneHang: 0.78,
  frill: [[0.05, 0.24, 0.24], [0.20, 0.75, 0.64], [1.35, 0.89, 0.32]],
  frillEmis: 0.12,
  frillSelf: [0.16, 0.12, 0.06],
  frillThru: 0.72,
  hornSelf: [0.29, 0.23, 0.10],
  eye: [[0.008, 0.34, 0.25], [0.16, 1.38, 0.68]],
  eyeRing: [1.38, 0.88, 0.22],
  sclera: [0.12, 0.05, 0.02],
  whisker: [1.50, 0.63, 0.09],
  whiskerTip: [1.84, 1.44, 0.64],
  whiskerEmis: [0.62, 0.29, 0.05],
  fire: [6.0, 3.8, 1.0],
  fireCharge: [2.2, 1.2, 0.25],
  wetDark: 0.68,
  edgeThru: 0.42,
};

window.createCrimsonLoongDragon = function createCrimsonLoongDragon(paletteName) {
  const pal = DragonLook.PAL[paletteName] || DragonLook.PAL.whiteGold;
  // Scale the rig in place. Orbit and camera inputs stay in map units.
  const size = 1.25;
  const LEN = 218, NS = 320, step = LEN / NS;
  // Neck, shoulders, waist, hips and the tapered core of the tail fan.
  const radius = keyed([
    [0, 3.75], [14, 3.25], [32, 4.6], [68, 4.05], [94, 3.68],
    [122, 4.1], [165, 2.95], [193, 1.76], [216, 0.4], [LEN, 0.04],
  ]);
  const look = DragonLook.make(pal);
  const group = new THREE.Group();
  group.name = "crimson-loong-engine";
  group.scale.setScalar(size);
  const phase = { value: 0 };
  const boost = { value: 0 };
  const seasons = { value: new THREE.Vector4(0, 0, 0, 0) };
  const pilot = { position: new THREE.Vector3(), heading: 0, bank: 0, forward: null };
  const orientation = new THREE.Quaternion();
  let tourMix = 0, rollStart = -Infinity;
  let flying = false;
  const { mesh, frames } = makeLoongBody(LEN, NS, radius, pal.seed, phase, boost, seasons);
  const spine = frames.image.data;
  const head = look.head.group;
  const guide = makeLoongGuidance(spine, step, NS);
  const gaze = new THREE.Vector3();
  let lastTime = 0, offset = 0, yaw = 0, pitch = 0;
  head.add(makeBrowJewel(DragonLook.HS0));
  // Paired double-ring golden filigree cuffs seating each antler root into the skull.
  {
    const cuffMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(1.42, 0.84, 0.24),
      metalness: 0.72,
      roughness: 0.24,
      emissive: new THREE.Color(0.28, 0.14, 0.03),
    });
    const hs = DragonLook.HS0;
    const upY = new THREE.Vector3(0, 1, 0);
    for (const sgn of [-1, 1]) {
      const p0 = new THREE.Vector3(sgn * 0.50, 0.58, -0.66).multiplyScalar(hs);
      const p1 = new THREE.Vector3(sgn * 0.62, 1.30, -0.72).multiplyScalar(hs);
      const dir = new THREE.Vector3().subVectors(p1, p0).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(upY, dir);
      for (const [offset, rMajor, rTube] of [[0.14, 0.31, 0.048], [0.34, 0.27, 0.034]]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rMajor * hs, rTube * hs, 10, 24), cuffMat);
        ring.name = "loong-horn-cuff";
        ring.position.copy(p0).addScaledVector(dir, offset * hs);
        ring.quaternion.copy(quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
        head.add(ring);
      }
    }
  }
  group.add(mesh, head, ...look.head.world);

  const legs = [];
  for (const a of [33, 122]) {
    for (const side of [1, -1]) {
      const limb = new THREE.Mesh(side > 0 ? look.leg.right : look.leg.left, look.leg.mat);
      legs.push({ a, side, limb });
      group.add(limb);
    }
  }

  const locks = [], random = rng(pal.seed);
  for (let a = 6.5; a < LEN - 5; a += 0.90) {
    const tail = sm(LEN - 42, LEN - 8, a);
    const shoulder = 1 - sm(18, 62, a);
    const hip = sm(104, 122, a) * (1 - sm(122, 146, a));
    const accent = Math.max(shoulder, hip * 0.65);
    for (const side of [-1, 1]) {
      locks.push({
        a: a + random() * 0.55,
        phi: Math.PI / 2 + side * (0.10 + random() * (0.28 + accent * 0.26 + tail * 2.55)),
        length: (lerp(6.8, 16.5, shoulder) + hip * 6.5 + tail * 13.5) * (0.78 + random() * 0.52),
        width: (1.42 + random() * 1.15) * (0.94 + accent * 0.18),
        phase: random(),
      });
    }
  }
  // The elbow tufts share the crest draw call. Keep their local rest
  // transforms so the hair follows both the shoulder and the wrist swing.
  const tufts = [];
  const tuft = new THREE.Object3D();
  for (const { side, limb } of legs) {
    for (let i = 0; i < 11; i++) {
      const f = i / 10;
      tuft.position.set(side * (1.70 + 0.85 * random()), -1.85 - f * 2.65, -1.35 + 0.45 * random());
      tuft.rotation.set(-0.60 - 0.68 * f, -side * (0.18 + 0.14 * random()), -side * (0.48 + 0.18 * f));
      tuft.scale.set(0.84, 3.25 + 1.95 * random(), 0.84);
      tuft.updateMatrix();
      tufts.push({ limb, local: tuft.matrix.clone(), phase: random() });
    }
  }
  const hair = look.mane.geo;
  hair.setAttribute("aPh", new THREE.InstancedBufferAttribute(Float32Array.from([...locks, ...tufts], m => m.phase), 1));
  const mane = new THREE.InstancedMesh(hair, look.mane.mat, locks.length + tufts.length);
  mane.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mane);
  const effects = makeLoongWake(group, frames, pal.seed);

  // Alternate between a long glide and a short climb. Sample the same
  // gesture progressively later down the spine, keeping its length fixed.
  const beatAt = t => 0.76 * t - 1.38;
  const surgeAt = beat => (0.5 + 0.5 * Math.cos(beat)) ** 4;
  function bearing(t) {
    const beat = beatAt(t);
    return 0.92 + offset + 0.235 * t + 0.11 * Math.sin(beat) + 0.012 * Math.sin(2 * beat);
  }
  function orbit(angle, t, lag, out) {
    const bankWave = 1.87 * t - 6.1 * lag;
    const flick = sm(1.1, 2.0, lag);
    const sway = 10 * Math.sin(5 * angle - 0.47 * t) + 4 * Math.sin(3 * angle + 0.17 * t)
      + (3.2 + 5.6 * flick) * Math.sin(bankWave);
    const climb = surgeAt(beatAt(t) - 1.65 * lag - 0.44);
    const lift = 8 * Math.sin(5 * angle - 0.53 * t + 1.6) + 4 * Math.sin(2 * angle + 0.7)
      + (4 + 4.8 * flick) * Math.sin(bankWave + 0.85) + 12 * climb;
    // Ease the sweeping tail inward on the near pass to clear the lower frame.
    const x = Math.cos(angle), z = Math.sin(angle);
    const near = (12 - 10 * flick) * Math.max(0, z) ** 2;
    const far = 5 * Math.min(0, z) ** 2;
    return out.set((116 + sway) * x - 5, 37 + lift, (84 + sway) * z + near + far).divideScalar(size);
  }

  const fwd = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3();
  const centre = new THREE.Vector3(), next = new THREE.Vector3(), prev = new THREE.Vector3();
  const basis = new THREE.Matrix4(), root = new THREE.Object3D();
  const st = {
    fwd: new THREE.Vector3(), up: new THREE.Vector3(), wind: new THREE.Vector3(),
    roar: 0, charge: 0.14, jaw: 0, breath: 0, glow: 0, speed: 19, s: 0, vis: 1,
  };

  function updateSpine(t) {
    const lead = bearing(t);
    let angle = lead;
    orbit(angle, t, 0, centre);
    orbit(angle + 0.008, t, -0.008, prev);
    for (let i = 0; i <= NS; i++) {
      // Correct the angular step to keep the distance between rings fixed,
      // even at the tight ends of the ellipse.
      const lag = lead - angle;
      orbit(angle - 0.008, t, lag + 0.008, next);
      const delta = 0.008 * step / next.distanceTo(centre);
      orbit(angle - delta, t, lag + delta, next);
      fwd.subVectors(prev, next).normalize();
      side.set(fwd.z, 0, -fwd.x).normalize();
      const bank = 0.37 * Math.sin(4 * angle - 0.43 * t) + 0.17 * Math.sin(1.87 * t - 6.1 * lag + 1) + 0.16;
      side.applyAxisAngle(fwd, bank);
      up.crossVectors(fwd, side);
      basis.makeBasis(side, up, fwd).setPosition(centre).toArray(spine, i * 16);
      angle -= delta;
      prev.copy(centre);
      centre.copy(next);
    }
    frames.needsUpdate = true;
  }

  function readFrame(a) {
    const s = a / step, i = Math.floor(s), k = i * 16;
    const m = basis.elements;
    for (let j = 0; j < 16; j++) m[j] = lerp(spine[k + j], spine[k + 16 + j], s - i);
    basis.extractBasis(side, up, fwd);
    centre.setFromMatrixPosition(basis);
  }

  function update(timeSec, viewer, fov, height, input = {}) {
    const dt = clamp(timeSec - lastTime, 0, 0.05);
    lastTime = timeSec;
    const { target, lookAt, tour, rest = 0 } = input;
    const nodAge = tour?.nodAge ?? input.nodAge ?? Infinity;
    if (tour && tour.rollAge < 2.15) rollStart = timeSec - tour.rollAge;
    const flight = input.flight ? pilot : null;
    const route = input.flight || tour;
    const oldMix = tourMix;
    tourMix = flight ? 0 : clamp(tourMix + (tour ? dt : -dt) / 1.48, 0, 1);
    const scale = size * (input.flight?.scale ?? 1 - 0.56 * sm(0, 1, tourMix));
    if (route) {
      pilot.forward = tour?.forward;
      pilot.heading = route.heading ?? 0;
      pilot.position.copy(route.position).divideScalar(scale);
      pilot.bank = route.bank;
    }
    if (!!flight !== flying) {
      flying = !!flight;
      guide.switchWorld(timeSec, flight);
      effects.reset();
      rollStart = -Infinity;
      yaw = pitch = 0;
    }
    const rollAge = Math.min(input.rollAge ?? Infinity, timeSec - rollStart);
    boost.value = input.flight?.boost ?? tour?.roar ?? 0;
    if (input.seasons) seasons.value.copy(input.seasons);
    else seasons.value.set(0, 0, 0, 0);
    const nod = sm(0, 0.24, nodAge) * (1 - sm(0.34, 0.95, nodAge));
    const flourish = sm(0, 0.38, rollAge) * (1 - sm(1.2, 2.1, rollAge));
    if (viewer) {
      G.camera.position.copy(viewer).divideScalar(scale);
      G.camera.fov = fov;
      Post.H = height;
    }
    G.t = G.uTime.value = G.uWind.value = timeSec;
    const beat = beatAt(timeSec), surge = surgeAt(beat);
    phase.value = beat;
    G.uGust.value = 0.14 + 0.40 * surge + 0.09 * Math.sin(1.75 * timeSec);
    offset -= 0.17 * rest * dt;
    offset += guide.begin(timeSec, target || route, bearing(timeSec));
    if (!flight && oldMix !== tourMix) effects.translate(guide.resize(group.scale.x / scale));
    group.scale.setScalar(scale);
    updateSpine(timeSec);
    const chase = guide.apply(timeSec, dt, target, rollAge, route ? pilot : null, sm(0, .46, tourMix));
    readFrame(0);

    // Use a short look-ahead for the gaze and a centred difference for
    // relative wind. Both stay continuous when the rendering rate changes.
    const h = 0.25;
    orbit(bearing(timeSec - h), timeSec - h, 0, prev);
    orbit(bearing(timeSec + h), timeSec + h, 0, next);
    const speed = size * prev.distanceTo(next) / (2 * h);
    st.wind.subVectors(prev, next).normalize().lerp(gaze.copy(fwd).negate(), chase).normalize();
    // Project the shared map wind into the Y-up rig before bending both
    // the whisker tubes and the head mane in the relative airflow.
    if (input.wind) {
      const gust = .54 + .095 * Math.sin(timeSec * 1.7);
      st.wind.x += input.wind.x * gust;
      st.wind.z -= input.wind.y * gust;
      st.wind.normalize();
    }
    st.speed = lerp(11 + 15 * sm(13, 43, speed), 28, chase);
    const flow = sm(3, 26, st.speed);
    effects.update(timeSec, 0.6 * surge + 0.4 * flow + 1.2 * flourish + 0.6 * nod + boost.value, rollAge);
    // The mane shader works in the Z-up map frame, unlike the Y-up rig.
    look.U.air.value.set(st.wind.x, -st.wind.z, st.wind.y, flow * 0.52);
    const recoil = look.U.lag.value;
    recoil.addVectors(prev, next).addScaledVector(centre, -2);
    recoil.set(-recoil.x, recoil.z, -recoil.y).multiplyScalar((1 - chase) * size / (h * h * 70)).clampLength(0, 0.34);

    const turn = (1 - chase) * clamp(next.sub(centre).normalize().dot(side), -0.6, 0.6);
    const glance = Math.sin(1.33 * timeSec) * (1 - surge) * (1 - chase);
    const focus = tour?.focus || lookAt || target;
    if (focus) gaze.copy(focus).divideScalar(tour ? scale : 1).sub(centre).normalize().multiplyScalar(tour?.attention ?? 1);
    const ease = 1 - Math.exp(-7 * dt);
    yaw = lerp(yaw, focus ? clamp(gaze.dot(side) * 0.72, -0.68, 0.68) : 0, ease);
    pitch = lerp(pitch, focus ? clamp(-gaze.dot(up) * 0.55, -0.46, 0.46) : 0, ease);
    head.position.copy(centre);
    orientation.copy(head.quaternion);
    head.quaternion.setFromRotationMatrix(basis);
    head.rotateY(0.14 * (1 - chase) + 0.44 * turn + 0.21 * glance + yaw);
    head.rotateX(pitch + (tour?.pitch ?? 0) - nod * 0.46 - 0.12 + 0.44 * fwd.y - 0.19 * surge - 0.10 * Math.sin(1.76 * timeSec));
    head.rotateZ(-0.26 * turn - 0.12 * glance + (tour?.tilt ?? 0));
    // Cushion rapid changes in heading without damping a deliberate roll.
    if (tour || tourMix) {
      const limit = (rollAge < 1.4 ? 9 : 5) * dt;
      const blend = Math.min(1 - Math.exp(-13 * dt), limit / Math.max(1e-5, orientation.angleTo(head.quaternion)));
      // Ease out of the tracking lag as the free-roaming pose takes over.
      const tracking = tour ? blend : lerp(1, blend, sm(0, .55, tourMix));
      head.quaternion.copy(orientation.slerp(head.quaternion, tracking));
    }
    head.updateMatrix();
    st.fwd.set(0, 0, 1).applyQuaternion(head.quaternion);
    st.up.set(0, 1, 0).applyQuaternion(head.quaternion);
    st.lid = sm(0, 0.07, nodAge) * (1 - sm(0.10, 0.24, nodAge));
    st.eyeYaw = yaw + 0.35 * turn + 0.22 * glance;
    st.eyePitch = pitch - 0.18 * surge;
    const exhale = 0.5 + 0.5 * Math.sin(timeSec * 2.15 - 0.6);
    // Crisp two-state mouth cycle:
    //   0.00..0.46  tightly closed, serene regal glide
    //   0.46..0.58  snappy opening into full roar
    //   0.58..0.80  wide-open roar hold (showing fangs, tongue & golden throat glow)
    //   0.80..0.92  smooth crisp close back to shut
    const mCycle = ((timeSec + 1.8) % 7.6) / 7.6;
    const roarCycle = sm(0.46, 0.58, mCycle) * (1 - sm(0.80, 0.92, mCycle));
    const jawTarget = Math.max(roarCycle, nod * 0.95, tour?.roar ?? 0);
    st.jaw = Math.min(1, jawTarget);
    st.roar = st.jaw;
    st.breath = 0.06 * exhale * (1 - st.jaw) + 0.92 * st.jaw;
    st.charge = 0.06 + 0.42 * st.jaw + 0.14 * surgeAt(beat + 0.45);
    st.glow = 0.18 + 0.58 * st.jaw + nod * 0.28 + flourish * 0.24 + 0.22 * surge;
    head.rotateX(-0.14 * st.jaw);
    look.head.update(st, timeSec);

    for (let i = 0; i < locks.length; i++) {
      const lock = locks[i];
      readFrame(lock.a);
      const c = Math.cos(lock.phi), s = Math.sin(lock.phi);
      const r = radius(lock.a);
      root.position.copy(centre).addScaledVector(side, c * r).addScaledVector(up, s * r * 0.94);
      // +Y sprouts from the skin, +Z combs toward the tail.
      up.multiplyScalar(s).addScaledVector(side, c);
      fwd.negate();
      side.crossVectors(up, fwd);
      root.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, fwd));
      root.scale.set(lock.width, lock.length, lock.width);
      root.updateMatrix();
      mane.setMatrixAt(i, root.matrix);
    }

    for (const { a, side: sign, limb } of legs) {
      readFrame(a);
      const r = radius(a);
      const fore = a < LEN / 2;
      const stroke = timeSec * 1.57 - a * 0.044 + sign * 1.4;
      const reach = surgeAt(beat - a * 0.013);
      limb.position.copy(centre).addScaledVector(side, sign * r * 0.78).addScaledVector(up, -0.31 * r);
      limb.quaternion.setFromRotationMatrix(basis);
      limb.rotateZ(sign * (0.49 + 0.22 * Math.cos(stroke) - 0.16 * reach));
      limb.rotateY(sign * 0.15 * Math.sin(stroke + 0.75));
      limb.rotateX((fore ? -0.21 - 0.45 * reach : 0.74 + 0.34 * reach) + 0.35 * Math.sin(stroke));
      limb.scale.setScalar(fore ? 1.55 : 1.44);
      limb.updateMatrix();
    }
    for (let i = 0; i < tufts.length; i++) {
      const { limb, local } = tufts[i];
      mane.setMatrixAt(locks.length + i, basis.multiplyMatrices(limb.matrix, local));
    }
    mane.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    head,
    spine,
    update,
    dispose() {
      effects.dispose();
      frames.dispose();
      const geometries = new Set(), materials = new Set();
      group.traverse(obj => {
        if (!obj.isMesh && !obj.isPoints) return;
        if (obj.isInstancedMesh) obj.dispose();
        geometries.add(obj.geometry);
        materials.add(obj.material);
      });
      geometries.forEach(g => g.dispose());
      materials.forEach(m => m.dispose());
    },
  };
};
`;

const bundle = `/* Crimson Loong Dragon Engine — adapted from https://github.com/ChetasLua/crimson-loong */\n(function(THREE){\n"use strict";\n${util}\n${shim}\n${sdf}\n${dlook}\n${body}\n${wake}\n${guidance}\n${adapter}\n})(window.__TIANS_THREE__);\n`;
fs.writeFileSync("public/vendor/crimson-loong/crimson-loong-bundle.js", bundle, "utf8");
console.log("Wrote crimson-loong-bundle.js:", (bundle.length / 1024).toFixed(1), "KB");
