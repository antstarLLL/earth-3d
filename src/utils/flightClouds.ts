import type { FlightRoute } from "./flightRoutes";
import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import { makeVaporNoise, makeWeatherMap } from "./flightWeather";

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

const sceneDepth = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uDepth;
  uniform vec2 uClip;
  float depthAt(vec2 uv) {
    float z = texture2D(uDepth, uv).r;
    return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
  }
`;

const volume = sceneDepth + /* glsl */ `
  uniform highp sampler3D uNoise;
  uniform sampler2D uWeather;
  uniform float uNorth, uTime, uBoost, uPhase, uAspect;
  uniform mat4 uWorld, uProjectionInverse;
  uniform vec3 uSun, uSpine[13];

  float vapor(vec3 p) {
    vec2 cloud = textureLod(uNoise, p, 0.).rg;
    return .72 * cloud.r + .32 * cloud.g;
  }
  float erosion(vec3 p) {
    vec2 detail = textureLod(uNoise, p*1.77, 0.).rg;
    return .34*(detail.r-.5) + .32*(detail.g-.49);
  }

  // Closest point on the animated spine, plus the distance along it.
  // The final four segments retain the flow after the tail goes by.
  vec4 wake(vec3 p) {
    vec4 best = vec4(0.,0.,.5,1.5);
    float d2 = .25;
    for (int i=0; i<12; ++i) {
      vec3 v = uSpine[i+1] - uSpine[i];
      vec3 q = p - uSpine[i];
      float h = clamp(dot(v,q) / max(dot(v,v), .00001), 0., 1.);
      vec3 delta = q - v*h;
      float r = dot(delta,delta);
      if (r < d2) {
        d2 = r;
        best = vec4(delta, (float(i)+h) / 8.);
      }
    }
    return best;
  }

  vec2 weather(vec3 p) {
    return textureLod(uWeather, vec2(.5+p.x/36., .5-p.y/(12.*uNorth)), 0.).rg;
  }

  float shadow(vec3 p, vec3 wind) {
    vec2 layer = weather(p);
    float dist = layer.y - abs(p.z-layer.x);
    vec3 q = p-wind;
    float e = dist + (vapor(q*.58)-.5)*1.22 + erosion(q) - .08;
    return smoothstep(-.04,.12,e) * smoothstep(.0,.15,layer.y);
  }

  // Accumulate premultiplied radiance front to back in linear light.
  vec4 clouds(vec3 ray, float limit) {
    vec3 eye = uWorld[3].xyz, nose = uSpine[0] - eye;
    vec3 wind = vec3(.031,-.017,.003) * uTime;
    vec3 light = normalize(uSun + vec3(0.,0.,.44));
    float forward = pow(max(dot(ray,uSun),0.), 7.);
    float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
    float stepSize = min(limit, 4.5) / 64.;
    float through = 1.;
    vec3 color = vec3(0.);
    for (int i=0; i<64; ++i) {
      float t = (float(i)+mix(jitter,.5,.22))*stepSize;
      vec3 p = eye + ray*t;
      if (p.z < 0. || (ray.z > 0. && p.z > 1.55) || through < .012) break;
      vec2 layer = weather(p);
      float altitude = p.z - layer.x;
      float edge = layer.y - abs(altitude);
      if (layer.y < .005 || edge < -.48) continue;

      vec3 q = p-wind;
      float n = vapor(q*.58);
      float billow = edge + (n-.5)*1.22 - .08;
      if (billow < -.31) continue;

      // Air rolls outwards at the shoulders. It stirs finer wisps into
      // the lip and entrains them along the sides before the gap closes.
      float clear = 0., rim = 0.;
      if (t < 2.6 && abs(p.z-uSpine[0].z) < .72) {
        vec4 trail = wake(p);
        float lag = trail.w;
        float r = length(trail.xyz);
        float roll = sin(lag*24.-uTime*(4.2+2.*uBoost) + trail.z*13.);
        float radius = (.115 + .118*smoothstep(0.,.45,lag) + .055*uBoost)
          * (1.-smoothstep(.82,1.5,lag));
        radius += .032*roll + .16*(n-.5);
        clear = 1.-smoothstep(radius-.065,radius+.06,r);
        rim = (1.-smoothstep(.015,.13,abs(r-radius-.038))) * (1.-smoothstep(1.,1.5,lag));
        q -= trail.xyz * (clear*.75 + .48*rim*roll);
        q.z += .083*rim*cos(15.*r+lag*16.-uTime*4.);
      }
      float detail = erosion(q) + (vapor(q*5.1+wind*.5)-.5)*.30 + (vapor(q*11.3)-.5)*.11;
      float density = smoothstep(-.04,.12,billow+detail+.10*rim);
      density *= (1.-clear) * smoothstep(.0,.13,layer.y) * (1.-smoothstep(3.3,4.5,t));
      if (density < .002) continue;

      // Keep some visibility along the chase camera's line of sight.
      float along = clamp(dot(ray*t,nose) / max(dot(nose,nose),.01), 0., 1.);
      float sight = length(ray*t - nose*along);
      density *= mix(.065,1.,smoothstep(.07,.54,sight)) * smoothstep(.06,.46,t);

      float shade = shadow(p+light*.055,wind) + shadow(p+light*.158,wind)
                  + .86*shadow(p+light*.365,wind);
      float direct = exp(-1.32*shade);
      float sky = smoothstep(-.32,.38,altitude+.35*detail);
      vec3 scatter = mix(vec3(.045,.086,.16),vec3(.22,.31,.44),sky);
      scatter += vec3(1.,.81,.57) * direct * (.5+.55*forward);
      scatter += vec3(.48,.225,.045) * rim * (.75+uBoost*.52);
      float opacity = 1.-exp(-density * stepSize * 5.8);
      color += through*opacity*scatter;
      through *= 1.-opacity;
    }
    return vec4(color,1.-through);
  }

  // Travel through a nearby cloud at take-off and on return. Both worlds
  // are fully covered around phase 1, even if a frame is skipped.
  vec4 passage() {
    float amount = 1.-abs(uPhase-1.);
    vec2 uv = (vUv-.5)*vec2(uAspect,1.);
    vec3 p = vec3(uv * 1.82 * exp(-.86*uPhase), .44*uPhase);
    float n = vapor(p)*.71 + vapor(p*2.61)*.37 + vapor(p*6.8)*.17 - .12;
    float edge = smoothstep(.0,.86,length(uv));
    float alpha = smoothstep(.30,.76,amount+(.17*edge-.06)+(n-.5)*.89);
    alpha *= smoothstep(0.,.28,amount);
    alpha = max(alpha,smoothstep(.69,.87,amount));
    vec3 fog = mix(vec3(.09,.17,.31),vec3(.83,.83,.81),smoothstep(.26,.8,n));
    fog += vec3(.58,.34,.15)*exp(-3.5*length(uv-vec2(.28,.16)));
    return vec4(fog*alpha,alpha);
  }

  void main() {
    vec4 result = vec4(0.);
    if (uPhase > 1.12) {
      vec3 view = (uProjectionInverse*vec4(vUv*2.-1.,-1.,1.)).xyz;
      vec3 ray = mat3(uWorld)*normalize(view);
      result = clouds(ray, depthAt(vUv)*length(view)/-view.z);
    }
    if (uPhase < 2.) {
      vec4 fog = passage();
      result = fog + (1.-fog.a)*result;
    }
    gl_FragColor = result;
  }
