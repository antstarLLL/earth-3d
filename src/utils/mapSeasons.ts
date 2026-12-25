import * as THREE from "three";
import { surfaceLight } from "./mapAtmosphere";

// In linear light. Spring/summer/autumn/winter are the four components;
// the unused weight belongs to the original map. Blending from the current
// vector makes even interrupted transitions continuous.
export const seasonalTerrain = /* glsl */ `
  ${surfaceLight}
  uniform vec4 uSeasons;
  float canopyNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    vec4 h = fract(sin(dot(i,vec2(37.7,91.3)) + vec4(0.,37.7,91.3,129.)) * 23561.7);
    return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
  }
  vec3 seasonalColor(vec3 base, float h, float slope, vec2 p) {
    float activeWeight = dot(uSeasons,vec4(1.));
    if (activeWeight < .0001) return base;
    float woods = .5*canopyNoise(p*4.) + .33*canopyNoise(p*13.5) + .17*canopyNoise(p*47.);
    float ridge = smoothstep(.38,.82,h + .28*(woods-.5));
    float low = smoothstep(.01,.28,h+.17*woods);
    float blossom = smoothstep(.68,.79,woods)*(1.-ridge);
    vec3 spring = mix(vec3(.028,.18,.19),vec3(.29,.5,.16),low*.7+woods*.29);
    spring = mix(spring, vec3(.94,.39,.48), blossom);
    spring = mix(spring,vec3(.16,.33,.31),ridge);
    vec3 summer = mix(vec3(.006,.064,.115),vec3(.037,.338,.145),low*.46+.6*woods);
    summer = mix(summer,vec3(.066,.15,.086),ridge);
    vec3 fall = mix(vec3(.21,.042,.021),vec3(.83,.341,.044),smoothstep(.23,.72,woods));
    fall = mix(fall,vec3(.35,.12,.061),ridge*.84);
    vec3 winter = mix(vec3(.023,.107,.18),vec3(.51,.71,.86),
      smoothstep(.065,.51,h + .44*(woods-.28) - .12*slope));
    vec3 color = spring*uSeasons.x + summer*uSeasons.y + fall*uSeasons.z + winter*uSeasons.w;
    float frost = smoothstep(.69,.9,h + .13*woods - .09*slope);
    color = mix(color,vec3(.78,.87,.95)*activeWeight,frost*.89);
    return base*(1.-.88*activeWeight) + .88*color;
  }
`;

// A single instanced draw carries cupped petals, rain, serrated leaves and
// six-pointed snow crystals. Simulate in map space so orbiting shows parallax.
export function createSeasonWeather(seasons: THREE.Vector4, wind: THREE.Vector2, measuredWind: THREE.IUniform<number>) {
  const geometry = new THREE.InstancedBufferGeometry();
  const count = 1850;
  const quad = new THREE.PlaneGeometry(2, 2);
  geometry.setAttribute("position", quad.getAttribute("position"));
  geometry.setIndex(quad.index);
  const seeds = new Float32Array(count*4);
  for (let i = 0; i < seeds.length; i++) {
    const n = Math.sin(i*45.371 + 9.93)*37261.47;
    seeds[i] = n - Math.floor(n);
  }
  geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { uSeasons: { value: seasons }, uWind: { value: wind }, uTime: { value: 0 }, uMeasuredWind: measuredWind },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float uTime;
      uniform vec2 uWind;
      uniform float uMeasuredWind;
      uniform vec4 uSeasons;
      varying vec2 vP;
      varying float vKind, vAlpha, vShade;
      void main(){
        float kind = seed.w<.2 ? 0. : seed.w<.51 ? 1. : seed.w<.69 ? 2. : 3.;
        vKind=kind;
        float weight = uSeasons[int(kind)];
        if (weight<.003) { gl_Position=vec4(-2.,-2.,0.,1.); return; }
        float k = seed.y*77.;
        bool rain=kind==1.;
        bool snow=kind==3.;
        float rate=rain ? .98 : snow ? .094 : .134;
        float age=fract(seed.z+uTime*rate*(.75+.49*seed.x));
        float swirl=uTime*(1.12+seed.w)+k;
        vec3 p=vec3((seed.xy-.5)*vec2(11.,8.),.23+3.14*(1.-age));
        vec2 flow = vec2(.93,0.)*(1.-length(uWind))*(1.-uMeasuredWind) + 1.45*uWind;
        p.xy+=age*flow;
        p.x+=rain?0.:.24*sin(swirl);
        p.y+=rain?0.:.12*cos(swirl*1.2);
        float size=(.6+seed.z*.8)*(snow?.013:kind==2.?.038:.029);
        vec4 view=modelViewMatrix*vec4(p,1.);
        vAlpha=weight*smoothstep(0.,.14,age)*(1.-smoothstep(.82,1.,age))
          *smoothstep(1.35,3.3,-view.z)*(.51+.39*seed.y);
        vShade=seed.x;
        vP=position.xy;
        vec2 q=vP;
        if (rain) {
          view.xyz+=mat3(modelViewMatrix)*vec3(-q.y*.021*flow,q.y*.066);
          view.x+=q.x*.0025;
        } else {
          float a=k+uTime*(seed.y-.5)*4.2;
          q.x*=.61+.4*sin(swirl*1.79);
          view.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q*size;
        }
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      varying float vKind, vAlpha, vShade;
      void main(){
        vec2 p=vP;
        float r=length(p), a=atan(p.y,p.x);
        float shape; vec3 tint;
        if(vKind<.5) {
          float w=.73-.18*p.y;
          shape=1.-length(vec2(p.x/w,p.y))-.24*smoothstep(.5,.94,-p.y)*exp(-abs(p.x)*10.);
          tint=mix(vec3(1.,.18,.27),vec3(1.5,.97,1.05),.34+.58*vShade+.17*p.y);
        } else if (vKind<1.5) {
          shape=1.-r; tint=vec3(.31,.67,.88);
        } else if(vKind<2.5) {
          shape=.64+.20*cos(5.*a)+.09*cos(10.*a)+.047*cos(20.*a)-r;
          tint=mix(vec3(1.,.052,.008),vec3(1.6,.67,.033),vShade);
        } else {
          shape=.65+.31*cos(a*6.)-r;
          tint=vec3(.79,1.02,1.32);
        }
        gl_FragColor=vec4(tint,vAlpha*smoothstep(-.09,.12,shape)*(vKind==1.? .245:.96));
      }
    `,
  });
  const weather = new THREE.Mesh(geometry,material);
  weather.name = "atlas-season-weather";
  weather.frustumCulled=false;
  weather.renderOrder=38;
  return weather;
}
