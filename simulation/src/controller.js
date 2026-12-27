import * as T from '../vendor/three.module.min.js';
import {mat,add,box,ring,disk,group,mark,frame,passive,gullWing,contacts,solder,routing} from './parts.js';

const pi=Math.PI;
const left=['3V3','3V3','RST','4','5','6','7','15','16','17','18','8','3','46','9','10','11','12','13','14','5V','G'];
const right=['G','TX','RX','1','2','42','41','40','39','38','37','36','35','0','45','48','47','21','20','19','G','G'];
// Waveshare NXRX assembly, 2026-01-10. Origin at the centre of the top face,
// +Y towards the antenna. The daughterboard spans the cutout between the ears.
const pinY=i=>26.75-2.54*i;
const pinX=11.43,moduleY=6.14,thickness=1.6;

function carrier(base,rear){
  const shape=new T.Shape();
  shape.moveTo(-9,26.455);
  shape.lineTo(9,26.455);shape.lineTo(9,31.65);shape.lineTo(11.5,31.65);
  shape.absarc(11.5,30.45,1.2,pi/2,0,true);shape.lineTo(12.7,-30.45);
  shape.absarc(11.5,-30.45,1.2,0,-pi/2,true);shape.lineTo(-11.5,-31.65);
  shape.absarc(-11.5,-30.45,1.2,-pi/2,-pi,true);shape.lineTo(-12.7,30.45);
  shape.absarc(-11.5,30.45,1.2,pi,pi/2,true);shape.lineTo(-9,31.65);shape.closePath();
  function drill(x,y,r){
    const bore=new T.Path();
    bore.absarc(x,y,r,0,2*pi,false);
    shape.holes.push(bore);
  }
  const barrel=new T.CylinderGeometry(1,1,thickness,40,1,true).rotateX(pi/2);
  const plating=mat.gold.clone();
  plating.side=T.BackSide;
  for(const s of [-1,1]){
    for(const y of [-29.85,29.85]){
      const x=s*10.9;
      drill(x,y,1.01);
      add(base,'board',barrel,plating,x,y,-thickness/2);
      for(const face of [base,rear]){
        ring(face,'board',mat.silk,x,y,.026,1.68,.45);
        ring(face,'board',mat.gold,x,y,.03,1.13,.13);
      }
    }
    for(let i=0;i<22;i++)drill(s*pinX,pinY(i),.45);
  }
  add(base,'board',new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:16}),
      mat.mask,0,0,-thickness);
}

function traces(g,reverse){
  const {path,via}=routing(g,false);
  for(const s of [-1,1]){
    for(let i=0;i<22;i++){
      const y=pinY(i),x=s*pinX;
      const neck=s*(9.6-i%3*.36);
      if(!reverse){
        path([[x,y],[neck,y],[neck-s*.88,y+(i<2?-.88:.88)]],.11,true);
      }else if(i>=3&&i<18){
        const end=s*(4.6+(i%4)*.44),shift=i<10?-2.45:2.45;
        path([[x,y],[neck,y],[neck-s*1.15,y+shift*.47],[end,y+shift*.47],[end-s*1.3,y+shift]],.1,true);
      }
    }
    for(let i=0;i<3;i++){
      const x=s*(.52+i*.48),y=-22+i*.94;
      path([[x,-24.42],[x,y],[x+1.24,y+1.24],[x+1.24,-16.94+i*.67]],.105,true);
      if(reverse){
        const a=s*(8.9-i*.47);
        path([[s*11.2,24.21-i*2.54],[a+1.4*s,24.21-i*2.54],[a,22.81-i*2.54],
          [a,9.36+i*.5],[a-s*3.45,5.91+i*.5],[s*1.68,5.91+i*.5]],.11,true);
      }
    }
  }
  if(reverse){
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)via(-1.5+i,16.2+j,.15);
    for(let i=0;i<6;i++){
      const k=i*.4;
      path([[10.88,-15.8+k],[7.3-k,-15.8+k],[4.56-k,-13.06+k],[4.56-k,-6.6],[1.83-k,-3.87]],.125,true);
    }
    for(const y of [-16.3,-15.8,-15.3])path([[-10.95,y-5.7],[-8,y-5.7],[-2.3,y],[6.9,y]],.12,true);
  }
}

