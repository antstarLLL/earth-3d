import fs from "node:fs";

const util = fs.readFileSync("public/vendor/crimson-loong/00_util.js", "utf8");
const sdf = fs.readFileSync("public/vendor/crimson-loong/10_sdf.js", "utf8");
const dlook = fs.readFileSync("public/vendor/crimson-loong/58_dlook.js", "utf8");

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
// Custom White-Gold Celestial Loong palette inspired by the user's reference artwork
DragonLook.PAL.whiteGold = {
  name: "whiteGold",
  HS: 2.55,
  seed: 20261225,
  env: 1.0,
  body: [0.90, 0.87, 0.80],
  deep: [0.64, 0.56, 0.44],
  flank: [0.94, 0.90, 0.82],
  belly: [0.96, 0.84, 0.56],
  crest: [0.94, 0.72, 0.28],
  skin: [0.58, 0.48, 0.38],
  pit: [0.06, 0.03, 0.02],
  lid: [0.88, 0.82, 0.70],
  mouth: [0.34, 0.06, 0.08],
  gum: [0.54, 0.16, 0.18],
  tongue: [0.76, 0.20, 0.22],
  ivory: [0.98, 0.94, 0.84],
  ivoryRoot: [0.68, 0.52, 0.34],
  ivoryEmis: [0.08, 0.05, 0.02],
  horn0: [0.58, 0.38, 0.12],
  horn1: [1.0, 0.82, 0.42],
  claw: [0.46, 0.32, 0.14],
  clawTip: [0.96, 0.82, 0.48],
  groove: [0.46, 0.38, 0.28],
  accent: [1.0, 0.84, 0.44, 0.38],
  rim: [1.0, 0.84, 0.42, 0.62],
  ember: [3.2, 1.9, 0.55],
  flesh: [1.8, 0.9, 0.25],
  self: [0.22, 0.18, 0.12],
  pearl: [1.0, 0.86, 0.48, 0.42],
  mane: [[0.72, 0.54, 0.24], [0.98, 0.88, 0.64], [1.0, 0.97, 0.90]],
  maneEmis: 0.16,
  maneRim: [0.40, 0.28, 0.12],
  maneSelf: [0.28, 0.22, 0.14],
  maneSpec: 0.048,
  maneThru: 0.22,
  maneLen: 1.32,
  maneHang: 0.94,
  frill: [[0.62, 0.42, 0.16], [0.96, 0.78, 0.38], [1.0, 0.95, 0.82]],
  frillEmis: 0.12,
  frillSelf: [0.16, 0.12, 0.06],
  frillThru: 0.72,
  hornSelf: [0.18, 0.12, 0.04],
  eye: [[0.92, 0.34, 0.04], [1.0, 0.78, 0.22]],
  eyeRing: [1.0, 0.92, 0.62],
  sclera: [0.12, 0.05, 0.02],
  whisker: [0.96, 0.74, 0.30],
  whiskerTip: [1.0, 0.95, 0.78],
  whiskerEmis: [0.26, 0.16, 0.06],
  fire: [6.0, 3.8, 1.0],
  fireCharge: [2.2, 1.2, 0.25],
  wetDark: 0.68,
  edgeThru: 0.42,
};

