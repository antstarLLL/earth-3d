import * as THREE from "three";
import { ease, gold, ivory, jade, lacquer, turn, type Model, type XYZ } from "./landmarkModel";
import { drift } from "./landmarkAtmosphere";

export function bamboo(m: Model) {
  const ground = m.part();
  ground.cylinder([0,0,.022],.59,.565,.038,0x235344);
  for(let i=0;i<18;i++) {
    const a=turn*i/18;
    ground.orb([.498*Math.cos(a),.493*Math.sin(a),.041],
      [.095,.076,.053+.03*Math.cos(i*6.8)],i%2 ? 0x537554 : 0x689659);
  }

  for(const side of [-1,1]) {
    const grove = m.part();
    for(let i=0;i<6;i++) {
      const x=side*(.255+.21*Math.sin(.6*i)), y=.36-.126*i;
      const h=.57+.53*(.5+.5*Math.sin(2.33*i+side)), tilt=side*(.086*Math.cos(i*1.3)-.017);
      for(let j=0;j<6;j++) {
        const u=j/6, z=.04+h*u;
        const stem: XYZ = [x+tilt*u,y,z];
        grove.rod(stem,[x+tilt*(u+1/6),y,z+h/6],.017,i%2 ? 0x488b54 : 0x70aa59);
        grove.orb(stem,[.021,.021,.012],0xb9ca78);
        if (j<2 || j%2===i%2) continue;
        for (let k=-1; k<=1; k++) {
          const a=side*(.65+.41*k)*(j%3===1 ? -1 : 1);
          grove.orb([stem[0]+.064*Math.sin(a),y+k*.029,z+.061*Math.cos(a)],
            [.019,.012,.093],k ? 0x69b555 : 0x9cc74f,undefined,[k*.34,a,k*.3]);
        }
      }
    }
    m.tick.push(t=>{
      grove.root.scale.z=.001+ease(t,.04,.64);
      grove.root.rotation.y=side*.03*Math.sin(t*1.68+side)-side*.065*ease(t,.66,1.);
    });
  }

  const black=0x161c29, white=0xfff6df;
  const panda=m.part(), head=m.part(panda.root), eyes=m.part(head.root);
  const catchlight=m.lamp(.7,1.5);
  panda.orb([0,0,.286],[.258,.213,.262],white);
  panda.orb([0,0,.412],[.268,.192,.143],black);
  panda.orb([0,-.105,.292],[.203,.137,.165],white);
  head.orb([0,0,0],[.274,.213,.236],white);
  head.orb([0,-.18,-.046],[.118,.071,.083],0xffe8c5);
  head.orb([0,-.245,-.019],[.04,.025,.024],black);
  head.rod([0,-.252,-.032],[0,-.252,-.058],.004,black);
  for(const side of [-1,1]) {
    panda.orb([side*.192,-.12,.137],[.103,.123,.107],black);
    panda.orb([side*.2,-.227,.146],[.058,.024,.049],0x60514d);
    panda.orb([side*.211,-.15,.355],[.081,.091,.147],black,undefined,[-.55,side*.45,0]);
    head.orb([side*.193,.009,.174],[.091,.07,.095],black);
    head.orb([side*.102,-.186,.024],[.062,.037,.085],black,undefined,[-.04,side*.53,0]);
    head.orb([side*.159,-.165,-.063],[.038,.012,.019],0xe6a497);
    eyes.orb([side*.094,-.222,.003],[.024,.009,.028],0x78502b);
    eyes.orb([side*.094,-.228,.004],[.019,.009,.022],0x101822);
    eyes.orb([side*.094-.006,-.237,.017],[.009,.005,.009],0xffffff,catchlight);
    head.rod([0,-.252,-.058],[side*.033,-.248,-.051],.004,black);
  }
  eyes.root.position.z=.034;
  panda.rod([-.161,-.239,.25],[.173,-.247,.491],.016,0x75bd51);
  panda.orb([.113,-.245,.458],[.023,.009,.083],0x95c957,undefined,[0,-.64,0]);
  drift(m,[0,-.12,.06],[.51,.32,.5],0xb8db6a,27,.14,1.0);
  m.tick.push(t=>{
    const peek=ease(t,.49,1.);
    panda.root.scale.setScalar(.001+peek);
    panda.root.position.set(.21*(1-peek),-.041,.022+.012*Math.sin(t*2.8));
    head.root.position.set(0,-.056,.643);
    head.root.rotation.set(-.27+.062*Math.sin(t*2.44),.15*Math.sin(t*2.23),.18*Math.sin(t*1.61));
    eyes.root.scale.z=1-.96*Math.pow(Math.max(0,Math.cos(t*2.63)),110);
  });
}