function header(base,rear,pins,ao){
  for(const s of [-1,1])for(let i=0;i<22;i++){
    const x=s*pinX,y=pinY(i);
    box(pins,'pins',mat.black,x,y,-2.87,2.53,2.54,2.54,.29);
    box(pins,'pins',mat.epoxy,x,y,-4.09,1.5,1.5,.19,.085);
    box(pins,'pins',mat.lead,x,y,-4.24,.61,.61,11.2,.048);
    box(pins,'pins',mat.tin,x,y,-9.95,.51,.51,.3,.08);
    ring(base,'pins',mat.gold,x,y,.034,.79,.34);
    ring(rear,'pins',mat.gold,-x,y,.034,.82,.37);
    box(base,'board',mat.tin,s*12.69,y,-.8,.045,.86,1.58,.02);
    solder(base,'pins',x,y);
    ao.stamp(x,y,1.2,1.2,.68);
    const label=(s===1?right:left)[i];
    const backLabel=({G:'GND',TX:'TXD',RX:'RXD'})[label]||(/^\d+$/.test(label)?'IO'+label:label);
    // On the sample the small front legends sit BETWEEN successive solder joints.
    mark(base,'board',label,x,y-1.25,.07,.82,'#f0f2f8',0,2.16);
    mark(rear,'board',backLabel,-s*8.69,i===0?y-1.07:y,.065,.86,'#e8eef6',0,2.88);
  }
}

function rearPrint(rear,mod){
  const z=.066,ink='#e3edf5';
  const logo=group(rear,-2.23,-2.65,z,pi/2);
  // Two filled strokes in the rotated Waveshare emblem.
  for(const pts of [
    [[-3.45,1.55],[-2.15,1.55],[-1.8,-.3],[-1.18,1.1],[-.4,1.1],[.04,-.3],[.7,1.55],[2.1,1.55],[.7,-1.64],[-.48,-1.64],[-.93,-.47],[-1.53,-1.64],[-2.72,-1.64]],
    [[-.56,1.68],[.22,3.14],[.56,2.61],[2.47,2.61],[3.66,1.2],[2.91,-.93],[1.35,-2.18],[1.77,-2.42],[.41,-2.59],[.88,-1.04],[1.1,-1.38],[2.12,.02],[2.3,.95],[1.89,1.68]]
  ]){
    add(logo,'board',new T.ShapeGeometry(new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)))),mat.silk);
  }
  mark(logo,'board','®',3.32,2.94,.005,1.12,ink);
  mark(rear,'board','Waveshare',1.62,-2.65,z,.94,ink,pi/2,7.65);
  mark(rear,'board','ESP32-S3-DEV-KIT-NXRX',4.08,-2.65,z,1.38,ink,pi/2,21.9);
  disk(rear,'sticker',mat.silver,0,14.43,.079,2.89,.07);
  ring(rear,'sticker',mat.black,0,14.43,.12,2.57,.115);
  mark(rear,'sticker','16',0,14.43,.13,2.95,'#111623',pi/2,3.94);
  for(const s of [-1,1])for(const [y,h] of [[-29.36,1.32],[-25.18,1.73]]){
    box(rear,'board',mat.gold,s*4.33,y,.05,.92,h+.52,.09,.04);
    box(rear,'board',mat.tin,s*4.33,y,.146,.74,h+.28,.22,.105);
    box(rear,'board',mat.lead,s*4.33,y,.24,.46,h,.22,.104);
  }
  // Reverse markings live on the exposed module, so they follow its explosion.
  const under=group(mod,0,0,.078);under.rotation.y=pi;
  for(const [x,label] of [[-7,'HF'],[-3.14,'Pb']]){
    ring(under,'shield',mat.silk,x,29.8,0,1.45,.17);
    mark(under,'shield',label,x,29.8,.01,1.07,ink);
  }
  box(under,'shield',mat.silk,-3.14,29.8,.015,3.1,.2,.02,0,-pi/4);
  mark(under,'shield','♻',1.82,29.07,.012,2.74,ink);
  for(const s of [-1,1])box(under,'shield',mat.silk,6.56,29.47,.015,4,.16,.021,0,s*.91);
  frame(under,'shield',mat.silk,6.56,29.5,.01,1.85,2.33,.14);
  box(under,'shield',mat.silk,6.56,30.76,.012,2.53,.16,.022);
}

