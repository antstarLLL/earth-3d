import * as THREE from "three";
import { drawMotif, type Motif } from "./ink";

export type Exhibit = { name: string; motif: Motif; anchor: THREE.Vector3; selected: boolean };

const vertex = /* glsl */ `
  attribute vec3 traits;
  attribute float movement;
  uniform float uTime, uProgress, uPixel;
  uniform vec3 uPalette[3];
  varying vec3 tint;
  varying float brightness;
  void main() {
    float seed = traits.z;
    float dust = step(2.5,traits.x);
    float phase = seed * 6.2831853;
    vec3 target = position;
    if (dust > .5) {
      float life = fract(position.y + uTime * (.07+.08*seed));
      target.xz *= .7+.46*life;
      target.x += .11*sin(phase+3.8*life);
      target.y = life * 1.77;
      brightness = sin(3.14159*life)*.82;
      tint = mix(uPalette[1],uPalette[2],seed);
    } else {
      brightness = .74 + .21*sin(phase + uTime*2.4);
      tint = uPalette[int(traits.x)];
      // Motion is local to the emitted particles. Structural points stay fixed.
      if (movement == 1.) {
        float t = fract(seed + uTime*(.16+.12*seed));
        target.y *= 1.-t;
        target.x += .08*sin(phase+t*10.) - t*(.36+seed*.98);
        target.z += .11*t*sin(phase+t*5.);
        brightness *= sin(3.14159*t);
      } else if (movement == 2.) {
        float t = fract(seed + uTime*(.51+.13*seed));
        float pulse = .75+.25*sin(uTime*1.7);
        target.y *= pulse*4.*t*(1.-t);
        target.x *= .32+1.65*t;
        brightness *= 1.-smoothstep(.59,.99,t);
      } else if (movement == 3.) {
        float t = fract(seed+uTime*(.69+.13*seed));
        target.y *= 1.-t*t;
        target.z += t*.49;
        brightness *= .65+.54*t;
      } else if (movement == 4.) {
        float t = fract(seed + uTime*.82);
        target.x += t*(.07*sin(phase+3.*t)+.12*seed);
        target.y += t*.22;
        brightness *= 1.-t*t;
      } else if (movement == 5.) {
        target.y += .016*sin(12.*position.x+position.z*8.+uTime*2.2);
      }
    }
    float start = .23*seed+.17*clamp(target.y,0.,1.6);
    float gathered = smoothstep(start, start+.48, uProgress);
    float a = phase + (1.-gathered)*4.6 + .65*uTime;
    float r = .22 + fract(seed*79.)*.69;
    vec3 cloud = vec3(cos(a)*r,.035,sin(a)*r*.74);
    float arc = sin(gathered*3.14159);
    vec3 p = mix(cloud,target,gathered) + arc*vec3(.18*cos(a),.26,.18*sin(a));
    float glint = pow(max(0.,sin(phase*23. + uTime*1.65)),28.);
    float sweep = exp(-abs(target.y - (mod(uTime*.57,3.25)-.4))*14.);
    tint = mix(tint,uPalette[2],.38*arc+.29*sweep);
    brightness *= .85 + .30*sweep + .5*glint;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize = clamp(uPixel*traits.y*(1.+.65*arc+.72*glint),1.4,16.);
  }`;
const fragment = /* glsl */ `
  uniform float uAlpha;
  varying vec3 tint;
  varying float brightness;
  void main() {
    vec2 p = gl_PointCoord-.5;
    float r = dot(p,p);
    if (r>.25) discard;
    float glow = exp(-r*16.);
    float core = exp(-r*53.);
    gl_FragColor = vec4(tint*(.83+.36*core), (.83*core+.42*glow)*brightness*uAlpha);
    #include <colorspace_fragment>
  }`;

// A single soft shadow behind the luminous dots keeps snowy and desert
// backgrounds legible without changing the underlying globe material.
const veil = /* glsl */ `
  uniform float uAlpha;
  varying vec2 point;
  void main() {
    float d = length(point*vec2(.91,1.));
    float shade = 1.-smoothstep(.22,1.,d);
    float pool = length((point-vec2(0.,-.45))*vec2(1.,5.8));
    gl_FragColor = vec4(.009,.045,.079,uAlpha*max(.83*shade,.87*(1.-smoothstep(.12,.78,pool))));
  }`;

