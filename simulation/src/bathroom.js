import * as T from '../vendor/three.module.min.js';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {direction,basis,fieldTest} from './experiment.js';
import {texture,tile,oak,contactShadow} from './finishes.js';
export const point=(x,y,z)=>new T.Vector3(x,z,-y);
export function bathroom(root){
  const group=()=>{const g=new T.Group();root.add(g);return g};
  const solid=(color,roughness=.52,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map});
  const white=new T.MeshPhysicalMaterial({color:0xd9dad8,roughness:.23,clearcoat:.38,clearcoatRoughness:.145});
  const base=solid(0x303330,.39,.44),metal=solid(0xe9e9e5,.17,.94),steel=solid(0x959994,.31,.83);
  const glass=new T.MeshPhysicalMaterial({color:0xb9ddda,roughness:.085,clearcoat:.9,ior:1.52,
    transparent:true,opacity:.17,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const light=new T.MeshBasicMaterial({color:0xfff2c9}),wood=oak();
  const orange=new T.MeshBasicMaterial({color:0xf75421});
  function add(g,geo,m,x,y,z){
    const o=new T.Mesh(geo,m);o.position.copy(point(x,y,z));g.add(o);return o;
  }
  const box=(g,m,x,y,z,w,d,h,r=0)=>add(g,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z);
  const tube=(g,m,x,y,z,r,h)=>add(g,new T.CylinderGeometry(r,r,h,r>.18?64:24),m,x,y,z);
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
  const plaster=solid(0xc3bdb1),trim=solid(0x857b6c,.42,.35);
  box(root,base,0,0,-.16,4.2,3.8,.075,.018);
  box(root,plaster,0,0,-.07,4.22,3.82,.136,.012);
  wall(root,tile(8,7,'floor'),0,0,0,4,3.6).rotation.x=-Math.PI/2;
  box(root,plaster,-.055,1.856,1.2,4.11,.11,2.4);
  box(root,plaster,-2.056,0,1.2,.11,3.6,2.4);
  wall(root,tile(4,5,'back'),-.725,1.8,1.2,2.55,2.4);
  wall(root,tile(12,6,'glaze'),1.275,1.8,1.2,1.45,2.4);
  wall(root,tile(6,5,'left'),-2,0,1.2,3.6,2.4).rotation.y=Math.PI/2;
  box(root,trim,-1.99,0,.026,.018,3.6,.052);
  box(root,trim,0,1.79,.026,4,.018,.052);
  box(root,steel,.55,1.793,1.2,.012,.014,2.4);
  box(root,plaster,-2.058,0,2.408,.14,3.83,.024,.006);
  box(root,plaster,0,1.857,2.408,4.02,.133,.024,.006);
  // A high privacy window with recessed frosted panes and an aluminium sill.
  const frost=solid(0xbad0d6,.56);
  frost.emissive.setHex(0xd7ecfa);frost.emissiveIntensity=.54;
  box(root,steel,-1.982,-.93,1.97,.055,1.39,.533,.012);
  box(root,base,-1.948,-.93,1.97,.018,1.335,.487,.005);
  for(const y of [-1.26,-.60])box(root,frost,-1.937,y,1.97,.01,.632,.44,.005);
  box(root,white,-1.946,-.93,1.688,.18,1.47,.037,.008);
  for(const y of [-1.55,-.31])box(root,steel,-1.922,y,1.96,.03,.017,.112,.005);

  const toilet=group(),sink=group(),screen=group();
  box(toilet,white,-.254,0,.24,.268,.316,.476,.073);
  box(toilet,white,-.293,0,.626,.217,.467,.446,.058);
  box(toilet,steel,-.293,0,.845,.212,.451,.009,.004);
  box(toilet,white,-.293,0,.862,.236,.493,.036,.017);
  tube(toilet,metal,-.29,0,.881,.052,.009);
  tube(toilet,steel,-.29,0,.887,.04,.006);
  box(toilet,base,-.29,0,.891,.075,.003,.002);
  box(toilet,white,-.08,0,.345,.31,.366,.143,.049);
  profile(toilet,white,.175,0,0,[[0,0],[.159,0],[.17,.008],[.173,.018],[.17,.032],[.14,.127],[.134,.159],[.143,.204],[.195,.266],[.213,.299],[.22,.332],[.223,.403],[.217,.419],[.205,.425],[.16,.425],[.135,.36],[.095,.28],[0,.28]]).scale.x=1.42;
  tube(toilet,solid(0x95a8a4),.175,0,.322,.122,.006).scale.x=1.4;
  profile(toilet,white,.175,0,.431,[[.15,0],[.201,0],[.213,.006],[.214,.016],[.208,.027],[.199,.031],[.151,.031],[.143,.025],[.142,.007],[.15,0]]).scale.x=1.405;
  for(const y of [-.11,.11])tube(toilet,metal,-.105,y,.455,.024,.069).rotation.x=Math.PI/2;
  const lid=tube(toilet,white,-.119,0,.691,.215,.031);
  lid.rotation.z=1.46;lid.scale.x=1.15;
  for(const y of [-.12,.12])tube(toilet,plaster,-.112,y,.802,.013,.018).rotation.z=1.46;
  shade(toilet,.09,0,1.33,.87);
  shade(toilet,.175,0,.79,.53);
  // Wall-mounted safety rail, separate from the simulated target track.
  tube(root,metal,-1.897,.49,1.087,.022,1.05).rotation.x=Math.PI/2;
  tube(root,steel,-1.897,.49,1.087,.024,.66).rotation.x=Math.PI/2;
  for(const y of [-.016,.996]){
    tube(root,metal,-1.95,y,1.087,.022,.115).rotation.z=Math.PI/2;
    tube(root,metal,-1.99,y,1.087,.055,.02).rotation.z=Math.PI/2;
  }

  box(sink,base,0,0,.54,1.12,.565,.59,.014);
  for(const z of [.392,.678]){
    box(sink,wood,0,-.291,z,1.14,.045,.269,.01);
    for(const x of [-.176,.176])box(sink,base,x,-.33,z+.059,.017,.045,.015);
    box(sink,base,0,-.353,z+.059,.41,.021,.016,.006);
  }
  for(const x of [-.568,.568])box(sink,wood,x,0,.54,.02,.55,.59);
  box(sink,white,0,0,.848,1.23,.65,.055,.015);
  shade(sink,0,-.035,.86,.45,.877);
  profile(sink,white,0,-.035,.876,[[.1,0],[.133,.006],[.158,.022],[.176,.06],[.187,.1],[.188,.127],[.186,.134],[.179,.137],[.171,.131],[.164,.096],[.153,.062],[.135,.044],[.11,.036],[.02,.025],[0,.025]]).scale.x=1.85;
  tube(sink,metal,0,-.035,.902,.031,.006);
  tube(sink,steel,0,.22,.886,.043,.023);
  tube(sink,metal,0,.22,1.019,.027,.26);
  tube(sink,base,0,.22,1.148,.025,.009);
  box(sink,metal,0,.124,1.124,.047,.214,.026,.012);
  tube(sink,steel,0,.041,1.103,.017,.019);
  box(sink,metal,0,.19,1.163,.038,.11,.02,.009);
  // The face receives the small reflected view rendered by view.js.
  tube(sink,base,0,.311,1.709,.49,.054).rotation.x=Math.PI/2;
  tube(sink,metal,0,.278,1.709,.481,.026).rotation.x=Math.PI/2;
  tube(sink,light,0,.262,1.709,.466,.012).rotation.x=Math.PI/2;
  const silver=solid(0xd3e0e0,.115,.96);
  add(sink,new T.CircleGeometry(.445,72),silver,0,.252,1.709);
  const mirror=add(sink,new T.CircleGeometry(.444,72),new T.MeshBasicMaterial({
    color:0xd9ebe9,transparent:true,depthWrite:false,opacity:.72
  }),0,.249,1.709);
  wall(sink,shadow,0,.33,1.709,1.53,1.46);
  shade(sink,0,-.04,1.85,1.04);
  const amber=solid(0x774323,.22);
  function bottle(g,x,y,z,m){
    profile(g,m,x,y,z,[[0,0],[.041,0],[.045,.006],[.045,.141],[.042,.157],[.026,.168],[.019,.169],[.019,.18]]);
    tube(g,plaster,x,y,z+.087,.0455,.071);
    tube(g,metal,x,y,z+.195,.021,.04);
    box(g,base,x,y-.016,z+.22,.018,.073,.016);
  }
  bottle(sink,.46,.06,.877,amber);bottle(sink,.46,-.056,.877,white);

  // Glass panel, rail and shower hardware.
  const panel=wall(screen,glass,0,0,.975,1.1,1.95);
  panel.rotation.y=Math.PI/2;panel.renderOrder=4;
  const edge=solid(0x56837e,.12,.53);
  for(const y of [-.55,.55])box(screen,edge,0,y,.975,.012,.014,1.95);
  for(const z of [.019,1.95])box(screen,steel,0,0,z,.024,1.12,.022);
  for(const y of [-.42,.42])box(screen,metal,0,y,.051,.037,.092,.087,.006);
  for(const z of [.33,1.65])box(screen,metal,0,.522,z,.034,.068,.102,.008);
  tube(screen,metal,.054,-.4,1,.015,.38);
  for(const z of [.82,1.18])tube(screen,metal,.028,-.4,z,.016,.055).rotation.z=Math.PI/2;
  shade(screen,0,0,.19,1.51);
  tube(root,metal,1.31,1.715,1.554,.019,1.19);
  for(const z of [1.03,1.94]){
    tube(root,metal,1.31,1.786,z,.048,.025).rotation.x=Math.PI/2;
    tube(root,steel,1.31,1.746,z,.021,.074).rotation.x=Math.PI/2;
  }
  tube(root,metal,1.31,1.521,2.13,.019,.426).rotation.x=Math.PI/2;
  profile(root,metal,1.31,1.314,2.085,[[.163,0],[.17,.006],[.17,.019],[.16,.026],[.064,.036],[.031,.05],[.031,.064],[0,.064]]);
  tube(root,steel,1.31,1.314,2.085,.163,.007);
  const jets=new T.InstancedMesh(new T.CylinderGeometry(.005,.004,.009,6),base,54);
  for(let i=0;i<54;i++){
    const a=Math.PI*2*i/(i<12?12:i<30?18:24),r=i<12?.047:i<30?.09:.134;
    jets.setMatrixAt(i,new T.Matrix4().makeTranslation(r*Math.cos(a),0,r*Math.sin(a)));
  }
  jets.position.copy(point(1.31,1.314,2.08));root.add(jets);
  box(root,metal,1.31,1.711,1,.38,.154,.07,.031);
  for(const x of [1.19,1.43]){
    tube(root,steel,x,1.632,1,.034,.051).rotation.x=Math.PI/2;
    tube(root,metal,x,1.604,1,.03,.011).rotation.x=Math.PI/2;
    box(root,base,x,1.597,1.016,.004,.004,.021);
  }
  const hose=new T.CatmullRomCurve3([[1.2,1.68,.98],[1.2,1.63,.51],[1.02,1.62,.48],[1.01,1.63,1.39]].map(p=>point(...p)));
  add(root,new T.TubeGeometry(hose,22,.009,8),metal,0,0,0);
  tube(root,metal,1.01,1.703,1.48,.028,.19).rotation.x=Math.PI/2;
  tube(root,metal,1.01,1.625,1.48,.022,.3);
  tube(root,metal,1.01,1.618,1.661,.078,.039).rotation.x=1.12;
  tube(root,base,1.01,1.593,1.65,.066,.015).rotation.x=1.12;
  box(root,steel,1.72,1.71,1.33,.382,.17,.028,.009);
  bottle(root,1.635,1.694,1.345,amber);
  bottle(root,1.768,1.694,1.345,white);
  box(root,base,1.31,1.25,.005,.18,.18,.009);
  for(let i=-3;i<=3;i++)box(root,metal,1.31+i*.024,1.25,.011,.013,.161,.005);
  // Soft occlusion behind fixed wall fittings.
  wall(root,shadow,1.28,1.794,.96,.85,.28);
  wall(root,shadow,-1.67,1.794,.48,.62,.95);
  for(const [y,z,w,h] of [[-1.12,1.17,1.05,1.15],[.56,1.1,1.55,.16]])wall(root,shadow,-1.994,y,z,w,h).rotation.y=Math.PI/2;
  // Two folded towels and a potted plant.
  tube(root,metal,-1.905,-1.12,1.52,.02,.84).rotation.x=Math.PI/2;
  for(const y of [-1.51,-.73])tube(root,metal,-1.95,y,1.52,.024,.1).rotation.z=Math.PI/2;
  for(const [y,m] of [[-1.31,solid(0x758d83,.95)],[-.94,solid(0xe6ded1,.98)]]){
    const fabric=new RoundedBoxGeometry(.074,.697,.327,6,.035);
    const pos=fabric.attributes.position;
    for(let k=0;k<pos.count;k++){
      const v=pos.getZ(k),u=.349-pos.getY(k);
      pos.setX(k,pos.getX(k)+u*.024*Math.sin(59*v+u*2));
    }
    fabric.computeVertexNormals();
    add(root,fabric,m,-1.895,y,1.208);
    for(const z of [.891,.913])box(root,trim,-1.846,y,z,.003,.28,.006);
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
  const cells=new T.InstancedMesh(new T.PlaneGeometry(.099,.099).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}),1440);
  field.add(cells);
  const rays=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x26805f,transparent:true,opacity:.23,depthWrite:false}));
  field.add(rays);
  const beam=add(field,new T.BufferGeometry(),new T.MeshBasicMaterial({color:0x60c99d,transparent:true,opacity:.065,depthWrite:false,side:T.DoubleSide}),0,0,0);
  const boundary=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x237659,transparent:true,opacity:.56,depthWrite:false}));
  field.add(boundary);
  const contour=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x227955,transparent:true,opacity:.38,depthWrite:false}));
  field.add(contour);
  function replace(object,points){
    object.geometry.dispose();
    object.geometry=new T.BufferGeometry().setFromPoints(points);
  }
  // Sample the full angular field. Clip rays to the same partition as fieldTest.
  function outline(c,origin){
    const [axis,right,up]=basis(c),o=[c.rx,c.ry,c.rz],lines=[],fan=[];
    const h=Math.tan(c.angle*Math.PI/360),v=Math.tan(c.vertical*Math.PI/360);
    function end(x,y){
      const d=axis.map((a,k)=>a+right[k]*x*h+up[k]*y*v);
      let k=c.range/Math.hypot(...d);
      d.forEach((n,i)=>{
        if(Math.abs(n)>1e-8)k=Math.min(k,((n>0?[2,1.8,2.55]:[-2,-1.8,0])[i]-o[i])/n);
      });
      const f=(c.screenX-c.rx)/d[0];
      if(c.block&&f>0&&f<k&&Math.abs(c.ry+d[1]*f-c.screenY)<.55&&c.rz+d[2]*f<1.95)k=f;
      return point(...o.map((a,i)=>a+d[i]*k));
    }
    for(const sign of [-1,1]){
      lines.push(origin,end(sign,-1),origin,end(sign,1));
      for(let j=-16;j<16;j++){
        lines.push(end(sign,j/16),end(sign,(j+1)/16),end(j/16,sign),end((j+1)/16,sign));
      }
    }
    lines.push(origin,end(0,0));
    for(let i=-7;i<=7;i++)for(let j=-4;j<=4;j++)fan.push(origin,end(i/7,j/4));
    replace(boundary,lines);replace(rays,fan);
  }
  const coverageColors=new Float32Array(1440*3),heatColors=new Float32Array(1440*3);
  const near=new T.Color(0x08785c),far=new T.Color(0xb2d883),color=new T.Color();
  function setFieldMode(mode){
    field.visible=mode!=='hidden';
    rays.visible=boundary.visible=mode==='rays';
    beam.visible=contour.visible=mode==='clear';
    cells.material.opacity=mode==='heat'?.76:mode==='rays'?.29:.24;
    cells.instanceColor.array.set(mode==='heat'?heatColors:coverageColors);
    cells.instanceColor.needsUpdate=true;
  }
  let previous,ratio;
  function layout(c,mode){
    toilet.position.copy(point(c.toiletX,c.toiletY,0));
    sink.position.copy(point(c.sinkX,c.sinkY,0));
    screen.position.copy(point(c.screenX,c.screenY,0));
    const inputs=[c.rx,c.ry,c.rz,c.tilt,c.yaw,c.angle,c.vertical,c.range,c.plane,c.block,c.screenX,c.screenY];
    if(previous&&inputs.every((v,i)=>v===previous[i])){
      setFieldMode(mode);return ratio;
    }
    previous=inputs;
    const origin=point(c.rx,c.ry,c.rz),axis=point(...direction(c));
    radar.position.copy(origin);radar.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis);
    outline(c,origin);
    const inside=fieldTest(c),edges=[],surface=[],matrix=new T.Matrix4();
    const height=Math.abs(c.rz-c.plane);
    let count=0;
    for(let i=0;i<40;i++)for(let j=0;j<36;j++){
      const x=i/10-1.95,y=j/10-1.75,ok=inside(x,y,c.plane);
      const index=i*36+j;
      cells.setMatrixAt(index,matrix.makeTranslation(x,c.plane+.012,-y));
      color.setHex(ok?0x239c78:0xeebb8a).toArray(coverageColors,index*3);
      // Distances below the slice separation cannot occur. Map only the attainable
      // interval to the heat scale, in linear RGB. No signal strength is inferred.
      if(ok){
        const distance=Math.hypot(c.rx-x,c.ry-y,height);
        const u=(distance-height)/Math.max(.001,c.range-height);
        color.lerpColors(near,far,u**2.2);
      }
      color.toArray(heatColors,index*3);
      if(ok){
        count++;
        // Mesh boundary of the same discretized visibility test as the grid.
        for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
          const nx=x+dx*.1,ny=y+dy*.1;
          if(Math.abs(nx)<2&&Math.abs(ny)<1.8&&inside(nx,ny,c.plane))continue;
          const edge=k=>point(x+.05*(dx+k*dy),y+.05*(dy-k*dx),c.plane+.015);
          surface.push(origin,edge(-1),edge(1));
          edges.push(edge(-1),edge(1));
        }
      }
    }
    if(!cells.instanceColor)cells.instanceColor=new T.InstancedBufferAttribute(coverageColors.slice(),3);
    cells.instanceMatrix.needsUpdate=true;
    cells.computeBoundingSphere();
    replace(beam,surface);replace(contour,edges);
    setFieldMode(mode);
    ratio=(count/14.4).toFixed(1);
    return ratio;
  }
  return {layout,setFieldMode,mirror,field};
}
