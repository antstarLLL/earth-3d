import { water } from "./landmarkWater";
import * as THREE from "three";
import type { LandmarkProvince } from "./landmarkStops";
import { createModel, ease, gold, ivory, jade, lacquer, turn, type Model, type XYZ } from "./landmarkModel";
import { bamboo, warriors, sunrise } from "./landmarkNature";
import { architecture } from "./landmarkArchitecture";
import { coast } from "./landmarkCoast";
import { mountains } from "./landmarkMountains";
import { treasures } from "./landmarkTreasures";

type Part = ReturnType<Model["part"]>;
const polar = (r: number, a: number, z: number): XYZ => [r*Math.cos(a),r*Math.sin(a),z];

// Swept tiled roof, gilded hip rafters and a row of light under the eaves.
function roof(p: Part, z: number, r: number, upper: number, h: number, sides: number,
  light: THREE.Material, blue: number) {
  const profile = [[.98,-.12],[1,0],[.78,.16],[.53,.39],[.26,.66],[0,1]];
  const points = profile.map(([f,t]) => new THREE.Vector2(upper+(r-upper)*f, h*t));
  const tiles = new THREE.LatheGeometry(points,sides).rotateX(Math.PI/2);
  p.place(tiles,blue,[0,0,z],[1,1,1],p.surfaces.glaze);
  p.cylinder([0,0,z-h*.12],r*.98,r*.98,h*.052,gold,sides);
  for (let i=0; i<sides; i++) {
    const a = turn*i/sides;
    const corner = polar(r*1.03,a,z+.012);
    const mid = polar(upper+(r-upper)*.54,a,z+h*.4);
    p.rod(corner,mid,.0045,gold);
    p.rod(mid,polar(upper,a,z+h),.004,gold);
    p.rod(polar(r*.95,a,z-h*.16),polar(r*.95,a+turn/sides,z-h*.16),.0045,0xffb840,light);
    p.orb(polar(r*.95,a,z-h*.23),[.009,.009,.016],0xff9639,light);
  }
}

function temple(m: Model) {
  const p = m.part();
  for (let i=0; i<3; i++) {
    const r = .56-i*.064, z = .032+i*.048;
    p.cylinder([0,0,z],r,r,.046,0xc7c0ae,48,p.surfaces.stone);
    p.ring(z+.023,r,gold);
    for (let k=0;k<40;k++) {
      const a = turn*k/40;
      if (k%10 === 0) continue;
      p.rod(polar(r-.012,a,z+.016),polar(r-.012,a,z+.07),.006,ivory);
    }
    p.ring(z+.057,r-.012,ivory);
    p.box([0,-r-.016,z],[.125,.096,.041],ivory);
    for (let k=0;k<4;k++) {
      p.box([0,-r-.04+.01*k,z-.014+.009*k],[.122,.025,.011],k%2 ? 0xcac5b8 : ivory);
    }
  }
  const r = [.454,.352,.262], top = [.267,.182,.029];
  for (let i=0; i<3; i++) {
    const lights = m.lamp(.49+i*.45,2.55,.12);
    const z = [.464,.669,.858][i], h = [.315,.085,.064][i], radius = [.307,.235,.158][i];
    p.cylinder([0,0,z-h/2],radius,radius,h,lacquer);
    for (let j=0; j<24; j++) {
      const a = turn*j/24;
      const x = radius * Math.cos(a), y = radius * Math.sin(a);
      p.rod([x,y,z-h],[x,y,z],.013,lacquer);
      if (!i) {
        const b = a + turn/48;
        p.box(polar(radius,b,.302),[.011,.045,.123],0xff9a3c,lights,[0,0,b]);
        p.rod(polar(radius+.009,b,.242),polar(radius+.009,b,.37),.003,lacquer);
      }
    }
    p.cylinder([0,0,z-.047],radius+.02,radius+.02,.036,jade);
    p.ring(z-.061,radius+.02,gold);
    roof(p,z,r[i],top[i],[.14,.135,.19][i],32,lights,0x174884);
  }
  p.box([0,-.336,.402],[.089,.016,.043],gold);
  p.box([0,-.346,.402],[.081,.007,.035],0x153662);
  p.cylinder([0,0,1.076],.028,.012,.11,gold);
  p.orb([0,0,1.074],[.036,.036,.044],0xffce5d,m.lamp(1.86,2.65,.28));
}

