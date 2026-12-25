import * as THREE from "three";
import { ease, gold, ivory, turn, type Model, type XYZ } from "./landmarkModel";
import { water } from "./landmarkWater";

type Part = ReturnType<Model["part"]>;
const porcelain = 0xd6e7e3, ink = 0x163541, timber = 0x693a2e, sandstone = 0xc6a574;

function tianjin(m: Model) {
  water(m,"city");
  const bridge = m.part(), wheel = m.part();
  const white = m.lamp(.64,1.7,.16), cyan = m.lamp(1.12,2.35,.19);
  const cabinLight = m.lamp(1.75,2.4,.11);
  const hub = .631, radius = .425, y = .09;
  bridge.box([0,y,.139],[1.06,.214,.06],0x354756);
  bridge.box([0,y,.174],[1.07,.205,.013],0x92a6aa);
  for (const side of [-1,1]) {
    const railY = y+.115*side;
    bridge.rod([-.534,railY,.176],[.534,railY,.176],.009,porcelain);
    bridge.rod([-.533,railY,.09],[.533,railY,.09],.01,0x446274);
    for (let i=0;i<14;i++) {
      const x = -.53+i*.078;
      bridge.rod([x,railY,.097],[x+.039,railY,.166],.005,porcelain);
      bridge.rod([x+.039,railY,.166],[x+.078,railY,.097],.005,porcelain);
      bridge.orb([x,railY,.181],[.008,.008,.008],0x80d7fa,cyan);
    }
    for (const x of [-.432,.432]) {
      bridge.box([x,railY,.061],[.078,.09,.096],0x859ca0);
      bridge.box([x,railY,.106],[.104,.102,.023],porcelain);
    }
    for (const x of [-.223,.223]) {
      bridge.rod([x,y+side*.174,.172],[0,y+side*.055,hub],.022,porcelain);
      bridge.rod([x,y+side*.183,.259],[0,y+side*.075,.439],.009,0x56748a);
    }
  }
  bridge.rod([0,y-.103,hub],[0,y+.103,hub],.039,0x518d9f);
  bridge.orb([0,y-.113,hub],[.044,.014,.044],0xffcc78,white);
  wheel.root.position.set(0,y,hub);
  const cabins = Array.from({length: 16}, (_, i) => {
    const cabin = m.part();
    cabin.box([0,0,-.009],[.053,.081,.042],0x123747);
    cabin.orb([0,0,.013],[.035,.047,.017],porcelain);
    cabin.orb([0,0,-.032],[.032,.046,.011],porcelain);
    for (const side of [-1,1]) {
      cabin.box([0,side*.041,-.007],[.043,.004,.023],0xffb958,cabinLight);
      cabin.box([side*.026,.001,-.007],[.006,.069,.024],0x6ca9bd);
      cabin.box([side*.013,side*.044,-.007],[.003,.005,.027],porcelain);
    }
    cabin.rod([0,0,.018],[0,0,.038],.008,gold);
    return { cabin, angle: i*turn/16 };
  });
  const edge = (a: number, d: number, r = radius): XYZ => [r*Math.cos(a),d,r*Math.sin(a)];
  for (let i=0;i<80;i++) {
    const a = i*turn/80, b = (i+1)*turn/80;
    for (const side of [-1,1]) {
      const d = .038*side;
      wheel.rod(edge(a,d),edge(b,d),.0078,porcelain);
      wheel.rod(edge(a,d,.399),edge(b,d,.399),.0035,0x9ce7ff,cyan);
      if (i%5 === 0) {
        wheel.rod([0,-d*.67,0],edge(a,d),.0048,porcelain);
        wheel.rod(edge(a,d),edge(b,-d),.0047,0x7b9aa7);
        wheel.orb(edge(a,d,.409),[.01,.009,.01],0xffc979,white);
      }
      if (i%5 === 2) wheel.rod(edge(a,d,.399),edge(b,d),.004,0x7397a3);
    }
  }
  m.tick.push(t => {
    const a = .21*t + .44*ease(t,.21,1.34);
    const up = .01+.99*ease(t,.24,1.12);
    wheel.root.rotation.y = -a;
    wheel.root.scale.setScalar(up);
    for (const {cabin,angle} of cabins) {
      const [x,,z] = edge(angle+a,0,radius*up);
      cabin.root.position.set(x,y,hub+z-.035*up);
      cabin.root.scale.setScalar(up);
      cabin.root.rotation.y = .085*Math.cos(t*1.7+angle);
    }
  });
}

