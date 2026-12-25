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
        float a = atan(p.y, p.x);
        float t = uTime * 1.4;
        vec3 gold = vec3(1.52, .88, .27);
        vec3 jade = vec3(.01, .72, .55);
        float halo = exp(-6.5 * d*d);
        float orbit = ring(d - .49, .003) * (.26 + .24 * cos(3.*a - t));
        orbit += ring(d - .61, .002) * smoothstep(.28, .99, cos(a + t*.8));
        float gilt = ring(d - .323, .01);
        float gems = ring(length(p - .49 * vec2(cos(t), sin(t))), .023);
        float pulse = ring(d - (.42 + .5 * (1. - uPulse)), .001) * uPulse;
        vec3 col = jade * (.47 + uPulse) + gold * (orbit + gems + pulse);
        float alpha = .58 * halo + orbit + gems + pulse;
        vec2 q = p / .302;
        float z = sqrt(max(0., 1. - dot(q, q)));
        vec3 n = vec3(q, z);
        float light = max(0., dot(n, normalize(vec3(-.45, .56, .72))));
        float silk = sin(13.*q.y + 4.*sin(3.*q.x + t*.45) - 5.*z + t);
        vec3 core = mix(vec3(.001, .032, .048), jade, light * (.58 + .19 * silk));
        core += vec3(.26, .83, .64) * pow(1. - z, 2.) + jade * .47 * pow(max(0., -q.y), 2.);
        core += vec3(1.7, 2., 1.94) * pow(light, 55.) + uPulse * .36;
        float ball = 1. - smoothstep(.287, .312, d);
        col = mix(col, core, ball) + gold * gilt;
        alpha = clamp(alpha + ball + gilt, 0., 1.);
        gl_FragColor = vec4(col, alpha * uFade);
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
      const diameter = Math.min(116, dom.clientWidth * 0.24) * (0.72 + 0.28 * u.value);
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
