import * as T from '../vendor/three.module.min.js';
import {mat,add,box,ring,disk,group,mark,frame,passive,gullWing,contacts,solder,routing} from './parts.js';

const pi=Math.PI;
const left=['3V3','3V3','RST','4','5','6','7','15','16','17','18','8','3','46','9','10','11','12','13','14','5V','GND'];
const right=['GND','TX','RX','1','2','42','41','40','39','38','37','36','35','0','45','48','47','21','20','19','GND','GND'];
function traces(g,reverse){
  const {path,via}=routing(g,false);
  for(const s of [-1,1]){
    for(let i=0;i<22;i++){
      const y=23.86-2.55*i;
      const neck=9.5-(i%3)*.32;
      const offset=i===0?-1.05:(i%4-1.5)*.35;
      const reach=reverse?6.4-(i%5)*.74:8.5-(i%4)*.55;
      path([[s*11.8,y],[s*neck,y],[s*(neck-1.24),y+(i?1.24:.56)],[s*reach,y+(i?1.24:.56)],[s*(reach-.78),y+2.02+offset]],.112,true);
    }
    for(let i=0;i<6;i++){
      const x=s*(1.1+i*.37),t=i*.53;
      path([[s*(6.9-t),-26.8],[s*(6.9-t),-23.8+t],[x,-18.3+t],[x,-9.2+t],[x+s*1.7,-7.5+t],[x+s*1.7,2+t],[x-s*.2,3.9+t],[x-s*.2,10+t]],.12,true);
      if(reverse)path([[s*(8.1-i*.4),19-i],[s*(6.9-i*.4),19-i],[s*(4.3-i*.4),16.4-i],[s*(4.3-i*.4),7.7-i]],.13,true);
    }
    for(let j=0;j<13;j++)via(s*10.75,22.6-j*4.03,.115);
  }
  for(let i=0;i<9;i++){
    const x=-5+i*1.27;
    path([[x,7.3],[x,5.9],[x-.93,4.97],[x-.93,3.9-i*.21]],.13,true);
  }
  if(reverse){
    for(let i=0;i<5;i++)for(let j=0;j<4;j++)via(-2+i,12+j,.19);
    mark(g,'board','ESP32-S3',0,22,.065,1.28);
    mark(g,'board','N16R8   /   SIM',0,20.25,.065,.76,'#9ea9b7');
    mark(g,'board','MA   •   SIMULATION',0,-29.35,.065,.85,'#adb7c4');
  }
}
function header(base,rear,pins,ao){
  for(const s of [-1,1])for(let i=0;i<22;i++){
    const x=s*11.78,y=23.86-2.55*i;
    box(pins,'pins',mat.yellow,x,y,-2.68,2.22,2.54,2.43,.27);
    box(pins,'pins',mat.yellow,x,y,-3.91,1.32,1.32,.2,.085);
    box(pins,'pins',mat.lead,x,y,-5.21,.61,.61,7.69,.048);
    box(pins,'pins',mat.tin,x,y,-9.01,.51,.51,.31,.083);
    disk(base,'pins',mat.gold,x,y,.044,.81,.07);
    solder(base,'pins',x,y);
    disk(rear,'pins',mat.gold,-x,y,.043,.94,.059);
    ao.stamp(x,y,1.35,1.35,.7);
    const label=(s===1?right:left)[i];
    mark(base,'board',label,s*10.18,y,.072,.79,'#f0f2f8',-s*pi/2,2.17);
    mark(rear,'board',label,-s*9.48,y,.066,.78,'#d8dee9',s*pi/2,2.18);
  }
}
function shield(mod,base,ao,meshes){
  // The pad outlines, castellations, antenna track and solid can come from the module STEP.
  for(const [name,geo] of meshes){
    const id=name==='antenna'?'antenna':'shield';
    const m={shield:mat.silver,pad:mat.gold,module:mat.mask,antenna:mat.antenna}[name];
    add(mod,id,geo,m,-9,6.92,.08);
    if(name==='pad'){
      geo.computeBoundingBox();
      const p=geo.boundingBox.getCenter(new T.Vector3()),x=p.x-9,y=p.y+6.92;
      const side=Math.abs(x)>8;
      box(base,'board',mat.lead,x,y,.052,side?1.15:.8,side?.8:1.17,.08,.032);
      box(mod,'shield',mat.tin,x+(side?Math.sign(x)*.39:0),y-(side?0:.44),.32,side?.42:.64,side?.65:.48,.54,.12);
    }
  }
  ao.stamp(0,15.97,18,18.1,2.8);
  const ink='#292e32',z=3.206;
  mark(mod,'shield','ESPRESSIF',.63,23.25,z,1.48,ink);
  // Concentric strokes of the engraved RF insignia.
  for(const r of [.47,.79,1.1]){
    const g=new T.RingGeometry(r-.16,r,40,1,.05,pi*1.51);
    add(mod,'shield',g,mat.dark,-6.16,23.04,z);
  }
  mark(mod,'shield','ESP32-S3-WROOM-1',0,20.83,z,1.19,ink,0,14.5);
  box(mod,'shield',mat.lead,0,19.58,z,13.64,.052,.014);
  mark(mod,'shield','2.4 GHz    Wi-Fi    +    Bluetooth LE',0,18.42,z,.62,ink);
  mark(mod,'shield','ESP32-S3',-3.66,16.16,z,1.05,ink);
  mark(mod,'shield','16 MB FLASH',-3.67,14.43,z,.67,ink);
  mark(mod,'shield','8 MB PSRAM',-3.67,13.13,z,.67,ink);
  mark(mod,'shield','N16R8',-3.6,10.52,z,1.1,ink);
  // A schematic package identifier, intentionally not a serial number or certificate.
  frame(mod,'shield',mat.dark,3.68,13.32,z,5.5,5.5,.1);
  for(let i=0;i<13;i++)for(let j=0;j<13;j++){
    if(i===0||j===0||(i*19+j*37+i*j*13)%17<8)
      box(mod,'shield',mat.dark,1.4+i*.38,11.04+j*.38,z,.314,.314,.01);
  }

}
function button(parts,base,ao,id,y){
  const x=4;
  box(parts,id,mat.black,x,y,.54,4.88,3.64,.96,.22);
  box(parts,id,mat.tin,x,y,1.06,4.68,3.43,.25,.116);
  disk(parts,id,mat.dark,x,y,1.19,1.42,.12);
  ring(parts,id,mat.lead,x,y,1.253,1.42,.06);
  disk(parts,id,mat.white,x,y,1.45,1.27,.51,1.16);
  disk(parts,id,mat.silk,x,y,1.735,1.09,.067,1.02);
  for(const s of [-1,1])for(const t of [-1,1]){
    disk(parts,id,mat.epoxy,x+1.91*s,y+1.29*t,1.2,.168,.075);
    box(parts,id,mat.lead,x+2.45*s,y+t, .26,.69,.72,.41,.086);
  }
  ao.stamp(x,y,4.84,3.66,1.6);
  mark(base,'board',id.toUpperCase(),7.86,y,.066,1.17,'#f1f2ef',-pi/2);
}
function usb(parts,base,ao,id,x){
  const y=-28.75,metal=mat.silver;
  // Extruded open shell, rolled lip and a separate insulated tongue.
  function rounded(p,w,h,r){
    const a=w/2,b=h/2;
    p.moveTo(-a+r,-b);p.lineTo(a-r,-b);p.quadraticCurveTo(a,-b,a,-b+r);
    p.lineTo(a,b-r);p.quadraticCurveTo(a,b,a-r,b);p.lineTo(-a+r,b);
    p.quadraticCurveTo(-a,b,-a,b-r);p.lineTo(-a,-b+r);p.quadraticCurveTo(-a,-b,-a+r,-b);
    return p;
  }
  const shape=rounded(new T.Shape(),8.46,3.12,1.08);
  shape.holes.push(rounded(new T.Path(),8.03,2.7,.87));
  const shell=new T.ExtrudeGeometry(shape,{depth:8,bevelThickness:.043,bevelSize:.043,bevelSegments:3,curveSegments:8});
  add(parts,id,shell.rotateX(pi/2),metal,x,y+4,1.64);
  box(parts,id,mat.black,x,y+2,1.64,7.9,3.91,2.6,.62);
  box(parts,id,mat.epoxy,x,y-1.66,1.64,6.59,3.81,.68,.18);
  for(let i=0;i<12;i++){
    const px=x+(i-5.5)*.475;
    box(parts,id,mat.gold,px,y-2.18,2,.22,2.36,.05,.02);
    box(parts,id,mat.tin,px,y+4.14,.245,.24,1,.32,.05);
  }
  for(const s of [-1,1]){
    for(const t of [-1,1])box(parts,id,mat.tin,x+4.24*s,y+t*2.25,.42,.69,1.36,.57,.18);
    box(parts,id,mat.dark,x+s*1.84,y+2.78,3.216,1.47,.52,.06,.029);
    box(parts,id,mat.tin,x+s*1.84,y+2.54,3.27,1.28,.23,.155,.07);
    disk(parts,id,mat.lead,x+s*1.84,y+1.33,3.21,.24,.066,.18);
    disk(parts,id,mat.silver,x+s*1.84,y+1.33,3.246,.132,.056);
  }
  // Formed leading edge and folded side lips on the shell.
  box(parts,id,mat.tin,x,y-3.91,3.211,6.66,.14,.055,.024);
  box(parts,id,mat.lead,x,y-3.71,3.213,6.66,.064,.029);
  for(const s of [-1,1]){
    box(parts,id,mat.lead,x+s*4.25,y,1.64,.047,7.78,.102,.023);
    box(parts,id,mat.tin,x+s*4.26,y,.62,.07,5.9,.092,.024);
  }
  ao.stamp(x,y,8.55,8,2.4);
  frame(base,'board',mat.silk,x,-27.92,.055,8.69,8.18,.106);
}
export function controller(unit,meshes){
  const base=unit.layer('board',0);
  const pins=unit.layer('pins',-15,[[11.78,23.86],[11.78,-29.69],[-11.78,-29.69]]);
  const parts=unit.layer('parts',12,[[-5.97,-28.75],[5.35,-28.75],[4,1.89],[-5.9,-13.45]]);
  const mod=unit.layer('module',22,[[-8.6,23.3],[8.6,23.3],[-8.6,8.25],[8.6,8.25]]);
  box(base,'board',mat.mask,0,-3.4,-.72,25.7,57.6,1.44,.21);
  const rear=group(base,0,0,-1.44);rear.rotation.y=pi;
  const ao=contacts(base,25.55,57.42,0,-3.4,.039,24);unit.occlusion.push(ao);
  traces(base,false);traces(rear,true);
  header(base,rear,pins,ao);shield(mod,base,ao,meshes);
  button(parts,base,ao,'rst',1.89);button(parts,base,ao,'boot',-3.6);
  const px=-5.25,py=-3;
  box(parts,'power',mat.lead,px+1.9,py,.27,3.98,3.92,.41,.12);
  box(parts,'power',mat.epoxy,px,py,.97,3.55,6.55,1.55,.19);
  for(const dy of [-2.28,0,2.28])gullWing(parts,'power',px-1.72,py+dy,pi,.76,1.94,.71);
  mark(parts,'power','AMS1117',px+.6,py,1.76,.79,'#c7cace',pi/2);
  mark(parts,'power','3.3',px-.64,py,1.76,.78,'#c7cace',pi/2);
  ao.stamp(px,py,3.7,6.6,1.66);
  const x=5.65,y=-15.34;
  box(parts,'bridge',mat.black,x,y,.91,3.95,9.95,1.44,.24);
  box(parts,'bridge',mat.epoxy,x,y,1.57,3.81,9.79,.24,.112);
  for(let i=0;i<8;i++)for(const s of [-1,1])
    gullWing(parts,'bridge',x+s*1.93,y+(i-3.5)*1.27,s<0?pi:0,.44,1.41,.79);
  disk(parts,'bridge',mat.hole,x-1.24,y-4.12,1.7,.24,.025);
  mark(parts,'bridge','CH340C',x+.48,y,1.71,1.07,'#d3d7e0',pi/2);
  mark(parts,'bridge','WCH',x-.85,y,1.71,.72,'#a2adbf',pi/2);
  ao.stamp(x,y,3.95,10,1.6);
  const lx=-5.9,ly=-13.45;
  box(parts,'rgb',mat.white,lx,ly,.755,5,5,1.38,.21);
  disk(parts,'rgb',mat.lead,lx,ly,1.46,2.06,.06);
  disk(parts,'rgb',mat.silk,lx,ly,1.505,1.9,.036);
  for(const s of [-1,1]){
    for(const t of [-1,1])box(parts,'rgb',mat.tin,lx+s*2.48,ly+t*1.53,.34,.62,1.02,.55,.12);
    box(parts,'rgb',mat.gold,lx+s*.85,ly,1.547,.51,1.24,.063,.03);
  }
  box(parts,'rgb',mat.dark,lx,ly,1.55,.59,.72,.09,.037);
  ao.stamp(lx,ly,5,5,1.45);
  mark(base,'board','RGB',-.12,-8.22,.075,.92);
  mark(base,'board','IN-OUT',-9.01,-14,.071,.86,'#f9f8ed',pi/2);
  const smds=[[-5.2,1.97,2.66,1.32],[-4.1,3.83,1.32,.73],[-6.2,3.83,1.13,.71],
    [-4.9,-8.17,2.6,1.16],[4,-.91,1.42,.75],[-.4,-9.64,2.21,.89],
    [5.68,-21.72,1.92,.77],[8.19,-21.72,1.36,.68],[2.86,-21.72,1.54,.73],
    [2.65,-8.24,.91,2.26],[4.88,-8.24,.91,2.26],[7.13,-8.24,.91,2.26],
    [-.15,-13.6,1.22,2.71],[-.15,-18.4,1.22,2.71],[-.15,-16.04,1.32,.67],
    [-1.47,1.97,.72,1.4],[-.32,1.97,.72,1.4],[.78,1.97,.72,1.4],
    [.58,-2.03,1.2,.75],[.58,-3.42,1.2,.75],[.58,-4.81,1.2,.75]];
  for(const [i,[a,b,w,h]] of smds.entries()){
    passive(parts,base,ao,'smd',a,b,w,h,.56,i<9||i>14,'');
    frame(base,'board',mat.silk,a,b,.059,w+.42,h+.4,.082);
  }
  for(const a of [-7.66,-5.28,-2.9]){
    box(parts,'smd',mat.black,a,-18.91,.55,1.43,2.74,.97,.115);
    for(const s of [-1,1])box(parts,'smd',mat.tin,a,-18.91+s*1.53,.34,1,.71,.54,.09);
    mark(parts,'smd','4G',a,-18.91,1.05,.75,'#d4ae66',pi/2);
    ao.stamp(a,-18.91,1.51,3.03,1);
  }
  usb(parts,base,ao,'leftUSB',-5.97);usb(parts,base,ao,'rightUSB',5.35);
  return unit;
}
