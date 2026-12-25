import { BufferGeometry, Float32BufferAttribute, type Material } from "three";
import { ease, gold, ivory, jade, lacquer, turn, type Model, type XYZ } from "./landmarkModel";
import { water } from "./landmarkWater";
import { drift } from "./landmarkAtmosphere";

type Part = ReturnType<Model["part"]>;
type Palette = { tiles: number; fascia: number; post: number; wall: number; light: number };
const blue: Palette = { tiles: 0x24536f, fascia: jade, post: lacquer, wall: 0x391c23, light: 0xffb158 };
const ocher: Palette = { tiles: 0xce801e, fascia: 0x2a5862, post: 0xa73624, wall: 0x491f26, light: 0xffcd6f };
const ink: Palette = { tiles: 0x283a47, fascia: 0x3c655f, post: 0x783527, wall: 0xe0cdaa, light: 0xffb55c };

function roof(p: Part, x: number, y: number, z: number, w: number, d: number, h: number,
  color: Palette, ridge = .6) {
  const vertices: number[] = [], faces: number[] = [];
  for (let side = 0; side < 4; side++) {
    const point = (u: number, v: number): XYZ => {
      const width = w * (1 - (1 - ridge)*v), depth = d*(1 - .98*v);
      const sweep = z + h*(.23*v + .77*v*v) + .025*(1-v)*Math.pow(Math.abs(u), 6);
      if (side === 0) return [x+u*width,y-depth,sweep];
      if (side === 1) return [x+width,y+u*depth,sweep];
      if (side === 2) return [x-u*width,y+depth,sweep];
      return [x-width,y-u*depth,sweep];
    };
    for (let j=0; j<=8; j++) for (let k=0; k<=12; k++) {
      const u=k/6-1, v=j/8, index=vertices.length/3;
      vertices.push(...point(u,v));
      if (j && k) faces.push(index-14,index-13,index,index-14,index,index-1);
    }
    for (let k=0; k<12; k++) p.rod(point(k/6-1,0),point((k+1)/6-1,0),.007,color.fascia);
    for (let k=0; k<=12; k++) {
      const u=k/6-1, accent=k===0 || k===12;
      for (let j=0;j<4;j++) {
        const a=point(u,j/4), b=point(u,(j+1)/4);
        a[2]+=.003; b[2]+=.003;
        p.rod(a,b,accent?.0048:.0026,accent?gold:color.fascia);
      }
    }
    const corner=point(-1,0);
    p.rod(corner,[corner[0]+(corner[0]-x)*.055,corner[1]+(corner[1]-y)*.09,corner[2]+.027],.005,gold);
  }
  const mesh=new BufferGeometry();
  mesh.setAttribute("position",new Float32BufferAttribute(vertices,3));
  mesh.setIndex(faces);
  mesh.computeVertexNormals();
  p.place(mesh,color.tiles,[0,0,0],[1,1,1],p.surfaces.glaze);
  p.rod([x-w*ridge,y,z+h],[x+w*ridge,y,z+h],.008,color.fascia);
  for (const s of [-1,1]) p.orb([x+s*w*ridge,y,z+h+.008],[.014,.009,.014],gold);
}

function deck(p: Part, x: number, y: number, z: number, w: number, d: number, stone: number) {
  p.box([x,y,z],[2*w,2*d,.034],stone,p.surfaces.stone);
  p.box([x,y,z+.019],[2*w+.012,2*d+.012,.009],ivory);
  for (const s of [-1,1]) {
    p.rod([x-w,y+s*d,z+.053],[x+w,y+s*d,z+.053],.005,ivory);
    p.rod([x+s*w,y-d,z+.053],[x+s*w,y+d,z+.053],.005,ivory);
    for (let i=-4;i<=4;i++) {
      p.box([x+w*i/4,y+s*d,z+.036],[.012,.012,.059],stone);
      p.box([x+s*w,y+d*i/4,z+.036],[.012,.012,.059],stone);
    }
  }
}

function lantern(p: Part, at: XYZ, light: Material, size=.014) {
  const [x,y,z]=at;
  p.rod([x,y,z+size*1.7],[x,y,z-size*1.5],size*.13,gold);
  p.orb(at,[size,size,size*1.14],0xff9f39,light);
  p.cylinder([x,y,z+size*.98],size*.62,size*.62,size*.31,0x56242c,8);
  p.cylinder([x,y,z-size*.98],size*.61,size*.61,size*.28,0x56242c,8);
}