function lake(m: Model) {
  water(m,"garden");
  const shore = m.part(), tower = m.part();
  shore.orb([.095,.084,.011],[.3,.258,.082],jade);
  shore.cylinder([.095,.084,.075],.206,.19,.064,ivory,8);
  for (let i=0; i<5; i++) {
    const z = .148+i*.151, r = .17-i*.013;
    const light = m.lamp(.76+i*.23,1.9,.09);
    tower.cylinder([0,0,z-.067],r,r,.132,lacquer,8);
    for (let j=0;j<8;j++) {
      const a=turn*(j+.5)/8;
      tower.box(polar(.922*r,a,z-.071),[.01,r*.47,.069],0xffc764,light,[0,0,a]);
    }
    roof(tower,z,r*1.46,r*.68,.081,8,light,0x285455);
  }
  tower.cylinder([0,0,.921],.035,.006,.194,gold,12);
  for (let i=0; i<5; i++) tower.ring(.866+i*.024,.048-.006*i,gold);
  tower.orb([0,0,1.033],[.018,.018,.022],ivory,m.lamp(1.9));
  tower.root.position.set(.095,.084,.098);
  m.tick.push(t => { tower.root.scale.z = .001 + ease(t,.43,1.31); });
  // Stone moon bridge and the three little illuminated lake lanterns.
  const bridge = m.part();
  bridge.root.position.set(-.285,-.186,.011);
  bridge.root.rotation.z = -.49;
  for (let i=-10;i<=10;i++) {
    const x=i*.019, z=.049+.076*(1-(i/10)**2);
    bridge.box([x,0,z],[.022,.113,.028],0xd4c6a1);
    if (Math.abs(i)>7) bridge.box([x,0,z/2],[.024,.111,z],0xc3b390);
    if (i%2===0) for (const side of [-1,1]) {
      bridge.box([x,side*.05,z+.029],[.011,.011,.055],ivory);
      if (i<10) bridge.rod([x,side*.05,z+.05],[x+.038,side*.05,.099+.076*(1-((i+2)/10)**2)],.005,ivory);
    }
  }
  const lantern = m.lamp(.25,2.6,.28);
  for (const [x,y] of [[.03,-.41],[.21,-.33],[.33,-.4]]) {
    shore.cylinder([x,y,.049],.027,.018,.064,0x879d92,8);
    shore.orb([x,y,.082],[.022,.022,.018],0xffcb6e,lantern);
    shore.cylinder([x,y,.111],.032,.002,.034,jade,8);
  }
}

