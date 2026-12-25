import * as THREE from "three";
import { type Model, type XYZ, ease, turn, ivory, gold, lacquer } from "./landmarkModel";
import { drift } from "./landmarkAtmosphere";

// Felt tents with crossed roof ropes, a blue brocade belt and painted doors.
function grassland(m: Model) {
  const meadow = m.part();
  meadow.cylinder([0,0,.027],.6,.585,.036,0x598550);
  const glow = m.lamp(.37,2.16,.12);
  function tent(x: number, y: number, s: number) {
    const p = m.part();
    p.root.position.set(x,y,.045);
    p.root.scale.setScalar(s);
    p.cylinder([0,0,.159],.29,.278,.318,0xfff1d6,48,p.surfaces.cloth);
    p.cylinder([0,0,.404],.302,.076,.185,ivory,48,p.surfaces.cloth);
    p.cylinder([0,0,.497],.083,.079,.045,0x264a73);
    p.ring(.519,.082,gold);
    for (const z of [.044,.26,.303]) {
      p.cylinder([0,0,z],.293,.293,.028,0x174679);
      p.ring(z+.014,.294,gold);
    }
    for (let i=0;i<26;i++) {
      const a=i*turn/26, c=Math.cos(a), h=Math.sin(a);
      p.rod([.3*c,.3*h,.315],[.078*c,.078*h,.5],.005,i%2 ? 0x906638 : 0x325299);
      p.box([.292*c,.292*h,.282],[.013,.022,.022],gold,undefined,[.78,0,a]);
    }
    p.box([0,-.285,.12],[.171,.033,.24],lacquer);
    p.box([0,-.305,.119],[.13,.011,.212],0xf58b28,glow);
    for (const z of [.032,.11,.202]) p.box([0,-.315,z],[.14,.012,.013],gold);
    p.box([0,-.316,.116],[.013,.01,.21],0x803712);
    p.rod([.115,.022,.43],[.115,.022,.67],.023,0x384d60);
  }
  tent(-.1,.11,1.16);
  tent(.313,.106,.64);
  const pole = m.part(), flags = m.part();
  pole.rod([-.39,-.15,.04],[-.39,-.15,.91],.009,gold);
  pole.orb([-.39,-.15,.92],[.018,.018,.032],gold);
  flags.root.position.set(-.39,-.15,.86);
  for (let j=0;j<3;j++) {
    const z=-.064*j;
    flags.box([.108,0,z],[.218,.008,.051],[0x277abc,ivory,0xa33a21][j]);
    flags.box([.033,-.006,z],[.024,.004,.024],gold,undefined,[0,.78,0]);
  }
  for (let i=0;i<60;i++) {
    const a=i*2.4, x=.51*Math.cos(a), y=.51*Math.sin(a);
    meadow.rod([x,y,.04],[x+.014,y,.073+.026*Math.sin(i)],.005,0x99c16b);
    if(i%3===0) meadow.orb([x,y,.087],[.013,.012,.01],i%2 ? 0xffb855 : ivory);
  }
  const fire = m.part();
  fire.root.position.set(.126,-.3,.048);
  for(let i=0;i<10;i++) {
    const a=i*turn/10, x=Math.cos(a), y=Math.sin(a);
    meadow.orb([.126+.095*x,-.30+.095*y,.061],[.03,.028,.021],0x71584a);
    fire.orb([.04*x,.04*y,.046],[.022,.021,.075],i%2 ? 0xf04e06 : gold,glow,[.32*y,-.32*x,0]);
  }
  fire.orb([0,0,.09],[.029,.029,.094],0xffd168,glow);
  drift(m,[.126,-.30,.125],[.065,.054,.21],0xff9f3c,34,.58,.72);
  m.tick.push(t=>{
    flags.root.rotation.z=.29*Math.sin(3*t);
    flags.root.scale.x=.8+.18*Math.cos(4*t);
    fire.root.scale.z=.01+ease(t,.53,.95)*(.88+.14*Math.sin(t*13)+.13*Math.sin(21*t));
  });
}