export function createConstellation(scene: THREE.Scene, camera: THREE.Camera, renderer: THREE.WebGLRenderer) {
  const stage = new THREE.Group();
  stage.name = "world-constellation";
  stage.visible = false;
  scene.add(stage);
  const uniforms = {
    uTime: { value: 0 }, uProgress: { value: 0 }, uPixel: { value: 1 }, uAlpha: { value: 0 },
    uPalette: { value: [new THREE.Color(),new THREE.Color(),new THREE.Color()] },
  };
  const overlay = { uniforms, transparent: true, depthTest: false, depthWrite: false, toneMapped: false };
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.3,3.25),new THREE.ShaderMaterial({
    ...overlay, fragmentShader: veil,
    vertexShader: `varying vec2 point;
      void main(){point=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  }));
  shadow.position.y = .72;
  const stars = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    ...overlay, blending: THREE.AdditiveBlending, vertexShader: vertex, fragmentShader: fragment,
  }));
  shadow.renderOrder = 1500;
  stars.renderOrder = 1501;
  shadow.raycast = stars.raycast = () => {};
  stars.frustumCulled = false;
  stage.add(shadow,stars);

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const view = new THREE.Vector3(), projected = new THREE.Vector3();
  let current: Exhibit | null = null, next: Exhibit | null = null;
  let age = 0, fade = 0, previousTime = 0;
  function update(time: number) {
    const dt = Math.min(.06, time - previousTime);
    previousTime = time;
    const instant = reduced.matches;
    if (current !== next) {
      fade = instant ? 0 : Math.max(0, fade - dt*4.8);
      if (!fade) {
        if (current) {
          stars.geometry.dispose();
          stars.geometry = new THREE.BufferGeometry();
        }
        current = next;
        stage.visible = false;
        age = 0;
        if (!current) return;
        const { vertices, traits, movement } = drawMotif(current.name, current.motif);
        stars.geometry.setAttribute("position",new THREE.BufferAttribute(vertices,3));
        stars.geometry.setAttribute("traits",new THREE.BufferAttribute(traits,3));
        stars.geometry.setAttribute("movement",new THREE.BufferAttribute(movement,1));
        current.motif.colors.forEach((color,i) => uniforms.uPalette.value[i].setHex(color));
      }
    }
    if (!current) return;
    const { anchor, selected } = current;
    // An upright, camera-facing sculpture with a geographical origin. Fade
    // at the true tangent of the sphere before its anchor reaches the far side.
    const facing = view.copy(camera.position).sub(anchor).normalize().dot(anchor) / anchor.length();
    const visibility = THREE.MathUtils.smoothstep(facing,.01,.32);
    stage.visible = visibility > 0;
    if (!stage.visible) return;
    projected.copy(anchor).project(camera);
    const inFrame = Math.abs(projected.x) < .64 && Math.abs(projected.y) < .68;
    if (current === next && (!selected || inFrame || age > 0)) {
      age += dt;
      fade = instant ? 1 : Math.min(1, fade+dt*3.6);
    }
    const canvas = renderer.domElement;
    if (!canvas.clientHeight || !canvas.clientWidth) return;
    const distance = camera.position.distanceTo(anchor);
    const worldPerPixel = 2 * distance / (camera.projectionMatrix.elements[5]*canvas.clientHeight);
    const unit = selected
      ? Math.min(canvas.clientHeight*.196,canvas.clientWidth*.215,190)
      : Math.min(canvas.clientHeight*.085,canvas.clientWidth*.095,83);
    // Scale the dots with the silhouette to avoid blowing out fine latticework on phones.
    uniforms.uPixel.value = Math.max(2.1, unit * (selected ? .03 : .035)) * renderer.getPixelRatio();
    const elapsed = instant ? 0 : age;
    stage.scale.setScalar(unit * worldPerPixel);
    stage.position.copy(anchor);
    stage.quaternion.copy(camera.quaternion);
    stars.rotation.set(.19, .29*Math.sin(elapsed*.53)+.05, 0);
    uniforms.uAlpha.value = fade * visibility;
    uniforms.uProgress.value = instant ? 1 : Math.min(1,age*(selected ? .81 : 1.58));
    uniforms.uTime.value = elapsed;
  }
  return {
    show(exhibit: Exhibit | null) { next = exhibit; },
    hideImmediately() {
      next = null;
      fade = 0;
      stage.visible = false;
    },
    update,
    dispose() {
      stage.removeFromParent();
      stars.geometry.dispose();
      stars.material.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
    },
  };
}