function hall(p: Part, x: number, y: number, z: number, w: number, d: number, h: number,
  color: Palette, light: Material, n: number) {
  p.box([x,y,z+h*.48],[w*1.88,d*1.83,h*.96],color.wall);
  p.box([x,y,z+.008],[2*w+.018,2*d+.018,.016],color.fascia);
  p.box([x,y,z+h-.012],[2*w+.027,2*d+.027,.023],color.fascia);
  for (const s of [-1,1]) {
    for (let i=0;i<=n;i++) {
      const a=x+w*(2*i/n-1), b=y+d*(2*i/n-1);
      p.rod([a,y+s*d,z],[a,y+s*d,z+h],.009,color.post);
      p.rod([x+s*w,b,z],[x+s*w,b,z+h],.009,color.post);
      p.box([a,y+s*d,z+h-.022],[.024,.026,.013],gold);
      p.box([x+s*w,b,z+h-.022],[.025,.024,.013],gold);
      if (i===n) continue;
      const u=a+w/n, v=b+d/n, inset=.007;
      p.box([u,y+s*(d-inset),z+h*.48],[w*1.46/n,.008,h*.64],color.light,light);
      p.box([x+s*(w-inset),v,z+h*.48],[.008,d*1.45/n,h*.64],color.light,light);
      for (let k=-1;k<=1;k++) {
        p.box([u+k*w*.25/n,y+s*d,z+h*.48],[.004,.009,h*.65],color.post);
        p.box([x+s*w,v+k*d*.25/n,z+h*.48],[.009,.004,h*.65],color.post);
      }
      p.box([u,y+s*d,z+h*.55],[w*1.48/n,.009,.005],color.post);
      p.box([x+s*w,v,z+h*.55],[.009,d*1.48/n,.005],color.post);
    }
    lantern(p,[x+s*w*.87,y-d*1.13,z+h*.73],light);
  }
}

function ledges(p: Part, hue: number, light: Material) {
  for (let i=0;i<35;i++) {
    const a=i*turn/35, r=.49+.053*Math.cos(i*4.26);
    p.orb([r*Math.cos(a),r*Math.sin(a),.027],
      [.055,.033,.015+.015*(.5+.5*Math.sin(i*2.79))],hue,undefined,[0,0,a]);
    if (i%4===0) p.orb([r*Math.cos(a),r*Math.sin(a),.044],[.006,.006,.006],0xffd46e,light);
  }
}

function pine(p: Part, x: number, y: number, z: number, size: number, seed: number) {
  p.rod([x,y,z],[x+size*.15,y,z+size],size*.065,0x6d4838);
  for (let j=0;j<5;j++) {
    const a=seed+j*2.4, r=size*(.42-j*.067), h=z+size*(.42+j*.148);
    const b: XYZ=[x+r*Math.cos(a),y+r*Math.sin(a),h];
    p.rod([x+size*.06,y,h-size*.12],b,size*.032,0x62513b);
    p.orb(b,[size*(.49-j*.036),size*.25,size*.12],j%2?0x5c865c:0x346359,undefined,[0,.19,a]);
  }
}

function greatWall(m: Model) {
  const p=m.part(), beacons=m.lamp(.56,2.5,.2);
  ledges(p,0x47674f,beacons);
  for (let i=0;i<23;i++) {
    const x=(i-11)*.044, y=.1+.128*Math.cos(i*.16);
    const z=.12+.39*Math.exp(-(((i-12)/7.7)**2));
    p.orb([x,y,.028],[.106,.117,z*.86],i%2?0x536d51:0x586349,undefined,[0,.26,0]);
    p.box([x,y,z],[.052,.115,.054],0xab9d83,p.surfaces.stone);
    for (const s of [-1,1]) {
      p.box([x,y+s*.057,z+.029],[.051,.019,.033],0xa89979);
      if (i%2===0) p.box([x,y+s*.057,z+.051],[.029,.023,.018],ivory);
      for (let j=0;j<3;j++) p.box([x+(j%2)*.009,y+s*.058,z-.015+j*.015],[.033,.003,.012],(i+j)%2?0x85775e:0xb1a384);
    }
  }
  for (const [x,y,z,scale] of [[-.366,.194,.33,.67],[.044,.192,.545,1],[.39,.082,.28,.73]]) {
    const tower=m.part();
    tower.root.position.set(x,y,z);
    const light=m.lamp(.59+(x+.4)*1.56,2.5,.19);
    tower.box([0,0,.006],[.264,.218,.108],0xada088);
    for (let j=0;j<4;j++) for(let i=-3;i<=3;i++)
      tower.box([i*.036+(j%2)*.009,-.111,-.028+j*.022],[.03,.006,.016],(i+j)%2?0x93836c:0xbcad8c);
    hall(tower,0,0,.067,.102,.089,.143,blue,light,3);
    roof(tower,0,0,.213,.157,.127,.092,ink,.6);
    tower.box([0,-.107,.032],[.051,.009,.066],0x3f332a);
    tower.orb([0,-.108,.069],[.026,.008,.023],0xad8152);
    for (const side of [-1,1]) pine(p,x+side*.114,y-.164,.035,.105,.42+x);
    m.tick.push(t => { tower.root.scale.set(scale,scale,scale*(.04+.96*ease(t,.14+(x+.4)*.67,.92))); });
  }
  const glow=m.part(), sparks=m.lamp(1.34,2.9,.31);
  for (let i=0;i<8;i++) {
    const a=i*2.4, radius=.026+.006*i;
    glow.orb([Math.cos(a)*radius,Math.sin(a)*radius,.026*i],[.005,.005,.008],0xffa144,sparks);
  }
  m.tick.push(t => {
    glow.root.position.set(.054,.204,.867+.04*Math.sin(t*2));
    glow.root.rotation.z=t*.68;
    glow.root.scale.setScalar(.03+.91*ease(t,1.24,.59)+.06*Math.sin(t*3));
  });
}

