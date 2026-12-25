import * as THREE from "three";
import centres from "@/data/cityCentres.json";
import { windVector, type WeatherView } from "@/lib/weather";
import { lngLatToXY, type ChinaProjection } from "./geoProjection";

export type SkySettings = {
  solar: boolean;
  weather: "season" | "clear" | "rain" | "snow";
  flow: "auto" | "east" | "west" | "north" | "south";
  lightning: boolean;
  meteors: boolean;
  live?: WeatherView;
};

export const originalSky: SkySettings = {
  solar: false, weather: "season", flow: "auto", lightning: false, meteors: false,
};

export function beijingHour(now: number, offset: number) {
  return ((now / 3600000 + 8 + offset) % 24 + 24) % 24;
}

const flow = { auto: [0,0], east: [1,0], west: [-1,0], north: [0,1], south: [0,-1] };

export function createAtmosphere() {
  const light = new THREE.Vector4(0,0,0,0);
  const particles = new THREE.Vector4(0,0,0,0);
  const wind = new THREE.Vector2(), drift = new THREE.Vector2();
  const events = new THREE.Vector2(-1,-1);
  const cloudBias = { value: 0 }, measuredWind = { value: 0 };
  const goal = new THREE.Vector4(), breeze = new THREE.Vector2();
  let weatherMix = 0;
  const radians = Math.PI / 12;
  const smooth = THREE.MathUtils.smoothstep;
  return {
    light, wind, drift, particles, events, cloudBias, measuredWind,
    surface: { uDaylight: { value: light }, uCityLights: { value: null as THREE.Texture | null } },
    update(dt: number, offset: number, sky: SkySettings, seasons: THREE.Vector4) {
      const live = sky.live;
      const point = live?.report.frames[live.period][live.station];
      const phase = (beijingHour(point?.time ?? Date.now(), point ? 0 : offset) - 12) * radians;
      const elevation = Math.cos(phase);
      const night = 1 - smooth(elevation, -.44, .02);
      const day = smooth(elevation, .02, .72);
      const twilight = 1 - night - day;
      // A weighted palette avoids moving the sun backwards across midnight.
      goal.set(phase < 0 ? twilight : 0, day, phase > 0 ? twilight : 0, night);
      if (!sky.solar && !point) goal.setScalar(0);
      const blend = 1 - Math.exp(-4.1 * dt);
      light.lerp(goal, blend);
      if (!sky.solar && !point && light.lengthSq() < 1e-6) light.setScalar(0);
      if (!point && sky.weather === "season" && weatherMix < .001) particles.copy(seasons);
      else if (!point && sky.weather === "season") {
        weatherMix *= 1 - blend;
        particles.lerp(seasons, blend);
      }
      else {
        weatherMix = 1;
        goal.set(0, point?.rain ?? Number(sky.weather === "rain"), 0, point?.snow ?? Number(sky.weather === "snow"));
        particles.lerp(goal, blend);
      }
      const [x, y] = point ? windVector(point) : flow[sky.flow];
      wind.lerp(breeze.set(x,y).multiplyScalar(point ? Math.min(1, point.speed / 8) : 1), blend);
      measuredWind.value += (Number(!!point) - measuredWind.value) * blend;
      const bias = point?.cloud == null ? 0 : (point.cloud - 50) / 250;
      cloudBias.value += (bias - cloudBias.value) * blend;
      drift.addScaledVector(wind, dt * .14);
      events.x = sky.meteors ? (Math.max(0,events.x) + dt) % 6.4 : -1;
      events.y = sky.lightning ? (Math.max(0,events.y) + dt) % 8.8 : -1;
    },
  };
}
export type MapAtmosphere = ReturnType<typeof createAtmosphere>;