export function warriors(m: Model) {
  const clay = 0xb67648, armour = 0x604439, stone = 0x887060;
  const pit = m.part();
  pit.cylinder([0,0,.025],.59,.553,.04,0x593727);
  for (let i=0; i<3; i++) {
    const row = m.part(), y = (i-1)*.303;
    const light = m.lamp(.44+i*.435,1.76,.12);
    row.box([0,0,-.021],[.862,.278,.042],stone);
    row.box([0,-.139,-.023],[.852,.006,.01],0xffb45a,light);
    for (let col=-1; col<=1; col++) {
      const x=col*.282;
      const tone=(col+i)%2 ? 0xc48654 : clay;
      for (const s of [-1,1]) {
        row.box([x+s*.044,-.018,.027],[.066,.12,.048],armour);
        row.cylinder([x+s*.044,0,.114],.027,.037,.162,tone,8);
        row.box([x+s*.085,0,.367],[.052,.13,.057],armour);
        row.rod([x+s*.09,0,.362],[x+s*.091,-.061,.277],.034,tone);
        row.rod([x+s*.091,-.061,.277],[x+s*.057,-.118,.315],.026,tone);
        row.orb([x+s*.057,-.118,.316],[.024,.023,.025],tone);
      }
      // Layered skirt, lamellar cuirass, collar and a wrapped topknot.
      row.cylinder([x,0,.215],.104,.073,.133,tone,12,row.surfaces.stone);
      row.box([x,0,.323],[.151,.129,.146],armour);
      for(let j=0;j<4;j++) for(let k=-2;k<=2;k++) {
        row.box([x+k*.029,-.067,.275+j*.03],[.026,.012,.026],(j+k)%2?0x936342:0xae825b);
      }
      row.cylinder([x,0,.408],.042,.042,.059,tone,10);
      row.orb([x,-.01,.475],[.067,.066,.085],tone,row.surfaces.stone);
      row.orb([x,.004,.526],[.069,.066,.051],armour);
      row.cylinder([x,0,.539],.072,.068,.022,stone,12);
      row.orb([x+.02,.017,.58],[.031,.031,.04],armour);
      for (const side of [-1,1]) {
        row.rod([x+side*.009,-.075,.495],[x+side*.045,-.062,.504],.006,armour);
        row.orb([x+side*.027,-.072,.482],[.012,.004,.004],0x432f28);
        row.rod([x,-.077,.452],[x+side*.027,-.066,.443],.006,armour);
      }
      row.box([x,-.076,.473],[.014,.018,.035],tone);
      row.rod([x+.111,-.102,0],[x+.111,-.102,.711],.007,0x61402a);
      row.cylinder([x+.111,-.102,.747],.019,.001,.092,0xb9a977,5);
      row.cylinder([x+.111,-.102,.672],.013,.013,.035,gold,8);
    }
    row.root.position.y=y;
    m.tick.push(t=>{
      const up=ease(t,.28+i*.43,.67);
      row.root.position.z=.047+(.048+i*.098)*up;
      row.root.scale.z=.001+up;
    });
  }
}

