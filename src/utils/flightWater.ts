import * as THREE from "three";

// Each contact spawns a surface ripple, a wisp of mist and eight droplets.
// All ten quads read the same origin and impulse. Motion is evaluated from
// flight time so the water stays in place when the camera or dragon turns.
const QUADS = 10;
const CAPACITY = 1536;
const LIFETIME = .95;

const vertexShader = /* glsl */ `
  attribute vec4 origin;
  attribute vec4 impulse;
  uniform float uTime, uNorth;
  varying vec2 vLocal, vAtlas;
  varying float vKind, vAlpha, vSeed;

  vec3 random3(float id) {
    vec3 p = fract(vec3(id) * vec3(.1031,.1030,.0973));
    p += dot(p,p.yzx+33.33);
    return fract((p.xxy+p.yzz)*p.zyx);
  }

  void main() {
    float age = uTime - origin.w;
    vLocal = uv*2.-1.;
    vKind = float(gl_InstanceID % ${QUADS});
    vec3 seed = random3(float(gl_InstanceID)+origin.w*37.);
    float power = impulse.z, speed = impulse.w;
    vec2 fwd = impulse.xy;
    vec2 side = vec2(fwd.y,-fwd.x);
    vSeed = seed.x;
    vAlpha = power;
    vAtlas = vec2(0.);
    gl_Position = vec4(2.,2.,2.,1.);
    if (age < 0. || age > ${LIFETIME}) return;
    vec3 p = origin.xyz;

    if (vKind == 0.) {
      if (seed.x > .22) return;
      float radius = .008 + age*(.105+.048*speed);
      p.xy += vLocal*radius;
      p.z += .002;
      vAtlas = vec2(.5+p.x/36., .5-p.y/(12.*uNorth));
      vAlpha *= .31*(1.-smoothstep(.04,.78,age));
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      return;
    }

    vec2 wind = vec2(.031,-.017);
    float signSide = mod(vKind,2.)*2.-1.;
    if (vKind == 1.) {
      // The spray fans out before the fine mist is caught by the wind.
      float life = age/(.61+.33*seed.z);
      if (life >= 1.) return;
      float expansion = 1.-exp(-life*3.7);
      p.xy += side*(seed.y-.5)*expansion*(.19+.12*speed)*power;
      p.xy += (wind-fwd*.047*speed)*age;
      p.z += (.022+.126*power)*expansion*(.56+.5*seed.x);
      vec2 size = vec2(.031,.022) + vec2(.10,.064)*life;
      vec4 view = viewMatrix*vec4(p,1.);
      view.xy += vLocal*size*(.55+.5*power);
      vAlpha *= .082*smoothstep(.0,.16,life)*(1.-smoothstep(.22,1.,life));
      gl_Position = projectionMatrix*view;
      return;
    }

    // Faster flight throws a higher, broader sheet. Follow each droplet's
    // velocity in view space for short, tapered streaks on the way down.
    float launch = (.32+.61*seed.z)*(.56+.57*power);
    float gravity = 3.25;
    float life = age*gravity/(2.*launch);
    if (life >= 1.) return;
    vec2 horizontal = side*signSide*(.085+.34*seed.x)*(.68+.40*speed)
      + fwd*(seed.y-.66)*.24*speed;
    p.xy += horizontal*age + wind*age*age;
    p.z += age*(launch-.5*gravity*age);
    vec3 velocity = vec3(horizontal+2.*wind*age,launch-gravity*age);
    vec2 projected = (mat3(viewMatrix)*velocity).xy;
    vec2 axis = normalize(projected+vec2(.00001));
    float width = (.00064+.00188*seed.x)*(.64+.44*power);
    vec4 view = viewMatrix*vec4(p,1.);
    view.xy += vec2(axis.y,-axis.x)*width*vLocal.x +
               axis*(width+.011*length(projected))*vLocal.y;
    vAlpha *= (.42+.58*seed.y)*(1.-smoothstep(.56,1.,life));
    gl_Position = projectionMatrix*view;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uWater;
  varying vec2 vLocal, vAtlas;
  varying float vKind, vAlpha, vSeed;
  void main() {
    float r = length(vLocal);
    if (r > 1.) discard;
    float alpha = vAlpha;
    vec3 color = vec3(.58,1.09,1.25);
    if (vKind == 0.) {
      // Break the crests into foam where the small wave fronts intersect.
      vec2 phase = vLocal*vec2(17.,23.)+vSeed*32.;
      float chop = sin(phase.x+sin(phase.y))*cos(phase.y);
      r += chop*.055;
      float wave = 1.-smoothstep(.01,.064,abs(r-.82));
      wave += .43*(1.-smoothstep(.01,.055,abs(r-.59)));
      alpha *= wave*(.72+.45*chop)*smoothstep(.22,.67,texture2D(uWater,vAtlas).r);
    } else if (vKind == 1.) {
      alpha *= exp(-3.6*r*r)*(1.-smoothstep(.7,1.,r));
      color = mix(vec3(.39,.77,.91),vec3(.94,1.04,1.01),vSeed);
    } else {
      alpha *= (1.-smoothstep(.22,.99,r))*(.82+.18*vLocal.y);
      color = mix(vec3(.66,1.38,1.65),vec3(2.6,2.23,1.57),smoothstep(.72,1.,vSeed));
    }
    gl_FragColor = vec4(color,alpha);
  }
`;

