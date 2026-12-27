import * as T from '../vendor/three.module.min.js';
import {mat,pbr,add,box,disk,group,ring,mark,frame,passive,contacts,solder,routing,gullWing} from './parts.js';

const pi=Math.PI;
function placements(meshes){
  const parts=new Map();
  for(const [ref,geo] of meshes){
    geo.computeBoundingBox();
    if(!parts.has(ref))parts.set(ref,new T.Box3());
    parts.get(ref).union(geo.boundingBox);
  }
  return Array.from(parts,([ref,bounds])=>{
    const {x,y}=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
    return {ref,x:x-17.5,y:y-3.5,w:size.x,h:size.y,d:size.z,back:bounds.max.z<-.3};
  });
}
function traces(g,back){
  const {path,via}=routing(g,true);
  // Parallel fan-outs and stitching vias are illustrative. No electrical connectivity.
  if(back){
    for(let i=0;i<5;i++){
      const y=1.44-i*.25;
      path([[-13.6,y-2.8],[-10.2,y-2.8],[-9.28,y-1.88],[-7.8,y-1.88],[-6.92,y-1],[-3.48,y-1],[-2.74,y-.26],[-1.3,y-.26],[-.8,y+.24]],.079,true);
      path([[1.02,-1+i*.22],[2+i*.12,-1+i*.22],[2.97+i*.12,-1.97+i*.22],[6.4+i*.11,-1.97+i*.22],[7.8+i*.11,-.57+i*.22],[8.2,-.57+i*.22]],.066,true);
      path([[16.22,-2.55+i*1.27],[15.3,-2.55+i*1.27],[14.55,-1.8+i*1.1],[13.22,-1.8+i*1.1],[12.57,-1.15+i*.99]],.083,true);
    }
    for(let i=0;i<4;i++){
      path([[9.06+i*.31,1.1],[9.06+i*.31,2.1],[9.83+i*.31,2.87],[12.55+i*.36,2.87]],.088,true);
      path([[-.34+i*.28,-2.6],[-.34+i*.28,-.88],[.34+i*.28,-.2],[.34+i*.28,1.14]],.068);
      path([[-16.1,2.54-i*1.27],[-15.98,2.54-i*1.27],[-15.41,1.98-i*1.27],[-13.8,1.98-i*1.27]],.101);
    }
    for(let i=0;i<3;i++){
      path([[-11.8,1.88+i*.26],[-9.9,1.88+i*.26],[-9.13,1.11+i*.26],[-7.83,1.11+i*.26]],.062,true);
      path([[1.13,1.41+i*.33],[2.18,1.41+i*.33],[3.02,2.25+i*.33],[5.83,2.25+i*.33],[6.73,1.35+i*.33]],.065,true);
      path([[-6.45,-1.19-i*.25],[-4.56,-1.19-i*.25],[-3.47,-2.28-i*.25],[-1.83,-2.28-i*.25]],.072,true);
      path([[8.26,-.86-i*.23],[9.02,-.86-i*.23],[9.78,-1.62-i*.23],[11.3,-1.62-i*.23]],.069,true);
    }
    for(let i=0;i<8;i++)via(-8+i*.555,1.77,.097);
    box(g,'board',mat.gold,-5.82,.02,.038,3.08,2.84,.046,.022);
    frame(g,'board',mat.silk,-5.82,.02,.067,3.31,3.07,.062);
    const zones=[[-13.75,-1.11,2.43,3.25],[-11.76,1.55,2.1,2.61],[-10.84,-.79,3.35,1.41],
      [-10.63,-2.51,3.04,1.37],[-5.59,-2.55,4.32,1.16],[-2.31,2.47,1.95,1.32],
      [1.15,.31,2.77,4.35],[4.02,-1.52,1.88,1.12],[5.42,.43,1.55,2.77],
      [11.65,-1.63,2.35,2.84],[11.99,1.19,1.77,2.21],[14,.48,1.78,5.55]];
    for(const a of zones)frame(g,'board',mat.silk,a[0],a[1],.05,a[2],a[3],.058);
    mark(g,'board','HLJL',4.16,-2.78,.068,.58,'#effaff',pi,2.52);
    return;
  }
  for(let i=0;i<4;i++){
    const end=2.5+i*1.5;
    path([[.2,1.06-i*.28],[.9+i*.24,1.06-i*.28],[1.52+i*.24,1.68-i*.28],[end-.44,1.68-i*.28],[end,1.24-i*.28],[end,1.5]],.087);
    path([[.25,-.4-i*.27],[1.02,-.4-i*.27],[1.67,-1.05-i*.27],[end-.35,-1.05-i*.27],[end,-.7-i*.27],[end,-.5]],.087);
    via(-12.9,-1.46+i*.33,.103);
    path([[-12.9,-1.46+i*.33],[-11.24,-1.46+i*.33],[-10.63,-.85+i*.33],[-9.11,-.85+i*.33]],.082);
    path([[12,1-i*.68],[13.24,1-i*.68],[14.11,1.87-i*.68],[16.32,1.87-i*.68]],.085);
  }
  path([[-12.41,2.52],[-11,2.52],[-10.37,1.89],[-10.37,1.48]],.106,true);
  path([[3.7,2.8],[7.29,2.8],[7.68,3.19],[9.69,3.19]],.12,true);
  path([[12,-2],[10.5,-2],[9.68,-2.82],[8.64,-2.82]],.1,true);
  for(const [x,y] of [[-15.3,2.25],[-13.74,.27],[-15.34,-1.72],[-10.13,-1.8],[-10.13,-1.23],[1.23,2.6],[7.86,1.1],[7.86,.51],[10.04,-1.12],[13.14,-1.7],[14.15,-2.4],[9.4,2.62]])via(x,y,.144);
  mark(g,'board','HLK-LD6004',-12.84,-3.02,.066,.69,'#effaff',0,5.36);
  disk(g,'board',mat.silk,-9.94,-2.79,.066,.115,.019);
  mark(g,'board','V1.0',14.03,-3.02,.068,.65,'#effaff');
}
function aip(parts,ao){
  const g=group(parts,-4.5,0,0);
  const dielectric=pbr(0x183d34,.16,.43),mask=pbr(0x086343,.18,.42);
  box(g,'aip',mat.black,0,0,.166,9.72,5.16,.315,.13);
  box(g,'aip',mask,0,0,.461,10,5.3,.374,.09);
  box(g,'aip',dielectric,0,0,.642,9.81,5.1,.05,.022);
  frame(g,'aip',mask,0,0,.678,9.75,5.05,.087);
  // The four patch outlines are visible through green solder mask on V1.0.
  for(const [x,y] of [[-3.35,-1.45],[-1.08,-1.45],[3.37,-1.45],[3.37,.89]]){
    frame(g,'aip',mask,x,y,.685,1.98,1.63,.27);
    for(const s of [-1,1])box(g,'aip',mask,x,y+s*.49,.685,.35,.22,.014);
  }
  box(g,'aip',mask,-2.99,2.28,.68,3.8,.39,.018);
  box(g,'aip',mask,-.14,.74,.68,3.93,.19,.018,0,-pi/4);
  for(let i=0;i<4;i++)box(g,'aip',mask,1.12,-2+i*.33,.695,1.2,.23,.018);
  ao.stamp(-4.5,0,10,5.3,.83);
}
function connector(base,rear,pins,ao){
  // The STEP board already has 0.6 mm bores. Preserve a clear opening
  // through both faces rather than covering the cutout with a dark disc.
  const square=new T.Shape();
  square.moveTo(-.55,-.55);square.lineTo(.55,-.55);square.lineTo(.55,.55);square.lineTo(-.55,.55);square.closePath();
  const bore=new T.Path();
  bore.absarc(0,0,.292,0,2*pi,true);
  square.holes.push(bore);
  const firstPad=new T.ShapeGeometry(square,20);
  const barrel=new T.CylinderGeometry(.292,.292,.84,40,1,true).rotateX(pi/2);
  const plating=pbr(0xd9a85e,.84,.33);
  plating.side=T.BackSide;
  for(let i=0;i<5;i++){
    const y=-2.56+i*1.27,x=16.247;
    disk(base,'header',mat.gold,x,y,.042,.497,.079);
    disk(rear,'header',mat.gold,x,-y,.042,.49,.07);
    solder(base,'header',x,y,.584);
    box(pins,'header',mat.black,x,-y,.88,2.4,1.27,1.7,.18);
    box(pins,'header',mat.tin,x,-y,2.09,.45,.45,4.18,.042);
    box(pins,'header',mat.lead,x,-y,4.33,.35,.35,.3,.069);
    ao.stamp(x,-y,2.31,1.22,1.2);
    const holeY=-2.54+i*1.27;
    add(base,'board',barrel,plating,-16.5,holeY,-.383);
    for(const [side,sy] of [[base,holeY],[rear,-holeY]]){
      if(i===4)add(side,'board',firstPad,mat.gold,-16.5,sy,.037);
      else ring(side,'board',mat.gold,-16.5,sy,.037,.53,.238);
      ring(side,'board',mat.antenna,-16.5,sy,.04,.339,.047);
    }
  }
}
function chip(parts,ao,ref,x,y,w,h,depth){
  const qfn=ref==='U4',angle=qfn?pi/4:0,id=ref.toLowerCase();
  const a=qfn?3:w,b=qfn?3:h,z=qfn?.59:depth;
  const g=group(parts,x,y,0,angle);
  const sides=qfn?4:2,n=qfn?6:ref==='U2'?3:4;
  for(let i=0;i<sides;i++){
    const side=group(g,0,0,0,(i*(4/sides)+(ref==='U2'?0:1))*pi/2);
    for(let k=0;k<n;k++){
      const offset=(k-(n-1)/2)*a/n*.88;
      if(qfn){
        box(side,id,mat.tin,b*.5+.081,offset,.13,.395,.211,.212,.047);
        box(side,id,mat.gold,b*.5+.19,offset,.059,.3,.232,.065,.026);
      }else gullWing(side,id,b*.5-.048,offset,0,.255,.42,.42);
    }
  }
  box(g,id,mat.black,0,0,.096+z*.48,a,b,z*.96,.109);
  box(g,id,mat.epoxy,0,0,.061+z,a-.12,b-.12,.097,.045);
  const top=.122+z;
  disk(g,id,mat.hole,-a*.35,b*.34,top,.106,.018);
  disk(g,id,mat.dark,-a*.35,b*.34,top+.013,.069,.012);
  if(ref==='U3')mark(g,id,'ZB25VQ80',0,0,top,.36,'#a8abb0',pi/2,2.38);
  ao.stamp(x,y,a,b,z,angle);
}
function other(parts,ao,ref,x,y,w,h,d){
  const id=ref.toLowerCase(),clock=ref.startsWith('Y');
  const g=group(parts,x,y);
  box(g,id,mat.black,0,0,d*.23,w,h,d*.39,.095);
  for(const s of [-1,1])box(g,id,mat.tin,0,s*(h*.5-.13),.19,w*.914,.414,.3,.093);
  box(g,id,clock?mat.gold:mat.dark,0,0,d*.63,w*.97,h*.963,d*.55,.118);
  box(g,id,clock?mat.silver:mat.epoxy,0,0,d*.91,w*.894,h*.86,.16,.074);
  if(clock)frame(g,id,mat.lead,0,0,d*.91+.083,w*.76,h*.75,.033);
  if(!clock)box(g,id,mat.lead,0,0,d*.91+.096,w*.8,h*.53,.062,.026);
  ao.stamp(x,y,w,h,d);
}
export function radar(unit,meshes){
  const base=unit.layer('board',0);
  const front=unit.layer('parts',5,[[-9,2.35],[0,2.35],[-9,-2.35],[0,-2.35],[3.8,-2.35]]);
  const back=unit.layer('rear',-5,[[-13.7,1.1],[1.24,-.4],[8.687,-1.066]]);
  const pinLayer=unit.layer('pins',-9,[[16.25,-2.54],[16.25,2.54]]);
  const face=group(base,0,0,.385),rear=group(base,0,0,-.381);
  const a=group(front,0,0,.385),b=group(back,0,0,-.381),pins=group(pinLayer,0,0,-.381);
  for(const g of [rear,b,pins])g.rotation.x=pi;
  const ao=contacts(face,35,7,0,0,.037,68),shadow=contacts(rear,35,7,0,0,.035,68);
  unit.occlusion.push(ao,shadow);
  add(base,'board',meshes.find(([id])=>id==='Board')[1],mat.blue,-17.5,-3.5,.385);
  for(const s of [-1,1]){
    box(base,'board',mat.laminate,0,s*3.5,0,34.98,.012,.64);
    box(base,'board',mat.laminate,s*17.5,0,0,.012,7,.64);
  }
  traces(face,false);traces(rear,true);
  aip(a,ao);connector(face,rear,pins,shadow);
  for(const {ref,x,y,w,h,d,back:isBack} of placements(meshes)){
    if(['Board','P2','U1'].includes(ref))continue;
    if(/^U\d+$/.test(ref))chip(b,shadow,ref,x,-y,w,h,d);
    else if(/^[YL]\d+$/.test(ref))other(b,shadow,ref,x,-y,w,h,d);
    else if(/^[RC]\d+$/.test(ref)){
      passive(isBack?b:a,isBack?rear:face,isBack?shadow:ao,'passive',x,isBack?-y:y,w,h,d,ref[0]==='C',ref,'');
      if(!isBack)frame(face,'board',mat.silk,x,y,.064,w+.28,h+.29,.07);
    }else if(['LED1','D1','ANT1'].includes(ref)){
      const id={D1:'d1',LED1:'led',ANT1:'ant'}[ref];
      frame(face,'board',mat.silk,x,y,.055,w+.39,h+.3,.087);
      box(a,id,mat.tin,x,y,.205,w,h,.32,.087);
      box(a,id,ref==='ANT1'?mat.black:mat.white,x,y,.34,w*.74,h,d*.8,.078);
      if(ref==='ANT1'){
        box(a,id,mat.white,x+w*.18,y,.35+d*.4,w*.35,h,.053,.02);
      }else{
        box(a,id,mat.silk,x,y,.396+d*.4,w*.47,h*.68,.084,.032);
        if(ref==='D1'){
          box(a,id,mat.black,x,y,.45+d*.4,.33,.34,.052);
          box(a,id,mat.green,x-.54,y+.27,.4+d*.4,.15,.3,.045);
        }
      }
      ao.stamp(x,y,w,h,.74);
    }else{
      disk(face,'pads',mat.deep,x,y,.026,.571,.042);
      disk(face,'pads',mat.gold,x,y,.074,.502,.076,.47);
      ring(face,'pads',mat.antenna,x,y,.117,.459,.026);
    }
  }
  return unit;
}