function pingyao(m: Model) {
  const p=m.part(), light=m.lamp(.44,2.26,.15);
  p.cylinder([0,0,.024],.55,.53,.032,0x645143);
  for (let j=-6;j<=6;j++) for (let i=-3;i<=3;i++) {
    const x=i*.104+(j%2)*.028,y=j*.067;
    if (x*x+y*y>.227) continue;
    p.box([x,y,.046],[.093,.061,.011],(i+j)%3?0xa38e73:0x89745c);
  }
  for (const s of [-1,1]) {
    p.box([s*.361,.085,.183],[.122,.263,.277],0x898071);
    for(let j=0;j<7;j++) for(let i=-1;i<=1;i++)
      p.box([s*.361+i*.034+(j%2)*.007,-.05,.065+j*.031],[.029,.005,.024],(i+j)%2?0xb2a08a:0x9b8d78);
    p.box([s*.361,.085,.328],[.145,.28,.022],0xc4ae8b);
    pine(p,s*.392,.253,.043,.232,s);
  }
  for (const x of [-.295,-.129,.129,.295]) {
    p.box([x,.01,.095],[.057,.111,.083],0xaca391);
    p.cylinder([x,.01,.38],.023,.017,.505,lacquer,12);
    for (let j=0;j<4;j++) {
      p.box([x,.01,.566+j*.019],[.068+j*.013,.095+j*.012,.012],j%2?gold:jade);
    }
    p.rod([x,.01,.421],[x*.69,.01,.572],.015,lacquer);
  }
  p.box([0,.01,.603],[.707,.138,.035],0x356563);
  p.box([0,.01,.626],[.698,.143,.014],gold);
  p.box([0,-.082,.556],[.188,.033,.079],gold);
  p.box([0,-.102,.556],[.171,.01,.064],0x234b62);
  for (let i=-1;i<=1;i++) {
    const x=i*.046;
    p.box([x,-.109,.557],[.025,.004,.004],gold);
    p.box([x,-.109,.556],[.004,.004,.031],gold);
    p.box([x,-.109,.567],[.019,.004,.004],gold);
  }
  for (const s of [-1,1]) roof(p,s*.242,.009,.643,.153,.131,.093,ink);
  roof(p,0,.021,.736,.235,.177,.153,ink,.6);
  p.cylinder([0,.021,.917],.019,.015,.04,gold,8);
  p.orb([0,.021,.943],[.015,.015,.016],0xffc06a,light);
  for (const s of [-1,1]) {
    const door=m.part();
    door.root.position.set(s*.126,.028,.095);
    door.box([-s*.062,0,.159],[.125,.024,.312],0x6b302b);
    door.box([-s*.062,-.013,.16],[.118,.005,.302],lacquer);
    for (let j=0;j<6;j++) for (let k=1;k<=4;k++)
      door.orb([-s*k*.024,-.017,.048+j*.039],[.005,.004,.005],gold);
    const hanging=m.part();
    hanging.root.position.set(s*.193,-.088,.605);
    lantern(hanging,[0,0,-.048],light,.019);
    m.tick.push(t => {
      door.root.rotation.z=s*(1.15*ease(t,.38,.98)+.037*Math.sin(t*1.43));
      hanging.root.rotation.y=.19*Math.sin(t*2+s)*ease(t,.34,.68);
    });
  }
}

function suzhou(m: Model) {
  water(m,"garden");
  const p=m.part(), light=m.lamp(.71,2.2,.15);
  for (const s of [-1,1]) {
    p.orb([s*.403,.012,.034],[.126,.257,.048],0x46745d,undefined,[0,0,s*.59]);
    pine(p,s*.433,.171,.064,.268,s);
    pine(p,s*.395,-.213,.027,.128,s+3);
  }
  for (let i=-15;i<=15;i++) {
    const x=i*.027, z=.057+.282*Math.pow(Math.max(0,1-(x/.429)**2),1.36);
    const angle=Math.atan2(-x*1.55,.46);
    p.box([x,-.073,z],[.031,.192,.042],i%3?0xbbbda9:0xd2c7ad);
    if (i%2===0) for (const s of [-1,1]) {
      p.box([x,-.073+s*.089,z-.031],[.027,.032,.064],0x8c978b,undefined,[0,-angle*.27,0]);
      p.box([x,-.073+s*.089,z+.036],[.014,.015,.055],ivory);
    }
    if (i<15) for (const s of [-1,1]) {
      const next=x+.027, height=.057+.282*Math.pow(Math.max(0,1-(next/.429)**2),1.36);
      p.rod([x,-.073+s*.089,z+.051],[next,-.073+s*.089,height+.051],.005,ivory);
    }
  }
  for (let i=0;i<22;i++) {
    const a=Math.PI*(i+.5)/22, x=.35*Math.cos(a), z=.03+.279*Math.sin(a);
    p.box([x,-.073,z],[.056,.184,.038],i%2?0xa9aca0:0x939f95,undefined,[0,a-Math.PI/2,0]);
  }
  const kiosk=m.part(), wood={...ink, wall:0x706c5a, post:0x6b4032};
  kiosk.root.position.set(.049,.178,.049);
  kiosk.cylinder([0,0,.036],.225,.199,.064,0xa4b5a3,8);
  deck(kiosk,0,0,.081,.137,.133,0x9ea797);
  for (const x of [-.119,.119]) for(const y of [-.105,.105]) {
    kiosk.rod([x,y,.098],[x,y,.355],.012,wood.post);
    kiosk.rod([x,y,.288],[x*.63,y,.348],.008,wood.post);
    lantern(kiosk,[x,y,.308],light,.014);
  }
  roof(kiosk,0,0,.361,.173,.164,.119,wood,.44);
  roof(kiosk,0,0,.533,.114,.103,.103,wood,.33);
  kiosk.box([0,0,.502],[.138,.125,.078],wood.post);
  kiosk.box([0,-.067,.507],[.09,.008,.031],gold);
  kiosk.cylinder([0,0,.655],.015,.006,.051,gold,10);
  const boat=m.part(), hull=0x60432d;
  boat.orb([0,0,.011],[.083,.028,.013],hull);
  boat.box([0,0,.022],[.106,.04,.009],0xa89163);
  boat.orb([-.013,0,.049],[.048,.025,.026],0x8b6650);
  boat.box([-.008,-.022,.043],[.049,.004,.022],0xffc27b,light);
  boat.rod([.015,-.01,.037],[.058,-.061,.007],.0035,ivory);
  m.tick.push(t=>{
    kiosk.root.scale.z=.02+1.32*ease(t,.15,1.19);
    boat.root.position.set(-.382+.667*ease(t,.31,2.17)+.051*Math.sin(t*1.2),-.35+.025*Math.sin(t*1.5),.021+.006*Math.sin(t*2.6));
    boat.root.rotation.set(.09*Math.sin(t*2.8),.03*Math.cos(t*2.8),.24*Math.sin(t));
  });
}

