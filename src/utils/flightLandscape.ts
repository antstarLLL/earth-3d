import * as THREE from "three";
import { createFlightClouds } from "./flightClouds";
import { createWaterSpray } from "./flightWater";

import { projection, type FlightRoute } from "./flightRoutes";
import { createFlightPrecipitation } from "./flightPrecipitation";

const atmosphere = /* glsl */ `
  uniform vec3 uSun, uHaze;
  uniform float uVeil;
  uniform float uTime;
  float hash(vec2 p) {
    vec3 p3 = fract(p.xyx * vec3(.1031,.1030,.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float noise(vec2 p) {
    vec2 f = fract(p), i = floor(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
      mix(hash(i+vec2(0,1)), hash(i+vec2(1)), f.x), f.y);
  }
  vec3 air(vec3 ray) {
    // From altitude the visible horizon lies below the horizontal plane.
    float h = max(0., ray.z + .145);
    float sun = max(0.,dot(ray, uSun));
    vec3 mist = mix(vec3(.32,.50,.69), vec3(.94,.70,.44), pow(sun,6.));
    vec3 sky = mix(mist, vec3(.02,.12,.32), 1.-exp(-h*6.8));
    sky += vec3(.68,.41,.15)*pow(sun,32.) + vec3(1.42,.92,.45)*pow(sun,550.);
    sky += vec3(4.,3.5,2.)*smoothstep(.9996,.99973,sun);
    if (h > .001) {
      vec2 p = ray.xy / (h+.050) * vec2(1.65,2.32) + uTime*.017;
      float cloud = 0., power = .55;
      for(int i=0;i<5;i++){
        cloud += power*noise(p);
        p = mat2(1.45,-1.28,1.28,1.45)*p;
        power *= .52;
      }
      float shape = smoothstep(.38,.75,cloud+.06*sin(p.y*.024));
      vec3 vapor = mix(vec3(.34,.47,.65), vec3(1.,.95,.84), shape);
      vapor += vec3(.55,.3,.1)*pow(sun,9.);
      sky = mix(sky,vapor, shape*.84*smoothstep(0.,.1,h));
    }
    return mix(sky, uHaze, uVeil * (.48 + .52 * exp(-h*3.)));
  }
`;

const skyFragment = atmosphere + /* glsl */ `
  varying vec3 vDir;
  void main() {
    gl_FragColor = vec4(air(normalize(vDir)),1.);
  }
`;

const terrainVertex = /* glsl */ `
  uniform sampler2D uRelief;
  uniform vec2 uCentre;
  uniform float uNorth, uScale;
  varying vec2 vUV;
  varying vec3 vWorld;
  void main(){
    // Snap the grid to elevation texel centres. Ground vertices stay put
    // under the camera instead of crawling over the ridges as it moves.
    vec2 cell = vec2(1., uNorth) / 112.;
    vec2 p = (floor(uCentre / cell) + .5 + position.xy * vec2(864.,752.)) * cell;
    vUV = vec2(.5 + p.x/36., .5 - p.y/(12.*uNorth));
    float z = texture2D(uRelief, vUV).r * uScale;
    vWorld = vec3(p,z);
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
  }
`;

