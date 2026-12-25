// Guide in the rig's Y-up space. Resample the path by distance, not by
// frame count, so a fast turn reaches the tail at the same place at any FPS.
function makeLoongGuidance(spine, step, count) {
  const path = Array.from({ length: count + 1 }, () => new THREE.Vector3());
  const banks = new Float32Array(count + 1);
  const next = new THREE.Vector3(), goal = new THREE.Vector3(), centre = new THREE.Vector3();
  const dir = new THREE.Vector3(), forward = new THREE.Vector3();
  const side = new THREE.Vector3(), up = new THREE.Vector3();
  const frame = new THREE.Matrix4(), twist = new THREE.Matrix4();
  let heading = 0, speed = 0, start = 0, release = null, active = false, bank = 0;
  const angleDelta = a => Math.atan2(Math.sin(a), Math.cos(a));

  function steer(t, dt, target, elapsed) {
    const nose = path[0];
    // Approach on a tangent. At the pearl the desired bearing becomes
    // perpendicular to the radius, avoiding a hard stop or a reversal.
    if (target) goal.copy(target);
    else goal.fromArray(spine, 12).addScaledVector(forward.fromArray(spine, 8), 12);
    const dx = goal.x - nose.x, dz = goal.z - nose.z, d = Math.hypot(dx, dz);
    const radius = 34;
    const arc = target ? Math.atan2(0.57 * radius, d - radius) : 0;
    const error = angleDelta(Math.atan2(dz, dx) - arc - heading);
    const turn = clamp(error * 5.4, -2.55, 2.55);
    heading += turn * dt;
    bank = lerp(bank, turn * 0.21, 1 - Math.exp(-5 * dt));
    const cruise = target ? 48 + 23 * sm(44, 105, d) : clamp(d * 1.6, 19, 63);
    speed = lerp(speed, cruise * (1 - 0.45 * sm(0.7, 2.4, Math.abs(error))), 1 - Math.exp(-4 * dt));
    const lift = goal.y + 4.8 * Math.sin(2.35 * t) + 3 * Math.sin(heading * 3);
    const dy = clamp((lift - nose.y) * 2.8, -speed * 0.45, speed * 0.45);
    next.set(Math.cos(heading) * speed, dy, Math.sin(heading) * speed).multiplyScalar(dt).add(nose);
    // Ease into the moving orbit. The neck joins first, the tail follows.
    if (!target) {
      goal.fromArray(spine, 12);
      next.lerp(goal, 1 - Math.exp(-dt * 9 * sm(0.55, 2.45, elapsed)));
    }
  }

  function follow(t, dt, target, pilot, tourWeight) {
    const nose = path[0];
    const elapsed = release === null ? 0 : t - release;
    if (pilot) {
      next.copy(pilot.position);
      bank = pilot.bank;
      heading = Math.atan2(next.z - nose.z, next.x - nose.x);
      if (dt) speed = clamp(next.distanceTo(nose) / dt, 22, 75);
    } else {
      steer(t, dt, target, elapsed);
    }
    const advance = next.distanceTo(nose) / step;
    if (advance > 0.00001) {
      for (let i = count; i > 0; i--) {
        const p = i - advance;
        if (p <= 0) {
          path[i].lerpVectors(next, nose, i / advance);
          banks[i] = lerp(bank, banks[0], i / advance);
        } else {
          const k = Math.floor(p);
          path[i].lerpVectors(path[k], path[k + 1], p - k);
          banks[i] = lerp(banks[k], banks[k + 1], p - k);
        }
      }
      nose.copy(next);
      banks[0] = bank;
    }
    centre.fromArray(spine, 12).lerp(nose, 1 - sm(1.3, 2.7, elapsed));
    for (let i = 0; i <= count; i++) {
      const k = i * 16, lag = i / count;
      const amount = 1 - sm(0.7 + lag * 2.8, 2.8 + lag * 2.8, elapsed);
      // Preserve the length of every bone, even while joining two curves.
      const span = 2 + Math.round(12 * tourWeight);
      dir.subVectors(path[Math.max(0, i - span)], path[Math.min(count, i + span)]).normalize();
      if (tourWeight) {
        // The snout anticipates the bend. Widen the tangent sample along
        // the neck so a tight turn doesn't crease the body as it passes.
        if (pilot?.forward && i < 34) dir.lerp(pilot.forward, .58 * (1 - sm(0, 34, i)));
        // Let the shoulders bank into a turn before the hips. A travelling
        // wave keeps the body swimming even during the long transfers.
        const wave = t * 3.7 - lag * 13;
        const strength = .26 * sm(0, .22, lag) * tourWeight;
        dir.addScaledVector(side.set(dir.z, 0, -dir.x), strength * Math.sin(wave));
        dir.y += strength * .83 * Math.cos(wave);
      }
      forward.fromArray(spine, k + 8).lerp(dir, amount).normalize();
      if (i) centre.addScaledVector(forward, -step);
      side.set(forward.z, 0, -forward.x).normalize();
      const oldBank = Math.asin(clamp(spine[k + 1], -1, 1));
      const roll = lerp(bank, banks[i], tourWeight) + 0.24 * Math.sin(t * 2.4 - lag * 11);
      side.applyAxisAngle(forward, lerp(oldBank, roll, amount * sm(0, 0.6, t - start)));
      up.crossVectors(forward, side);
      frame.makeBasis(side, up, forward).setPosition(centre).toArray(spine, k);
    }
    if (elapsed > 5.6) active = false;
  }

  return {
    // When the camera closes in, resize around the nose. Translate the
    // existing path by the same amount so the next sample is a real step.
    resize(ratio) {
      goal.copy(path[0]).multiplyScalar(ratio - 1);
      for (const p of path) p.add(goal);
      return goal;
    },
    // The geographic world has a different origin and scale. Start a fresh
    // flight path there, without drawing a chord from the province atlas.
    switchWorld(t, flight) {
      active = !!flight;
      release = null;
      start = t;
      bank = 0;
      if (!flight) return;
      const a = flight.heading;
      for (let i = 0; i <= count; i++) {
        const lag = i * step, sway = 6 * (1 - Math.cos(lag * 0.046));
        path[i].copy(flight.position);
        path[i].x += -lag * Math.cos(a) - sway * Math.sin(a);
        path[i].z += lag * Math.sin(a) - sway * Math.cos(a);
        path[i].y += 3 * Math.sin(lag * 0.052);
      }
    },
    // Seed from the previous *visible* pose. Choose a nearby re-entry point
    // on release instead of chasing the original orbit across the country.
    begin(t, target, lead) {
      if (target && (!active || release !== null)) {
        for (let i = 0; i <= count; i++) path[i].fromArray(spine, i * 16 + 12);
        banks.fill(0);
        heading = Math.atan2(spine[10], spine[8]);
        speed = 22;
        start = t;
        release = null;
        active = true;
      } else if (!target && active && release === null) {
        release = t;
        const nose = path[0];
        return angleDelta(Math.atan2(nose.z / 67, (nose.x + 4) / 93) + 0.36 - lead);
      }
      return 0;
    },
    apply(t, dt, target, rollAge, pilot, tourWeight) {
      if (active) follow(t, dt, target, pilot, tourWeight);
      if (rollAge >= 0 && rollAge < 2.15) {
        for (let i = 0; i <= count; i++) {
          const angle = TAU * sm(0, 1.24, rollAge - 0.9 * i / count);
          frame.fromArray(spine, i * 16);
          frame.multiply(twist.makeRotationZ(angle)).toArray(spine, i * 16);
        }
      }
      return active ? 1 - sm(1, 2.8, release === null ? 0 : t - release) : 0;
    },
  };
}
