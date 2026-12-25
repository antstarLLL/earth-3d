import * as THREE from "three";
import type { Model } from "./landmarkModel";

const waterColors = {
  garden: [0x163847, 0x398e80, 0xffb875],
  mountain: [0x103c45, 0x54b4a0, 0xa5eacf],
  waterfall: [0x1a5960, 0x7ac8b9, 0xb5e6eb],
  saltLake: [0x22657f, 0x96dcd1, 0xf4ead7],
  coast: [0x123b68, 0x48a2ae, 0xf4cb85],
  beach: [0x17477a, 0x65dbc3, 0xf4f0cc],
  city: [0x101c46, 0x287ab0, 0xffc27c],
  pearlRiver: [0x101c43, 0x406baf, 0xffb66e],
} as const;

type WaterType = keyof typeof waterColors;

export function water(m: Model, type: WaterType) {
  const [deep, shallow, light] = waterColors[type];
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 }, deep: { value: new THREE.Color(deep) },
      shallow: { value: new THREE.Color(shallow) }, light: { value: new THREE.Color(light) },
    },
    defines: {
      ...(type === "city" || type === "pearlRiver" ? { CITY_WATER: 1 } : {}),
      ...(type === "pearlRiver" ? { PEARL_RIVER: 1 } : {}),
      ...(type === "beach" ? { BEACH_WATER: 1 } : {}),
      ...(type === "waterfall" ? { WATERFALL: 1 } : {}),
    },
    vertexShader: /* glsl */ `
      varying vec2 p;
      varying vec3 view;
      varying vec3 up;
      void main() {
        p = position.xy;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        view = -mv.xyz;
        up = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 p;
      varying vec3 view;
      varying vec3 up;
      uniform float time;
      uniform vec3 deep;
      uniform vec3 shallow;
      uniform vec3 light;

      void main() {
        float radius = length(p);
        float wave = sin(63.*p.y + 13.*p.x - 2.4*time + 1.8*sin(p.x*22. + time));
        float crossWave = cos(103.*p.y - 21.*p.x + 3.2*time + sin(p.x*51.));
        float ripples = wave*.63 + crossWave*.37;
        float fresnel = pow(1. - clamp(dot(normalize(view), normalize(up)), 0., 1.), 2.);
        float tint = .18 + .52*(1. - smoothstep(.12,.6,radius)) + .063*ripples;
        vec3 color = mix(deep, shallow, tint) + fresnel*shallow*.27;
        float glint = pow(max(ripples, 0.), 6.);
        float lightOn = smoothstep(.4,1.9,time);

        #ifdef CITY_WATER
          float x = p.x + .022*wave + .014*crossWave;
          float reflections = pow(.5 + .5*cos(x*64.), 5.);
          float longGleam = exp(-14.*abs(x-.11))*.6;
          color += lightOn * (reflections*.3 + longGleam) * (.24 + .56*glint) * light;
          color += (.085 + .28*fresnel)*shallow*glint;
          #ifdef PEARL_RIVER
            vec3 spectrum = .5 + .5*cos(vec3(0.,2.,4.) + 11.*x + 5.4);
            float tower = exp(-14.*abs(x)) * (1. - smoothstep(-.35,.12,p.y));
            color += lightOn*(tower*.6 + reflections*.24)*(.12+.84*glint)*spectrum;
          #endif
        #else
          float moonPath = exp(-13.*abs(p.x-.08+.054*wave));
          float rings = length((p-vec2(.12,.1))*vec2(.85,1.));
          float wavefront = pow(max(cos(rings*62.-time*3.8),0.),9.) * exp(-rings*2.);
          color += lightOn*(.68*moonPath*glint + .20*wavefront)*light;
          color += (.10 + .33*fresnel)*shallow*glint;
          #ifdef BEACH_WATER
            float shore = length((p-vec2(-.12,.17))/vec2(.45,.32));
            float foam = 1. - smoothstep(0.,.065,abs(shore-1.04 + .035*ripples));
            float surf = pow(max(0.,cos(shore*75.-time*2.7)),7.)*exp(-6.*abs(shore-1.12));
            color += (foam*.36 + surf*.22)*light;
          #endif
          #ifdef WATERFALL
            float spray = exp(-10.*length((p-vec2(-.02,-.16))*vec2(1.,2.)));
            color += lightOn * spray * (.25 + .4*glint) * light;
          #endif
        #endif
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const disk = new THREE.Mesh(new THREE.CircleGeometry(.605,96),mat);
  disk.position.z = .016;
  m.group.add(disk);
  m.tick.push(t => { mat.uniforms.time.value = t; });
}