function tengwang(m: Model) {
  water(m,"city");
  const p=m.part(), light=m.lamp(.35,2.25,.14);
  p.orb([0,.057,.027],[.505,.424,.051],0x557475);
  for(let i=0;i<12;i++) {
    const u=i/11;
    p.box([0,-.483+.031*i,.035+.138*u],[.27-.106*u,.034,.044],0xbabfae);
  }
  for (const s of [-1,1]) {
    p.rod([s*.143,-.485,.073],[s*.095,-.135,.215],.01,ivory);
    for(let j=0;j<6;j++) p.box([s*(.143-.011*j),-.485+.069*j,.062+.03*j],[.016,.015,.057],0xa0b5a8);
    for(let j=0;j<4;j++) pine(p,s*(.31+.028*j),.253-.121*j,.056,.09+.015*j,j+s);
  }
  deck(p,0,.062,.118,.443,.206,0x95a49e);
  deck(p,0,.062,.183,.382,.174,0xb2bcb0);
  for (const s of [-1,1]) {
    hall(p,s*.304,.072,.192,.09,.099,.095,blue,light,3);
    roof(p,s*.304,.072,.298,.125,.123,.068,blue,.58);
  }
  for (let i=0;i<4;i++) {
    const tier=m.part(), w=.268-i*.043, d=.139-i*.02, h=.119-i*.008;
    const z=.227+i*.168, lights=m.lamp(.48+i*.38,2.15,.14);
    tier.root.position.set(0,.062,z);
    hall(tier,0,0,0,w,d,h,blue,lights,i===0?7:5);
    roof(tier,0,0,h+.015,w+.036,d+.045,.09,blue,.65);
    tier.box([0,-d-.009,h*.78],[.063,.015,.025],gold);
    tier.box([0,-d-.018,h*.78],[.055,.006,.017],0x1a4161);
    if (i===3) {
      tier.cylinder([0,0,h+.122],.025,.005,.056,gold,12);
      tier.orb([0,0,h+.151],[.012,.012,.014],0xffcb6e,lights);
    }
    m.tick.push(t => {
      const rise=ease(t,.27+i*.29,.83);
      tier.root.scale.z=.025+.975*rise;
      tier.root.position.z=.195+(z-.195)*rise;
    });
  }
}