`;

// Joint bilateral upsampling avoids smearing distant clouds onto the horns,
// whiskers and ridgelines when resolving the half-resolution volume.
const resolve = sceneDepth + /* glsl */ `
  uniform sampler2D uColor, uCloud;
  uniform vec2 uSize;
  void main() {
    vec2 pixel = vUv*uSize;
    float z = depthAt(vUv);
    vec4 haze = vec4(0.);
    float sum = 0.;
    for (int i=0; i<9; i++) {
      vec2 uv = (floor(pixel)+vec2(i%3, i/3)-.5)/uSize;
      vec2 offset = uv*uSize - pixel;
      float d = (depthAt(uv)-z)/max(.04,z*.07);
      float weight = exp(-.94*dot(offset,offset))/(1.+d*d);
      haze += texture2D(uCloud,uv)*weight;
      sum += weight;
    }
    haze /= sum;
    gl_FragColor = vec4(texture2D(uColor,vUv).rgb*(1.-haze.a)+haze.rgb,1.);
  }
`;

// Two curling sheets of condensation reveal the much finer flow near the
// scales. They are drawn in the scene so foreground mist still veils them.
const plumeVertex = /* glsl */ `
  uniform vec3 uSpine[13];
  uniform sampler2D uWeather;
  uniform float uNorth, uSide, uTime, uBoost;
  varying vec2 vUv;
  varying float vMist;
  void main() {
    vUv = uv;
    float s = uv.x, v = uv.y-.5;
    float lag = s*8. + .04;
    int i = int(lag);
    vec3 a = uSpine[i], b = uSpine[i+1];
    vec3 pos = mix(a,b,fract(lag));
    vec3 fwd = normalize(mix(uSpine[max(i-1,0)]-b,a-uSpine[i+2],fract(lag)));
    vec3 side = normalize(cross(fwd, vec3(0.,0.,1.))) * uSide;
    vec3 up = cross(side,fwd)*uSide;
    vec2 layer = textureLod(uWeather,vec2(.5+pos.x/36.,.5-pos.y/(12.*uNorth)),0.).rg;
    vMist = smoothstep(.015,.205,layer.y-abs(pos.z-layer.x));
    float spread = smoothstep(0.,.56,s);
    float curl = s*14.-uTime*3.7+uSide*1.8+v*2.8;
    float radius = .056 + spread*(.16+uBoost*.085);
    pos += side*radius*(1.+v*.93+.22*sin(curl));
    pos += up*(.025+radius*(.38*cos(curl)+v*.46));
    gl_Position = projectionMatrix*viewMatrix*vec4(pos,1.);
  }
