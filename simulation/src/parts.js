import * as T from '../vendor/three.module.min.js';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';

// All dimensions are in the local board coordinate system (mm). +Z faces out.
// A studio strip reflected in the machined surfaces. Evaluate in part space
// so brushing follows the object, and in view space for changing highlights.
function finish(shader){
  shader.vertexShader='varying vec3 partPosition;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\npartPosition = position;');
  shader.fragmentShader='varying vec3 partPosition;\n'+shader.fragmentShader.replace(
    '#include <opaque_fragment>', `
    vec2 st = partPosition.xy;
    float grain = fract(52.982 * fract(dot(floor(st * 62.),vec2(0.06711056,0.00583715)))) - .5;
    float brush = fract(sin(dot(floor(st*vec2(2.,53.)),vec2(3.13,78.233)))*4375.14)-.5;
    float phase = st.x * .47 + st.y * .153 + normal.x * 9.3 + normal.y * 6.7;
    float softbox = pow(.5 + .5*cos(phase),4.);
    float shine = pow(.5+.5*cos(phase*2.7+1.),12.);
    float finish = smoothstep(.29,.78,metalness);
    outgoingLight *= 1. + grain*.084 + finish*(brush*.093 + .18*cos(phase*.7));
    outgoingLight += finish * diffuseColor.rgb * (.061 + .36*softbox + .13*shine);
    #include <opaque_fragment>`);
}
export function pbr(color,metalness=0,roughness=.5){
  const m=new T.MeshStandardMaterial({color,metalness,roughness});
  m.onBeforeCompile=finish;
  return m;
}
export const mat={
  black:pbr(0x080b12,.08,.62), epoxy:pbr(0x0e111a,.035,.64), ceramic:pbr(0x997440,.23,.46),
  tin:pbr(0xb6bdc8,.86,.29), lead:pbr(0x9ba4b4,.8,.36), gold:pbr(0xf0b958,.83,.33),
  silver:pbr(0xbcc0c7,.79,.34), dark:pbr(0x272d35,.7,.32), mask:pbr(0x030508,.04,.64),
  route:pbr(0x354250,.24,.44), via:pbr(0x495368,.4,.38), hole:pbr(0x030406,.1,.62),
  blue:pbr(0x004977,.12,.53), trace:pbr(0x1774a2,.22,.48), deep:pbr(0x062c54,.2,.45),
  silk:pbr(0xdde2e4,0,.64), white:pbr(0xd9dce0,.04,.38), yellow:pbr(0xd49b0b,0,.45),
  green:pbr(0x0c8054,.23,.42), antenna:pbr(0xa98c42,.68,.4)
};
const geometries=new Map();
function cached(key,make){
  if(!geometries.has(key))geometries.set(key,make());
  return geometries.get(key);
}
export function group(parent,x=0,y=0,z=0,angle=0){
  const g=new T.Group();
  g.position.set(x,y,z);g.rotation.z=angle;parent.add(g);
  return g;
}
export function add(parent,id,geo,material,x=0,y=0,z=0,angle=0){
  const m=new T.Mesh(geo,material);
  m.position.set(x,y,z);m.rotation.z=angle;m.userData.id=id;
  parent.add(m);return m;
}
export function box(parent,id,m,x,y,z,w,h,d,r=0,angle=0){
  const geometry=cached([w,h,d,r].join(':'),()=>r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d));
  return add(parent,id,geometry,m,x,y,z,angle);
}
export function disk(parent,id,m,x,y,z,r,h,rt=r){
  const geo=cached('disk'+[rt,r,h],()=>new T.CylinderGeometry(rt,r,h,32).rotateX(Math.PI/2));
  return add(parent,id,geo,m,x,y,z);
}
export function ring(parent,id,m,x,y,z,r,width){
  const geo=cached('ring'+[r,width],()=>new T.RingGeometry(r-width,r,40));
  return add(parent,id,geo,m,x,y,z);
}
export function frame(parent,id,m,x,y,z,w,h,line=.075){
  for(const s of [-1,1]){
    box(parent,id,m,x,y+s*(h-line)/2,z,w,line,.012);
    box(parent,id,m,x+s*(w-line)/2,y,z,line,h-2*line,.012);
  }
}
// Generate only glyphs. No source imagery or raster circuit art enters the renderer.
const type=new Map();
export function mark(parent,id,text,x,y,z,size,color='#eef3f6',angle=0,maxWidth=Infinity){
  const key=text+color;
  if(!type.has(key)){
    const c=document.createElement('canvas'),ctx=c.getContext('2d');
    const font='bold 92px Arial, sans-serif';
    ctx.font=font;c.width=Math.ceil(ctx.measureText(text).width)+12;c.height=112;
    ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;
    ctx.fillText(text,c.width/2,60);
    const map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
    type.set(key,{material,aspect:c.width/c.height});
  }
  const {material,aspect}=type.get(key);
  const h=size*1.52,w=Math.min(maxWidth,h*aspect);
  const m=add(parent,id,new T.PlaneGeometry(w,h),material,x,y,z,angle);
  m.renderOrder=3;m.raycast=()=>{};
}
// Bake footprint occlusion and directional penumbra in board space, fading on separation.
// A local contact approximation, independent of view direction and screen resolution.
export function contacts(parent,w,h,x,y,z,density){
  const c=document.createElement('canvas');
  c.width=Math.ceil(w*density);c.height=Math.ceil(h*density);
  const ctx=c.getContext('2d');
  const map=new T.CanvasTexture(c);map.anisotropy=4;
  const material=new T.MeshBasicMaterial({color:0x050819,map,transparent:true,depthWrite:false});
  const plane=add(parent,'',new T.PlaneGeometry(w,h),material,x,y,z);
  plane.raycast=()=>{};plane.renderOrder=1;
  function stamp(cx,cy,width,height,rise,angle=0){
    ctx.save();
    ctx.translate((cx-x+w/2)*density,(y-cy+h/2)*density);
    ctx.rotate(-angle);
    const a=width*density,b=height*density;
    for(const [blur,off,alpha] of [[.13,0,.78],[.42,.23,.52]]){
      ctx.shadowColor='rgba(0,0,0,'+alpha+')';
      ctx.shadowBlur=(.05+rise*blur)*density;
      ctx.shadowOffsetX=rise*off*density*.66;ctx.shadowOffsetY=rise*off*density;
      ctx.fillRect(-a*.48,-b*.48,a*.96,b*.96);
    }
    ctx.restore();
  }
  return {stamp,fade(t){material.opacity=Math.max(0,.88-t*5);plane.visible=material.opacity>0}};
}
// Raised, solder-mask-covered conductor strips. Artistic routing only, never a netlist.
export function routing(parent,isRadar){
  const outer=isRadar?mat.deep:mat.black,inner=isRadar?mat.trace:mat.route;
  function via(x,y,r=isRadar?.105:.16){
    disk(parent,'board',isRadar?mat.deep:mat.via,x,y,.026,r,.018);
    disk(parent,'board',mat.hole,x,y,.039,r*.5,.012);
  }
  function path(points,width=isRadar?.065:.11,end=false){
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i],angle=Math.atan2(d-b,c-a);
      const length=Math.hypot(d-b,c-a);
      if(!length)continue;
      for(const [m,z,thickness] of [[outer,.008,width*1.65],[inner,.018,width]]){
        box(parent,'board',m,(a+c)/2,(b+d)/2,z,length+thickness*.42,thickness,.012,0,angle);
      }
    }
    if(end)via(...points.at(-1));
  }
  return {via,path};
}
export function solder(parent,id,x,y,s=1){
  const profile=[[.76,0],[.75,.07],[.68,.14],[.54,.2],[.42,.33],[.36,.48],[.24,.55],[0,.56]];
  const geo=cached('fillet'+s,()=>new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r*s,h*s)),28).rotateX(Math.PI/2));
  add(parent,id,geo,mat.tin,x,y,.055);
  box(parent,id,mat.lead,x,y,.515*s+.06,.53*s,.53*s,.24*s,.05*s);
}
export function passive(parts,base,ao,id,x,y,w,h,d,capacitor,ref){
  const length=Math.max(w,h),width=Math.min(w,h),angle=h>w?Math.PI/2:0;
  const g=group(parts,x,y,.046,angle);g.userData.ref=ref;
  const end=length*.21,r=Math.min(width*.1,d*.16);
  box(g,id,capacitor?mat.ceramic:mat.epoxy,0,0,d*.5,length-end*1.48,width*.94,d,r);
  for(const side of [-1,1]){
    box(g,id,mat.tin,side*(length-end)/2,0,d*.48,end,width,d*.96,r);
    box(base,'board',mat.lead,x+side*length*.4*Math.cos(angle),y+side*length*.4*Math.sin(angle),.042,end*1.4,width*1.07,.045,.016,angle);
  }
  if(!capacitor&&length>=1)mark(g,id,ref,0,0,d+.01,width*.36,'#d9d7ce',0,length*.47);
  ao.stamp(x,y,w,h,d);
}
export function gullWing(g,id,x,y,angle,width,span,height){
  const foot=group(g,x,y,0,angle);
  // Formed lead, heel, foot and solder seam, local +X toward the land.
  const p=new T.Shape();
  p.moveTo(-.06,height);p.lineTo(span*.22,height);
  p.quadraticCurveTo(span*.4,height,span*.46,height*.65);
  p.lineTo(span*.58,.23*height);p.lineTo(span,.23*height);p.lineTo(span,.045);
  p.lineTo(span*.48,.045);p.lineTo(span*.3,height*.71);
  p.lineTo(-.06,height*.71);p.closePath();
  const geo=cached('lead'+[width,span,height],()=>new T.ExtrudeGeometry(p,{depth:width,bevelSize:.012,bevelThickness:.012,bevelSegments:2,curveSegments:5}).rotateX(Math.PI/2));
  add(foot,id,geo,mat.tin,0,width*.5,.07);
  box(foot,id,mat.lead,span*.79,0,.075,span*.65,width*1.31,.07,.026);
}
// Batch static solids by layer, selectable component and finish. Keep glyphs and
// each pickable R/C package separate. All transforms are local to the moving layer.
export function batch(layer){
  const sets=new Map();
  layer.updateWorldMatrix(true,true);
  const inverse=layer.matrixWorld.clone().invert();
  layer.traverse(m=>{
    if(!m.isMesh||m.material.map||m.material.transparent||['passive','smd'].includes(m.userData.id))return;
    const key=m.userData.id+':'+m.material.uuid;
    if(!sets.has(key))sets.set(key,[]);
    sets.get(key).push(m);
  });
  for(const list of sets.values()){
    if(list.length<2)continue;
    const pos=[],norm=[],index=[],v=new T.Vector3();
    for(const m of list){
      const tr=inverse.clone().multiply(m.matrixWorld);
      const geo=m.geometry,attrs=geo.attributes,start=pos.length/3;
      for(let i=0;i<attrs.position.count;i++){
        v.fromBufferAttribute(attrs.position,i).applyMatrix4(tr);pos.push(v.x,v.y,v.z);
        v.fromBufferAttribute(attrs.normal,i).transformDirection(tr);norm.push(v.x,v.y,v.z);
      }
      for(let k=0;k<(geo.index?.count??attrs.position.count);k++)index.push(start+(geo.index?geo.index.getX(k):k));
      m.removeFromParent();
    }
    const merged=new T.BufferGeometry();
    merged.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    merged.setAttribute('normal',new T.Float32BufferAttribute(norm,3));merged.setIndex(index);
    add(layer,list[0].userData.id,merged,list[0].material);
  }
}