function grotto(m: Model) {
  const p=m.part(), rock=0x8d7568, carved=0xc49f7c, dusk=0x4b424b;
  const light=m.lamp(.92,1.48,.19);
  p.cylinder([0,0,.025],.56,.545,.025,0x6d685f);
  for(let i=0;i<31;i++) {
    const a=i*2.4, x=.49*Math.cos(a), y=.45*Math.sin(a);
    p.orb([x,y,.041],[.062,.047,.027],i%2?rock:0x695951,undefined,[0,0,a]);
  }
  for(let i=0;i<39;i++) {
    const x=.478*Math.sin(i*1.97), y=.148+.104*Math.sin(i*4.3), z=.095+.53*(.5+.5*Math.cos(i*3.1));
    const h=.16+.3*(1-Math.abs(x))*(.5+.5*Math.cos(i*5.1));
    p.orb([x,y,z],[.046+.034*(i%3),.109,h],i%3===0?0x9a7e69:rock,p.surfaces.stone,[.1,.27*Math.sin(i),.09]);
    p.box([x,y-.081,z+h*.37],[.027,.028,.116],i%2?0xa08d75:0x746058,undefined,[0,.32*Math.sin(i),0]);
  }
  const figures=m.part(), halo=m.part();
  function niche(x: number, y: number, z: number, r: number, height: number, master: boolean) {
    const top=z+height-r, yFront=y-.029;
    p.box([x,y, (z+top)/2],[2*r,.063,top-z],dusk);
    p.orb([x,y,top],[r,.034,r],dusk);
    for(let j=0;j<=16;j++) {
      const a=j*Math.PI/16, radial=r+.012;
      p.box([x+radial*Math.cos(a),yFront,top+radial*Math.sin(a)],
        [.027,.028,.015],j%2?carved:rock,undefined,[0,-a+Math.PI/2,0]);
    }
    for(const s of [-1,1]) {
      p.rod([x+s*(r+.012),yFront,z],[x+s*(r+.012),yFront,top],.012,carved);
      for (let j=0;j<6;j++) p.box([x+s*(r+.017),yFront-.01,z+j*height*.122],[.021,.009,.01],rock);
    }
    const face=z+height*.7, waist=z+height*.35, legs=z+height*.145;
    const figure=master?figures:p;
    const fY=y-.071;
    figure.box([x,fY,z+height*.052],[r*1.39,r*.84,height*.115],rock);
    figure.orb([x,fY,z+height*.096],[r*.8,r*.43,r*.14],carved);
    figure.orb([x,fY,legs],[r*.76,r*.34,r*.24],carved);
    figure.orb([x,fY+.005,waist],[r*.46,r*.27,height*.192],carved);
    figure.orb([x,fY,waist+height*.104],[r*.465,r*.262,height*.09],carved);
    figure.rod([x,fY,waist+height*.11],[x,fY,face],r*.198,carved);
    figure.orb([x,fY-.007,face],[r*.34,r*.3,r*.43],0xd1aa83);
    figure.orb([x,fY+.007,face+r*.343],[r*.19,r*.17,r*.19],carved);
    for(const s of [-1,1]) {
      figure.orb([x+s*r*.34,fY-.007,face-r*.069],[r*.092,r*.185,r*.22],carved);
      figure.rod([x+s*r*.345,fY,waist+height*.105],[x+s*r*.48,fY-.04,waist-height*.072],r*.108,carved);
      figure.rod([x+s*r*.48,fY-.04,waist-height*.072],[x+s*r*.12,fY-.06,waist-height*.135],r*.086,carved);
      figure.rod([x+s*r*.06,fY-r*.352,face+r*.021],[x+s*r*.22,fY-r*.294,face+r*.037],r*.022,rock);
      for(let j=1;j<=4;j++) figure.rod([x+s*r*.072,fY-r*.266,waist+j*.023],
        [x+s*r*.32,fY-r*.21,waist+j*.023+r*.11],r*.011,rock);
      figure.orb([x+s*r*.24,fY-.049,legs-.017],[r*.35,r*.22,r*.14],carved);
    }
    figure.orb([x,fY-r*.345,face-r*.044],[r*.061,r*.066,r*.107],0xcda681);
    figure.orb([x,fY-r*.324,face-r*.185],[r*.103,r*.018,r*.022],rock);
    if (master) for(let j=0;j<42;j++) {
      const a=j*turn/42;
      halo.orb([Math.cos(a)*r*.65,0,Math.sin(a)*r*.65],[.006,.004,.006],0xeeb66c,light);
    }
  }
  niche(0,-.025,.116,.167,.776,true);
  for (const s of [-1,1]) {
    niche(s*.296,.003,.107,.087,.539,false);
    niche(s*.433,.107,.088,.042,.263,false);
    p.box([s*.28,-.147,.089],[.143,.082,.043],carved);
    for(let i=0;i<3;i++) p.orb([s*.28+(i-1)*.039,-.188,.117],[.009,.006,.018],0xffb96a,light);
  }
  for(let i=0;i<8;i++) p.box([0,-.432+.034*i,.038+i*.008],[.266-i*.009,.039,.021],i%2?0x9d907a:0xb4a386);
  halo.root.position.set(0,-.077,.657);
  drift(m,[0,-.255,.065],[.24,.09,.46],0xffb674,25,.18,1.26);
  m.tick.push(t => {
    const settle=ease(t,.3,1.15);
    figures.root.position.y=.067*(1-settle);
    figures.root.scale.setScalar(.81+.19*settle);
    halo.root.rotation.y=.045*Math.sin(t*1.9);
    halo.root.scale.setScalar(.09+.91*ease(t,.98,.95)+.023*Math.sin(t*2.8));
  });
}