function shield(mod,base,ao,meshes){
  // Keep the WROOM-1 STEP shield, antenna track, castellations and package.
  for(const [name,geo] of meshes){
    const id=name==='antenna'?'antenna':'shield';
    const m={shield:mat.silver,pad:mat.gold,module:mat.mask,antenna:mat.route}[name];
    add(mod,id,geo,m,-9,moduleY,.08);
    if(name==='pad'){
      geo.computeBoundingBox();
      const p=geo.boundingBox.getCenter(new T.Vector3()),x=p.x-9,y=p.y+moduleY;
      const side=Math.abs(x)>8;
      box(base,'board',mat.lead,x,y,.052,side?1.15:.8,side?.8:1.17,.08,.032);
      box(mod,'shield',mat.tin,x+(side?Math.sign(x)*.39:0),y-(side?0:.44),.32,side?.42:.64,side?.65:.48,.54,.12);
    }
  }
  ao.stamp(0,15.35,18,18.1,2.8);
  const ink='#343a40',z=3.205;
  mark(mod,'shield','ESPRESSIF',1.35,22.65,z,1.56,ink,0,10.46);
  for(const r of [.43,.72,1.01]){
    const g=new T.RingGeometry(r-.15,r,40,1,.05,pi*1.51);
    add(mod,'shield',g,mat.dark,-5.24,22.64,z);
  }
  mark(mod,'shield','ESP32-S3-WROOM-1',0,20.19,z,1.1,ink,0,13.64);
  mark(mod,'shield','CE',-5.88,18.32,z,1.34,ink);
  mark(mod,'shield','KC    R-R-es5-ESPS3WROOM1',2.37,18.34,z,.56,ink,0,9.24);
  mark(mod,'shield','FCC ID: 2AC7Z-ESPS3WROOM1',-1.38,15.06,z,.61,ink);
  mark(mod,'shield','IC: 21098-ESPS3WROOM1',-2.34,14.08,z,.61,ink);
  mark(mod,'shield','CMIIT ID: 2022DP2992',-3.21,13.1,z,.61,ink);
  mark(mod,'shield','乐鑫信息科技（上海）',-3.72,11.89,z,.57,ink);
  mark(mod,'shield','股份有限公司',-4.65,10.86,z,.57,ink);
  mark(mod,'shield','MCN16R8',-2.27,8.67,z,.81,ink);
  for(const x of [4.21,6.39])disk(mod,'shield',mat.gold,x,25.37,.86,.15,.032);
  // Stylized matrix only, never a specimen serial number.
  const cell=.31;
  for(let i=0;i<16;i++)for(let j=0;j<16;j++){
    if(i===0||j===0||(i*19+j*37+i*j*13)%17<8)
      box(mod,'shield',mat.dark,2.03+i*cell,8.72+j*cell,z,cell,cell,.01);
  }
}

function button(parts,base,ao,id,x){
  const y=-28.57;
  for(const s of [-1,1]){
    box(parts,id,mat.tin,x,y+1.99*s,.28,1.37,.72,.4,.09);
    box(parts,id,mat.lead,x,y+1.79*s,.75,1.22,.18,.94,.07);
  }
  box(parts,id,mat.black,x,y,.59,3.1,3.72,1.04,.17);
  box(parts,id,mat.lead,x,y,1.18,3.06,3.66,.24,.095);
  disk(parts,id,mat.black,x,y,1.34,1.04,.15);
  disk(parts,id,mat.epoxy,x,y,1.66,.94,.7,.89);
  disk(parts,id,mat.dark,x,y,2.025,.79,.05);
  frame(base,'board',mat.silk,x,y,.061,3.42,4.03,.1);
  ao.stamp(x,y,3.1,4.5,1.68);
  mark(base,'board',id==='rst'?'RESET':'BOOT',x,-25.04,.068,1.04,'#f1f2ef',0,4.64);
}