// Two independently opening fans. Each eye is built from layers on a
// single moving vane so the iridescent spots stay attached as it spreads.
function peacock(m: Model) {
  const p=m.part(), blue=0x074b93, turquoise=0x079786;
  p.cylinder([0,0,.024],.597,.583,.026,0x12463f);
  const jewelled=m.lamp(.94,1.33,.22);
  for(let i=0;i<22;i++) {
    const a=i*turn/22;
    p.orb([.484*Math.cos(a),.484*Math.sin(a),.044],[.109,.054,.022],i%2 ? 0x319172 : 0x26695b,undefined,[0,-.17,a]);
  }
  for (let layer=0; layer<2; layer++) {
    const n=layer?6:8;
    for(let i=-n;i<=n;i++){
      const angle=i/n*1.41, len=(layer?.71:.99)*(1-.28*(i/n)**2);
      const f=m.part();
      f.root.position.set(0,.17-layer*.093,.154);
      f.rod([0,0,0],[0,0,len],.008,0xd3bd63);
      f.orb([0,0,len*.66],[.071,.018,len*.37],i%2 ? 0x0d7254 : 0x12a48e,f.surfaces.glaze);
      const eye=len*.89;
      for (let j=0;j<4;j++) {
        const r=[.078,.061,.047,.031][j];
        f.orb([0,-.013-j*.007,eye-.005*j],[r,.009,r*1.26],
          [0x6ecc60,0xf3b333,0x0398ab,0x142057][j],j===1 ? jewelled : f.surfaces.glaze);
      }
      for(let j=0;j<7;j++) for(const side of [-1,1]){
        const z=len*(.28+j*.066);
        f.rod([0,-.017,z],[side*(.032+.005*j),-.017,z+.074],.0026,0x6ab481);
      }
      m.tick.push(t=>{
        f.root.rotation.y=angle*(.13+.87*ease(t,.27+layer*.37,1.62))+.022*Math.sin(t*2+i*.4);
        f.root.rotation.x=-.09+.045*Math.cos(t*1.6+angle*3);
      });
    }
  }
  p.orb([0,-.084,.21],[.14,.21,.18],blue,p.surfaces.glaze);
  for(const side of [-1,1]) {
    p.orb([side*.121,-.085,.237],[.069,.17,.112],turquoise,undefined,[-.32,0,0]);
    p.rod([side*.056,-.145,.05],[side*.064,-.14,.21],.012,gold);
  }
  const neck=m.part();
  neck.root.position.set(0,-.211,.27);
  neck.orb([0,0,.116],[.061,.063,.171],blue);
  neck.orb([0,-.01,.266],[.084,.091,.082],blue);
  neck.rod([0,-.083,.253],[0,-.146,.231],.02,gold);
  for (const side of [-1,1]) {
    neck.orb([.058*side,-.065,.272],[.024,.015,.019],ivory);
    neck.orb([.061*side,-.075,.274],[.012,.009,.012],0x070e20);
  }
  for(let i=-2;i<=2;i++){
    const tip: XYZ=[.029*i,.022,.431-.01*Math.abs(i)];
    neck.rod([0,0,.33],tip,.003,gold);
    neck.orb(tip,[.014,.012,.023],turquoise,jewelled);
  }
  m.tick.push(t=>{
    neck.root.rotation.z=.51*Math.sin(t*1.85);
    neck.root.rotation.y=.14*Math.cos(t*2.12);
  });
}

function crystal(m: Model) {
  const ice=m.part(), flake=m.part();
  const white=m.lamp(.18,1.6,.15), cyan=m.lamp(.6,1.42,.19), violet=m.lamp(1.28,1.67,.21);
  ice.cylinder([0,0,.033],.594,.575,.04,0x6595c7,48);
  ice.ring(.055,.54,0x69e9ff,cyan);
  for (let i=-3;i<=3;i++) {
    const x=i*.146, y=.09-.031*Math.abs(i), h=.34-.062*Math.abs(i)+.105*(i%2===0?0:1);
    ice.cylinder([x,y,.06+h/2],.09,.086,h,0x41739b,8,ice.surfaces.glass);
    ice.cylinder([x,y,.065+h],.108,.11,.041,0xa2ddff,8,ice.surfaces.glass);
    ice.cylinder([x,y,.14+h],.101,.005,.16,0x72c8e6,8,ice.surfaces.glass);
    for (let j=0;j<8;j++) {
      const a=j*turn/8, c=Math.cos(a), s=Math.sin(a);
      ice.rod([x+.087*c,y+.087*s,.055],[x+.087*c,y+.087*s,h+.05],.007,0x42dbff,cyan);
      ice.rod([x+.098*c,y+.098*s,h+.084],[x,y,h+.22],.005,0xb281ff,violet);
    }
    for(let j=0;j<3;j++) ice.box([x+.032*(j-1),y-.086,h*.57+.05],[.016,.01,h*.48],0x93ceff,white);
    ice.orb([x,y,h+.226],[.016,.016,.026],ivory,white);
  }
  flake.root.position.set(0,.12,.822);
  for(let i=0;i<6;i++){
    const a=i*turn/6;
    const point=(r:number,v=0):XYZ=>[r*Math.sin(a)+v*Math.cos(a),0,r*Math.cos(a)-v*Math.sin(a)];
    flake.rod(point(0),point(.347),.014,0x84deff,cyan);
    for(const side of [-1,1]) {
      for (const r of [.143,.223]) flake.rod(point(r),point(r+.076,.063*side),.009,0x99ddff,white);
      flake.rod(point(.126),point(.072,.043*side),.008,0xa792ff,violet);
    }
    flake.orb(point(.346),[.018,.019,.018],ivory,white);
  }
  drift(m,[0,0,.045],[.59,.56,1.08],0xbdedff,90,-.24,.28);
  m.tick.push(t=>{
    flake.root.scale.setScalar(.001+ease(t,.53,1.44));
    flake.root.rotation.y=.39*t;
    flake.root.position.z=.8+.033*Math.sin(t*2.3);
  });
}

