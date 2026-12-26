import * as THREE from "three";

export type DragonIntent = {
  target: THREE.Vector3 | null;
  lookAt: THREE.Vector3 | null;
  nodAge: number;
  rollAge: number;
  rest: number;
};

// Screen-facing jade and two fine gold orbits, in one transparent draw.
// The core stays the same size under the pointer as the map zooms.
function makePearl() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uFade: { value: 0 }, uPulse: { value: 0 },
      uSize: { value: new THREE.Vector2() },
    },
    vertexShader: /* glsl */ `
      uniform vec2 uSize;
      varying vec2 vP;
      void main() {
        vP = position.xy;
        vec4 center = projectionMatrix * modelViewMatrix * vec4(0., 0., 0., 1.);
        center.xy += vP * uSize * center.w;
        gl_Position = center;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uFade, uPulse;
      varying vec2 vP;
      float ring(float x, float width) {
        return 1. - smoothstep(width, width + .018, abs(x));
      }
      void main() {
        vec2 p = vP;
        float d = length(p);
        float a = d > 1e-4 ? atan(p.y, p.x) : 0.0;
        float t = uTime * 1.15;

        // Palette (linear HDR tuned for bloom balance)
        vec3 goldBright = vec3(1.85, 1.24, 0.44);
        vec3 goldDeep   = vec3(0.92, 0.50, 0.12);
        vec3 jadeCore   = vec3(0.02, 0.78, 0.58);
        vec3 jadeLight  = vec3(0.42, 1.18, 0.94);
        vec3 ivory      = vec3(1.42, 1.28, 0.96);

        // Helper for tilted 3D elliptical armillary orbit (front/back split)
        // Returns vec2(intensity, frontMask)
        float backAlpha = 0.0;
        vec3 backCol = vec3(0.0);
        float frontAlpha = 0.0;
        vec3 frontCol = vec3(0.0);

        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float tilt = fi == 0.0 ? (0.42 + 0.08 * sin(t * 0.4))
                     : fi == 1.0 ? (-0.78 + 0.10 * cos(t * 0.35))
                     : (1.18 + 0.06 * sin(t * 0.5));
          float rx = fi == 0.0 ? 0.50 : fi == 1.0 ? 0.58 : 0.65;
          float ry = fi == 0.0 ? 0.21 : fi == 1.0 ? 0.26 : 0.30;
          float spin = fi == 0.0 ? t * 1.35 : fi == 1.0 ? -t * 0.92 : t * 0.62;
          float cs = cos(tilt), sn = sin(tilt);
          vec2 rp = vec2(cs * p.x + sn * p.y, -sn * p.x + cs * p.y);
          float rpLen = length(rp);
          vec2 safeRp = rpLen > 1e-4 ? rp : vec2(1e-4, 0.0);
          float ed = length(vec2(rp.x / rx, rp.y / ry));
          float approx = abs(ed - 1.0) * mix(ry, rx, abs(rp.x) / max(rpLen, 1e-4));
          float lineW = fi == 0.0 ? 0.0055 : 0.0040;
          float band = 1.0 - smoothstep(lineW, lineW + 0.011, approx);
          float ea = atan(safeRp.y / ry, safeRp.x / rx);
          float dash = 0.52 + 0.48 * sin(ea * (fi == 0.0 ? 2.0 : 3.0) - spin * 2.0);
          float shimmer = band * (0.34 + 0.66 * dash);

          // Comet gem riding each tilted orbit
          float ga = spin + fi * 2.094;
          vec2 gpos = vec2(rx * cos(ga), ry * sin(ga));
          float gd = length(rp - gpos);
          float gemCore = exp(-gd * gd * 1650.0);
          float gemHalo = exp(-gd * gd * 180.0) * 0.42;
          // Soft trailing wake behind each gem
          float da = mod(ga - ea + 6.2831853, 6.2831853);
          float trail = band * exp(-da * 2.4) * smoothstep(0.0, 0.05, da) * 0.92;

          vec3 ringCol = mix(goldDeep, goldBright, dash * 0.8 + 0.2);
          vec3 gemCol = fi == 1.0 ? mix(jadeLight, ivory, 0.55) : mix(goldBright, ivory, 0.48);

          // Front vs back hemisphere relative to sphere equator (y < 0 is front for positive tilt)
          float isFront = smoothstep(-0.025, 0.025, rp.y * (fi == 1.0 ? 1.0 : -1.0));
          float gFront = smoothstep(-0.025, 0.025, gpos.y * (fi == 1.0 ? 1.0 : -1.0));

          float rBack = shimmer * 0.52 * (1.0 - isFront) + trail * 0.55 * (1.0 - isFront);
          float rFront = shimmer * (0.78 + 0.28 * uPulse) * isFront + trail * isFront;
          float gBack = (gemCore + gemHalo) * 0.55 * (1.0 - gFront);
          float gFrontAmt = (gemCore + gemHalo) * gFront;

          backCol += ringCol * rBack + gemCol * gBack;
          backAlpha += rBack + gBack;
          frontCol += ringCol * rFront + gemCol * gFrontAmt;
          frontAlpha += rFront + gFrontAmt;
        }

        // Soft ambient qi-mist corona & tap shockwave rings
        float halo = exp(-5.4 * d * d) * 0.46 + exp(-14.0 * d * d) * 0.34;
        float pulseA = ring(d - (0.38 + 0.52 * (1.0 - uPulse)), 0.004) * uPulse;
        float pulseB = ring(d - (0.30 + 0.44 * (1.0 - uPulse)), 0.002) * uPulse * 0.65;
        vec3 auraCol = mix(jadeCore, goldBright, 0.28 * (0.5 + 0.5 * sin(a * 4.0 - t))) * (0.48 + 0.72 * uPulse) * halo
                     + goldBright * (pulseA + pulseB);

        // Orbiting micro stardust sparks
        float sparks = 0.0;
        for (int k = 0; k < 6; k++) {
          float fk = float(k);
          float sa = fk * 1.0472 + t * (0.45 + 0.14 * mod(fk, 2.0));
          float sr = 0.54 + 0.14 * sin(t * 0.8 + fk * 2.1);
          vec2 sp = vec2(cos(sa), sin(sa)) * sr;
          float sd = length(p - sp);
          float tw = 0.45 + 0.55 * sin(t * 4.2 + fk * 3.7);
          sparks += exp(-sd * sd * 3600.0) * tw;
        }

        // Volumetric translucent Hetian jade core with swirling qi & molten-gold heart
        float coreR = 0.296;
        vec2 q = p / coreR;
        float q2 = dot(q, q);
        float z = sqrt(max(0.0, 1.0 - q2));
        vec3 n = vec3(q, z);

        // Parallax swirling cloud-qi nebula inside the sphere
        vec2 inner = q * 1.35 - n.xy * 0.22;
        float w1 = sin(inner.x * 4.2 + t * 0.9 + sin(inner.y * 3.8 - t * 0.7));
        float w2 = cos(inner.y * 5.0 - t * 0.8 + sin(inner.x * 4.5 + t * 0.6));
        float swirl = 0.5 + 0.5 * sin(w1 * 1.9 + w2 * 1.7 + z * 3.2 - t * 1.1);
        float qi = smoothstep(0.28, 0.92, swirl);

        // Breathing molten-gold inner star heart
        float hd = length(q - vec2(-0.04, 0.05) + 0.03 * vec2(sin(t), cos(t * 1.3)));
        float heartBeat = 0.88 + 0.22 * sin(t * 2.4) + 0.55 * uPulse;
        float heart = exp(-hd * hd * 7.8) * heartBeat;
        float heartStar = exp(-min(abs(q.x), abs(q.y)) * 18.0) * exp(-hd * 5.2) * 0.42 * heartBeat;

        // Lighting: warm key + cool jade bounce + optical Fresnel + crisp double catch-light
        vec3 keyDir = normalize(vec3(-0.48, 0.58, 0.66));
        vec3 fillDir = normalize(vec3(0.62, -0.45, 0.64));
        float keyL = max(0.0, dot(n, keyDir));
        float fillL = max(0.0, dot(n, fillDir));
        float fres = pow(max(1e-5, 1.0 - z), 2.35);

        vec3 core = mix(vec3(0.004, 0.052, 0.068), jadeCore, 0.35 + 0.52 * keyL + 0.24 * qi);
        core = mix(core, jadeLight, qi * (0.28 + 0.34 * z) + fillL * 0.24);
        core += mix(goldBright, ivory, 0.32) * (heart * 0.82 + heartStar);
        core += mix(jadeLight, goldBright, 0.34) * fres * 0.92;
        // Double optical glass catch-lights
        float spec1 = pow(max(1e-5, keyL), 72.0) * 1.95;
        float spec2 = pow(max(1e-5, dot(n, normalize(vec3(0.55, 0.48, 0.68)))), 28.0) * 0.42;
        core += ivory * spec1 + jadeLight * spec2 + uPulse * 0.32 * ivory;

        float ball = 1.0 - smoothstep(coreR - 0.012, coreR + 0.010, d);

        // Beaded gilded filigree bezel cradling the jade core
        float bezelRing = ring(d - (coreR + 0.022), 0.009);
        float fineRing  = ring(d - (coreR + 0.052), 0.003);
        float beads = 0.0;
        for (int b = 0; b < 12; b++) {
          float ba = float(b) * 0.523599 + t * 0.22;
          vec2 bp = vec2(cos(ba), sin(ba)) * (coreR + 0.022);
          float bd = length(p - bp);
          beads += exp(-bd * bd * 3400.0);
        }
        float gilt = bezelRing * 0.88 + fineRing * 0.55 + beads * 0.95;

        // Composite: back halo/orbits -> jade sphere -> gilded bezel -> front orbits -> sparks
        vec3 col = auraCol + backCol + ivory * sparks * 0.95;
        float alpha = clamp(halo + pulseA + pulseB + backAlpha + sparks * 0.72, 0.0, 1.0);
        col = mix(col, core, ball);
        alpha = max(alpha, ball);
        col += mix(goldDeep, goldBright, 0.72) * gilt + frontCol;
        alpha = clamp(alpha + gilt * 0.85 + frontAlpha, 0.0, 1.0);

        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(3.0)), clamp(alpha * uFade, 0.0, 1.0));
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.name = "loong-jade-pearl";
  mesh.visible = false;
  return mesh;
}

type Rig = { group: THREE.Group; head: THREE.Group };
type Grip = { id: number; kind: "head" | "pearl"; x: number; y: number; moved: boolean };

export function createDragonPearl(
  camera: THREE.PerspectiveCamera,
  dom: HTMLCanvasElement,
  onActive: (active: boolean) => void,
) {
  const mesh = makePearl();
  const uniforms = mesh.material.uniforms;
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.93);
  const pointer = new THREE.Vector2(), hit = new THREE.Vector3();
  const headPoint = new THREE.Vector3(), screen = new THREE.Vector3();
  const goal = new THREE.Vector3(), gaze = new THREE.Vector3();
  const intent: DragonIntent = { target: null, lookAt: null, nodAge: Infinity, rollAge: Infinity, rest: 0 };
  let rig: Rig | null = null;
  let enabled = false, active = false, consume = false, grip: Grip | null = null;
  let now = 0, lastMove = 0, expires = 0, lastTap = -10, taps = 0;
  let nod = -10, roll = -10, pulse = -10, lookUntil = 0;
  let lap: { angle: number | null; swept: number } | null = null;
  let swipe: { x: number; y: number; time: number; samples: number } | null = null;
  let swipeUntil = 0;

  function releaseGrip() {
    const held = grip;
    grip = null;
    if (held && dom.hasPointerCapture(held.id)) dom.releasePointerCapture(held.id);
    if (held) dom.style.cursor = "grab";
  }

  function dismiss() {
    releaseGrip();
    swipe = lap = null;
    swipeUntil = 0;
    taps = 0;
    lookUntil = 0;
    if (!active) return false;
    active = false;
    onActive(false);
    return true;
  }

  function place(point: THREE.Vector3, circle = false) {
    mesh.position.set(
      THREE.MathUtils.clamp(point.x, -3.22, 2.78),
      THREE.MathUtils.clamp(point.y, -2.12, 1.97),
      0.93,
    );
    lap = circle ? { angle: null, swept: 0 } : null;
  }

  function summon(point?: THREE.Vector3, circle = false) {
    if (!enabled || !rig) return;
    if (!point) {
      ray.setFromCamera(pointer.set(0, 0.12), camera);
      if (!ray.ray.intersectPlane(plane, hit)) hit.set(0, 0, 0.93);
    }
    place(point ?? hit, circle);
    swipeUntil = 0;
    lastMove = pulse = now;
    expires = now + (circle ? 14 : 10);
    if (!active) onActive(true);
    active = true;
  }

  function locate(event: PointerEvent) {
    const rect = dom.getBoundingClientRect();
    pointer.set(2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height);
    ray.setFromCamera(pointer, camera);
    lastMove = now;
  }

  function distance(point: THREE.Vector3) {
    screen.copy(point).project(camera);
    if (Math.abs(screen.z) > 1) return Infinity;
    return Math.hypot((screen.x - pointer.x) * dom.clientWidth, (screen.y - pointer.y) * dom.clientHeight) / 2;
  }

  function pick(event: PointerEvent) {
    const touch = event.pointerType === "touch";
    if (active && distance(mesh.position) < (touch ? 33 : 24)) return "pearl";
    const d = distance(headPoint);
    if (d < 132 && ray.ray.intersectPlane(plane, hit)) {
      gaze.copy(hit);
      lookUntil = now + 0.7;
    }
    if (d < (touch ? 36 : 28)) return "head";
    return null;
  }

  // Capture before OrbitControls sees the press. A normal map gesture never
  // switches ownership just because it crosses the moving pearl.
  function down(event: PointerEvent) {
    if (!enabled || !rig || !event.isPrimary || event.button !== 0) return;
    locate(event);
    swipe = null;
    swipeUntil = 0;
    const kind = pick(event);
    consume = !!kind;
    if (!kind) return;
    grip = { id: event.pointerId, kind, x: event.clientX, y: event.clientY, moved: false };
    dom.setPointerCapture(grip.id);
    event.stopImmediatePropagation();
    dom.style.cursor = "grabbing";
    if (kind === "pearl") pulse = now;
  }

  function move(event: PointerEvent) {
    if (!enabled || !rig || !event.isPrimary) return null;
    locate(event);
    if (grip && grip.id === event.pointerId) {
      if (Math.hypot(event.clientX - grip.x, event.clientY - grip.y) > 5) grip.moved = true;
      if (grip.moved && grip.kind === "pearl" && ray.ray.intersectPlane(plane, hit)) place(hit);
      return "grabbing";
    }
    if (event.buttons || event.pointerType !== "mouse") return null;
    // Finish the gesture at the end of the stroke, not at the threshold.
    if (active && event.timeStamp < swipeUntil && ray.ray.intersectPlane(plane, hit)) {
      place(hit);
      return "grab";
    }
    const kind = pick(event);
    if (kind) return kind === "pearl" ? "grab" : "pointer";
    if (!active && Math.abs(pointer.x) < 0.86 && Math.abs(pointer.y) < 0.76) {
      if (!swipe || event.timeStamp - swipe.time > 170) {
        swipe = { x: event.clientX, y: event.clientY, time: event.timeStamp, samples: 0 };
      } else if (++swipe.samples >= 3 && Math.hypot(event.clientX - swipe.x, event.clientY - swipe.y) > 185
        && ray.ray.intersectPlane(plane, hit)) {
        summon(hit);
        expires = now + 6;
        swipeUntil = event.timeStamp + 110;
        swipe = null;
        return "grab";
      }
    }
    return null;
  }

  function up(event: PointerEvent) {
    if (!grip || grip.id !== event.pointerId) return;
    const held = grip;
    releaseGrip();
    if (event.type !== "pointerup") {
      dismiss();
      return;
    }
    if (held.kind === "head") {
      if (!held.moved) nod = now;
    } else {
      expires = now + 6;
      if (held.moved) taps = 0;
      else {
        taps = now - lastTap < 0.6 ? taps + 1 : 1;
        lastTap = pulse = now;
        if (taps >= 3 && now - roll > 2.2) {
          roll = now;
          taps = 0;
        }
      }
    }
  }

  function update(instance: Rig, t: number) {
    rig = instance;
    const dt = Math.min(0.05, Math.max(0, t - now));
    now = t;
    headPoint.set(0, 0.3, 2.8).applyMatrix4(rig.head.matrixWorld);
    if (active && !grip) {
      if (lap) {
        const x = headPoint.x - mesh.position.x, y = headPoint.y - mesh.position.y;
        if (Math.hypot(x, y) < 1.5) {
          const a = Math.atan2(y, x);
          if (lap.angle !== null) lap.swept += Math.atan2(Math.sin(lap.angle - a), Math.cos(lap.angle - a));
          lap.angle = a;
          if (lap.swept >= 2 * Math.PI) expires = now;
        }
      }
      if (now >= expires) dismiss();
    }
    const u = uniforms.uFade;
    u.value = THREE.MathUtils.damp(u.value, active ? 1 : 0, 7, dt);
    mesh.visible = enabled && u.value > 0.01;
    if (mesh.visible) {
      const diameter = Math.min(138, dom.clientWidth * 0.26) * (0.74 + 0.26 * u.value);
      uniforms.uSize.value.set(diameter / dom.clientWidth, diameter / dom.clientHeight);
      uniforms.uPulse.value = Math.max(0, 1 - (now - pulse) / 0.7);
      uniforms.uTime.value = t;
    }
    intent.target = active ? rig.group.worldToLocal(goal.copy(mesh.position)) : null;
    intent.lookAt = enabled && now < lookUntil ? rig.group.worldToLocal(hit.copy(gaze)) : null;
    intent.nodAge = t - nod;
    intent.rollAge = t - roll;
    intent.rest = THREE.MathUtils.damp(intent.rest, enabled && !active && now - lastMove > 26 ? 1 : 0, 1.2, dt);
    return intent;
  }

  function setEnabled(value: boolean) {
    enabled = value;
    lastMove = now;
    if (!enabled) {
      dismiss();
      nod = roll = -10;
      uniforms.uFade.value = 0;
      mesh.visible = false;
      consume = false;
    }
  }

  return {
    mesh, update, setEnabled, down, move, up, dismiss, summon,
    leave() { swipe = null; swipeUntil = 0; lookUntil = 0; },
    toggle() { if (!dismiss()) summon(); },
    consumeClick() { const result = consume; consume = false; return result; },
    dispose() {
      releaseGrip();
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