function river(m: Model) {
  water(m,"pearlRiver");
  const p=m.part(), beacon=m.lamp(1.3,3.2,.31);
  const bands=Array.from({ length: 6 }, (_,i) => m.lamp(.43+i*.15,1.9,.2));
  const colors=[0x42ccff,0x37ffcc,0x74aaff,0xab69ff,0xff739e,0xffc674];
  // Each diagonal runs between two rotated ellipses, crossing at the waist.
  function lattice(t: number, a: number): XYZ {
    const radius=.064*Math.sqrt(1+((t-.61)*4.65)**2);
    return [radius*Math.cos(a),radius*.8*Math.sin(a),.038+t*.921];
  }
  for(let i=0;i<24;i++) {
    const angle=turn*i/24, twist=i%2 ? 2.38 : -2.38;
    for(let k=0;k<24;k++) {
      const t=k/24, b=Math.floor(k/4);
      p.rod(lattice(t,angle+twist*t),lattice(t+1/24,angle+twist*(t+1/24)),.0037,colors[b],bands[b]);
    }
  }
  p.cylinder([0,0,.497],.049,.04,.916,0x133149);
  for(let i=0;i<=10;i++) p.ring(.038+i*.0921,lattice(i/10,0)[0],ivory,bands[Math.min(5,Math.floor(i*.6))]);
  p.cylinder([0,0,1.068],.017,.006,.213,gold,10);
  p.orb([0,0,1.185],[.016,.016,.016],0xff5544,beacon);
  for(let i=0;i<22;i++) {
    const a=turn*(i+.5)/22;
    const x=.485*Math.cos(a), y=.41*Math.sin(a);
    if(Math.abs(y+.115-.135*Math.sin(x*6))<.115 || (y<0 && Math.abs(x)<.24)) continue;
    const h=.09+(.5+.5*Math.sin(i*48.1))*(y>0?.31:.145);
    const lights=m.lamp(1.48+(x+.5)*1.26,1.84,.16);
    p.box([x,y,h/2+.015],[.099,.091,h],0x122642);
    p.box([x,y,h+.02],[.1,.093,.006],colors[i%6],lights);
    for (let k=0;k<Math.floor(h/.03);k++) {
      for (let j=0;j<3;j++) {
        if ((i+k*2+j*3)%5) p.box([x+.029*(j-1),y-.046,.036+k*.03],[.015,.004,.012],
          (i+k)%3 ? 0xffbf62 : 0x4bd6ed,lights);
      }
    }
  }
  const lights = m.lamp(1.53,2.1,.15);
  for (let i=-20; i<=20; i++) {
    const x = .025*i;
    p.orb([x,-.169+.086*Math.sin(x*6),.024],[.007,.007,.007],0xffc266,lights);
  }
  const ferry = m.part(), wake = m.part();
  const cabin = m.lamp(1.78,1.95,.09);
  ferry.orb([0,0,.018],[.094,.037,.019],0x142f59);
  ferry.box([-.008,0,.036],[.135,.061,.013],0xdddad0);
  ferry.box([-.021,0,.059],[.097,.05,.04],0x192b57, ferry.surfaces.glass);
  ferry.box([-.019,0,.081],[.107,.057,.009],0xe9dee2);
  ferry.orb([.078,0,.041],[.007,.007,.007],0x8bffde,cabin);
  for (const side of [-1,1]) {
    ferry.rod([-.075,side*.033,.034],[.062,side*.034,.034],.003,0xf497d5,cabin);
    for (let i=0;i<5;i++) {
      ferry.box([-.055+i*.017,side*.026,.061],[.011,.003,.02],0xffbe84,cabin);
    }
    for (let i=0;i<6;i++) {
      const x = -.075-i*.021, y = side*(.018+i*.009);
      wake.orb([x,y,0],[.015,.005,.0014],0x4375a2,undefined,[0,0,-side*.4]);
    }
  }
  m.tick.push(t => {
    const progress = ease(t,.6,3.3);
    const x = -.32+.61*progress+.056*Math.sin(t*.95);
    const y = -.332+.056*Math.sin(x*6);
    ferry.root.position.set(x,y,.021+.004*Math.sin(t*4.3));
    ferry.root.rotation.set(.05*Math.sin(t*3),.028*Math.sin(t*3.7),Math.atan(.336*Math.cos(x*6)));
    ferry.root.scale.setScalar(.001+.999*ease(t,.65,.7));
    wake.root.position.set(x,y,.021);
    wake.root.rotation.z = ferry.root.rotation.z;
    wake.root.scale.setScalar(.001+.999*ease(t,1.08,.8));
  });
}

const builders = {
  ...architecture, ...coast, ...mountains, ...treasures,
  北京市: temple, 浙江省: lake, 四川省: bamboo,
  陕西省: warriors, 山东省: sunrise, 广东省: river,
} satisfies Record<LandmarkProvince, (m: Model) => void>;

export function createLandmark(name: LandmarkProvince) {
  const m = createModel();
  m.group.name = "landmark-" + name;
  const base=m.part();
  const profile = [
    [0,-.058],[.537,-.058],[.554,-.052],[.563,-.039],[.576,-.033],
    [.578,-.023],[.599,-.014],[.61,-.002],[.609,.009],[.601,.012],[0,.012],
  ];
  const plinth = new THREE.LatheGeometry(
    profile.map(([radius,height]) => new THREE.Vector2(radius,height)),96,
  ).rotateX(Math.PI/2);
  base.place(plinth,0x1b3d49,[0,0,0],[1,1,1],base.surfaces.stone);
  base.ring(.01,.604,gold,base.surfaces.metal);
  base.ring(-.026,.579,0xa77541,base.surfaces.metal);
  base.ring(-.046,.553,gold,base.surfaces.metal);
  const light=m.lamp(.04,1.26,.1);
  for(let i=0;i<64;i++) {
    const a=i*turn/64;
    base.box(polar(.591,a,.015),[i%8?.014:.031,.006,.005],0xffd687,light,[0,0,a]);
  }
  builders[name](m);
  m.finish();
  return {
    name, group: m.group, dispose: m.dispose,
    update(t: number, reveal: number) {
      m.group.rotation.z = .135*Math.sin(t*.8) - .48*(1-reveal);
      for (const tick of m.tick) tick(t,reveal);
    },
  };
}