function yellowCrane(m: Model) {
  const p=m.part(), stone=0xa3b2a4, light=m.lamp(.35,2.12,.19);
  ledges(p,0x466556,light);
  p.cylinder([0,.021,.04],.53,.489,.041,0x527463,16);
  deck(p,0,.061,.078,.369,.236,stone);
  for (let i=0;i<8;i++) p.box([0,-.452+i*.038,.043+i*.005],[.247-.01*i,.042,.03],stone);
  for(let i=0;i<5;i++) {
    const tier=m.part();
    const w=.237-.032*i, d=.199-.027*i, h=.104-.01*i, z=.119+i*.177;
    const glow=m.lamp(.43+i*.36,2.2,.17);
    deck(tier,0,0,.003,w*1.097,d*1.097,stone);
    hall(tier,0,0,.022,w,d,h,ocher,glow,i<2?5:3);
    roof(tier,0,0,h+.035,w+.051,d+.039,.111,ocher,.46);
    tier.box([0,-d-.012,h*.79],[.064,.016,.026],gold);
    tier.box([0,-d-.022,h*.79],[.054,.007,.018],0x356160);
    if(i===4) {
      tier.cylinder([0,0,h+.164],.02,.004,.051,gold,10);
      tier.orb([0,0,h+.192],[.012,.012,.013],0xffdf90,glow);
    }
    m.tick.push(t => {
      const rise=ease(t,.23+i*.25,.74);
      tier.root.position.set(0,.061,.109+(z-.109)*rise);
      tier.root.scale.z=.035+.965*rise;
    });
  }
  for (const s of [-1,1]) for (let i=0;i<3;i++) pine(p,s*(.31+i*.042),.24-i*.154,.054,.146+i*.03,i+s);
  const crane=m.part();
  const white=0xffefd8, black=0x393849;
  crane.orb([0,0,0],[.044,.016,.017],white);
  crane.rod([.031,0,.005],[.068,0,.035],.008,white);
  crane.orb([.071,0,.036],[.014,.011,.011],white);
  crane.orb([.071,0,.045],[.007,.006,.003],0xbf3f25);
  crane.rod([.079,0,.036],[.101,0,.031],.003,gold);
  crane.rod([-.034,-.005,0],[-.087,-.011,-.008],.0029,black);
  crane.rod([-.036,.005,0],[-.09,.011,-.009],.0029,black);
  const wings=[m.part(crane.root),m.part(crane.root)];
  for(let i=0;i<2;i++) {
    const side=i*2-1, wing=wings[i];
    wing.orb([0,side*.043,.002],[.043,.057,.008],white,undefined,[0,0,side*.22]);
    for(let j=0;j<6;j++)
      wing.orb([-.028+j*.009, side*(.065+j*.005),.002],[.008,.038-j*.003,.005],j<4?black:white,undefined,[0,0,side*.5]);
  }
  m.tick.push(t => {
    const a=t*1.33-.7;
    crane.root.position.set(.348*Math.cos(a),.041+.235*Math.sin(a),.342+.394*ease(t,1.19,1.32)+.035*Math.sin(t*3.4));
    crane.root.rotation.z=a+Math.PI/2;
    crane.root.scale.setScalar(.03+.97*ease(t,.9,.49));
    wings.forEach((w,i)=>{w.root.rotation.x=(i*2-1)*(.14+.73*Math.sin(t*8.9));});
  });
}

function hongya(m: Model) {
  water(m,"city");
  const p=m.part(), earth=0x3d4b54, umber=0x502727, amber=0xffad49;
  const footlight=m.lamp(.31,2.49,.19);
  for(let i=0;i<22;i++) {
    const x=.47*Math.sin(i*2.45), y=.173+.11*Math.cos(i*2.45);
    p.orb([x,y,.065+.12*(.5+.5*Math.sin(i*1.53))],
      [.087,.077,.122+.118*Math.abs(Math.cos(i*7.1))],i%3?earth:0x59645d,undefined,[.3,.32*Math.sin(i),.019]);
  }
  for(let i=0;i<23;i++) {
    const x=(i-11)*.039, y=-.295+.085*Math.pow(x/.5,2);
    p.box([x,y,.045],[.044,.127,.039],0x7b7470);
    p.box([x,y-.06,.073],[.008,.008,.048],gold);
    if(i%2===0) p.orb([x,y-.062,.105],[.007,.007,.015],amber,footlight);
  }
  const ranges = [
    {x:0,y:-.05,z:.108,w:.402,d:.143},
    {x:-.026,y:.003,z:.266,w:.41,d:.152},
    {x:.029,y:.028,z:.42,w:.374,d:.143},
    {x:.045,y:.077,z:.579,w:.323,d:.131},
    {x:.102,y:.1,z:.719,w:.245,d:.118},
  ];
  const warm: Palette={tiles:0x3d4b4e,fascia:0x95482b,post:0x582d25,wall:0x693d2d,light:amber};
  for(let i=0;i<ranges.length;i++) {
    const {x,y,z,w,d}=ranges[i], row=m.part();
    const lights=m.lamp(.48+i*.34,2.52,.17);
    row.root.position.set(x,y,z);
    for (let j=-4;j<=4;j++) {
      const xx=j*w/4;
      p.rod([x+xx,y-d+.015,Math.max(.022,z-.24)],[x+xx,y-d+.015,z+.024],.009,umber);
      if (j<4) p.rod([x+xx,y-d+.015,z-.076],[x+xx+w*.25,y-d+.015,z-.011],.004,umber);
    }
    hall(row,0,0,0,w,d,.116,warm,lights,9);
    roof(row,0,0,.127,w+.037,d+.032,.065,warm,.86);
    for(const s of [-1,1]) {
      row.box([0,s*(d+.019),.002],[w*2.06,.042,.024],umber);
      row.rod([-w,s*(d+.04),.031],[w,s*(d+.04),.031],.003,gold);
      for(let j=-10;j<=10;j++) {
        const xx=w*j/10;
        row.box([xx,s*(d+.04),.015],[.006,.009,.026],warm.post);
        if(j%3===0) lantern(row,[xx,s*(d+.044),.07],lights,.009);
      }
    }
    m.tick.push(t => {
      const open=ease(t,.25+i*.26,.88);
      row.root.position.set(x,y+.083*(1-open),z);
      row.root.scale.set(.36+.64*open,1,.22+.78*open);
    });
  }
  hall(p,.128,.109,.843,.093,.071,.102,warm,footlight,3);
  roof(p,.128,.109,.951,.133,.101,.079,warm,.6);
  for(let j=0;j<13;j++) {
    const t=j/12,x=-.415+.127*t,y=-.297+.198*t,z=.079+.182*t;
    p.box([x,y,z],[.094,.026,.022],0x947e67);
  }
  const skiff=m.part();
  skiff.orb([0,0,.012],[.086,.032,.014],0x573a33);
  skiff.box([0,0,.029],[.113,.047,.01],0x975f34);
  skiff.box([-.013,0,.051],[.091,.045,.041],0x553236);
  skiff.box([-.013,-.023,.05],[.069,.005,.024],amber,footlight);
  skiff.box([-.012,0,.078],[.114,.062,.009],gold);
  m.tick.push(t=>{
    skiff.root.position.set(.402-.76*ease(t,.36,2.22)+.056*Math.sin(t*.97),-.409+.028*Math.cos(t*1.22),.027+.007*Math.sin(t*3));
    skiff.root.rotation.z=.12+.2*Math.sin(t*1.46);
  });
}

