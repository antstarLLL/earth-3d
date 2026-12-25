import * as THREE from "three";
import type { Model } from "./landmarkModel";

export function water(m: Model, city: boolean) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, city: { value: city } },
    vertexShader: `
      varying vec2 p;
      void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader: `
      varying vec2 p;
      uniform float time;
      uniform bool city;
      void main(){
        float r = length(p);
        float glint = sin(p.x*95.+cos(p.y*12.+time))*sin(p.y*173.+time*3.);
        float wave = length(p-vec2(.1,.07))+.003*glint;
        float ripple = pow(.5+.5*cos(wave*51.-time*5.),12.)*exp(-wave*2.);
        float shimmer = exp(-18.*abs(p.x-.1+.093*glint));
        vec3 color = mix(vec3(.01,.18,.18),vec3(.009,.052,.092),smoothstep(.1,.62,r));
        if (city) {
          float lit = smoothstep(1.2,2.55,time);
          float stripe = pow(.5+.5*cos(p.x*46.+glint),6.);
          color = vec3(.005,.023,.073) + lit*stripe*vec3(.15,.4,.52)*(.6+.4*glint);
          color += lit*vec3(.86,.17,.09)*shimmer;
        } else {
          color += vec3(.12,.71,.62)*ripple*smoothstep(wave*1.6,wave*1.6+.4,time);
          color += vec3(.98,.48,.12)*shimmer*(.4+.38*glint)*smoothstep(.7,2.,time);
        }
        gl_FragColor=vec4(color,1.);
      }
    `,
  });
  const disk = new THREE.Mesh(new THREE.CircleGeometry(.605,96),mat);
  disk.position.z = .016;
  m.group.add(disk);
  m.tick.push(t => { mat.uniforms.time.value = t; });
}