`;

const plumeFragment = /* glsl */ `
  uniform highp sampler3D uNoise;
  uniform float uTime, uBoost, uSide;
  varying vec2 vUv;
  varying float vMist;
  void main() {
    float fade = vMist*smoothstep(.0,.11,vUv.x)*(1.-smoothstep(.37,.99,vUv.x));
    if (fade < .005) discard;
    vec3 q = vec3(vUv.x*1.7-uTime*.85, vUv.y*.83, uSide*.35+uTime*.12);
    float drift = texture(uNoise,q).r-.5;
    float strands = texture(uNoise,q*vec3(1.3,5.5,1.)+drift*.6).r;
    float v = abs(vUv.y-.5+drift*.39);
    float width = 1.-smoothstep(.0,.41,v);
    float opacity = width*smoothstep(.28,.72,strands+drift);
    opacity += .42*(1.-smoothstep(.0,.04,v));
    vec3 glow = mix(vec3(.51,.80,1.),vec3(1.45,1.06,.52),width*width);
    gl_FragColor = vec4(glow, opacity*fade*(.37+.21*uBoost));
  }
`;

export function createFlightClouds(
  scene: THREE.Scene, camera: THREE.PerspectiveCamera, sun: THREE.Vector3,
  height: (x: number, y: number) => number, north: number, body: THREE.Vector3[], route: FlightRoute,
) {
  const noise = makeVaporNoise();
  const weather = makeWeatherMap(height, route);
  const spine = body.concat(Array.from({ length: 4 }, () => new THREE.Vector3()));
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, depthBuffer: false,
  });
  const uniforms = {
    uDepth: { value: null as THREE.DepthTexture | null },
    uColor: { value: null as THREE.Texture | null },
    uCloud: { value: target.texture }, uSize: { value: new THREE.Vector2() },
    uClip: { value: new THREE.Vector2(camera.near, camera.far) },
    uProjectionInverse: { value: camera.projectionMatrixInverse },
    uWorld: { value: camera.matrixWorld }, uAspect: { value: 1 },
    uNorth: { value: north }, uWeather: { value: weather },
    uNoise: { value: noise }, uSun: { value: sun }, uSpine: { value: spine },
    uTime: { value: 0 }, uPhase: { value: 0 }, uBoost: { value: 0 },
  };
  const quad = (fragmentShader: string) => new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false,
  }));
  const march = quad(volume), composite = quad(resolve);
  const sheet = new THREE.PlaneGeometry(1, 1, 56, 12);
  const plumes = [-1, 1].map(side => {
    const mesh = new THREE.Mesh(sheet, new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uSide: { value: side } },
      vertexShader: plumeVertex, fragmentShader: plumeFragment,
      side: THREE.DoubleSide, depthWrite: false, transparent: true, forceSinglePass: true,
    }));
    mesh.frustumCulled = false;
    mesh.name = "loong-cloud-wake";
    scene.add(mesh);
    return mesh;
  });
  const pass = new Pass();
  pass.enabled = false;
  let reduced = false, viewWidth = 1, viewHeight = 1;
  pass.setSize = (width, height) => {
    viewWidth = width;
    viewHeight = height;
    const scale = Math.min(.5, 1080 / width, 720 / height) * (reduced ? .65 : 1);
    target.setSize(Math.max(1, Math.ceil(width * scale)), Math.max(1, Math.ceil(height * scale)));
    uniforms.uSize.value.set(target.width, target.height);
    uniforms.uAspect.value = width / height;
  };
  pass.render = (renderer, output, input) => {
    uniforms.uDepth.value = input.depthTexture;
    uniforms.uColor.value = input.texture;
    renderer.setRenderTarget(target);
    march.render(renderer);
    renderer.setRenderTarget(output);
    composite.render(renderer);
  };

  let previous = 0;
  return {
    pass, weather,
    get reduced() { return reduced; },
    setReduced(value: boolean) {
      reduced = value;
      pass.setSize(viewWidth, viewHeight);
    },
    update(phase: number, time: number) {
      pass.enabled = phase > 0;
      uniforms.uPhase.value = phase;
      uniforms.uTime.value = time;
      if (!phase) previous = 0;
    },
    follow(boost: number) {
      const time = uniforms.uTime.value;
      const decay = previous ? 1 - Math.exp(-6 * (time - previous)) : 1;
      previous = time;
      for (let i = body.length; i < spine.length; i++) spine[i].lerp(spine[i-1], decay);
      uniforms.uBoost.value = boost;
    },
    dispose() {
      sheet.dispose();
      for (const plume of plumes) {
        plume.removeFromParent();
        plume.material.dispose();
      }
      for (const item of [march, composite]) {
        item.material.dispose();
        item.dispose();
      }
      noise.dispose();
      weather.dispose();
      target.dispose();
    },
  };
}