function frontier(m: Model) {
  const p=m.part(), sand=0x9d704b, clay=0xb48255, stone=0x805940;
  const glow=m.lamp(.82,2.77,.21);
  p.cylinder([0,0,.024],.584,.57,.034,0x9e7853,72);
  for(let i=0;i<25;i++) {
    const a=i*turn/25,x=.48*Math.cos(a),y=.45*Math.sin(a);
    p.orb([x,y,.035],[.087,.061,.029+.052*Math.abs(Math.cos(i*2.4))],i%2?clay:sand,undefined,[0,0,a*.65]);
    for(let j=0;j<3;j++) {
      const xx=x+.008*j, yy=y+j*.013;
      p.rod([xx,yy,.043],[xx+.016*(j-1),yy+.011,.074+.013*j],.0025,0xaf9568);
    }
  }
  const gateHeight=.517, gateY=.084, bounds=.294, pier=.104;
  for(const s of [-1,1]) {
    p.box([s*(pier+bounds)/2,gateY,gateHeight/2+.032],[bounds-pier,.232,gateHeight],sand);
    p.box([s*.362,.138,.232],[.185,.252,.389],clay,undefined,[0,0,s*.16]);
    for(let j=0;j<11;j++) for(let k=0;k<5;k++) {
      const x=s*(.148+.046*k+(j%2)*.012), z=.065+j*.038-.018*(k>2 ? k-2 : 0);
      p.box([x,-.033+(k>2?.044:0),z],[.037,.009,.025],(j+k)%3?clay:stone);
    }
    for(let j=0;j<6;j++) p.box([s*(.274+.032*j),.085,.445-.012*j],[.021,.168,.072],sand);
  }
  p.box([0,gateY,.448],[.213,.232,.168],sand);
  for(let i=0;i<=18;i++) {
    const a=i*Math.PI/18;
    const x=.111*Math.cos(a),z=.308+.101*Math.sin(a);
    p.box([x,-.037,z],[.032,.04,.017],i%2?0xc29364:0xac794f,undefined,[0,Math.PI/2-a,0]);
    if(i<7) for(const s of [-1,1]) p.box([s*.107,-.037,.066+.033*i],[.025,.039,.025],i%2?clay:0xc49064);
  }
  p.box([0,.166,.191],[.192,.009,.287],0x614345);
  p.box([0,.158,.112],[.174,.017,.141],0xed9a58,glow);
  p.box([0,gateY,.551],[.612,.253,.052],stone);
  p.box([0,gateY,.587],[.635,.265,.028],clay);
  for(let j=-8;j<=8;j++) for(const s of [-1,1])
    p.box([j*.035,gateY+s*.124,.62],[.023,.032,.041],clay);
  const watch: Palette={tiles:0x766153,fascia:0xa67d4e,post:0x603a2d,wall:0x6e4b36,light:0xffb65c};
  hall(p,0,gateY,.605,.155,.102,.178,watch,glow,5);
  roof(p,0,gateY,.794,.222,.137,.113,watch,.58);
  const banner=m.part();
  banner.root.position.set(.021,gateY,.912);
  banner.rod([0,0,0],[0,0,.172],.0047,ivory);
  for(let i=0;i<9;i++) banner.box([.009+i*.014,0,.142-i*.003],[.018,.004,.055-i*.004],i%2?0xa54c31:0xaf5737);
  banner.orb([0,0,.176],[.009,.009,.01],gold);
  for(const s of [-1,1]) {
    const leaf=m.part();
    leaf.root.position.set(s*.092,-.004,.053);
    leaf.box([-s*.044,0,.129],[.088,.027,.251],0x6d4735);
    for(let j=1;j<=5;j++) {
      leaf.box([-s*j*.014,-.015,.126],[.007,.003,.234],0x956744);
      for(let k=1;k<=3;k++) leaf.orb([-s*j*.014,-.019,.06+k*.043],[.004,.003,.004],gold);
    }
    m.tick.push(t=>{leaf.root.rotation.z=s*(1.26*ease(t,.49,1.19)+.027*Math.sin(1.5*t));});
  }
  m.tick.push(t=>{
    banner.root.scale.z=.03+.97*ease(t,.8,.97);
    banner.root.rotation.z=.3*Math.sin(t*2.3)+.12*Math.sin(t*5.5);
    banner.root.rotation.x=.08*Math.sin(t*3.1);
  });
}