function usb(parts,base,ao){
  const id='usb',x=0,y=-28.17,metal=mat.silver;
  // Extruded open shell, rolled lip and a separate insulated tongue.
  function rounded(p,w,h,r){
    const a=w/2,b=h/2;
    p.moveTo(-a+r,-b);p.lineTo(a-r,-b);p.quadraticCurveTo(a,-b,a,-b+r);
    p.lineTo(a,b-r);p.quadraticCurveTo(a,b,a-r,b);p.lineTo(-a+r,b);
    p.quadraticCurveTo(-a,b,-a,b-r);p.lineTo(-a,-b+r);p.quadraticCurveTo(-a,-b,-a+r,-b);
    return p;
  }
  const shape=rounded(new T.Shape(),8.88,3.12,1.08);
  shape.holes.push(rounded(new T.Path(),8.38,2.7,.87));
  const shell=new T.ExtrudeGeometry(shape,{depth:7.53,bevelThickness:.043,bevelSize:.043,bevelSegments:3,curveSegments:8});
  add(parts,id,shell.rotateX(pi/2),metal,x,y+3.765,1.64);
  box(parts,id,mat.black,x,y+2.05,1.64,8.25,3.35,2.6,.62);
  box(parts,id,mat.epoxy,x,y-1.38,1.64,6.59,3.81,.68,.18);
  for(let i=0;i<12;i++){
    const px=(i-5.5)*.5;
    for(const s of [-1,1])box(parts,id,mat.gold,px,y-1.95,1.64+s*.36,.22,2.36,.05,.02);
    box(parts,id,mat.tin,px,-24.666,.245,.25,.87,.32,.05);
  }
  for(const s of [-1,1]){
    for(const t of [-29.36,-25.18])box(parts,id,mat.tin,s*4.33,t,.42,.91,1.65,.68,.18);
    box(parts,id,mat.dark,s*1.96,y+2.74,3.216,1.73,.76,.06,.029);
    box(parts,id,mat.tin,s*1.96,y+2.97,3.25,1.41,.39,.13,.06);
    disk(parts,id,mat.lead,s*1.84,y+1.33,3.21,.24,.066,.18);
    disk(parts,id,mat.silver,s*1.84,y+1.33,3.246,.132,.056);
    box(parts,id,mat.lead,s*4.46,y,1.64,.047,7.48,.102,.023);
    box(parts,id,mat.tin,s*4.47,y,.62,.07,5.9,.092,.024);
  }
  box(parts,id,mat.tin,x,y-3.68,3.211,6.66,.14,.055,.024);
  box(parts,id,mat.lead,x,y-3.48,3.213,6.66,.064,.029);
  ao.stamp(x,y,8.88,7.53,2.4);
  frame(base,'board',mat.silk,x,-27.66,.055,9.09,7.82,.106);
}
function regulator(parts,ao){
  const x=.05,y=-2.35;
  box(parts,'power',mat.lead,x+2.56,y,.38,1.81,3.04,.72,.11);
  box(parts,'power',mat.epoxy,x,y,.85,3.49,6.485,1.58,.18);
  for(const dy of [-2.3,0,2.3])gullWing(parts,'power',x-1.72,y+dy,pi,.74,1.72,.72);
  mark(parts,'power','1117',x+.51,y,1.66,.76,'#828181',pi/2);
  mark(parts,'power','3.3',x-.57,y,1.66,.69,'#828181',pi/2);
  ao.stamp(x,y,3.49,6.485,1.64);
}

function qfn(parts,ao,id,x,y,w,height,n,text){
  const chip=group(parts,x,y);
  for(let k=0;k<4;k++){
    const side=group(chip,0,0,0,k*pi/2);
    for(let i=0;i<n;i++){
      box(side,id,mat.tin,w/2-.03,(i-(n-1)/2)*.5,.154,.44,.24,.24,.05);
    }
  }
  box(chip,id,mat.black,0,0,.08+height/2,w,w,height,.1);
  disk(chip,id,mat.via,-w*.32,-w*.32,.091+height,.127,.02);
  mark(chip,id,text,-.33,0,.1+height,.5,'#b3b7bc',-pi/2,w*.79);
  mark(chip,id,'WCH',.43,0,.1+height,.48,'#999ca0',-pi/2);
  ao.stamp(x,y,w,w,height);
}

function lamps(parts,base,ao){
  for(const [id,x,y,w,h,d] of [['rgb',-.2,-10.95,1.8,1.5,1],['pwr',6.65,-20.1,1.6,.8,.6]]){
    const rgb=id==='rgb';
    for(const s of [-1,1])box(parts,id,mat.tin,x+s*w*.48,y,.19,.46,h,.31,.065);
    box(parts,id,mat.white,x,y,d/2+.06,w,h,d,.11);
    if(rgb){
      disk(parts,id,mat.lead,x,y,d+.07,.59,.04);
      disk(parts,id,mat.silk,x,y,d+.105,.51,.045);
      for(const s of [-1,1])box(parts,id,mat.gold,x+s*.25,y,d+.14,.16,.49,.035,.012);
      box(parts,id,mat.dark,x,y,d+.14,.19,.26,.035);
    }else{
      box(parts,id,mat.silk,x,y,d+.12,.98,.61,.13,.06);
      box(parts,id,mat.green,x-.34,y,d+.19,.18,.39,.03);
    }
    frame(base,'board',mat.silk,x,y,.057,w+.66,h+.34,.085);
    mark(base,'board',id.toUpperCase(),x,y-(rgb?1.84:1.42),.068,.95);
    ao.stamp(x,y,w,h,d);
  }
}