const terrainFragment = atmosphere + /* glsl */ `
  uniform sampler2D uWest, uMiddle, uEast, uRelief, uWeather, uWater;
  uniform float uScale, uNorth;
  varying vec2 vUV;
  varying vec3 vWorld;
  void main() {
    vec3 ray = normalize(vWorld-cameraPosition);
    float d = length(vWorld-cameraPosition);
    vec3 mist = air(ray);
    float edge = min(min(vUV.x, 1.-vUV.x)*36., min(vUV.y, 1.-vUV.y)*12.);
    if (d > 3.8 || edge < .0) { gl_FragColor=vec4(mist,1.); return; }
    vec2 uv = vUV*vec2(3.,1.);
    vec3 rgb;
    if (uv.x < 1.) rgb = texture2D(uWest,uv).rgb;
    else if (uv.x < 2.) rgb = texture2D(uMiddle,uv-vec2(1.,0.)).rgb;
    else rgb = texture2D(uEast,uv-vec2(2.,0.)).rgb;
    vec2 dx = vec2(1./4032.,0.), dy = vec2(0.,1./1344.);
    float sx = texture2D(uRelief,vUV+dx).r - texture2D(uRelief,vUV-dx).r;
    float sy = texture2D(uRelief,vUV+dy).r - texture2D(uRelief,vUV-dy).r;
    vec3 n = normalize(vec3(vec2(-sx,sy/uNorth)*uScale*56.,1.));
    float direct = max(0., dot(n,normalize(vec3(uSun.xy,.62))));
    vec2 sunward = uSun.xy * vec2(.6/36.,-.6/(12.*uNorth));
    float shadow = texture2D(uWeather,vUV+sunward).g;
    float shade = smoothstep(.06,.34,shadow+.16*(noise(vWorld.xy*3.-uTime*.06)-.5));
    vec3 albedo = pow(max(rgb, vec3(.015)),vec3(2.15));
    vec3 light = vec3(.39,.55,.74) + vec3(1.55,1.37,1.12)*direct*(1.-.58*shade);
    vec3 ground = albedo * light;
    ground = mix(vec3(dot(ground, vec3(.22,.7,.08))),ground,1.3);
    float water = smoothstep(.09,.68,texture2D(uWater,vUV).r);
    if (water > .01) {
      vec2 wind = vec2(.031,-.017)*uTime;
      vec2 wave = vec2(noise((vWorld.xy-wind)*vec2(48.,143.)),
                       noise((vWorld.yx-wind.yx*.62)*vec2(95.,53.))) - .5;
      vec3 nWater = normalize(vec3(wave * .25, 1.));
      float sun = max(dot(reflect(ray,nWater),uSun),0.);
      float sheen = pow(sun,26.)*.56 + pow(sun,170.)*1.42;
      vec3 surface = vec3(.018,.096,.122)*(1.+wave.x*.32) +
                     vec3(1.,.78,.51)*sheen*(1.-shade*.73);
      ground += water*surface;
    }
    float haze = 1.-exp(-(.019 + uVeil*.14)*d*d);
    haze = max(haze,smoothstep(2.25,3.8,d));
    haze = max(haze,1.-smoothstep(.0,.9,edge));
    gl_FragColor = vec4(mix(ground, mist, haze),1.);
  }
`;

