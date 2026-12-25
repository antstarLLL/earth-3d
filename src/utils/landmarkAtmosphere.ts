import * as THREE from "three";
import type { Model, XYZ } from "./landmarkModel";

// One point batch keeps small effects animated without moving mesh instances.
export function drift(m: Model, origin: XYZ, spread: XYZ, color: number, count: number, speed: number, start: number) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i=0;i<count;i++) {
    const angle = i*2.399963;
    const radius = Math.sqrt(((i*37)%count + .5)/count);
    positions[i*3] = radius*Math.cos(angle)*spread[0];
    positions[i*3+1] = radius*Math.sin(angle)*spread[1];
    positions[i*3+2] = ((i*53)%count + .5)/count;
    phases[i] = angle;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
  geometry.setAttribute("phase",new THREE.BufferAttribute(phases,1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 }, color: { value: new THREE.Color(color) },
      speed: { value: speed }, height: { value: spread[2] }, pixelScale: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float phase;
      uniform float time;
      uniform float speed;
      uniform float height;
      uniform float pixelScale;
      varying float alpha;
      void main() {
        float life = fract(position.z + max(0.,time)*speed);
        float wave = sin(time*1.85 + phase);
        vec3 p = vec3(position.xy*(.65 + .5*life), life*height);
        p.xy += vec2(wave,cos(time*1.24+phase))*.025*life;
        vec4 mv = modelViewMatrix * vec4(p,1.);
        float size = pixelScale * length(modelViewMatrix[0].xyz) / max(.5,-mv.z);
        gl_PointSize = clamp(size*(.75+.24*wave),1.,10.);
        gl_Position = projectionMatrix * mv;
        alpha = sin(3.14159265*life) * (.56 + .34*wave) * smoothstep(0.,1.,time);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      varying float alpha;
      void main() {
        float radius = length(gl_PointCoord - .5);
        float falloff = 1. - smoothstep(.02,.5,radius);
        gl_FragColor = vec4(color * (1.1 + .35*falloff), alpha*falloff);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry,material);
  points.position.set(...origin);
  points.frustumCulled = false;
  const bufferSize = new THREE.Vector2();
  points.onBeforeRender = (renderer, _scene, camera) => {
    material.uniforms.pixelScale.value = renderer.getDrawingBufferSize(bufferSize).y *
      camera.projectionMatrix.elements[5] * .010;
  };
  m.group.add(points);
  m.tick.push(t => { material.uniforms.time.value = t-start; });
}
