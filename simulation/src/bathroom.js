import * as T from '../vendor/three.module.min.js';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {direction,basis,fieldTest} from './experiment.js';
export const point=(x,y,z)=>new T.Vector3(x,z,-y);

// Small, local material maps keep the cutaway independent of external assets.
function texture(w,h,paint){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function stone(cols,rows,floor=false){
  // One surface per plane. Bake grout, stone variation and corner falloff.
  return texture(cols*128,rows*144,(ctx,w,h)=>{
    let seed=67;
    const noise=()=>((seed=seed*16807%2147483647)/2147483647-.5);
    ctx.fillStyle=floor?'#b9b4a9':'#e4ded0';ctx.fillRect(0,0,w,h);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=i*128,y=j*144;
      ctx.fillStyle='rgba(75,61,45,'+(.04+.065*noise())+')';ctx.fillRect(x,y,128,144);
      ctx.fillStyle='#443c3550';ctx.fillRect(x,y,1.7,144);ctx.fillRect(x,y,128,1.7);
      ctx.fillStyle='#ffffff95';ctx.fillRect(x+2,y+2,1,142);ctx.fillRect(x+2,y+2,126,1);
    }
    const data=ctx.getImageData(0,0,w,h);
    for(let i=0;i<data.data.length;i+=4){
      const d=10*noise();
      for(let k=0;k<3;k++)data.data[i+k]+=d;
    }
    ctx.putImageData(data,0,0);
    for(const [x,y] of [[w*.13,0],[0,floor?h*.14:-h*.22]]){
      const start=y<0?h:0;
      const grad=ctx.createLinearGradient(0,start,x,start+y);
      grad.addColorStop(0,'#29190861');grad.addColorStop(.2,'#211d131f');grad.addColorStop(1,'#211d1300');
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    }
  });
}
function oak(){
  return texture(512,128,(ctx,w,h)=>{
    ctx.fillStyle='#b78c62';ctx.fillRect(0,0,w,h);
    for(let i=0;i<h;i++){
      ctx.fillStyle=i%3?'#63300b25':'#fff6c53c';
      ctx.fillRect(0,i+Math.sin(i),w*.68+Math.cos(i)*143,1);
    }
  });
}
export function contactShadow(){
  const map=texture(96,96,ctx=>{
    const grad=ctx.createRadialGradient(48,48,2,48,48,48);
    grad.addColorStop(0,'#23180cc0');grad.addColorStop(.48,'#20170d69');grad.addColorStop(1,'#20170d00');
    ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
  });
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.78});
}
export function bathroom(root){
  const group=()=>{const g=new T.Group();root.add(g);return g};
  const solid=(color,roughness=.52,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map});
  const white=solid(0xd3cdc0,.24),base=solid(0x393933,.48,.5),metal=solid(0x989994,.22,.85);
  const glass=solid(0x8caca9,.16,.25);
  Object.assign(glass,{transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide});
  const light=new T.MeshBasicMaterial({color:0xfff5cb}),wood=solid(0xffffff,.56,0,oak());
  const orange=new T.MeshBasicMaterial({color:0xf75421});
  function add(g,geo,m,x,y,z){
    const o=new T.Mesh(geo,m);o.position.copy(point(x,y,z));g.add(o);return o;
  }
  const box=(g,m,x,y,z,w,d,h,r=0)=>add(g,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z);
  const tube=(g,m,x,y,z,r,h)=>add(g,new T.CylinderGeometry(r,r,h,24),m,x,y,z);
  const profile=(g,m,x,y,z,points)=>add(g,new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),48),m,x,y,z);
  const wall=(g,m,x,y,z,w,h)=>add(g,new T.PlaneGeometry(w,h),m,x,y,z);
  const shadow=contactShadow();
  function shade(g,x,y,w,d,z=.023){
    const surface=wall(g,shadow,x,y,z,w,d);
    surface.rotation.x=-Math.PI/2; surface.renderOrder=2;
    return surface;
  }
  // The inner faces stay exactly at the 4 m × 3.6 m measurement boundary.
  const plinthShadow=texture(192,192,(ctx,w,h)=>{
    ctx.filter='blur(8px)';ctx.fillStyle='#2d221999';ctx.fillRect(17,17,w-34,h-34);
  });
  wall(root,new T.MeshBasicMaterial({map:plinthShadow,transparent:true,depthWrite:false}),-.04,.05,-.202,5.11,4.65).rotation.x=-Math.PI/2;
  const plaster=solid(0xbab6aa),trim=solid(0x776e61,.42,.35);
  box(root,base,0,0,-.16,4.2,3.8,.075,.018);
  box(root,plaster,0,0,-.07,4.22,3.82,.136,.012);
  wall(root,solid(0xffffff,.54,0,stone(8,6,true)),0,0,0,4,3.6).rotation.x=-Math.PI/2;
  box(root,plaster,-.055,1.856,1.2,4.11,.11,2.4);
  box(root,plaster,-2.056,0,1.2,.11,3.6,2.4);
  wall(root,solid(0xffffff,.58,0,stone(8,4)),0,1.8,1.2,4,2.4);
  wall(root,solid(0xede6dc,.64,0,stone(6,4)),-2,0,1.2,3.6,2.4).rotation.y=Math.PI/2;
  box(root,trim,-1.99,0,.045,.024,3.6,.09);
  box(root,trim,0,1.79,.045,4,.024,.09);

  const toilet=group(),sink=group(),screen=group();
  box(toilet,white,-.29,0,.46,.23,.49,.9,.055);
  box(toilet,white,-.29,0,.913,.25,.52,.044,.02);
  tube(toilet,metal,-.29,0,.937,.044,.009);
  box(toilet,white,-.08,0,.348,.31,.366,.133,.041);
  profile(toilet,white,.175,0,0,[[0,0],[.175,0],[.176,.02],[.137,.17],[.152,.22],[.2,.28],[.222,.34],[.223,.403],[.207,.425],[.16,.425],[.135,.36],[.095,.28],[0,.28]]).scale.x=1.42;
  tube(toilet,solid(0x95a8a4),.175,0,.322,.122,.006).scale.x=1.4;
  const rim=add(toilet,new T.TorusGeometry(.188,.032,12,48),white,.175,0,.45);
  rim.rotation.x=Math.PI/2;rim.scale.set(1.48,1,.67);
  box(toilet,white,-.143,0,.658,.05,.443,.508,.024).rotation.z=.07;
  shade(toilet,.09,0,1.33,.87);
  shade(toilet,.175,0,.79,.53);
  // Wall-mounted safety rail, separate from the simulated target track.
  tube(root,metal,-1.897,.56,1.14,.021,1.13).rotation.x=Math.PI/2;
  for(const y of [.03,1.09]){
    tube(root,metal,-1.95,y,1.14,.022,.115).rotation.z=Math.PI/2;
    tube(root,metal,-1.99,y,1.14,.058,.02).rotation.z=Math.PI/2;
  }

  box(sink,base,0,0,.54,1.12,.565,.59,.014);
  for(const z of [.392,.678]){
    box(sink,wood,0,-.291,z,1.14,.045,.269,.01);
    box(sink,base,0,-.32,z+.09,.4,.025,.012);
  }
  for(const x of [-.568,.568])box(sink,wood,x,0,.54,.02,.55,.59);
  box(sink,white,0,0,.848,1.23,.65,.055,.015);
  profile(sink,white,0,-.035,.876,[[.12,0],[.16,.02],[.187,.1],[.188,.127],[.18,.132],[.171,.125],[.153,.062],[.12,.036],[.02,.025],[0,.025]]).scale.x=1.85;
  tube(sink,metal,0,-.035,.902,.031,.006);
  tube(sink,metal,0,.22,1.018,.024,.28);
  box(sink,metal,0,.146,1.15,.044,.178,.034,.013);
  box(sink,metal,0,.21,1.197,.03,.07,.023,.008);
  const mirrorMap=texture(256,256,(ctx,w,h)=>{
    const grad=ctx.createLinearGradient(0,0,w,h*.45);
    for(const [stop,color] of [[0,'#86918f'],[.35,'#c2c8c5'],[.36,'#d2d6d2'],[.62,'#c3c9c7'],[.63,'#b0b7b5'],[1,'#899697']])grad.addColorStop(stop,color);
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  });
  tube(sink,metal,0,.311,1.683,.498,.044).rotation.x=Math.PI/2;
  tube(sink,light,0,.285,1.683,.479,.016).rotation.x=Math.PI/2;

  add(sink,new T.CircleGeometry(.452,64),new T.MeshBasicMaterial({map:mirrorMap}),0,.255,1.683);
  shade(sink,0,-.04,1.85,1.04);
  const amber=solid(0x774323,.22);
  function bottle(g,x,y,z,m){
    tube(g,m,x,y,z+.088,.045,.176);
    tube(g,metal,x,y,z+.195,.021,.04);
    box(g,base,x,y-.016,z+.22,.018,.073,.016);
  }
  bottle(sink,.46,.06,.877,amber);bottle(sink,.46,-.056,.877,white);

  // Glass panel, rail and shower hardware.
  wall(screen,glass,0,0,.975,1.1,1.95).rotation.y=Math.PI/2;
  for(const y of [-.55,.55])box(screen,base,0,y,.975,.022,.023,1.95);
  for(const z of [.02,1.95])box(screen,base,0,0,z,.024,1.12,.024);
  tube(screen,metal,.054,-.4,1,.015,.38);
  for(const z of [.82,1.18])tube(screen,metal,.028,-.4,z,.016,.055).rotation.z=Math.PI/2;
  shade(screen,0,0,.19,1.51);
  tube(root,metal,1.31,1.715,1.554,.019,1.19);
  tube(root,metal,1.31,1.521,2.13,.019,.426).rotation.x=Math.PI/2;
  tube(root,metal,1.31,1.314,2.11,.167,.035);
  tube(root,base,1.31,1.314,2.089,.159,.009);
  box(root,metal,1.31,1.711,1,.38,.154,.07,.031);
  const hose=new T.CatmullRomCurve3([[1.2,1.68,.98],[1.2,1.63,.51],[1.02,1.62,.48],[1.01,1.63,1.39]].map(p=>point(...p)));
  add(root,new T.TubeGeometry(hose,22,.009,8),metal,0,0,0);
  tube(root,metal,1.01,1.625,1.48,.02,.3);
  tube(root,base,1.01,1.60,1.66,.066,.031).rotation.x=1.12;
  box(root,base,1.31,1.25,.005,.18,.18,.009);
  for(let i=-3;i<=3;i++)box(root,metal,1.31+i*.024,1.25,.011,.013,.161,.005);
  // Soft occlusion behind fixed wall fittings.
  wall(root,shadow,1.28,1.794,.96,.85,.28);
  wall(root,shadow,-1.67,1.794,.48,.62,.95);
  for(const [y,z,w,h] of [[-1.12,1.17,1.05,1.15],[.56,1.1,1.55,.16]])wall(root,shadow,-1.994,y,z,w,h).rotation.y=Math.PI/2;
  // Two folded towels and a potted plant.
  tube(root,metal,-1.905,-1.12,1.52,.02,.84).rotation.x=Math.PI/2;
  for(const y of [-1.51,-.73])tube(root,metal,-1.95,y,1.52,.024,.1).rotation.z=Math.PI/2;
  for(const [y,m] of [[-1.31,solid(0x939980)],[-.94,white]]){
    box(root,m,-1.895,y,1.208,.085,.327,.697,.042);
    for(const z of [.901,.919])box(root,trim,-1.852,y,z,.003,.31,.008);
  }
  const pot=[-1.665,1.45];
  profile(root,white,...pot,0,[[.14,0],[.181,.398],[.18,.414],[.164,.413],[.158,.36]]);
  tube(root,base,...pot,.384,.163,.006);
  shade(root,...pot,.76,.76);
  const leafColors=[solid(0x425530),solid(0x75884a),solid(0x35492c)];
  for(const m of leafColors)m.side=T.DoubleSide;
  for(let i=0;i<15;i++){
    const a=i*2.4,points=[],indices=[];
    const height=.4+i%5*.09,reach=.33-(i%5)*.047;
    for(let j=0;j<=10;j++){
      const u=j/10,width=.067*Math.sin(Math.PI*u)**.72;
      const z=height*Math.sin(1.87*u),r=reach*(.1+.91*u**1.55);
      points.push(new T.Vector3(-width,z,r),new T.Vector3(0,z+.014,r),new T.Vector3(width,z,r));
      if(j===0)continue;
      for(const k of [3*j-3,3*j-2])indices.push(k,k+1,k+3,k+1,k+4,k+3);
    }
    const geo=new T.BufferGeometry().setFromPoints(points);
    geo.setIndex(indices);geo.computeVertexNormals();
    const leaf=add(root,geo,leafColors[i%3],...pot,.378);
    leaf.rotation.y=a;
  }
  // Sensor enclosure is illustrative; the origin and direction drive the field.
  const radar=group(),field=group();
  box(radar,white,0,0,0,.27,.15,.21,.042);
  box(radar,orange,0,-.053,0,.272,.027,.211,.012);
  box(radar,base,0,-.077,0,.227,.024,.164,.012);
  box(radar,orange,0,.076,0,.126,.006,.021);
  const cells=new T.InstancedMesh(new T.PlaneGeometry(.095,.095).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.41,depthWrite:false,side:T.DoubleSide}),1440);
  field.add(cells);
  const rays=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x4a973b,transparent:true,opacity:.57,depthWrite:false}));
  field.add(rays);
  const beam=add(field,new T.BufferGeometry(),new T.MeshBasicMaterial({color:0x92da61,transparent:true,opacity:.087,depthWrite:false,side:T.DoubleSide}),0,0,0);
  // Outline the four sides of the angular field. Clip to the room and range,
  // independently of the selected height slice and its occlusion estimate.
  const boundary=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x557943,transparent:true,opacity:.48,depthWrite:false}));
  field.add(boundary);
  function outline(c,origin){
    const [axis,right,up]=basis(c),o=[c.rx,c.ry,c.rz],lines=[];
    const h=Math.tan(c.angle*Math.PI/360),v=Math.tan(c.vertical*Math.PI/360);
    function end(x,y){
      const d=axis.map((a,k)=>a+right[k]*x*h+up[k]*y*v);
      let k=c.range/Math.hypot(...d);
      d.forEach((n,i)=>{
        if(Math.abs(n)>1e-8)k=Math.min(k,((n>0?[2,1.8,2.55]:[-2,-1.8,0])[i]-o[i])/n);
      });
      return point(...o.map((a,i)=>a+d[i]*k));
    }
    for(const sign of [-1,1]){
      lines.push(origin,end(sign,-1),origin,end(sign,1));
      for(let j=-16;j<16;j++){
        lines.push(end(sign,j/16),end(sign,(j+1)/16),end(j/16,sign),end((j+1)/16,sign));
      }
    }
    lines.push(origin,end(0,0));
    boundary.geometry.dispose();boundary.geometry=new T.BufferGeometry().setFromPoints(lines);
  }
  function layout(c){
    toilet.position.copy(point(c.toiletX,c.toiletY,0));
    sink.position.copy(point(c.sinkX,c.sinkY,0));
    screen.position.copy(point(c.screenX,c.screenY,0));
    const origin=point(c.rx,c.ry,c.rz),axis=point(...direction(c));
    radar.position.copy(origin);radar.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis);
    field.visible=c.coverage;
    outline(c,origin);
    const inside=fieldTest(c),lines=[],surface=[];
    let count=0;
    for(let i=0;i<40;i++)for(let j=0;j<36;j++){
      const x=i/10-1.95,y=j/10-1.75,ok=inside(x,y,c.plane);
      cells.setMatrixAt(i*36+j,new T.Matrix4().makeTranslation(x,c.plane+.012,-y));
      cells.setColorAt(i*36+j,new T.Color(ok?0x6fb645:0xe7a670));
      if(ok){
        count++;
        // Mesh boundary of the same discretized visibility test as the grid.
        for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
          const nx=x+dx*.1,ny=y+dy*.1;
          if(Math.abs(nx)<2&&Math.abs(ny)<1.8&&inside(nx,ny,c.plane))continue;
          const edge=k=>point(x+.05*(dx+k*dy),y+.05*(dy-k*dx),c.plane+.015);
          surface.push(origin,edge(-1),edge(1));
          if((i+j)%6===0)lines.push(origin,edge(0));
        }
      }
    }
    cells.instanceMatrix.needsUpdate=cells.instanceColor.needsUpdate=true;
    cells.computeBoundingSphere();
    beam.geometry.dispose();beam.geometry=new T.BufferGeometry().setFromPoints(surface);
    rays.geometry.dispose();rays.geometry=new T.BufferGeometry().setFromPoints(lines);
    return (count/14.4).toFixed(1);
  }
  return layout;
}