window.createCrimsonLoongDragon = function createCrimsonLoongDragon(paletteName) {
  const pal = DragonLook.PAL[paletteName || "whiteGold"] || DragonLook.PAL.whiteGold;
  const LEN = 148;
  const RMAX = 3.72;
  const NS = 180;
  const NR = 24;
  const K = RMAX / 3.6;
  const kA = 172 / LEN;

  const look = DragonLook.make(pal);
  const group = new THREE.Group();
  group.name = "crimson-loong-engine";

  const RC = new Float64Array(NR + 1);
  const RS = new Float64Array(NR + 1);
  const RW = new Float64Array(NR + 1);
  for (let j = 0; j <= NR; j++) {
    const phi = (j / NR) * TAU;
    const s = Math.sin(phi);
    RC[j] = Math.cos(phi);
    RS[j] = s;
    RW[j] = s > 0 ? 0.97 + 0.10 * Math.pow(s, 6) : 0.84;
  }
  const rProf0 = keyedLin([
    [0, 0.64], [5, 0.68], [15, 1.0], [38, 1.0], [100, 0.88], [138, 0.56], [160, 0.24], [169, 0.07], [172, 0.02],
  ]);
  const rProf = a => rProf0(a * kA);
  const aOf = i => (LEN * i) / NS;

  const nv = (NS + 1) * (NR + 1);
  const uv = new Float32Array(nv * 2);
  const col = new Float32Array(nv * 3);
  const aK = new Float32Array(nv);
  const idx = [];
  const c = [0, 0, 0];
  let o = 0;
  for (let i = 0; i <= NS; i++) {
    for (let j = 0; j <= NR; j++, o++) {
      const phi = (j / NR) * TAU;
      const a = aOf(i);
      uv[o * 2] = a;
      uv[o * 2 + 1] = j / NR;
      aK[o] = look.bodyColor(a, phi, LEN, c);
      col[o * 3] = c[0];
      col[o * 3 + 1] = c[1];
      col[o * 3 + 2] = c[2];
      if (i < NS && j < NR) {
        const p0 = i * (NR + 1) + j;
        const p1 = p0 + NR + 1;
        idx.push(p0, p1, p0 + 1, p0 + 1, p1, p1 + 1);
      }
    }
  }
  const bodyGeo = new THREE.BufferGeometry();
  for (const [n, sz] of [["position", 3], ["normal", 3], ["aT", 3]]) {
    const at = new THREE.BufferAttribute(new Float32Array(nv * sz), sz);
    at.setUsage(THREE.DynamicDrawUsage);
    bodyGeo.setAttribute(n, at);
  }
  bodyGeo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  bodyGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  bodyGeo.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
  bodyGeo.setIndex(idx);
  const bodyMesh = new THREE.Mesh(bodyGeo, look.bodyMat);
  bodyMesh.frustumCulled = false;
  group.add(bodyMesh);

  const headG = look.head.group;
  group.add(headG);
  for (const w of look.head.world) group.add(w);

  const legs = [];
  for (const [a, side] of [[23 / kA, 1], [23 / kA, -1], [86 / kA, 1], [86 / kA, -1]]) {
    const me = new THREE.Mesh(side > 0 ? look.leg.right : look.leg.left, look.leg.mat);
    me.frustumCulled = false;
    me.matrixAutoUpdate = false;
    legs.push({ a, side, me, ph: a * 0.3 + side });
    group.add(me);
  }

  const maneList = [];
  const r = rng(pal.seed);
  for (let a = 3.5; a < LEN - 1.5; a += 0.65) {
    const tail = sm(LEN - 26, LEN - 3, a);
    const n = tail > 0.3 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      maneList.push({
        a: a + r() * 0.45,
        phi: Math.PI / 2 + (r() - 0.5) * (0.42 + tail * 2.5),
        len: (lerp(4.6, 2.5, sm(3, 40, a)) + tail * 4.5) * (0.72 + r() * 0.55) * K,
        w: (1.0 + r() * 0.75) * K,
        lean: 0.55 + r() * 0.5 + tail * 0.6,
        ph: r(),
      });
    }
  }
  const mg = look.mane.geo;
  const mph = new Float32Array(maneList.length);
  maneList.forEach((m, i) => (mph[i] = m.ph));
  mg.setAttribute("aPh", new THREE.InstancedBufferAttribute(mph, 1));
  const maneMesh = new THREE.InstancedMesh(mg, look.mane.mat, maneList.length);
  maneMesh.frustumCulled = false;
  group.add(maneMesh);

  // Override shared uniforms cleanly so hair/whisker widths scale cleanly for our diorama camera
  DragonLook.SH.pxk.value = 0.0025;

  const C = new Float32Array((NS + 1) * 3);
  const Tt = new Float32Array((NS + 1) * 3);
  const Nn = new Float32Array((NS + 1) * 3);
  const Bb = new Float32Array((NS + 1) * 3);

  function orbitPt(s, t, out) {
    const ang = s * 0.0155;
    const rx = 128 + Math.sin(ang * 2.0 + t * 0.14) * 10;
    const rz = 82 + Math.cos(ang * 3.0 - t * 0.1) * 9;
    const x = Math.cos(ang) * rx - 8;
    const z = Math.sin(ang) * rz;
    const y = 36 + Math.sin(ang * 2.0 + 0.5) * 13 + Math.sin(s * 0.095 - t * 2.4) * 6.5;
    return out.set(x, y, z);
  }

  const st = {
    head: new THREE.Vector3(),
    fwd: new THREE.Vector3(0, 0, 1),
    up: new THREE.Vector3(0, 1, 0),
    mouth: new THREE.Vector3(),
    neck: new THREE.Vector3(),
    roar: 0.25,
    charge: 0.2,
    jaw: 0.22,
    breath: 0,
    glow: 0.28,
    speed: 22,
    s: 0,
    vis: 1,
    aim: 0,
    lid: 0,
    reach: 0.65,
  };

  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), vT = new THREE.Vector3(), vN = new THREE.Vector3(), vB = new THREE.Vector3();
  const prevN = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(), Yv = new THREE.Vector3(), Zv = new THREE.Vector3();
  const mm = new THREE.Matrix4(), mq = new THREE.Quaternion(), ms = new THREE.Vector3(), mp = new THREE.Vector3(), qe = new THREE.Quaternion(), eu = new THREE.Euler();
  const tmpV = new THREE.Vector3();

  function frameAt(a, pos, tan, nor, bin) {
    const f = clamp((a / LEN) * NS, 0, NS - 0.001);
    const i = Math.floor(f), u = f - i, k0 = i * 3, k1 = k0 + 3;
    pos.set(lerp(C[k0], C[k1], u), lerp(C[k0 + 1], C[k1 + 1], u), lerp(C[k0 + 2], C[k1 + 2], u));
    tan.set(lerp(Tt[k0], Tt[k1], u), lerp(Tt[k0 + 1], Tt[k1 + 1], u), lerp(Tt[k0 + 2], Tt[k1 + 2], u)).normalize();
    nor.set(lerp(Nn[k0], Nn[k1], u), lerp(Nn[k0 + 1], Nn[k1 + 1], u), lerp(Nn[k0 + 2], Nn[k1 + 2], u)).normalize();
    bin.set(lerp(Bb[k0], Bb[k1], u), lerp(Bb[k0 + 1], Bb[k1 + 1], u), lerp(Bb[k0 + 2], Bb[k1 + 2], u)).normalize();
  }

  function update(timeSec) {
    G.t = timeSec;
    G.uTime.value = timeSec;
    G.uWind.value = timeSec;
    const headS = 220 + timeSec * 19.5;
    st.s = headS;
    st.jaw = 0.18 + 0.16 * (0.5 + 0.5 * Math.sin(timeSec * 0.9));
    st.roar = 0.22 + 0.18 * (0.5 + 0.5 * Math.sin(timeSec * 0.7));

    prevN.set(0, 1, 0);
    for (let i = 0; i <= NS; i++) {
      const a = aOf(i);
      const s = headS - a;
      orbitPt(s, timeSec, p0);
      orbitPt(s + 1.2, timeSec, p1);
      vT.subVectors(p1, p0).normalize();
      vN.set(0, 1, 0).addScaledVector(vT, -vT.y).normalize();
      if (i > 0) {
        prevN.addScaledVector(vT, -prevN.dot(vT)).normalize();
        vN.lerp(prevN, 0.4).normalize();
      }
      prevN.copy(vN);
      vB.crossVectors(vN, vT).normalize();
      const k = i * 3;
      C[k] = p0.x; C[k + 1] = p0.y; C[k + 2] = p0.z;
      Tt[k] = vT.x; Tt[k + 1] = vT.y; Tt[k + 2] = vT.z;
      Nn[k] = vN.x; Nn[k + 1] = vN.y; Nn[k + 2] = vN.z;
      Bb[k] = vB.x; Bb[k + 1] = vB.y; Bb[k + 2] = vB.z;
    }

    const P = bodyGeo.attributes.position.array;
    const Nr = bodyGeo.attributes.normal.array;
    const AT = bodyGeo.attributes.aT.array;
    let vo = 0;
    const breath = 1 + 0.02 * Math.sin(timeSec * 1.4);
    for (let i = 0; i <= NS; i++) {
      const a = aOf(i), an = a * kA;
      const rr = RMAX * rProf(a) * (an > 8 && an < 60 ? breath : 1);
      const k = i * 3;
      const bx = Bb[k], by = Bb[k + 1], bz = Bb[k + 2];
      const ux = Nn[k], uy = Nn[k + 1], uz = Nn[k + 2];
      const tx = Tt[k], ty = Tt[k + 1], tz = Tt[k + 2];
      for (let j = 0; j <= NR; j++) {
        const cc = RC[j], ss = RS[j], wy = RW[j];
        const nx = cc * bx + ss * ux * wy, ny = cc * by + ss * uy * wy, nz = cc * bz + ss * uz * wy;
        P[vo] = C[k] + nx * rr; P[vo + 1] = C[k + 1] + ny * rr; P[vo + 2] = C[k + 2] + nz * rr;
        const mx = cc * bx + ss * ux / wy, my = cc * by + ss * uy / wy, mz = cc * bz + ss * uz / wy;
        const il = 1 / Math.sqrt(mx * mx + my * my + mz * mz);
        Nr[vo] = mx * il; Nr[vo + 1] = my * il; Nr[vo + 2] = mz * il;
        AT[vo] = tx; AT[vo + 1] = ty; AT[vo + 2] = tz;
        vo += 3;
      }
    }
    bodyGeo.attributes.position.needsUpdate = true;
    bodyGeo.attributes.normal.needsUpdate = true;
    bodyGeo.attributes.aT.needsUpdate = true;

    st.head.set(C[0], C[1], C[2]);
    st.fwd.set(Tt[0], Tt[1], Tt[2]);
    st.up.set(Nn[0], Nn[1], Nn[2]);
    vB.crossVectors(st.up, st.fwd).normalize();
    mm.makeBasis(vB, st.up, st.fwd);
    headG.quaternion.setFromRotationMatrix(mm);
    headG.position.copy(st.head);
    headG.updateMatrixWorld(true);
    st.mouth.copy(look.head.mouthLocal).applyMatrix4(headG.matrixWorld);
    look.head.update(st, timeSec);

    for (let i = 0; i < maneList.length; i++) {
      const m = maneList[i];
      frameAt(m.a, mp, vT, vN, vB);
      const rr = RMAX * rProf(m.a), cc = Math.cos(m.phi), ss = Math.sin(m.phi);
      tmpV.set(0, 0, 0).addScaledVector(vB, cc).addScaledVector(vN, ss);
      mp.addScaledVector(tmpV, rr * 0.93);
      Yv.copy(tmpV).addScaledVector(vT, m.lean).normalize();
      Zv.copy(vT).addScaledVector(Yv, -vT.dot(Yv)).normalize();
      X.crossVectors(Yv, Zv);
      mm.makeBasis(X, Yv, Zv);
      mq.setFromRotationMatrix(mm);
      ms.set(m.w * (0.5 + rr * 0.22), m.len * (0.35 + 0.65 * Math.min(1, rr / 1.2)), m.w * (0.5 + rr * 0.22));
      mm.compose(mp, mq, ms);
      maneMesh.setMatrixAt(i, mm);
    }
    maneMesh.instanceMatrix.needsUpdate = true;

    for (const L of legs) {
      frameAt(L.a, mp, vT, vN, vB);
      const rr = RMAX * rProf(L.a), phi = L.side > 0 ? -0.62 : Math.PI + 0.62;
      mp.addScaledVector(vB, Math.cos(phi) * rr * 0.80).addScaledVector(vN, Math.sin(phi) * rr * 0.70);
      X.copy(vB); Yv.copy(vN); Zv.copy(vT).negate();
      mm.makeBasis(X, Yv, Zv);
      mq.setFromRotationMatrix(mm);
      const pad = 0.25 * Math.sin(timeSec * 1.3 + L.ph);
      const fore = L.a < LEN * 0.3;
      const sw = (fore ? 0.15 : 0.75) + pad;
      const spl = 0.32 + 0.12 * Math.sin(timeSec * 0.9 + L.ph);
      mq.multiply(qe.setFromEuler(eu.set(sw, 0, -L.side * spl)));
      ms.setScalar(K);
      L.me.matrix.compose(mp, mq, ms);
      L.me.matrixWorldNeedsUpdate = true;
    }
  }

  update(0);
  return {
    group,
    update,
    dispose() {
      group.traverse(obj => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material?.dispose();
        }
      });
    }
  };
};
`;

const bundle = `/* Crimson Loong Dragon Engine — adapted from https://github.com/ChetasLua/crimson-loong */\n(function(THREE){\n"use strict";\n${util}\n${shim}\n${sdf}\n${dlook}\n${adapter}\n})(window.__TIANS_THREE__);\n`;
fs.writeFileSync("public/vendor/crimson-loong/crimson-loong-bundle.js", bundle, "utf8");
console.log("Wrote crimson-loong-bundle.js:", (bundle.length / 1024).toFixed(1), "KB");
