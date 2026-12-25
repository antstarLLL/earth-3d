import * as THREE from "three";
import { ease, gold, ivory, turn, type Model, type XYZ } from "./landmarkModel";
import { water } from "./landmarkWater";

type Part = ReturnType<Model["part"]>;

const colors = {
  granite: [0x39364a, 0x8a7d80, 0xd9bc9b],
  sandstone: [0x3c3942, 0x927157, 0xd9a774],
  limestone: [0x28534d, 0x688b69, 0xb4b698],
  snow: [0x263a62, 0x6383a2, 0xf3f8ff],
  basalt: [0x303049, 0x66688f, 0xa1a4b4],
} as const;

const noise = (x: number) => {
  const n = Math.sin(x*74.37+3.6)*43758.5453;
  return n-Math.floor(n);
};
const sine = Math.sin;
const cosine = Math.cos;

function rise(m: Model, p: Part, start: number, duration: number) {
  m.tick.push(t => { p.root.scale.z = .002 + .998*ease(t,start,duration); });
}

function ground(p: Part, earth: number, turf: number) {
  p.cylinder([0,0,.024],.598,.57,.023,earth,64);
  p.cylinder([0,0,.039],.563,.531,.027,turf,64);
}

// Stacked irregular sections carry continuous striations between the faces.
function rockMaker(kind: keyof typeof colors, needle = false) {
  const rings = 17, sides = 15;
  const vertices: number[] = [], shades: number[] = [], indices: number[] = [];
  const low = new THREE.Color(colors[kind][0]), middle = new THREE.Color(colors[kind][1]);
  const high = new THREE.Color(colors[kind][2]), tint = new THREE.Color();
  for (let j=0; j<=rings; j++) {
    const z = j/rings;
    for (let k=0; k<sides; k++) {
      const a = turn*k/sides;
      const profile = needle
        ? (1-z)**.24*(.67+.25*cosine(z*6.7))+.035
        : (1-z)**(kind==="snow" ? .62 : .84);
      const strata = 1+.095*sine(j*3.9+a*.7)+.064*cosine(j*1.04+a*5);
      const edge = profile*strata*(1+.217*cosine(a*5+.64)+.105*sine(a*7-z));
      const actualZ = z+.024*sine(a*3+z*8)*sine(Math.PI*z);
      const ridge = kind==="snow" ? .26*sine(a*3 + z*3)*sine(z*Math.PI) : 0;
      vertices.push(edge*cosine(a)+.21*z*z + ridge, edge*sine(a)-.06*z, actualZ);
      tint.copy(low).lerp(middle,.45+.32*sine(z*2.1)+.16*sine(j*2.29+a*4));
      const snow = THREE.MathUtils.smoothstep(z+.115*sine(a*4)+.04*sine(j*1.5),.53,.83);
      tint.lerp(high,kind==="snow" ? .08+.92*snow : .1+.2*z+.16*cosine(a*5+z*4));
      tint.toArray(shades,shades.length);
      if (j===0) continue;
      const prev=(j-1)*sides+k, next=(j-1)*sides+(k+1)%sides;
      indices.push(prev,next,next+sides,prev,next+sides,prev+sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(shades,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .89 });
  return (p: Part, at: XYZ, scale: XYZ, spin = 0) => {
    p.place(geometry,0xffffff,at,scale,material,[0,0,spin]);
  };
}

function pine(p: Part, at: XYZ, h: number, lean = 1, tint = 0x426b53) {
  const [x,y,z] = at;
  const fork: XYZ = [x+h*.19*lean,y,z+h*.58];
  p.rod(at,fork,h*.065,0x55423b);
  p.rod(fork,[x+h*.09*lean,y+.023*h,z+h*.96],h*.039,0x664a3b);
  for (let i=0; i<4; i++) {
    const d = i%2 ? -1 : 1;
    const dx = h*(.12+(.42-i*.093)*d)*lean;
    const tip: XYZ = [x+dx,y+h*.09*i,z+h*(.56+i*.13)];
    p.rod([x+.1*h*lean,y,z+h*(.38+i*.15)],tip,h*.028,0x655043);
    p.orb(tip,[h*(.37-i*.044),h*(.25-i*.025),h*.075],tint,undefined,[0,.09*d,.31*d]);
    p.orb([tip[0]-dx*.36,tip[1]-.13*h,tip[2]+.03*h],
      [h*(.22-i*.023),h*.144,h*.055],0x668b60);
  }
}

function grasses(p: Part, x: number, y: number, z: number, h: number, tint: number) {
  for (let i=0; i<4; i++) {
    const a = i*2.4;
    p.rod([x,y,z],[x+h*.43*cosine(a),y+h*.43*sine(a),z+h*(.72+.28*noise(i+x))],
      .0018,tint);
  }
}

function pool(m: Model, parent: THREE.Group, at: XYZ, x: number, y: number, tint: number, delay: number) {
  const surface = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, tint: { value: new THREE.Color(tint) } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float time;
      varying vec2 p;
      void main() {
        float t=max(0.,time);
        vec2 q=p+vec2(.2*sin(p.y*7.+t*.7),0.);
        float line=sin(q.y*56.+q.x*11.-t*3.+2.*sin(q.x*11.+t));
        float gleam=pow(max(0.,line),18.)*(.5+.5*sin(q.x*91.+t*.8));
        float ring=pow(max(0.,cos(length((p-vec2(.18,.1))*vec2(.74,1.))*36.-t*4.)),17.);
        float reveal=smoothstep(0.,.8,t);
        vec3 deep=tint*(.4+.7*smoothstep(.04,1.,length(p)));
        gl_FragColor=vec4(deep+reveal*(gleam*.27+ring*.12)*vec3(.47,.82,1.),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1,72),surface);
  disc.position.set(...at);
  disc.scale.set(x,y,1);
  parent.add(disc);
  m.tick.push(t => { surface.uniforms.time.value=t-delay; });
}

function mist(m: Model, bands: readonly (readonly [XYZ, number, number, number])[],
  tint: number, delay: number, opacity = .62) {
  const geometry = new THREE.PlaneGeometry(1,1);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, light: { value: new THREE.Color(tint) }, opacity: { value: opacity } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform float time,opacity;
      uniform vec3 light;
      varying vec2 p;
      void main() {
        vec2 q=p*vec2(4.5,2.6)+vec2(time*.78,0.);
        float folds=.32*sin(q.x+sin(q.y*1.8))+.15*cos(q.x*2.8-q.y*1.1);
        float edge=dot(p,p)*.91+folds*.62;
        float border=1.-smoothstep(.56,1.,dot(p,p));
        float a=border*(1.-smoothstep(.08,1.,edge))*opacity*smoothstep(0.,.7,time);
        gl_FragColor=vec4(light*(.68+.32*cos(q.y-folds)),a);
        #include <colorspace_fragment>
      }
    `,
  });
  const clouds = bands.map(([at,width,depth,angle]) => {
    const cloud = new THREE.Mesh(geometry,material);
    cloud.position.set(...at);
    cloud.scale.set(width,depth,1);
    cloud.rotation.set(.51+angle*.29,0,angle,"ZYX");
    m.group.add(cloud);
    return cloud;
  });
  m.tick.push(t => {
    material.uniforms.time.value=t-delay;
    for (let i=0; i<clouds.length; i++) {
      const [x,y,z]=bands[i][0];
      clouds[i].position.set(x+.057*sine(t*.65+i*1.71),
        y+.025*cosine(t*.47+i),z+.009*sine(t*.7+i*2.3));
    }
  });
}

function flags(m: Model, left: XYZ, right: XYZ, start: number, count = 14) {
  const p = m.part();
  const pennants = [0x4676b3,0xf2f2db,0xec553e,0x47935e,0xf8bd4c];
  const xyz: number[] = [], rgb: number[] = [];
  const lerp = THREE.MathUtils.lerp;
  const point = (u: number): XYZ => [
    lerp(left[0],right[0],u),lerp(left[1],right[1],u),lerp(left[2],right[2],u)-.08*Math.sin(Math.PI*u),
  ];
  for (const at of [left,right]) p.rod([at[0],at[1],at[2]-.136],at,.006,0x6a472e);
  for (let i=0; i<count; i++) {
    const a=point(i/count), b=point((i+1)/count), c=point((i+.77)/count);
    p.rod(a,b,.0018,0x6a543a);
    xyz.push(...a,...c,c[0],c[1],c[2]-.042,...a,c[0],c[1],c[2]-.042,a[0],a[1],a[2]-.044);
    const tint=new THREE.Color(pennants[i%pennants.length]);
    for (let k=0; k<6; k++) tint.toArray(rgb,rgb.length);
  }
  const geometry = new THREE.BufferGeometry();
  const attr = new THREE.Float32BufferAttribute(xyz,3);
  attr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position",attr);
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
  const cloth = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.DoubleSide }));
  cloth.frustumCulled=false;
  p.root.add(cloth);
  m.tick.push(t=>{
    p.root.visible=t>=start;
    const appear=ease(t,start,.6);
    for (let i=0; i<attr.count; i++) {
      const block=Math.floor(i/6), k=i%6, j=i*3;
      if (k!==2 && k!==4 && k!==5) continue;
      attr.setY(i,xyz[j+1]+.038*sine(t*5+block*.81+k*.27)*appear);
      attr.setZ(i,xyz[j+2]+(.038*(1-appear)+.012*cosine(t*4+block*.92))*appear);
    }
    attr.needsUpdate=true;
  });
}

function crater(m: Model) {
  const p=m.part(), forest=m.part();
  ground(p,0x3f5861,0x456564);
  const segments=96, rings=17;
  const vertices: number[] = [], rgb: number[] = [], index: number[] = [];
  const tint = new THREE.Color(), dark=new THREE.Color(0x263954);
  const stone = new THREE.Color(0x738d9c), snow=new THREE.Color(0xf0ede8);
  for (let j=0;j<=rings;j++) for (let i=0;i<segments;i++) {
    const u=j/rings, a=i*turn/segments, s=sine(a);
    const rough=.053*cosine(a*9)+.057*sine(a*15)+.035*cosine(a*23);
    const ridge=Math.max(.401+rough*.15,.55+.35*s+.082*sine(a*3+.3)+rough);
    const r=.255+.326*u;
    const z=u<.44 ? THREE.MathUtils.lerp(.32,ridge,u/.44)
      : .043+(ridge-.043)*(1-(u-.44)/.56)**1.2;
    vertices.push((r+rough*.27)*cosine(a),.91*(r+rough*.37)*s,z);
    tint.copy(dark).lerp(stone,.2+z*.5+.132*cosine(u*37+a*8));
    tint.lerp(snow,THREE.MathUtils.smoothstep(z+.065*sine(a*11+j*.6),.485,.86));
    tint.toArray(rgb,rgb.length);
    if(j===0) continue;
    const prev=(j-1)*segments+i, next=(j-1)*segments+(i+1)%segments;
    index.push(prev,prev+segments,next+segments,prev,next+segments,next);
  }
  const caldera=new THREE.BufferGeometry();
  caldera.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  caldera.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
  caldera.setIndex(index);
  caldera.computeVertexNormals();
  p.place(caldera,0xffffff,[0,0,0],[1,1,1],
    new THREE.MeshStandardMaterial({ vertexColors:true, flatShading:true, roughness:.87 }));
  pool(m,p.root,[0,-.01,.344],.322,.278,0x1399c4,.68);
  for (let i=0; i<27; i++) {
    const a=turn*i/27;
    const r=.511+noise(i)*.025;
    pine(forest,[r*cosine(a),r*.9*sine(a),.097+.11*Math.max(0,sine(a))],.055+.066*noise(i+7),i%2 ? -1 : 1);
  }
  rise(m,p,.13,1.2);
  rise(m,forest,.61,1.02);
  mist(m,[[[.01,.25,.773],.81,.12,.21],[[-.19,.31,.878],.47,.103,-.16]],
    0xc3e7fa,1.2,.52);
}

function huangshan(m: Model) {
  const p=m.part();
  ground(p,0x56534f,0x444e53);
  const rock=rockMaker("granite",true);
  const peaks: [XYZ, XYZ, number][] = [
    [[-.29,.16,.049],[.23,.18,.84],.3],
    [[-.05,.32,.041],[.26,.205,1.03],1.4],
    [[.29,.22,.041],[.204,.175,.89],2.4],
    [[-.08,-.13,.058],[.244,.24,.67],2.9],
    [[.235,-.2,.052],[.193,.193,.42],1.4],
    [[-.36,-.19,.043],[.16,.17,.48],2.5],
  ];
  for (const [i,[at,size,spin]] of peaks.entries()) {
    rock(p,at,size,spin);
    rock(p,[at[0]-.07,at[1]-.095,at[2]],[size[0]*.53,size[1]*.64,size[2]*.78],spin+.3);
    pine(p,[at[0]-.076,at[1]-.103,at[2]+size[2]*.57],.138+i%3*.017,-1);
  }
  for (let i=0; i<26; i++) {
    const s=i/25, a=s*2.75-.85;
    p.box([-.105+.166*cosine(a),-.14-.192*sine(a),.105+.51*s],
      [.058,.031,.015],i%2 ? 0xd2a683 : 0xbb9c82,undefined,[0,0,-a]);
  }
  const hero=m.part(p.root);
  hero.root.position.set(-.11,-.173,.701);
  pine(hero,[0,0,0],.315,1,0x38584b);
  hero.rod([.013,0,.105],[.227,-.033,.194],.013,0x684d39);
  hero.orb([.199,-.04,.202],[.132,.063,.023],0x527956);
  hero.orb([.242,-.006,.207],[.09,.052,.021],0x78946c);
  rise(m,p,.14,1.38);
  m.tick.push(t=>{
    hero.root.scale.setScalar(.001+.999*ease(t,1.16,.81));
    hero.root.rotation.y=.038*sine(t*1.5);
  });
  mist(m,[[[-.17,-.36,.329],.66,.14,-.14],[[.03,-.31,.502],.95,.12,.11],
    [[.26,.25,.633],.54,.145,-.2]],0xe9dacb,.76);
}

function zhangjiajie(m: Model) {
  const p=m.part();
  ground(p,0x3a5144,0x49624d);
  const rock=rockMaker("sandstone",true);
  const spires: [number,number,number,number][] = [
    [-.39,.08,.69,.1],[-.26,.29,.93,.123],[-.13,.19,1.05,.123],[.038,.32,.75,.106],
    [.22,.27,.83,.142],[.403,.13,.72,.114],[.29,.052,1.025,.125],[.065,.06,.88,.094],
    [-.25,-.093,.58,.131],[-.374,-.233,.38,.121],[.049,-.238,.47,.132],[.363,-.176,.54,.12],
  ];
  for(const [i,[x,y,h,r]] of spires.entries()) {
    rock(p,[x,y,.041],[r,.88*r,h],i*2.49);
    rock(p,[x-r*.26,y-r*.44,.047],[r*.53,r*.52,h*(.58+.19*noise(i))],i*2.49+.3);
    for (let j=0;j<4;j++) {
      const a=j*2.31+i, u=.48+.12*j;
      const r2=r*(1-u)*.65;
      pine(p,[x+r2*cosine(a),y+r2*sine(a),.036+h*u],.08+.046*noise(j+i),j%2 ? -1 : 1,0x507e50);
    }
  }
  rise(m,p,.13,1.31);
  const bridge=m.part();
  bridge.root.position.set(-.146,-.102,.388);
  const rail=0xc77c52;
  for(let i=0;i<=21;i++) {
    const u=i/21, x=-.137+.303*u, z=.113*(u-.5)**2;
    bridge.box([x,0,z],[.016,.041,.012],i%2 ? 0x8d5a3d : 0xc8895c);
    if (i%3===0) for(const sign of [-1,1]) {
      bridge.rod([x,sign*.024,z],[x,sign*.024,z+.033],.0035,rail);
      if(i<21) bridge.rod([x,sign*.024,z+.033],[x+.0433,sign*.024,.113*(u+3/21-.5)**2+.033],.0025,rail);
    }
  }
  m.tick.push(t => {
    bridge.root.scale.setScalar(.001+.999*ease(t,1.15,.84));
    bridge.root.rotation.x=.022*sine(t*2.8);
  });
  mist(m,[[[.111,-.32,.207],.98,.17,.12],[[-.14,-.054,.336],.86,.14,-.14],
    [[.127,.21,.52],.72,.14,.21]],0xbbddcc,.65,.57);
}

function guilin(m: Model) {
  water(m,false);
  const p=m.part(), rock=rockMaker("limestone"), cliffs=rockMaker("limestone",true);
  const hills: [number,number,number,number][] = [
    [-.407,.065,.66,.151],[-.311,.247,.854,.182],[-.145,.314,.811,.174],
    [.025,.44,.638,.145],[.218,.362,.628,.19],[.342,.242,.906,.171],
    [.431,.096,.714,.128],[.365,-.108,.362,.153],[-.423,-.207,.346,.128],
  ];
  for(const [i,[x,y,h,r]] of hills.entries()) {
    const slope=i%3===1 ? cliffs : rock;
    slope(p,[x,y,.014],[r,r*.94,h],i*.76);
    rock(p,[x-r*.38,y-r*.46,.013],[r*.59,r*.65,h*.54],i*2.14);
    p.orb([x,y,.021],[r*1.11,r,.047],0x46694a);
    for(let j=0;j<6;j++) {
      const a=j*2.33+i;
      const z=.07+h*(.23+.088*j);
      pine(p,[x+.54*r*cosine(a),y+.47*r*sine(a),z],.062+.03*noise(i+j),j%2 ? 1 : -1);
    }
  }
  rise(m,p,.13,1.19);
  const boat=m.part(), ember=m.lamp(1.48,2.6,.21);
  boat.orb([0,0,.024],[.138,.041,.023],0x462a20);
  boat.orb([0,0,.035],[.13,.036,.009],0xae7544);
  for (const x of [-.095,.088]) {
    boat.rod([x,-.021,.04],[x,-.021,.094],.004,0x6a4631);
    boat.orb([x,-.023,.099],[.013,.012,.018],0xffb65a,ember);
  }
  for (let i=-7;i<=7;i++) {
    const a=i*.17;
    boat.rod([-.064,.04*sine(a),.051+.052*cosine(a)],
      [.05,.04*sine(a),.051+.052*cosine(a)],.0045,i%2 ? 0xca985e : 0xe6bd79);
  }
  boat.rod([.09,-.013,.044],[.112,-.102,.019],.004,0xa38050);
  boat.rod([.093,.012,.045],[.12,.066,.015],.004,0xa38050);
  m.tick.push(t=>{
    const move=ease(t,.74,1.8);
    boat.root.position.set(-.21+.313*move,-.4+.128*move,.018+.009*sine(t*2.3));
    boat.root.rotation.set(.084*sine(t*2),.075*sine(t*1.6),.34+.08*sine(t*1.25));
  });
  mist(m,[[[-.22,.03,.26],.53,.083,.1],[[.23,.18,.386],.55,.08,-.12],
    [[-.047,.35,.57],.67,.13,.15]],0xc1e3c2,.88,.55);
}

function falls(m: Model) {
  water(m,false);
  const p=m.part(), rock=rockMaker("limestone",true);
  for(let i=0;i<10;i++) {
    const x=(i-4.5)*.099, z=.61+.16*noise(i+4)+.12*cosine(x*5);
    rock(p,[x,.223+.084*noise(i),.021],[.167,.235,z],i*1.36);
    if (i<3 || i>6) {
      rock(p,[x,-.045,.019],[.12,.162,.23+.24*noise(i+17)],i*2.1);
      pine(p,[x,-.048,.117+.2*noise(i+17)],.16,i%2 ? -1 : 1);
    }
    pine(p,[x,.231,z*.92],.12+.07*noise(i+13),i%2 ? 1 : -1);
  }
  p.orb([0,.179,.737],[.286,.176,.063],0x527957);
  pool(m,p.root,[0,.179,.788],.204,.113,0x82ccd3,.8);
  for (let i=0;i<29;i++) {
    const a=turn*i/29, x=.51*cosine(a), y=.5*sine(a);
    p.orb([x,y,.035],[.041,.021,.037+noise(i+10)*.042],
      i%2 ? 0x6a866b : 0x92a184,undefined,[0,0,a+1.57]);
  }
  const vertices: number[] = [], uv: number[] = [], index: number[] = [];
  const width=36, height=28;
  for (let j=0;j<=height;j++) for (let i=0;i<=width;i++) {
    const u=i/width, v=j/height, x=(u-.5)*(.358+.123*v*v);
    const y=.158-.321*v+.11*cosine(v*1.8)-.086*sine(Math.PI*v)**2;
    const z=.793-.72*v+.024*cosine(u*9+.8)*(1-v);
    vertices.push(x,y+.015*cosine(i*.69+v*2),z);
    uv.push(u,v);
    if (i===0 || j===0) continue;
    const id=j*(width+1)+i;
    index.push(id-width-2,id-1,id,id-width-2,id,id-width-1);
  }
  const curtain=new THREE.BufferGeometry();
  curtain.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  curtain.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  curtain.setIndex(index);
  const foam=new THREE.ShaderMaterial({
    side:THREE.DoubleSide, transparent:true, depthWrite:false,
    uniforms:{ time:{value:0}, progress:{value:0} },
    vertexShader:`
      varying vec2 p;
      void main() {
        p=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 p;
      uniform float time, progress;
      void main() {
        float stripes=.5+.5*sin(p.x*94.+.5*sin(p.x*253.+p.y*7.));
        float foam=.5+.5*sin(78.*p.y-33.*time+4.*cos(p.x*48.));
        float fibers=.5+.5*cos(p.x*186.+2.*sin(p.y*63.-21.*time));
        float body=smoothstep(0.,.13,min(p.x,1.-p.x));
        vec3 color=mix(vec3(.13,.4,.51),vec3(.88,1.,1.),.42+.4*stripes+.15*foam*fibers);
        float reveal=smoothstep(p.y-.1,p.y+.07,progress);
        gl_FragColor=vec4(color,body*reveal*(.88+.12*stripes)*smoothstep(.0,.07,1.-p.y));
        #include <colorspace_fragment>
      }
    `,
  });
  p.root.add(new THREE.Mesh(curtain,foam));
  rise(m,p,.15,1.24);
  const spray=m.part();
  const shine=m.lamp(1.12,1.38);
  for(let i=0;i<46;i++) {
    const x=(noise(i)-.5)*.49,y=-.22-.179*noise(i+90);
    spray.orb([x,y,.046+.061*noise(i+113)],[.009,.011,.022],0xd8faff,shine,
      [.4*noise(i),.5*sine(i),0]);
  }
  m.tick.push(t=>{
    foam.uniforms.time.value=t;
    foam.uniforms.progress.value=1.12*ease(t,.67,.92);
    spray.root.scale.set(.93+.07*sine(t*4.4),.92+.08*cosine(t*5.1),.002+ease(t,1.14,.5)*(.99+.18*sine(t*7.3)));
  });
  mist(m,[[[-.001,-.255,.11],.79,.26,.08],[[.08,-.351,.195],.61,.19,-.12],
    [[-.162,-.23,.163],.39,.19,.18]],0xdbf9ee,1.14,.72);
}

function potala(m: Model) {
  const p=m.part(), palace=m.part(), rock=rockMaker("snow");
  ground(p,0x4b5b71,0x8ba6ba);
  rock(p,[.035,.164,.023],[.384,.329,.414],-1.44);
  rock(p,[-.29,.247,.032],[.201,.234,.943],-1.78);
  rock(p,[.238,.338,.025],[.225,.221,1.099],1.28);
  rock(p,[.432,.19,.028],[.135,.235,.716],2.63);
  for (let i=0;i<12;i++) {
    const x=-.44+i*.066;
    p.orb([x,-.323+.063*cosine(i*.65),.063],[.054,.046,.052],i%2 ? 0xbbcbd6 : 0x6a849a);
  }
  const walls = 0xe6d6bd, oxblood=0x903f34, trim=0x4c3534, ochre=0xc98d3e;
  // Terraced plinth beneath the cantilevered wings and the climbing stairs.
  for (let i=0;i<5;i++) {
    p.box([-.026,-.066,.067+.048*i],[.716-.022*i,.47-.015*i,.051],i%2 ? 0x978b7c : 0xa89c8e);
  }
  const lights=[m.lamp(.99,1.58,.07),m.lamp(1.48,1.87,.08),m.lamp(1.95,1.76,.07)];
  const blocks: [number,number,number,number,number,number,boolean][] = [
    [-.165,-.165,.265,.393,.202,.202,false],[.176,-.103,.315,.283,.216,.25,false],
    [-.158,-.05,.438,.351,.24,.194,false],[.14,.018,.523,.295,.236,.146,false],
    [-.021,.016,.553,.269,.243,.225,true],[-.05,.053,.773,.206,.226,.136,true],
    [.09,.08,.668,.177,.212,.151,true],[-.256,.027,.567,.167,.161,.13,false],
  ];
  for(const [i,[x,y,z,w,d,h,red]] of blocks.entries()) {
    palace.box([x,y,z+h/2],[w,d,h],red ? oxblood : walls);
    palace.box([x,y,z+h-.027],[w+.012,d+.013,.035],red ? 0x5f3028 : 0xb2866c);
    palace.box([x,y,z+h],[w+.014,d+.014,.019],red ? ochre : ivory);
    const cols=Math.floor(w/.035), rows=Math.floor(h/.045);
    for(let j=0;j<rows;j++) for(let k=0;k<cols;k++) {
      const px=x+(k-(cols-1)/2)*.035, pz=z+.032+j*.045;
      palace.box([px,y-d*.503,pz],[.023,.009,.027],trim);
      palace.box([px,y-d*.529,pz-.001],[.013,.006,.013],0xffc877,lights[(i+j+k)%3]);
      palace.box([px,y-d*.55,pz+.015],[.029,.015,.006],red ? gold : ochre);
    }
    for(const side of [-1,1]) for(let j=1;j<5;j++) {
      palace.box([x+side*w*.502,y+d*(j/5-.5),z+h*.44],[.006,.024,.026],trim);
    }
    if (red) {
      palace.box([x,y,z+h+.017],[w*.69,d*.72,.028],oxblood);
      palace.cylinder([x,y,z+h+.046],w*.48,w*.25,.034,gold,4);
      for (const side of [-1,1]) {
        palace.orb([x+side*w*.368,y,z+h+.054],[.012,.012,.018],gold);
      }
    }
  }
  for(let i=0;i<22;i++) {
    const u=i/21, x=-.32+.544*u;
    const h=.035+.231*u;
    palace.box([x,-.397+.166*u,.031+h/2],[.037,.104,h],0x8a8179);
    palace.box([x,-.397+.166*u,.039+h],[.043,.11,.018],i%2 ? walls : 0xb8a293);
  }
  rise(m,p,.08,1.27);
  rise(m,palace,.53,1.31);
  flags(m,[-.373,-.356,.229],[.283,-.22,.427],1.36);
  mist(m,[[[-.211,.278,.69],.58,.126,-.18],[[.231,.41,.817],.47,.12,.16]],
    0xd9ecfc,1.03,.45);
}

function bird(m: Model, phase: number, radius: number, height: number, white: number) {
  const bird=m.part(), left=m.part(bird.root), right=m.part(bird.root);
  bird.orb([0,0,0],[.014,.038,.013],white);
  bird.orb([0,-.03,.007],[.01,.014,.011],white);
  bird.cylinder([0,-.047,.007],.006,0,.017,0xe3b35b,5,undefined);
  for (const [sign,wing] of [[-1,left],[1,right]] as const) {
    wing.orb([sign*.03,.006,.001],[.035,.017,.006],white,undefined,[0,0,sign*.26]);
    wing.orb([sign*.069,.023,-.003],[.025,.01,.004],0x637889,undefined,[0,0,sign*.52]);
  }
  m.tick.push(t=>{
    const a=phase+t*.52;
    bird.root.position.set(radius*cosine(a),-.048+radius*.72*sine(a),height+.035*sine(a*2+phase));
    bird.root.rotation.set(.14*cosine(a),.23,-a-Math.PI/2);
    bird.root.scale.setScalar(.001+.999*ease(t,.88+phase*.18,.65));
    const beat=.46*sine(t*5.8+phase)+.12;
    left.root.rotation.y=beat;
    right.root.rotation.y=-beat;
  });
}

function qinghai(m: Model) {
  water(m,false);
  pool(m,m.group,[0,-.005,.018],.599,.596,0x168fb3,.39);
  const p=m.part(), rock=rockMaker("snow");
  for(let i=0;i<9;i++) {
    const x=(i-4)*.104,y=.264+.12*cosine(i*.67);
    rock(p,[x,y,.014],[.16,.151,.356+.39*noise(i+23)],i*2.19);
  }
  rock(p,[.065,.367,.025],[.157,.151,1.02],1.78);
  rock(p,[-.203,.244,.031],[.154,.192,.745],3.37);
  for (let i=0;i<18;i++) {
    const u=i/17, x=-.463+u*.94, y=.105+.151*u*u+.029*sine(i*.41);
    p.orb([x,y,.028],[.069,.11,.042+.034*noise(i+6)],i%3 ? 0x9a9c51 : 0x6c9659,
      undefined,[0,0,.16]);
    for(let j=0;j<9;j++) {
      const px=x+.091*(noise(i*13+j)-.5), py=y-.026+.093*(noise(i*9+j+89)-.5);
      p.orb([px,py,.053+.034*noise(i+6)],[.009,.008,.009],j%3 ? 0xf2ca46 : 0xffe27c);
    }
  }
  for(let i=0;i<23;i++) {
    const x=-.355+.624*noise(i*2), y=-.337+.148*noise(i+37);
    grasses(p,x,y,.023,.036+.037*noise(i+91),i%2 ? 0xd4b762 : 0x617a4a);
  }
  p.orb([-.32,-.247,.042],[.178,.101,.064],0x96a267);
  p.cylinder([-.331,-.254,.104],.087,.082,.027,ivory,12);
  p.cylinder([-.331,-.254,.136],.067,.052,.054,0xe6d9b5,8);
  p.orb([-.331,-.254,.179],[.054,.054,.038],0xf1e9cf);
  p.cylinder([-.331,-.254,.224],.028,.008,.074,gold,12);
  p.orb([-.331,-.254,.27],[.009,.009,.017],gold,m.lamp(1.1,1.99,.08));
  p.box([-.331,-.306,.151],[.023,.007,.026],0x82503c);
  rise(m,p,.12,1.31);
  flags(m,[-.46,-.215,.251],[-.124,-.282,.241],1.18,9);
  bird(m,.22,.37,.339,0xf9f5df);
  bird(m,1.41,.434,.452,0xf7f2d8);
  bird(m,3.06,.34,.392,0xe7ebdd);
}

function crescentShape(radius: number, width: number) {
  const shape = new THREE.Shape();
  shape.moveTo(radius*.71,radius*.705);
  shape.bezierCurveTo(-radius*.03,radius*1.33,-radius*1.02,radius*.68,-radius,.0);
  shape.bezierCurveTo(-radius*1.02,-radius*.68,-radius*.03,-radius*1.33,radius*.71,-radius*.705);
  shape.bezierCurveTo((-.64+width)*radius,-radius*.93,(-.72+width)*radius,-radius*.38,(-.72+width)*radius,0.);
  shape.bezierCurveTo((-.72+width)*radius,radius*.38,(-.64+width)*radius,radius*.93,radius*.71,radius*.705);
  return shape;
}

function silkRoad(m: Model) {
  const p=m.part(), sand=m.part(), dunes=rockMaker("sandstone");
  ground(p,0xc59b64,0xd5a668);
  const glacier=rockMaker("snow");
  for(const [i,[x,y,h,r]] of [
    [-.356,.239,.73,.235],[-.172,.292,1.028,.216],[.069,.316,.851,.199],[.285,.23,.974,.21],[.423,.079,.64,.143],
  ].entries()) glacier(p,[x,y,.041],[r,.9*r,h],i*1.713);
  for(const [i,[x,y,h,r]] of [
    [-.35,-.198,.225,.191],[-.257,-.293,.184,.205],[.261,-.166,.226,.215],[.343,-.054,.309,.199],[-.052,.053,.221,.266],
  ].entries()) {
    dunes(sand,[x,y,.047],[r,r*.76,h],i*1.9);
    sand.orb([x,y,.049],[r*.95,r*.75,.025],0xe2b47b);
  }
  const oasis=new THREE.Mesh(new THREE.ShapeGeometry(crescentShape(.213,.68),36),new THREE.MeshStandardMaterial({
    color:0x1b94a3,roughness:.19,metalness:.22,side:THREE.DoubleSide,
  }));
  oasis.scale.set(1,.575,1);
  oasis.position.set(.088,-.252,.102);
  oasis.rotation.z=-.25;
  sand.root.add(oasis);
  const shore = crescentShape(.214,.68).getPoints(20);
  const bank=m.part(sand.root);
  bank.root.position.copy(oasis.position);
  bank.root.rotation.z=oasis.rotation.z;
  for(let i=0;i<shore.length-1;i++) {
    const a=shore[i], b=shore[i+1];
    bank.rod([a.x,.575*a.y,0],[b.x,.575*b.y,0],.0026,0xffd28d);
  }
  for(let i=0;i<20;i++) {
    const a=1.27+i*.17,r=.201+.036*noise(i+2);
    grasses(sand,.068+r*cosine(a),-.245+.61*r*sine(a),.062,.025+.024*noise(i),0x967c47);
  }
  const camel=m.part();
  for(let i=0;i<4;i++) {
    const [x,y,z]=[-.324+i*.168,-.092-.025*sine(i*1.2),.173+.024*cosine(i)];
    const hide=i%2 ? 0xc28952 : 0xad7044;
    camel.orb([x,y,z+.075],[.051,.024,.026],hide);
    for(const d of [-1,1]) {
      camel.orb([x+d*.02,y,z+.096],[.022,.018,.025],hide);
      for(const s of [-1,1]) {
        camel.rod([x+d*.028,y+s*.014,z+.066],[x+d*.037,y+s*.018,z+.028],.0048,hide);
        camel.rod([x+d*.037,y+s*.018,z+.028],[x+d*.032,y+s*.017,z+.003],.0039,hide);
      }
    }
    camel.rod([x+.033,y,z+.073],[x+.06,y,z+.132],.011,hide);
    camel.orb([x+.071,y,z+.133],[.021,.01,.012],hide);
    camel.box([x-.009,y,z+.1],[.039,.05,.016],i%2 ? 0x365a70 : 0x983d34);
    if(i<3) camel.rod([x+.071,y,z+.125],[x+.129,y,z+.105],.0016,0x654535);
  }
  const moon=m.part();
  const sliver=new THREE.Mesh(new THREE.ShapeGeometry(crescentShape(.105,.37),32),
    new THREE.MeshBasicMaterial({color:0xffe9ad,side:THREE.DoubleSide}));
  sliver.rotation.set(1.25,0,-.34,"ZYX");
  moon.root.add(sliver);
  rise(m,p,.12,1.24);
  rise(m,sand,.38,1.06);
  m.tick.push(t=>{
    const walk=ease(t,.75,1.65);
    camel.root.position.set(-.13+.155*walk,-.035+.042*walk,.003+.006*sine(t*5));
    camel.root.rotation.y=.036*sine(t*4.9);
    camel.root.scale.setScalar(.001+.999*ease(t,.92,.86));
    moon.root.position.set(.31,.36,.55+.49*ease(t,.74,1.86));
    moon.root.scale.setScalar(.001+.999*ease(t,.76,1.25));
  });
}

function yushan(m: Model) {
  const p=m.part();
  ground(p,0x35475e,0x4b6778);
  const rock=rockMaker("snow"), foothills=rockMaker("basalt");
  const peaks: [XYZ, XYZ, number][] = [
    [[-.398,.081,.044],[.168,.172,.671],2.71],
    [[-.219,.18,.047],[.248,.233,.913],1.71],
    [[-.049,.17,.044],[.291,.291,1.103],-.81],
    [[.151,.252,.021],[.268,.222,.917],2.47],
    [[.295,.049,.041],[.219,.212,.714],1.21],
    [[-.16,-.169,.045],[.268,.231,.671],-2.4],
    [[.133,-.171,.041],[.219,.244,.597],.23],
  ];
  for(const [i,[at,size,spin]] of peaks.entries()) {
    (i<5 ? rock : foothills)(p,at,size,spin);
    foothills(p,[at[0]-.065,at[1]-.063,at[2]],[size[0]*.61,size[1]*.59,size[2]*.61],spin-.34);
    for(let j=0;j<3;j++) {
      const a=j*2.31+spin;
      pine(p,[at[0]+size[0]*.61*cosine(a),at[1]+size[1]*.74*sine(a),.1+size[2]*.18],
        .075+.03*noise(i+j+2),j%2 ? -1 : 1,0x3b6770);
    }
  }
  rise(m,p,.1,1.38);
  const sun=m.part();
  const rays=new THREE.Mesh(new THREE.PlaneGeometry(.675,.675),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 q;
      void main() { q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader:`
      varying vec2 q;
      void main() {
        float r=length(q), a=atan(q.y,q.x);
        float glow=(exp(-5.4*r)+.17*exp(-3.3*r)*pow(.5+.5*cos(13.*a),4.))*(1.-smoothstep(.52,.99,r));
        gl_FragColor=vec4(1.,.44,.17,glow);
      }
    `,
  }));
  rays.rotation.x=1.15;
  sun.root.add(rays);
  sun.orb([0,0,0],[.106,.032,.106],0xffb573,m.lamp(1.33,2.15,.04),[.38,0,0]);
  m.tick.push(t=>{
    const dawn=ease(t,.55,2.05);
    sun.root.position.set(.34,.36,.405+.635*dawn+.004*sine(t));
    sun.root.scale.setScalar(.001+.999*ease(t,.79,1.26));
  });
  mist(m,[[[-.23,-.298,.257],.72,.218,-.14],[[.18,-.314,.332],.94,.205,.13],
    [[-.22,-.178,.473],.83,.173,-.08],[[.21,.103,.563],.68,.123,.15],
    [[-.2,.27,.692],.56,.132,.11]],0xffdec9,.62,.78);
}

export const mountains = {
  吉林省: crater,
  安徽省: huangshan,
  湖南省: zhangjiajie,
  广西壮族自治区: guilin,
  贵州省: falls,
  西藏自治区: potala,
  青海省: qinghai,
  新疆维吾尔自治区: silkRoad,
  台湾省: yushan,
} satisfies Record<string,(m: Model) => void>;