// Paint small, deterministic neighbourhoods at local GeoJSON centres. Sample
// in map-local coordinates so the lights follow lifted provinces and terrain.
export function cityLights(projection: ChinaProjection) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1536;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "black";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.globalCompositeOperation = "lighter";
  let seed = 163;
  function random() {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (const [lng, lat, capital] of centres) {
    const point = lngLatToXY(projection, lng, lat);
    if (!point) continue;
    const x = 1024 + point[0]*224, y = 768 - point[1]*224;
    const radius = (capital ? 22 : 10) * (.76 + .51*random());
    const glow = ctx.createRadialGradient(x,y,0,x,y,radius);
    glow.addColorStop(0,"#424242");
    glow.addColorStop(.32,"#0d0d0d");
    glow.addColorStop(1,"#000");
    ctx.fillStyle = glow;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    const tilt = random()*Math.PI;
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    const stretch = .38 + .56*random();
    for (let i=0; i<(capital ? 78 : 17); i++) {
      const angle = random()*Math.PI*2;
      const r = random()**1.25 * radius, size = .5 + random()*1.17;
      const dx = r*Math.cos(angle), dy = r*Math.sin(angle)*stretch;
      ctx.fillStyle = random() < .3 ? "#888" : "#fff";
      ctx.fillRect(x+dx*cos-dy*sin,y+dx*sin+dy*cos,size,size);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = "atlas-city-lights";
  return texture;
}

export const surfaceLight = /* glsl */ `
  uniform vec4 uDaylight;
  uniform sampler2D uCityLights;
  vec3 lightSurface(vec3 base, vec2 p) {
    if (dot(uDaylight, vec4(1.)) < .0001) return base;
    float east = smoothstep(-3.7,3.7,p.x);
    vec3 dawn = base*vec3(1.36,.74,.63) + vec3(.14,.044,.025)*east;
    vec3 noon = base*vec3(1.24,1.35,1.28) + vec3(.012,.022,.025);
    vec3 dusk = base*vec3(1.46,.55,.29) + vec3(.19,.038,.014)*(1.-east);
    vec3 moon = base*vec3(.073,.124,.24) + vec3(.002,.006,.016);
    float lamps = texture2D(uCityLights, vec2(.5) + p * 224./vec2(2048.,1536.)).r;
    float power = uDaylight.w + .32*(uDaylight.x*(1.-east) + uDaylight.z*east);
    return base * (1.-dot(uDaylight,vec4(1.))) + dawn*uDaylight.x + noon*uDaylight.y
      + dusk*uDaylight.z + moon*uDaylight.w + power * vec3(2.55,1.13,.32) * lamps;
  }
`;

export const skyLight = /* glsl */ `
  uniform vec4 uDaylight;
  uniform vec2 uEvents;
  vec3 illuminateSky(vec3 col, vec3 ray) {
    float east = max(dot(ray, normalize(vec3(.54,.74,-.29))),0.);
    float west = max(dot(ray, normalize(vec3(-.54,.74,-.29))),0.);
    vec3 dawn = vec3(.13,.092,.18) + vec3(1.8,.59,.29)*pow(east,7.);
    vec3 noon = vec3(.046,.21,.39) + vec3(.24,.49,.63)*smoothstep(-.9,.05,ray.z);
    vec3 sunset = vec3(.095,.027,.083) + vec3(2.1,.48,.095)*pow(west,9.);
    col *= 1.-.85*dot(uDaylight,vec4(1.));
    col += dawn*uDaylight.x + noon*uDaylight.y + sunset*uDaylight.z
      + vec3(.004,.013,.048)*uDaylight.w;
    vec2 p = vec2(ray.x, ray.z);
    if (uEvents.x >= 0. && uEvents.x < 1.8) {
      float t = uEvents.x / 1.8;
      vec2 v = vec2(-.87,-.27);
      vec2 d = p - vec2(.55,-.22) - v*t;
      float tail = dot(d,normalize(v));
      float line = abs(dot(d,normalize(vec2(-v.y,v.x))));
      float streak = exp(-abs(tail)*9.-line*720.) * (1.-smoothstep(0.,.006,tail));
      col += vec3(.8,1.28,1.81)*(streak + 2.*exp(-length(d)*245.))*sin(3.14159*t);
    }
    if (uEvents.y >= 0. && uEvents.y < 1.3) {
      float pulse = smoothstep(.05,.29,uEvents.y)*(1.-smoothstep(.29,1.3,uEvents.y));
      float bolt = abs(p.x+.39+.22*(p.y+.45)+.012*sin(p.y*91.)+.006*sin(p.y*228.));
      float band = smoothstep(-.63,-.5,p.y)*(1.-smoothstep(-.34,-.23,p.y));
      col += vec3(.49,.61,1.)*pulse*band*(exp(-bolt*700.)+.14*exp(-bolt*14.));
    }
    return col;
  }
`;
