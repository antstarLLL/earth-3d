// A short record of the tail's actual flight, in the same format as the
// spine texture. Sample at fixed times so the wake lasts as long at 30 or 120 Hz.
function makeLoongWake(group, frames, seed) {
  const count = 72, hz = 30;
  const history = new Float32Array((count + 2) * 16);
  const texture = new THREE.DataTexture(history, 4, count + 2, THREE.RGBAFormat, THREE.FloatType);
  const tail = frames.image.data.subarray(-16 * 11, -16 * 10);
  const uniforms = {
    uSpine: { value: frames }, uHistory: { value: texture }, uTime: G.uTime,
    uRoll: { value: -1 }, uPhase: { value: 0 }, uLength: { value: 0 }, uHeight: { value: 0 }, uEnergy: { value: 0 },
  };
  let sampleTime = 0, start = 0, last = -Infinity;
  function update(t, energy, rollAge) {
    uniforms.uRoll.value = rollAge < 2.2 ? rollAge : -1;
    if (t < last || t - last > 0.12) {
      // A visibility change or seek must not draw a chord across the map.
      for (let i = 0; i < history.length; i += 16) history.set(tail, i);
      start = sampleTime = t;
    }
    while (sampleTime + 1 / hz <= t) {
      sampleTime += 1 / hz;
      history.copyWithin(32, 16, history.length - 16);
      const weight = (sampleTime - last) / (t - last);
      for (let i = 0; i < 16; i++) history[16 + i] = lerp(history[i], tail[i], weight);
    }
    last = t;
    history.set(tail);
    texture.needsUpdate = true;
    uniforms.uPhase.value = (t - sampleTime) * hz;
    uniforms.uLength.value = Math.min(1, (t - start) * hz / count);
    uniforms.uHeight.value = Post.H;
    uniforms.uEnergy.value = energy;
  }

  const field = `
    uniform sampler2D uSpine, uHistory;
    uniform float uTime, uPhase, uLength, uHeight, uEnergy;
    vec3 follow(bool trail, float u, vec2 offset) {
      float row = clamp(u, 0., 1.) * float(textureSize(uSpine, 0).y - 1);
      if (trail) {
        float age = clamp(u, 0., uLength) * ${count}.0;
        row = age < uPhase ? age / max(0.0001, uPhase) : 1.0 + age - uPhase;
      }
      int i = int(row);
      vec3 basis[3];
      for (int k = 0; k < 3; ++k) {
        ivec2 p = ivec2(k == 2 ? 3 : k, i), q = p + ivec2(0, 1);
        vec3 a = trail ? texelFetch(uHistory, p, 0).xyz : texelFetch(uSpine, p, 0).xyz;
        vec3 b = trail ? texelFetch(uHistory, q, 0).xyz : texelFetch(uSpine, q, 0).xyz;
        basis[k] = mix(a, b, fract(row));
      }
      return basis[2] + basis[0] * offset.x + basis[1] * offset.y;
    }
  `;
  const shared = { uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

  // Two silk threads curl around the shoulders. Three tapering filaments
  // emerge from the tail fan and hang in the air after a turn.
  const strips = new THREE.BufferGeometry(), points = [], indices = [];
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i <= count; i++) {
      const p = points.length / 3;
      points.push(i / count, -1, j, i / count, 1, j);
      if (i < count) indices.push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
    }
  }
  strips.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  strips.setIndex(indices);
  const silk = new THREE.Mesh(strips, new THREE.ShaderMaterial({
    ...shared, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: field + `
      varying vec2 vUv;
      varying float vFade, vJade;
      vec3 path(float t, float id) {
        bool trail = id < 3.0;
        float angle = id * 2.094 + 0.68 * sin(t * 7.2 - uTime * 1.75) + t * 2.9;
        float radius = 3.0 + sin(t * 3.14159) * (3.5 + id);
        float u = t * (1.0 - 0.14 * id);
        if (!trail) {
          u = 0.04 + t * 0.32;
          angle = (id - 3.0) * 3.14159 + 0.78 * sin(t * 6.0 - uTime * 1.83);
          radius = 6.5 + sin(t * 3.14159) * 5.0;
        }
        vec3 p = follow(trail, u, radius * vec2(cos(angle), sin(angle)));
        return (modelViewMatrix * vec4(p, 1.0)).xyz;
      }
      void main() {
        float t = position.x, id = position.z;
        vec3 p = path(t, id);
        vec2 tangent = path(min(1., t + 0.015), id).xy - path(max(0., t - 0.015), id).xy;
        vec2 side = vec2(-tangent.y, tangent.x) / max(length(tangent), 0.0001);
        float width = (id < 3. ? 4.8 : 3.3) * (1.0 - 0.62 * t);
        p.xy += side * position.y * width * length(modelViewMatrix[0].xyz);
        vUv = position.xy;
        vJade = float(id == 1. || id == 4.);
        vFade = smoothstep(0., 0.14, t) * (1. - smoothstep(0.28, 1., t));
        if (id < 3.) vFade *= smoothstep(0., 0.08, uLength - t * (1. - 0.14 * id));
        else vFade *= 0.22 + 0.45 * uEnergy;
        gl_Position = projectionMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: GLSL_NOISE + `
      uniform float uTime, uEnergy;
      varying vec2 vUv;
      varying float vFade, vJade;
      void main() {
        float t = vUv.x, d = min(1., abs(vUv.y));
        float width = max(0.041, fwidth(vUv.y) * 0.75);
        float core = exp(-d * d / (width * width)) * (0.041 / width);
        float veil = vnoise(vec2(t * 9.0 - uTime, vUv.y * 2.4 + sin(t * 12.0)));
        float mist = (0.034 + veil * 0.14) * pow(1. - d, 2.0);
        vec3 tint = mix(vec3(1., 0.51, 0.115), vec3(0.18, 0.82, 0.88), vJade);
        vec3 glow = tint * (mist + 0.14 * exp(-d * 10.)) + (tint + 0.24) * core;
        gl_FragColor = vec4(glow, clamp(vFade, 0., 1.) * (0.62 + 0.55 * uEnergy));
      }
    `,
  }));
  silk.name = "loong-silk";

  // Seeded motes drift outwards, with occasional four-point glints.
  const sparks = new THREE.BufferGeometry(), seeds = [], random = rng(seed + 1);
  const variations = [];
  for (let i = 0; i < 300; i++) {
    seeds.push(random(), random(), random());
    variations.push(random(), random());
  }
  sparks.setAttribute("aGlint", new THREE.Float32BufferAttribute(variations, 2));
  sparks.setAttribute("position", new THREE.Float32BufferAttribute(seeds, 3));
  const dust = new THREE.Points(sparks, new THREE.ShaderMaterial({
    ...shared,
    vertexShader: field + `
      varying vec3 vTint;
      varying float vStar;
      uniform float uRoll;
      attribute vec2 aGlint;
      void main() {
        bool burst = uRoll >= 0. && position.y > .52;
        bool trail = !burst && position.y < 0.57;
        float age = fract(position.x + uTime * (trail ? ${(hz / count).toFixed(8)} : 0.54));
        float a = 6.283 * position.z + age * 2.4;
        float r = (trail ? 3.0 : 4.5) + age * (9. + 13. * position.y);
        float u = trail ? age : 0.06 + 0.76 * fract(position.y * 13.4) + age * 0.13;
        if (burst) {
          u = 0.05 + position.x * 0.86;
          age = clamp((uRoll - u * .9) / 1.32, 0., 1.);
          r = 5. + (35. + 20. * aGlint.y) * (1. - pow(1. - age, 2.));
          a = position.z * 6.283 + age;
        }
        vec3 p = follow(trail, u, r * vec2(cos(a), sin(a)));
        p.y += age * age * 6.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float fade = smoothstep(0., 0.12, age) * (1. - smoothstep(0.40, 1., age));
        if (trail) fade *= smoothstep(0., 0.08, uLength - age);
        float blink = 0.5 + 0.5 * sin((3.8 + 2.0 * aGlint.y) * uTime + 40. * position.z);
        vStar = smoothstep(0.875, 1., aGlint.x) * pow(blink, 3.);
        float size = 1.1 + aGlint.x * 1.65 + 3.6 * vStar;
        float pixels = 0.5 * uHeight * projectionMatrix[1].y * length(modelViewMatrix[0].xyz);
        gl_PointSize = clamp(size * pixels / max(-mv.z, 0.1), 1., 64.);
        gl_Position = projectionMatrix * mv;
        vTint = mix(vec3(1.55, 0.75, 0.12), vec3(0.23, 1.25, 1.2), step(0.77, aGlint.y));
        if (burst) vTint = vec3(2., 1.1, .20);
        vTint *= fade * (0.35 + blink) * (0.63 + 0.78 * uEnergy);
      }
    `,
    fragmentShader: `
      varying vec3 vTint;
      varying float vStar;
      void main() {
        vec2 q = abs(2. * gl_PointCoord - 1.);
        float d = length(q);
        float flare = exp(-min(q.x, q.y) * 31.) * max(0., 1. - d);
        float light = 1.4 * exp(-d * d * 48.) + 0.14 * exp(-d * d * 5.);
        gl_FragColor = vec4(vTint * (light + vStar * flare * 2.2), 1.);
      }
    `,
  }));
  dust.name = "loong-stardust";
  dust.frustumCulled = false;
  dust.renderOrder = 41;
  group.add(silk, dust);
  function translate(delta) {
    for (let i = 12; i < history.length; i += 16) {
      history[i] += delta.x;
      history[i + 1] += delta.y;
      history[i + 2] += delta.z;
    }
  }
  return { update, translate, reset() { last = -Infinity; }, dispose: () => texture.dispose() };
}