// Only the renderer, lighting environment and dragon are shared with the atlas.
// No province meshes, borders, labels, star field or orbit controls enter here.
export async function loadFlightLandscape(environment: THREE.Texture | null, route: FlightRoute) {
  const { north } = projection(route);
  const reliefScale = route.id === "wall" ? .83 : route.id === "silk" ? .62 : .49;
  const folder = route.north ? "/assets/flight/north/" : "/assets/flight/";
  const loader = new THREE.TextureLoader();
  const textures: THREE.Texture<HTMLImageElement>[] = [];
  const files = ["height.png", "land-0.webp", "land-1.webp", "land-2.webp", "water.png"];
  const results = await Promise.allSettled(files.map(file =>
    loader.loadAsync(folder + file)));
  for (const result of results) {
    if (result.status === "fulfilled") textures.push(result.value);
  }
  if (textures.length !== files.length) {
    textures.forEach(texture => texture.dispose());
    throw new Error("实景地图资源未加载完整");
  }
  const [relief, west, middle, east, water] = textures;
  for (const texture of textures) {
    texture.flipY = false;
    texture.anisotropy = 4;
  }
  relief.anisotropy = 1;
  relief.generateMipmaps = false;
  relief.minFilter = THREE.LinearFilter;
  const canvas = document.createElement("canvas");
  canvas.width = relief.image.width;
  canvas.height = relief.image.height;
  const context = canvas.getContext("2d")!;
  const w = canvas.width, h = canvas.height;
  function channel(image: HTMLImageElement) {
    context.drawImage(image, 0, 0, w, h);
    const rgba = context.getImageData(0, 0, w, h).data;
    const data = new Uint8Array(w*h);
    for (let i = 0; i < data.length; i++) data[i] = rgba[i*4];
    return data;
  }
  const heights = channel(relief.image), coverage = channel(water.image);
  canvas.width = canvas.height = 1;
  function sample(data: Uint8Array, x: number, y: number) {
    const u = THREE.MathUtils.clamp((x / 36 + 0.5) * w - 0.5, 0, w - 1.01);
    const v = THREE.MathUtils.clamp((0.5 - y / (12 * north)) * h - 0.5, 0, h - 1.01);
    const i = Math.floor(v) * w + Math.floor(u), j = i + w;
    const s = u % 1, t = v % 1;
    return ((1-t)*((1-s)*data[i]+s*data[i+1]) + t*((1-s)*data[j]+s*data[j+1])) / 255;
  }
  const height = (x: number, y: number) => reliefScale * sample(heights, x, y);

  const scene = new THREE.Scene();
  scene.name = route.id + "-satellite-flight";
  scene.environment = environment;
  const camera = new THREE.PerspectiveCamera(56, 1, 0.025, 80);
  camera.up.set(0, 0, 1);
  const sun = new THREE.Vector3(...route.sun).normalize();
  const spine = Array.from({ length: 9 }, () => new THREE.Vector3());
  const clouds = createFlightClouds(scene, camera, sun, height, north, spine, route);
  const spray = createWaterSpray(scene, height, (x, y) => sample(coverage, x, y), water, north);
  const dust = route.id === "silk", rain = route.id === "jiangnan";
  const precipitation = route.id === "yangtze" ? null : createFlightPrecipitation(route.id);
  if (precipitation) scene.add(precipitation.mesh);
  const uniforms = {
    uHaze: { value: new THREE.Color(dust ? 0xf4b379 : rain ? 0xaccbce : 0xbfd6ec) },
    uVeil: { value: dust ? .39 : rain ? .74 : route.id === "wall" ? .35 : 0 },
    uWeather: { value: clouds.weather }, uWater: { value: water },
    uSun: { value: sun }, uTime: { value: 0 }, uCentre: { value: new THREE.Vector2() },
    uScale: { value: reliefScale }, uNorth: { value: north }, uRelief: { value: relief },
    uWest: { value: west }, uMiddle: { value: middle }, uEast: { value: east },
  };
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 864, 752), new THREE.ShaderMaterial({
    uniforms, vertexShader: terrainVertex, fragmentShader: terrainFragment,
  }));
  terrain.name = route.id + "-elevation";
  terrain.frustumCulled = false;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(26, 48, 24), new THREE.ShaderMaterial({
    uniforms, depthWrite: false, side: THREE.BackSide,
    vertexShader: `varying vec3 vDir;
      void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: skyFragment,
  }));
  sky.renderOrder = -1;
  const key = new THREE.DirectionalLight(dust ? 0xffbd78 : rain ? 0xc9e8f5 : 0xffe1a6, rain ? 1.1 : 1.55);
  key.position.copy(sun).setZ(0.65);
  const fill = new THREE.HemisphereLight(0xe6f6ff, 0x9d8660, 1.25);
  fill.position.set(0, 0, 1);
  scene.add(sky, terrain, fill, key);
  return {
    scene, camera, height, clouds, spray, route,
    follow(frames: Float32Array, matrix: THREE.Matrix4, boost: number) {
      for (let i = 0; i < spine.length; i++) {
        const index = Math.round((frames.length / 16 - 1) * i / (spine.length - 1));
        spine[i].fromArray(frames, index * 16 + 12).applyMatrix4(matrix);
      }
      clouds.follow(boost);
      spray.update(uniforms.uTime.value, spine, clouds.reduced);
    },
    update(time: number) {
      precipitation?.update(time, clouds.reduced);
      sky.position.copy(camera.position);
      uniforms.uCentre.value.set(camera.position.x, camera.position.y);
      uniforms.uTime.value = time;
    },
    dispose() {
      precipitation?.dispose();
      clouds.dispose();
      spray.dispose();
      for (const mesh of [sky, terrain]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      textures.forEach(texture => texture.dispose());
      scene.clear();
    },
  };
}
export type FlightLandscape = Awaited<ReturnType<typeof loadFlightLandscape>>;