function mountain() {
  const geom = new THREE.BufferGeometry();
  // Concentric triangulated ridges keep the silhouette craggy at grazing angles.
  const vertices: number[] = [], colors: number[] = [], index: number[] = [];
  const tint = new THREE.Color();
  const base = new THREE.Color(0x183953), summit = new THREE.Color(0x8e8257);
  for(let j=0; j<=30; j++) for(let i=0; i<80; i++) {
    const r=j/30, a=i*turn/80, x=r*Math.cos(a), y=r*Math.sin(a);
    const ridge=.083*Math.cos(a*7+2*r)+.075*Math.cos(a*13-r*3)+.062*Math.sin(16*x+5*y);
    const h=.78*(1-r**1.45)+Math.sin(r*Math.PI)*ridge;
    vertices.push(.565*x,.475*y,.036+h);
    tint.copy(base).lerp(summit,h).toArray(colors,colors.length);
    if (j===0) continue;
    const a0=(j-1)*80+i, a1=(j-1)*80+(i+1)%80;
    index.push(a0,a0+80,a1+80,a0,a1+80,a1);
  }
  geom.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geom.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geom.deleteAttribute("uv");
  geom.setIndex(index);
  geom.computeVertexNormals();
  return new THREE.Mesh(geom,new THREE.MeshStandardMaterial({ vertexColors:true, flatShading:true }));
}

export function sunrise(m: Model) {
  m.group.add(mountain());
  const p=m.part(), sun=m.part();
  for(let i=0;i<28;i++) {
    const a=i*turn/28, x=.48*Math.cos(a), y=.41*Math.sin(a);
    p.cylinder([x,y,.205],.053,0,.185,jade,7);
    p.cylinder([x,y,.271],.036,0,.145,0x285549,7);
  }
  for(let i=0;i<28;i++) {
    const u=i/28;
    p.box([0,-.45*(1-u),.1+.73*(1-(1-u)**1.42)],[.076,.025,.03],0xb5a37a);
  }
  p.box([0,0,.806],[.26,.17,.03],ivory);
  for (const x of [-.082,0,.082]) p.box([x,0,.878],[.027,.1,.144],lacquer);
  p.box([0,0,.941],[.241,.151,.022],gold);
  p.cylinder([0,0,.977],.166,.039,.068,0x163b45,4);
  const glow=m.lamp(.39,2.23,.05);
  sun.orb([0,0,0],[.182,.047,.182],0xff9435,glow);
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(1.27,1.27),new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide,
    vertexShader: `
      varying vec2 vP;
      void main(){vP=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      varying vec2 vP;
      void main(){
        float angle=atan(vP.y,vP.x);
        float light=exp(-9.*length(vP))*(1.+.22*sin(21.*angle));
        gl_FragColor=vec4(1.,.47,.12,light*(1.-smoothstep(.35,.5,length(vP))));
      }
    `,
  }));
  rays.rotation.x=Math.PI/2;
  sun.root.add(rays);
  // Low, overlapping banks of mist drift independently across the slopes.
  const cloud = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide,
    uniforms:{ time:{value:0} },
    vertexShader: `
      varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      varying vec2 p;
      uniform float time;
      void main(){
        vec2 q=p*18.+vec2(time*.73,0.);
        float n=sin(q.x+cos(q.y))*sin(q.y*.81)+.4*cos(q.x*2.3+sin(q.y*2.2));
        float edge=length(p)+.047*n;
        float fog=1.-smoothstep(.41,.64,edge);
        gl_FragColor=vec4(mix(vec3(.23,.39,.57),vec3(1.,.8,.56),.5+.35*n),fog*.69);
      }
    `,
  });
  const plane = new THREE.PlaneGeometry(1.45,1.45);
  for(let i=0;i<5;i++) {
    const mist = new THREE.Mesh(plane,cloud);
    mist.position.z=.176+.034*i;
    mist.rotation.z=1.17*i;
    m.group.add(mist);
  }
  m.tick.push(t=>{
    cloud.uniforms.time.value=t;
    sun.root.position.set(.196,.302,.31+.692*ease(t,.41,2.12));
    sun.root.rotation.x=-.32;
  });
}