function hull(p: Part, length: number, width: number, color: number, trim: number, modern: boolean) {
  const positions: number[] = [], index: number[] = [];
  const sections = 24, sides = 16;
  function at(u: number, a: number): XYZ {
    const taper = Math.pow(Math.max(.004,1-u*u),modern ? .89 : .64);
    const sheer = .079 + (modern ? .046 : .083)*u*u;
    return [u*length/2,width*.5*taper*Math.cos(a),sheer-.096*taper*Math.sin(a)];
  }
  for (let i=0;i<=sections;i++) for (let j=0;j<=sides;j++) {
    positions.push(...at(2*i/sections-1,Math.PI*j/sides));
    if (i>0 && j>0) {
      const k = i*(sides+1)+j;
      index.push(k-sides-2,k-1,k,k-sides-2,k,k-sides-1);
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  body.setIndex(index);
  body.computeVertexNormals();
  p.place(body,color,[0,0,0],[1,1,1]);
  p.orb([0,0,.069],[length*.485,width*.462,.015],trim);
  for (let i=0;i<sections;i++) {
    const u = 2*i/sections-1, next = 2*(i+1)/sections-1;
    for (const a of [0,.54,Math.PI-.54,Math.PI]) {
      p.rod(at(u,a),at(next,a),a===0 || a===Math.PI ? .007 : .004,trim);
    }
  }
  if (modern) return;
  for (let i=-6;i<=6;i++) {
    p.box([i*length/15,0,.083],[.007,width*.87*Math.sqrt(1-(i/7.5)**2),.004],timber);
  }
}

interface Canvas {
  bottom: number;
  top: number;
  foot: [number,number];
  head: [number,number];
  swell: number;
  color: number;
  stitching: number;
  battens: number;
}

function canvas(p: Part, design: Canvas) {
  const {bottom,top,foot,head,swell,color,stitching,battens} = design;
  const vertices: number[] = [], index: number[] = [];
  function cloth(u: number, v: number): XYZ {
    const left = THREE.MathUtils.lerp(foot[0],head[0],v);
    const right = THREE.MathUtils.lerp(foot[1],head[1],v);
    return [THREE.MathUtils.lerp(left,right,u),swell*Math.sin(Math.PI*u)*(.75+.25*Math.sin(v*Math.PI)),
      THREE.MathUtils.lerp(bottom,top,v)+.014*Math.sin(Math.PI*u)*(1-2*v)];
  }
  const columns = 10, rows = 16;
  const count = (rows+1)*(columns+1);
  for (const side of [-1,1]) {
    const offset = side===1 ? count : 0;
    for (let j=0;j<=rows;j++) for (let i=0;i<=columns;i++) {
      const point = cloth(i/columns,j/rows);
      point[1] += side*.002;
      vertices.push(...point);
      if (i>0 && j>0) {
        const a = offset+j*(columns+1)+i, b = a-1, c = b-columns-1, d = c+1;
        if (side<0) index.push(c,d,a,c,a,b);
        else index.push(c,a,d,c,b,a);
      }
    }
  }
  const fabric = new THREE.BufferGeometry();
  fabric.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  fabric.setIndex(index);
  fabric.computeVertexNormals();
  p.place(fabric,color,[0,0,0],[1,1,1]);
  for (let i=0;i<=battens;i++) {
    const v = i/battens;
    for (let k=0;k<10;k++) p.rod(cloth(k/10,v),cloth((k+1)/10,v),.0038,stitching);
  }
  for (let i=0;i<12;i++) {
    for (const u of [0,1]) p.rod(cloth(u,i/12),cloth(u,(i+1)/12),.0035,stitching);
  }
}

function wake(p: Part, x: number, length: number, width: number) {
  for (const side of [-1,1]) for (let i=0;i<3;i++) {
    const start = x-i*.04, y = side*(width*.5+i*.027);
    for (let j=0;j<6;j++) {
      p.orb([start-j*length/7,y+side*j*.014,0],
        [length/19,.0045,.0025],i%2 ? 0x85bfb2 : 0xb8ead7,undefined,[0,0,-side*.24]);
    }
  }
}

function liaoning(m: Model) {
  water(m,"coast");
  const coast = m.part(), yacht = m.part(), wakePart = m.part();
  const lamps = m.lamp(1.29,1.77,.1);
  for (let i=0;i<=21;i++) {
    const x = -.492+.0468*i, y = .256+.076*(1-(x/.5)**2);
    const z = .18+.063*Math.cos(x*2.65);
    coast.box([x,y,z],[.052,.059,.019],0x879ba5);
    coast.box([x,y-.029,z+.013],[.051,.006,.008],porcelain);
    coast.orb([x,y-.032,z+.019],[.0055,.005,.0055],0x95e7ff,lamps);
    if (i%7===0) {
      coast.box([x,y,z/2],[.027,.051,z],0x93acae);
      coast.box([x,y,z+.084],[.016,.057,.156],porcelain);
      for (const side of [-1,1]) {
        for (let k=1;k<=3;k++) {
          const a = x+side*k*.047;
          if (Math.abs(a)>.5) continue;
          coast.rod([x,y-.024,z+.036+k*.035],
            [a,.256+.076*(1-(a/.5)**2)-.024,.193+.063*Math.cos(a*2.65)],.003,porcelain);
        }
      }
    }
  }
  hull(yacht,.73,.168,0xd7e9e5,0x244557,true);
  yacht.box([.006,0,.101],[.228,.139,.027],porcelain);
  yacht.box([-.022,0,.115],[.114,.103,.023],0x42a7b5);
  yacht.rod([.035,0,.09],[.11,0,.943],.0095,0x9aaab1);
  yacht.rod([-.23,0,.194],[.048,0,.194],.009,porcelain);
  yacht.rod([.11,0,.944],[.349,0,.117],.0035,0x6f9bad);
  yacht.rod([.098,0,.87],[-.312,0,.093],.0035,0x6f9bad);
  yacht.orb([.11,0,.944],[.011,.011,.011],0xffce73,lamps);
  const main = m.part(yacht.root), jib = m.part(yacht.root);
  main.root.position.z = .165;
  jib.root.position.z = .155;
  canvas(main,{bottom:.03,top:.749,foot:[-.259,.043],head:[.063,.103],
    swell:-.07,color:0xfff7df,stitching:0xb4d2cf,battens:6});
  canvas(jib,{bottom:.009,top:.641,foot:[.086,.303],head:[.116,.128],
    swell:-.046,color:0x80d8e2,stitching:0xdbede6,battens:5});
  wake(wakePart,-.286,.17,.09);
  m.tick.push(t => {
    const travel = ease(t,.26,1.72);
    yacht.root.position.set(-.13+.17*travel+.035*Math.sin(t*.94),-.13,.032+.007*Math.sin(t*3.13));
    yacht.root.rotation.set(.046*Math.sin(t*2.6),.034*Math.sin(t*1.65),-.13+.058*Math.sin(t*.83));
    main.root.scale.z = .006+.994*ease(t,.34,1.2);
    jib.root.scale.z = .006+.994*ease(t,.49,1.2);
    main.root.rotation.z = .075*Math.sin(t*2.37);
    jib.root.rotation.z = .13*Math.sin(t*2.68+.37);
    wakePart.root.position.set(yacht.root.position.x,-.132,.022);
    wakePart.root.scale.setScalar(.01+.99*travel);
  });
}

function shanghai(m: Model) {
  water(m,"city");
  const quay = m.part(), tower = m.part();
  const bright = m.lamp(.84,2.12,.19), rose = m.lamp(1.44,2.18,.19), tip = m.lamp(2.07,2.5,.36);
  const street = m.lamp(1.33,1.68,.11);
  quay.orb([0,.172,.029],[.575,.318,.045],0x274957);
  for (let i=0;i<28;i++) {
    const x = -.505+.037*i, y = -.012+.073*Math.pow(x/.515,2);
    quay.box([x,y,.049],[.039,.049,.022],0x91a7a9);
    quay.orb([x,y-.017,.064],[.006,.006,.006],0xffc674,street);
  }
  for (let i=0;i<10;i++) {
    const x = -.434+.096*i;
    const h = [.17,.26,.21,.29,.17,.26,.22,.31,.24,.18][i];
    const y = .187+.061*Math.sin(i*1.52);
    quay.box([x,y,.064+h/2],[.083,.105,h],i%2 ? 0x385a73 : 0x526777);
    quay.box([x,y,.065+h],[.088,.105,.01],0x90a9b8);
    quay.box([x,y,.086+h],[.046,.046,.028],ink);
    for (let k=0;k<Math.floor(h/.028);k++) for (let j=-1;j<=1;j++) {
      if ((i+k*2+j+8)%5===0) continue;
      quay.box([x+j*.023,y-.054,.081+.028*k],[.013,.006,.011],i%3 ? 0xffbd6a : 0x76d6ee,street);
    }
  }
  tower.root.position.set(.023,-.038,.038);
  tower.cylinder([0,0,.055],.211,.184,.063,0xb9b6b3,56);
  tower.cylinder([0,0,.09],.15,.146,.038,0x6d858e);
  tower.ring(.093,.177,0xd5efff,bright);
  tower.cylinder([0,0,.477],.048,.038,.78,0xb5bdbe);
  for (let i=0;i<3;i++) {
    const a = turn*i/3+Math.PI/6;
    const foot: XYZ = [.158*Math.cos(a),.158*Math.sin(a),.089];
    const knee: XYZ = [.041*Math.cos(a),.041*Math.sin(a),.32];
    tower.rod(foot,knee,.026,porcelain);
    tower.rod([knee[0]*1.4,knee[1]*1.4,.31],[knee[0]*1.3,knee[1]*1.3,.733],.011,porcelain);
  }
  for (let j=0;j<3;j++) {
    const z = [.344,.729,.89][j], r = [.147,.092,.042][j];
    tower.orb([0,0,z],[r,r,r],0xb83268,tower.surfaces.glaze);
    for (let k=-3;k<=3;k++) {
      const latitude = k*Math.PI/12, rr = r*Math.cos(latitude)*1.01, zz = z+r*Math.sin(latitude);
      tower.ring(zz,rr,k%2 ? 0xc6d9e0 : 0xff85bc,k%2 ? undefined : rose);
      for (let i=0;i<24;i++) {
        const a = i*turn/24;
        const x = rr*Math.cos(a), y = rr*Math.sin(a);
        if (k%2===0) tower.box([x,y,zz+.006],[.006,.016,.012],0xffc7da,rose,[0,0,a]);
        if (k<3) {
          const next = latitude+Math.PI/12;
          tower.rod([x,y,zz],[r*1.01*Math.cos(next)*Math.cos(a+.07),
            r*1.01*Math.cos(next)*Math.sin(a+.07),z+r*Math.sin(next)],.0025,0x6a3a61);
        }
      }
    }
    tower.cylinder([0,0,z],r*1.02,r*1.02,r*.22,0x573d66);
    tower.ring(z+r*.144,r*1.021,0xff87d1,rose);
    tower.ring(z-r*.144,r*1.019,0xe6edf5,bright);
  }
  for (let i=0;i<10;i++) tower.ring(.462+i*.021,.052,i%2 ? porcelain : 0xdc7ea3,i%2 ? undefined : bright);
  tower.cylinder([0,0,1.01],.019,.007,.193,porcelain,12);
  for (let i=0;i<4;i++) tower.ring(.938+i*.038,.023-.004*i,0xff8ba5,tip);
  tower.orb([0,0,1.109],[.012,.012,.014],0xff6051,tip);
  const ferry = m.part();
  hull(ferry,.215,.065,0x9dc8c9,0x607268,true);
  ferry.box([.014,0,.067],[.11,.052,.034],porcelain);
  ferry.box([.015,-.027,.073],[.094,.007,.012],0x9ce6f9,bright);
  m.tick.push(t => {
    tower.root.scale.z = .001+.999*ease(t,.13,1.14);
    ferry.root.scale.setScalar(.65);
    ferry.root.position.set(.31*Math.sin(.58*t-.73),-.403,.023+.005*Math.sin(t*2.4));
    ferry.root.rotation.z = .1*Math.cos(t*.58);
  });
}

function villa(p: Part, x: number, y: number, z: number, width: number, height: number,
  light: THREE.Material, walls: number) {
  const depth = width*.71;
  p.box([x,y,z+height/2],[width,depth,height],walls);
  p.box([x,y,z+.017],[width*1.07,depth*1.05,.02],sandstone);
  p.box([x,y,z+height*.72],[width*1.075,depth*1.07,.013],ivory);
  const pitch = .55;
  for (const side of [-1,1]) {
    p.box([x,y+side*depth*.27,z+height+depth*.135],[width*1.18,depth*.66,.016],
      0xb15a41,undefined,[-side*pitch,0,0]);
    for (let i=-4;i<=4;i++) {
      const a = x+i*width*.115;
      p.rod([a,y,z+height+depth*.3],[a,y+side*depth*.55,z+height],.0045,0xd88251);
    }
  }
  p.rod([x-width*.6,y,z+height+depth*.3],[x+width*.6,y,z+height+depth*.3],.008,timber);
  for (let i=-2;i<=2;i++) {
    const a = x+i*width*.2;
    p.box([a,y-depth*.516,z+height*.32],[.009,.01,height*.44],ivory);
    if (i===2) continue;
    const b = a+width*.1;
    for (const v of [.34,.8]) {
      p.box([b,y-depth*.507,z+height*v],[width*.119,.008,height*.216],0x503f39);
      p.orb([b,y-depth*.516,z+height*(v+.087)],[width*.052,.006,height*.068],ivory);
      p.box([b,y-depth*.52,z+height*v],[width*.075,.007,height*.132],0xffc079,light);
    }
  }
}

function fujian(m: Model) {
  water(m,"coast");
  const island = m.part(), vessel = m.part(), ripples = m.part();
  const warm = m.lamp(1.12,2.22,.14);
  const cliff = new THREE.IcosahedronGeometry(1,1);
  island.place(cliff,0x8c8d70,[.003,.203,.105],[.507,.317,.195]);
  island.place(cliff,0x68825e,[-.135,.224,.177],[.297,.244,.225]);
  island.place(cliff,0x7b8b64,[.16,.282,.162],[.282,.213,.226]);
  for (let i=0;i<22;i++) {
    const a = i*turn/22, x = .44*Math.cos(a), y = .184+.286*Math.sin(a);
    island.place(cliff,i%3 ? sandstone : 0x8f997c,[x,y,.06],
      [.059,.041,.055+.027*Math.cos(i*3)],undefined,[i*.9,i*.6,a]);
  }
  villa(island,-.237,.154,.234,.179,.153,warm,0xe9b386);
  villa(island,-.047,.083,.303,.188,.222,warm,0xe9c3a0);
  villa(island,.151,.169,.259,.182,.162,warm,0xe6c794);
  villa(island,.313,.199,.191,.148,.129,warm,0xd48c64);
  villa(island,-.184,.311,.357,.159,.144,warm,0xe5b877);
  const villaTower = m.part();
  villaTower.root.position.set(.083,.3,.36);
  villaTower.cylinder([0,0,.162],.064,.062,.324,0xe9c498,8);
  villaTower.cylinder([0,0,.327],.077,.075,.03,ivory,8);
  villaTower.orb([0,0,.347],[.067,.067,.088],0x647d72);
  villaTower.cylinder([0,0,.431],.024,.006,.046,0x526e65,12);
  villaTower.orb([0,0,.455],[.011,.011,.015],0xffbc67,warm);
  for (let i=0;i<8;i++) {
    const a = turn*i/8+.39;
    villaTower.box([.06*Math.cos(a),.06*Math.sin(a),.253],[.01,.028,.047],0xffcb8a,warm,[0,0,a]);
  }
  for (let i=0;i<31;i++) {
    const x = -.454+.029*i, u = x/.49, y = .192-.265*Math.sqrt(1-u*u)+.025*Math.cos(i*3.13);
    island.rod([x,y,.12],[x,y,.203],.008,timber);
    for (let k=0;k<5;k++) {
      const a = turn*k/5+i;
      island.orb([x+Math.cos(a)*.023,y+Math.sin(a)*.023,.195+.021*Math.cos(i*2+k)],
        [.037,.035,.037],(i+k)%3 ? 0x49734d : 0x7fa263);
    }
  }
  hull(vessel,.609,.112,timber,0xb0784c,false);
  const sails = m.part(vessel.root), aft = m.part(vessel.root);
  sails.root.position.set(.026,0,.166);
  aft.root.position.set(-.19,0,.162);
  vessel.rod([.024,0,.08],[.001,0,.938],.008,timber);
  vessel.rod([-.186,0,.083],[-.213,0,.566],.0065,0x866044);
  vessel.rod([.001,0,.938],[.289,0,.126],.0035,sandstone);
  vessel.rod([-.213,0,.566],[-.287,0,.135],.0035,sandstone);
  canvas(sails,{bottom:0,top:.724,foot:[-.202,.071],head:[-.112,-.016],
    swell:-.071,color:0xe6ab61,stitching:0x7b543c,battens:7});
  canvas(aft,{bottom:0,top:.395,foot:[-.121,.039],head:[-.077,-.006],
    swell:-.044,color:0xffd58d,stitching:0x986945,battens:5});
  canvas(vessel,{bottom:.911,top:.945,foot:[-.042,.005],head:[-.069,.005],
    swell:-.009,color:0xb04d3e,stitching:0xae6e48,battens:1});
  vessel.orb([.214,0,.126],[.013,.013,.014],0xffc57a,warm);
  wake(ripples,-.237,.135,.07);
  m.tick.push(t => {
    const glide = ease(t,.25,1.63);
    const x = -.14+.21*glide+.035*Math.sin(.92*t);
    vessel.root.position.set(x,-.32,.025+.009*Math.sin(t*2.67));
    vessel.root.rotation.set(.047*Math.cos(t*2.45),.04*Math.sin(t*1.9),-.15+.087*Math.sin(t*.8));
    sails.root.scale.z = .011+.989*ease(t,.3,1.24);
    aft.root.scale.z = .011+.989*ease(t,.6,.98);
    sails.root.rotation.z = -.09+.17*Math.sin(t*2.12);
    aft.root.rotation.z = .16*Math.sin(t*2.63+.67);
    villaTower.root.scale.z = .01+.99*ease(t,.34,.85);
    ripples.root.position.set(x,-.32,.02);
    ripples.root.scale.setScalar(.001+.999*glide);
  });
}

function hainan(m: Model) {
  water(m,"beach");
  const shore = m.part(), stones = m.part();
  const beach = 0xe3c08d;
  shore.orb([-.105,.154,.025],[.465,.34,.051],0xb18e62);
  shore.orb([-.122,.177,.04],[.442,.31,.051],beach);
  shore.orb([-.188,.236,.05],[.329,.242,.047],0xa2a469);
  for (let i=0;i<43;i++) {
    const a = i*turn/43;
    const x = -.103+.464*Math.cos(a), y = .153+.343*Math.sin(a);
    shore.orb([x,y,.028],[.034,.011,.006],i%3 ? 0xd3efcb : 0x8dcead,undefined,
      [0,0,a+Math.PI/2]);
  }
  const rock = new THREE.IcosahedronGeometry(1,1);
  stones.place(rock,0x747e77,[.107,-.137,.146],[.204,.147,.155],undefined,[.02,.23,-.24]);
  const slab = new THREE.Shape();
  slab.moveTo(-.077,-.184);
  slab.lineTo(.069,-.192);
  slab.lineTo(.105,.022);
  slab.lineTo(.056,.191);
  slab.lineTo(-.034,.241);
  slab.lineTo(-.092,.15);
  slab.closePath();
  const marker = new THREE.ExtrudeGeometry(slab, {
    depth:.144, bevelThickness:.037, bevelSize:.031, bevelSegments:3,
  });
  stones.place(marker,0xb09c7e,[.104,-.094,.37],[1,1,1],stones.surfaces.stone,[Math.PI/2,0,0]);
  stones.place(rock,0xb3a187,[.286,-.096,.231],[.09,.102,.189],undefined,[.31,.37,.52]);
  for (let i=0;i<21;i++) {
    const a = i*turn/21, r = .16+.069*Math.sin(i*8.2);
    stones.place(rock,i%2 ? 0x977d65 : 0xa6a68a,[.128+r*Math.cos(a),-.091+r*.64*Math.sin(a),.065],
      [.046,.035,.047+.02*Math.cos(i*1.2)],undefined,[i*.21,a,-a]);
  }
  // Keep the red 天涯 inscription on the front face of the carved stone.
  function stroke(x: number, z: number, u: number, v: number) {
    stones.rod([.104+x,-.278,z],[.104+u,-.278,v],.0046,0xac2519);
  }
  for (const [x,z,u,v] of [
    [-.04,.526,.04,.526],[-.056,.489,.056,.489],[0,.526,-.004,.475],
    [-.004,.475,-.017,.451],[-.017,.451,-.053,.425],[0,.483,.021,.448],[.021,.448,.053,.425],
    [-.06,.39,-.04,.374],[-.062,.353,-.042,.338],[-.061,.286,-.039,.316],
    [-.022,.388,.061,.388],[-.022,.388,-.025,.316],[-.025,.316,-.043,.277],
    [.022,.381,.022,.343],[-.003,.367,.048,.367],[-.011,.344,.057,.344],
    [.021,.336,.021,.285],[-.005,.316,.05,.316],[-.017,.285,.058,.285],
  ]) stroke(x,z,u,v);
  const palms = [
    [-.326,.138,.723,-.14],[-.193,.255,.854,.077],[-.353,.281,.547,-.061],
    [-.042,.292,.694,.099],[.092,.312,.543,.14],[-.276,.018,.473,-.07],
  ];
  palms.forEach(([x,y,h,bend],i) => {
    const trunk = m.part(), crown = m.part(trunk.root);
    trunk.root.position.set(x,y,.069);
    const stem = (u: number): XYZ => [u*u*bend,-.08*u*u,h*u];
    for (let j=0;j<13;j++) {
      const u = j/13;
      trunk.rod(stem(u),stem((j+1)/13),.021-.01*u,j%2 ? 0xb08f66 : 0x8c7453);
      trunk.orb(stem(u),[.024-.011*u,.024-.011*u,.008],0xcaad74);
    }
    crown.root.position.set(...stem(1));
    crown.orb([0,0,.001],[.053,.042,.032],0x6f823c);
    for (let j=0;j<8;j++) {
      const a = j*turn/8 + i*.7, r = .136+.046*Math.sin(j*5.1+i);
      const center = (u: number): XYZ => [r*u*Math.cos(a),r*u*Math.sin(a),.105*Math.sin(u*Math.PI)-.07*u];
      for (let k=0;k<9;k++) {
        const u = k/9, pos = center(u);
        crown.rod(pos,center((k+1)/9),.0038,0x9db354);
        if (k<2) continue;
        for (const side of [-1,1]) {
          const b = a+side*.72, narrow = .075*(1-u);
          crown.rod(pos,[pos[0]+narrow*Math.cos(b),pos[1]+narrow*Math.sin(b),pos[2]-.028-.02*u],
            .0079*(1-u*.62),k%2 ? 0x568f54 : 0x75a759);
        }
      }
    }
    for (let j=0;j<4;j++) {
      const a = j*turn/4;
      crown.orb([.029*Math.cos(a),.029*Math.sin(a),-.024],[.019,.018,.02],j%2 ? 0xab8e54 : 0x8f6e44);
    }
    m.tick.push(t => {
      trunk.root.scale.z = .008+.992*ease(t,.12+i*.075,1.02);
      crown.root.scale.setScalar(.008+.992*ease(t,.56+i*.105,.66));
      crown.root.rotation.set(.13*Math.sin(t*2+i),.16*Math.cos(t*1.65+i),.08*Math.sin(t+i));
    });
  });
  for (let i=0;i<13;i++) {
    const x = -.35+i*.033, y = -.165+.036*Math.cos(i*.63);
    shore.orb([x,y,.045],[.012,.009,.008],i%3 ? 0xcb9e75 : 0xf1d4a3);
  }
}

function hongKong(m: Model) {
  water(m,"city");
  const city = m.part(), mainTower = m.part(), junk = m.part(), wakePart = m.part();
  const cyan = m.lamp(.82,2.03,.13), amber = m.lamp(1.25,2.05,.21), red = m.lamp(1.82,2.09,.21);
  city.orb([0,.284,.023],[.508,.269,.044],0x2e474d);
  city.orb([-.163,.372,.07],[.328,.162,.145],0x32535a);
  city.orb([.202,.354,.062],[.274,.183,.112],0x395a5d);
  for (let i=0;i<27;i++) {
    const x = -.476+i*.0366, y = .112+.07*(x/.49)**2;
    city.box([x,y,.049],[.039,.072,.024],0x5d7780);
    city.box([x,y-.038,.066],[.035,.005,.01],0xffb96a,amber);
  }
  const blocks = [
    [-.422,.236,.276,.068],[-.345,.282,.379,.075],[-.215,.319,.754,.126],[-.122,.18,.22,.081],
    [-.049,.341,.48,.083],[.091,.272,.28,.063],[.232,.279,.543,.096],[.338,.272,.435,.089],
    [.423,.208,.27,.077],[.178,.174,.212,.066],
  ];
  for (const [x,y,h,w] of blocks) {
    const base = .065;
    city.box([x,y,base+h/2],[w,w*.86,h],0x223b58,city.surfaces.glass);
    city.box([x,y,base+h],[w*.986,w*.86,.014],0x669eab);
    for (let i=0;i<Math.floor(h/.033);i++) {
      const z = base+.019+i*.033;
      for (let k=-1;k<=1;k++) {
        if ((i+k+Math.round(x*56)+100)%5===0) continue;
        city.box([x+k*w*.31,y-w*.44,z],[w*.178,.006,.014],i%3 ? 0x83d9f4 : 0xffbc74,i%3 ? cyan : amber);
      }
      if (i%5===0) city.box([x,y-w*.444,z+.014],[w,.006,.004],0x9bb8c7,cyan);
    }
    if (h<.4) continue;
    const r = w*.45;
    city.cylinder([x,y,base+h+.027],r,r*.45,.052,0x648ca2,4);
    city.rod([x,y,base+h+.043],[x,y,base+h+.12],.005,porcelain);
    city.orb([x,y,base+h+.12],[.009,.009,.009],0xff6052,red);
  }
  const a = [-.007,.206] as const;
  const side = .075;
  mainTower.root.position.set(a[0],a[1],.065);
  mainTower.box([0,0,.307],[side*2,side*1.7,.614],0x213e59,mainTower.surfaces.glass);
  mainTower.box([-.037,.015,.658],[.077,.101,.187],0x35577b,mainTower.surfaces.glass);
  mainTower.box([-.054,.032,.781],[.043,.069,.139],0x496b8a,mainTower.surfaces.glass);
  for (const v of [-1,1]) {
    const y = v*side*.865;
    for (let i=0;i<4;i++) {
      const z = i*.151;
      mainTower.rod([-side,y,z],[side,y,z+.151],.0052,0xa5e8ff,cyan);
      mainTower.rod([side,y,z],[-side,y,z+.151],.0052,0xa5e8ff,cyan);
      mainTower.rod([-side,y,z],[-side,y,z+.151],.005,porcelain);
      mainTower.rod([side,y,z],[side,y,z+.151],.005,porcelain);
    }
    mainTower.rod([-.072,y*.62,.604],[.002,y*.62,.753],.0055,0xa5e8ff,cyan);
    mainTower.rod([-.072,y*.62,.753],[.002,y*.62,.604],.0055,0xa5e8ff,cyan);
  }
  for (const x of [-.064,-.035]) {
    mainTower.rod([x,.027,.832],[x,.027,.979+(x+.064)*1.5],.004,porcelain);
    mainTower.orb([x,.027,.979+(x+.064)*1.5],[.007,.007,.008],0xff7464,red);
  }
  hull(junk,.719,.162,0x773829,0xcd9656,false);
  junk.box([.171,0,.107],[.192,.113,.048],timber);
  junk.box([.173,0,.137],[.211,.14,.018],0x955e3c);
  for (let i=0;i<4;i++) {
    junk.box([.107+i*.043,-.059,.107],[.026,.009,.023],0xffb871,amber);
  }
  junk.rod([-.246,0,.107],[-.281,0,.497],.007,timber);
  junk.rod([-.049,0,.107],[-.093,0,.651],.009,timber);
  junk.rod([.142,0,.124],[.1,0,.564],.0075,timber);
  const sails = [
    { x:-.243, base:.171, high:.297, span:.153, color:0xb93332 },
    { x:-.049, base:.173, high:.441, span:.213, color:0xde4b49 },
    { x:.147, base:.167, high:.378, span:.178, color:0xd7423d },
  ].map(({x,base,high,span,color}) => {
    const p = m.part(junk.root);
    p.root.position.set(x,0,base);
    canvas(p,{bottom:0,top:high,foot:[-span*.74,span*.26],head:[-span*.55,-span*.13],
      swell:-.049,color,stitching:0xf0a17c,battens:7});
    return p;
  });
  junk.orb([.327,0,.131],[.016,.014,.015],0xffb95c,amber);
  wake(wakePart,-.283,.175,.09);
  m.tick.push(t => {
    const glide = ease(t,.24,1.71);
    const x = -.131+.18*glide+.057*Math.sin(t*.76);
    mainTower.root.scale.z = .005+.995*ease(t,.15,1.17);
    junk.root.position.set(x,-.298,.035+.008*Math.sin(t*2.71));
    junk.root.rotation.set(.058*Math.sin(t*1.94),.036*Math.cos(t*1.79),-.078+.076*Math.sin(t*.83));
    sails.forEach((p,i) => {
      p.root.scale.z = .01+.99*ease(t,.31+i*.22,1.24);
      p.root.rotation.z = .144*Math.sin(t*2+i*.67);
    });
    wakePart.root.position.set(x,-.299,.022);
    wakePart.root.scale.setScalar(.001+.999*glide);
  });
}

export const coast = {
  天津市: tianjin,
  辽宁省: liaoning,
  上海市: shanghai,
  福建省: fujian,
  海南省: hainan,
  香港特别行政区: hongKong,
};