function support(parts,base,ao){
  // Visible passives from the NXRX assembly. The last field is the body
  // treatment: ceramic, unmarked dark resistor, or a legible resistor legend.
  const smds=[
    [-7,-.76,.8,1.6],[-5.21,-.75,.8,1.6],[-7,-3.84,.8,1.6],[-5.21,-3.85,.82,1.6],
    [6.3,-.77,.82,1.6],[6.3,-3.87,.8,1.6,''],
    [-6.99,-7.46,.8,1.6,'0'],[-5.2,-7.46,.8,1.6,'0'],[-3.5,-7.45,.82,1.6],
    [-4.2,-9.65,1,.52],[-.1,-7.07,1.6,.8,'0'],[-.1,-8.65,1.6,.82],
    [3.44,-7,1.6,.8],[6.74,-7,1.6,.8],[-7.25,-12.24,.8,1.6],[-4.23,-15,1.6,.8],
    [3.45,-12.95,1.6,.8,'123'],[6.75,-12.95,1.6,.8,'123'],
    [6.75,-14.62,1.6,.8,''],[6.75,-16.3,1.6,.82],[6.75,-17.95,1.6,.8,''],
    ...[-14.53,-15.72,-16.91,-18.1].map(y=>[3.9,y,1,.5,'']),
    [-2.16,-18.29,.52,1],[-2.16,-20.2,.5,1,''],
    [-7,-21.95,1,.52],[-5,-21.95,1,.52],[-3.02,-21.95,1,.5,''],[-1.02,-21.95,1,.5,''],[1,-21.95,1,.52]
  ];
  for(const [x,y,w,h,legend] of smds){
    const ceramic=legend===undefined;
    passive(parts,base,ao,'smd',x,y,w,h,ceramic?.64:.38,ceramic,'',legend);
    frame(base,'board',mat.silk,x,y,.059,w+.44,h+.46,.082);
  }
  for(const [x,y,n] of [[3.44,-10,2],[6.74,-10,2],[-.06,-15.35,3]]){
    const g=group(parts,x,y,0,n===2?0:pi/2);
    const w=n===2?2.9:2.73,h=n===2?1.26:1.43,d=n===2?1:.64;
    box(g,'smd',mat.epoxy,0,0,d/2+.08,w,h,d,.099);
    for(const s of [-1,1])for(const dx of n===3?[-.91,0,.91]:s===1?[0]:[-.95,.95])
      gullWing(g,'smd',dx,s*h*.47,s*pi/2,.36,.71,.42);
    if(n===3)mark(g,'smd','633R',0,0,d+.1,.46,'#adafaa');
    ao.stamp(x,y,w,h,d,g.rotation.z);
  }
  const x=.15,y=-19.3;
  box(parts,'smd',mat.epoxy,x,y,.22,2,2.5,.34,.1);
  box(parts,'smd',mat.tin,x,y,.6,1.96,2.46,.44,.15);
  box(parts,'smd',mat.silver,x,y,.83,1.72,2.23,.07,.03);
  frame(base,'board',mat.silk,x,y,.062,2.7,3.29,.09);
  ao.stamp(x,y,2,2.5,.86);
  box(parts,'smd',mat.black,3.35,-20.95,.56,1.25,2.53,1.02,.12);
  for(const s of [-1,1])box(parts,'smd',mat.tin,3.35,-20.95+s*1.16,.33,1,.55,.5,.075);
  ao.stamp(3.35,-20.95,1.25,2.7,1.1);
}

export function controller(unit,meshes){
  const base=unit.layer('board',0);
  const pins=unit.layer('pins',-15,[[pinX,pinY(0)],[pinX,pinY(21)],[-pinX,pinY(21)]]);
  const parts=unit.layer('parts',12,[[-7.45,-28.57],[7.45,-28.57],[.05,-2.35],[-5.7,-18.6]]);
  const mod=unit.layer('module',22,[[-8.6,23.3],[8.6,23.3],[-8.6,7.25],[8.6,7.25]]);
  const rear=group(base,0,0,-thickness);rear.rotation.y=pi;
  carrier(base,rear);
  const ao=contacts(base,25.4,58,0,-2.6,.039,24);
  unit.occlusion.push(ao);
  traces(base,false);traces(rear,true);
  header(base,rear,pins,ao);shield(mod,base,ao,meshes);
  rearPrint(rear,mod);
  mark(base,'board','ESP32-S3-DEV-KIT-NXRX',0,3.13,.072,1.26,'#eef3f6',0,17.87);
  button(parts,base,ao,'boot',-7.45);button(parts,base,ao,'rst',7.45);
  usb(parts,base,ao);
  regulator(parts,ao);
  qfn(parts,ao,'bridge',-4.2,-12.25,3.06,.8,4,'CH343P');
  qfn(parts,ao,'hub',-5.7,-18.6,4,.5,6,'CH334F');
  lamps(parts,base,ao);
  support(parts,base,ao);
  return unit;
}