type Sample = (x: number, y: number) => number;

export function createWaterSpray(
  scene: THREE.Scene, height: Sample, water: Sample, mask: THREE.Texture, north: number,
) {
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.setIndex(quad.index);
  geo.setAttribute("position", quad.attributes.position);
  geo.setAttribute("uv", quad.attributes.uv);
  const buffer = () => new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY*4), 4, false, QUADS)
    .setUsage(THREE.DynamicDrawUsage);
  const origins = buffer(), impulses = buffer();
  geo.setAttribute("origin", origins);
  geo.setAttribute("impulse", impulses);
  const uniforms = { uTime: { value: 0 }, uWater: { value: mask }, uNorth: { value: north } };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false,
  });
  const spray = new THREE.Mesh(geo, material);
  spray.name = "loong-water-spray";
  spray.frustumCulled = false;
  spray.visible = false;
  scene.add(spray);

  const previous = new THREE.Vector3();
  const point = new THREE.Vector3(), forward = new THREE.Vector3();
  let cursor = 0, count = 0, carry = 0, lastHit = -Infinity;
  function reset() {
    cursor = count = carry = uniforms.uTime.value = 0;
    lastHit = -Infinity;
    spray.visible = false;
  }

  function update(time: number, spine: THREE.Vector3[], reduced: boolean) {
    const dt = time - uniforms.uTime.value;
    const speed = uniforms.uTime.value && dt > 0
      ? Math.hypot(spine[0].x-previous.x, spine[0].y-previous.y)/dt : 0;
    previous.copy(spine[0]);
    uniforms.uTime.value = time;
    if (time - lastHit > LIFETIME) {
      spray.visible = false;
      cursor = count = 0;
    }
    if (speed < .1) return;
    const rate = THREE.MathUtils.smoothstep(speed, .1, 1.55);
    const frequency = (570+840*rate) * (reduced ? .45 : 1);
    carry += dt*frequency;
    let changed = false;
    while (carry >= 1) {
      carry--;
      // Sample the moving spine, including the tail after the head climbs.
      // Search across the width of the bow wave for a wet texel. Never
      // spawn on the route line if the river bends away from the dragon.
      const lag = Math.random() ** 1.4 * (spine.length-1);
      const i = Math.floor(lag);
      point.lerpVectors(spine[i], spine[i+1], lag-i);
      forward.subVectors(spine[i], spine[i+1]).setZ(0).normalize();
      if (point.z - height(point.x,point.y) >= .27) continue;
      const start = Math.floor(Math.random()*9);
      for (let j = 0; j < 9; j++) {
        const off = ((start + j*4) % 9 - 4)*.015;
        const x = point.x + forward.y*off, y = point.y - forward.x*off;
        if (water(x,y) < .34) continue;
        const z = height(x,y);
        const strength = 1 - THREE.MathUtils.smoothstep(point.z - z, .145, .265);
        if (strength < .035) continue;
        const power = strength * (.67+.33*rate) * (1-.35*lag/(spine.length-1));
        origins.setXYZW(cursor, x, y, z, time - carry/frequency);
        impulses.setXYZW(cursor, forward.x, forward.y, power, speed);
        cursor = (cursor+1) % CAPACITY;
        count = Math.min(count+1, CAPACITY);
        lastHit = time;
        changed = true;
        break;
      }
    }
    if (changed) {
      geo.instanceCount = count*QUADS;
      origins.needsUpdate = impulses.needsUpdate = true;
      spray.visible = true;
    }
  }

  return {
    update, reset,
    dispose() {
      spray.removeFromParent();
      geo.dispose();
      material.dispose();
    },
  };
}