// Silk bands sweep around a crescent above the dunes. A continuous surface
// lets waves travel the full length without gaps between neighbouring folds.
function silkRoad(m: Model) {
  const p=m.part(), moon=m.part(), light=m.lamp(.46,1.59,.11);
  p.cylinder([0,0,.024],.595,.587,.026,0xbf7a37);
  for (let i=0;i<12;i++){
    const a=turn*i/12;
    p.orb([.423*Math.cos(a),.42*Math.sin(a),.038],[.16,.173,.084+.069*Math.sin(a+.61)],i%2 ? 0xd9a251 : 0xebb965,undefined,[0,0,a]);
  }
  p.orb([.018,-.142,.058],[.316,.147,.037],0x097884,undefined,[0,0,.21]);
  for(let i=0;i<4;i++){
    const r=.146-.021*i, z=.203+.102*i;
    p.cylinder([-.257,.084,z],r*.67,r*.63,.095,lacquer,8);
    p.cylinder([-.257,.084,z+.058],r,r*.34,.049,0x2e5456,8);
    p.cylinder([-.257,.084,z+.018],r*.68,r*.66,.023,0xffae53,8,light);
  }
  p.rod([-.257,.084,.58],[-.257,.084,.699],.009,gold);
  const crescent=new THREE.Shape();
  crescent.absarc(0,0,.218,.82,turn-.82,false);
  crescent.absarc(.16,0,.16, -1.64,1.64,true);
  const disk=new THREE.ExtrudeGeometry(crescent,{depth:.019,bevelThickness:.005,bevelSize:.003,bevelSegments:3,curveSegments:44});
  moon.place(disk,0xffcb68,[0,0,0],[1,1,1],light,[Math.PI/2,-.44,0]);
  m.tick.push(t=>moon.root.position.set(.092,.168,.34+.535*ease(t,.22,1.84)+.017*Math.cos(t*1.4)));
  drift(m,[.02,-.25,.057],[.40,.16,.16],0xffdba4,28,.13,1.2);
  for(let k=0;k<2;k++){
    const g=new THREE.PlaneGeometry(1,1,80,4);
    const mat=new THREE.ShaderMaterial({
      side:THREE.DoubleSide, uniforms:{time:{value:0},layer:{value:k}},
      vertexShader:`
        uniform float time,layer;
        varying vec2 v;
        void main(){
          v=uv;
          float a=uv.x*6.95+time*.47+layer*3.14;
          float w=(uv.y-.5)*.115*sin(uv.x*3.14159);
          float r=.5+.096*cos(2.*a+time)+w*sin(a*2.);
          float z=.21+uv.x*.72+.114*sin(2.*a-time*.6)+w*cos(2.*a);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(r*cos(a),.69*r*sin(a),z,1.);
        }`,
      fragmentShader:`
        varying vec2 v;
        uniform float layer,time;
        void main(){
          vec3 silk=mix(vec3(.83,.056,.02),vec3(.015,.45,.46),layer);
          vec3 gold=vec3(1.5,.73,.19);
          float hem=smoothstep(.31,.42,abs(v.y-.5));
          float ripple=pow(.5+.5*sin(v.x*29.-time*3.),4.);
          gl_FragColor=vec4(mix(silk*(.7+ripple),gold,hem),1.);
        }`,
    });
    const scarf=new THREE.Mesh(g,mat);
    scarf.frustumCulled=false;
    m.group.add(scarf);
    m.tick.push(t=>{
      mat.uniforms.time.value=t;
      scarf.scale.z=.02+ease(t,.39+.25*k,1.67);
    });
  }
}

export const treasures = {
  内蒙古自治区: grassland, 云南省: peacock, 黑龙江省: crystal, 甘肃省: silkRoad,
};