function saoPaulo(m: Model) {
  const p=m.part(), facade=m.part(), stone=0xbeb2a2, chalk=0xe4d2b1, dark=0x624c50;
  const glow=m.lamp(.84,2.36,.16), crown=m.lamp(1.63,2.28,.16);
  p.cylinder([0,0,.024],.563,.54,.033,0x6e7473,72);
  ledges(p,0x65746e,glow);
  for(let j=0;j<12;j++) {
    const z=.047+j*.013,y=-.464+j*.039,w=.767-.014*j;
    p.box([0,y,z],[w,.043,.029],j%2?stone:0xb2a895);
    p.box([0,y-.022,z+.014],[w,.006,.007],chalk);
  }
  const front=.047, rear=.119;
  const segment=(x: number,z: number,w: number,h: number) =>
    facade.box([x,(front+rear)/2,z],[w,rear-front,h],stone);
  function arch(x: number,z: number,r: number,h: number,light: Material) {
    const peak=z+h-r;
    facade.box([x,rear-.004,(z+peak)/2],[r*2,.007,peak-z],dark);
    facade.orb([x,rear-.005,peak],[r,.006,r],dark);
    facade.box([x,rear-.011,z+h*.48],[r*1.68,.004,h*.76],0xffc186,light);
    for(let i=0;i<=12;i++) {
      const a=Math.PI*i/12, radius=r+.011;
      facade.box([x+radius*Math.cos(a),front-.007,peak+radius*Math.sin(a)],
        [.022,.026,.014],i===6?chalk:stone,undefined,[0,-a+Math.PI/2,0]);
    }
    for(const s of [-1,1]) {
      facade.rod([x+s*(r+.011),front-.008,z],[x+s*(r+.011),front-.008,peak],.009,chalk);
      facade.box([x+s*(r+.012),front-.012,z],[.031,.03,.024],chalk);
    }
  }
  const sill=.198;
  for(const x of [-.221,0,.221]) arch(x,sill,x===0?.057:.041,x===0?.219:.177,glow);
  for(const x of [-.321,-.119,.119,.321]) {
    segment(x,.287,x===-.321||x===.321?.103:.08,.181);
    facade.rod([x,front-.017,.213],[x,front-.017,.401],.022,chalk);
    facade.box([x,front-.014,.215],[.063,.045,.03],chalk);
    facade.box([x,front-.014,.398],[.065,.045,.025],chalk);
  }
  for(const x of [-.236,0,.236]) {
    segment(x,.425,.222,.058);
    facade.box([x,front-.009,.432],[.218,.035,.018],chalk);
  }
  for(let j=0;j<3;j++) {
    const z=.47+j*.139,w=.332-j*.053,h=.119;
    const count=j===2?3:5;
    segment(0,z+h*.45,2*w,h);
    facade.box([0,front-.005,z],[w*2+.023,.031,.019],chalk);
    facade.box([0,front-.004,z+h],[w*2+.039,.039,.023],chalk);
    for(let k=0;k<=count;k++) {
      const x=w*(2*k/count-1);
      facade.rod([x,front-.018,z+.009],[x,front-.018,z+h-.011],.011,chalk);
      facade.box([x,front-.018,z+h-.014],[.036,.03,.013],chalk);
      facade.box([x,front-.018,z+.009],[.034,.031,.015],chalk);
      if(k===count) continue;
      const mid=x+w/count;
      facade.orb([mid,front-.006,z+.058],[.024,.012,.037],dark);
      facade.orb([mid,front-.02,z+.045],[.012,.01,.022],stone);
      facade.orb([mid,front-.023,z+.073],[.009,.007,.01],chalk);
      facade.rod([mid-.016,front-.026,z+.05],[mid+.016,front-.026,z+.05],.004,stone);
    }
  }
  for(let j=0;j<10;j++) {
    const k=j/9,w=.198*(1-k)+.014;
    segment(0,.87+j*.012,2*w,.014);
    for(const s of [-1,1]) facade.box([s*w,front-.006,.87+j*.012],[.028,.029,.017],chalk);
  }
  facade.orb([0,front-.008,.914],[.027,.012,.027],dark);
  facade.orb([0,front-.02,.914],[.016,.005,.016],0xffdb93,crown);
  facade.rod([0,front-.015,.974],[0,front-.015,1.071],.007,chalk);
  facade.rod([-.035,front-.015,1.035],[.035,front-.015,1.035],.007,chalk);
  for(const s of [-1,1]) {
    pine(p,s*.426,.124,.053,.19,s);
    p.rod([s*.421,-.199,.052],[s*.421,-.199,.188],.007,stone);
    lantern(p,[s*.421,-.199,.169],glow,.012);
    for(let j=0;j<8;j++) {
      p.box([s*(.405-.006*j),-.43+j*.05,.081+j*.013],[.012,.012,.046],chalk);
      if(j<7) p.rod([s*(.405-.006*j),-.43+j*.05,.102+j*.013],
        [s*(.399-.006*j),-.38+j*.05,.115+j*.013],.004,stone);
    }
  }
  m.tick.push(t=>{
    const up=ease(t,.18,1.15);
    facade.root.scale.z=.04+.96*up;
    facade.root.position.z=.169*(1-up);
  });
}

export const architecture = {
  河北省: greatWall,
  山西省: pingyao,
  江苏省: suzhou,
  江西省: tengwang,
  河南省: grotto,
  湖北省: yellowCrane,
  重庆市: hongya,
  宁夏回族自治区: frontier,
  澳门特别行政区: saoPaulo,
};
