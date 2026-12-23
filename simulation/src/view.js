import * as T from '../vendor/three.module.min.js';
import {hardware} from './hardware.js';
import {annotations,catalog} from './catalog.js';
import {createRoom} from './room.js';
const $=s=>document.querySelector(s);
const pi=Math.PI;
const clamp=T.MathUtils.clamp;
export async function createView(select){
  const canvas=$('#world');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,6000);
  camera.position.set(0,0,3000);camera.updateMatrixWorld();
  const key=new T.DirectionalLight(0xfff7ec,2.05);
  key.position.set(-4,6,10).setLength(1800);
  key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);
  key.shadow.bias=-.00009;
  key.shadow.normalBias=.42;
  key.shadow.intensity=.65;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const rim=new T.DirectionalLight(0xd8e7ff,1.36);
  rim.position.set(5,-2,2);
  const fill=new T.DirectionalLight(0xffffff,1.8);fill.position.set(2,1,-4);
  const ambient=new T.HemisphereLight(0xfffaf0,0xc9c5ba,1.42);
  scene.add(ambient,key,rim,fill);
  // Soft studio reflections on solder, shield and connectors.
  const sky=new T.Scene();
  sky.background=new T.Color(0x6e7c8e);
  for(const [x,y,z,w,h] of [[-3,4,4,2,6],[3,1,3,2,8],[1,-4,3,6,1],[1,3,-3,7,4]]){
    const light=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(2,2,2),side:T.DoubleSide}));
    light.position.set(x,y,z);light.lookAt(0,0,0);sky.add(light);
  }
  const pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(sky,.05,.1,20,{size:128}).texture;
  scene.environmentIntensity=.58;
  pmrem.dispose();
  const boards=await hardware(),room=createRoom();
  for(const {root} of Object.values(boards)){
    root.traverse(m=>{
      if(m.isMesh&&m.material.isMeshStandardMaterial){
        m.receiveShadow=true;
        m.castShadow=m.userData.id!=='board';
      }
    });
  }
  const stage=new T.Group();
  stage.add(boards.ld.root,boards.esp.root,room.root);scene.add(stage);
  let page='board',device='esp',view='front',w=0,h=0,zoom=1,auto=false,tags=true;
  let x=0,y=0,tx=0,ty=0,spread=0,target=0,dx=0,dy=0,dirty=true,chosen='',side='',labels=[];
  const marker=new T.LineLoop(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xff5e1a,depthTest:false,transparent:true}));
  marker.renderOrder=9;marker.visible=false;
  const ray=new T.Raycaster();
  const antenna=boards.esp.layers.module.children.find(m=>m.userData.id==='antenna');
  const tinted=[];
  function highlight(id,hit){
    for(const [mesh,mat] of tinted){mesh.material.dispose();mesh.material=mat}
    tinted.length=0;
    chosen=id;marker.visible=false;
    const entry=catalog[device][id];
    if(entry)boards[device].root.traverse(mesh=>{
      if(!mesh.isMesh||mesh.userData.id!==id||!mesh.material.emissive)return;
      if(['smd','passive'].includes(id)&&mesh!==hit&&!(hit?.parent.userData.ref!==undefined&&mesh.parent===hit.parent))return;
      const mat=mesh.material;
      mesh.material=mat.clone();
      mesh.material.onBeforeCompile=mat.onBeforeCompile;
      mesh.material.emissive.setHex(0xf4440d);
      mesh.material.emissiveIntensity=.48;
      tinted.push([mesh,mat]);
    });
    if(entry?.length>=9){
      const [,,,layer,cx,cy,cz,width,height]=entry;
      boards[device].layers[layer].add(marker);
      marker.geometry.dispose();
      marker.geometry=new T.BufferGeometry().setFromPoints([[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>new T.Vector3(a*width/2,b*height/2,0)));
      marker.position.set(cx,cy,cz);
      marker.rotation.z=id==='u4'?-pi/4:0;
      marker.visible=true;
      if(id==='antenna'){
        antenna.material.emissive.setHex(0xff8716);
        antenna.material.emissiveIntensity=1.5;
      }
    }
    dirty=true;
  }
  function setZoom(v){
    zoom=clamp(v,.45,3.5);$('#percent').value=Math.round(zoom*100)+'%';dirty=true;
  }
  const setAuto=v=>{auto=v;dirty=true;$('#turn').classList.toggle('ink',auto)};
  function reset(immediate=false){
    dx=dy=0;setAuto(false);setZoom(1);
    const back=view==='back',exploded=view==='explode';
    target=exploded&&page==='board'?Number($('#spread').value)/100:0;
    if(device==='esp'){tx=exploded?-.29:-.09;ty=exploded?-.86:back?pi-.18:-.18}
    else{tx=exploded?-.77:back?pi-.15:-.23;ty=.08}
    if(page==='sense'){tx=.55;ty=-.68}
    if(page==='link'){tx=ty=0}
    if(immediate){x=tx;y=ty;spread=target}
    else{ty+=Math.round((y-ty)/(pi*2))*pi*2;tx+=Math.round((x-tx)/(pi*2))*pi*2}
    dirty=true;
  }
  function configure(next,model,mode){
    const fresh=page!==next||device!==model;
    renderer.shadowMap.enabled=next==='board';
    page=next;device=model;view=mode;
    key.intensity=page==='board'?2.25:2.05;
    rim.intensity=page==='board' ? .84 : 1.36;
    ambient.intensity=page==='board'?1.12:1.42;
    highlight('');reset(fresh);side='';
    if(fresh)spread=target;
    for(const [name,b] of Object.entries(boards)){
      b.root.visible=page==='link'||page==='board'&&name===device;
      b.root.position.setScalar(0);b.root.rotation.set(0,0,0);b.explode(0);
    }
    room.root.visible=page==='sense';
    resize();
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);
    Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});
    camera.updateProjectionMatrix();dirty=true;
  }
  new ResizeObserver(resize).observe(canvas);
  function project(obj,a,b,c){
    const p=new T.Vector3(a,b,c).applyMatrix4(obj.matrixWorld);
    return [w/2+p.x,h/2-p.y];
  }
  const overlay=$('#annotations'),svg=overlay.querySelector('svg');
  function drawLabels(scale){
    const back=Math.cos(x)*Math.cos(y)<0;
    const key=back?(device==='esp'?'empty':'rear'):device;
    const horizontal=device==='ld';
    const mobile=w<=760;
    const visible=tags&&view!=='explode'&&spread<.18&&!auto&&key!=='empty'&&Math.abs(Math.cos(x)*Math.cos(y))>.25;
    overlay.style.visibility=visible?'visible':'hidden';
    const notice=$('#notice');
    notice.textContent=view==='explode'?'分层距离与内部结构为仿真示意':key==='empty'?'背面示意 · 布局与走线待核实':'走线与未核实细节为仿真示意';
    if(!visible)return;
    if(side!==key){
      side=key;
      overlay.querySelectorAll('button').forEach(b=>b.remove());
      labels=[];
      annotations[key].forEach((list,j)=>list.forEach((id,i)=>{
        const entry=catalog[device][id];
        const el=document.createElement('button');el.className='call';
        el.innerHTML='<span>'+entry[0]+'</span>'+'<small>'+entry[1]+'</small>';
        el.onclick=()=>select(id);overlay.append(el);
        labels.push({id,el,entry,i,j,count:list.length});
      }));
    }
    let lines='';
    for(const {id,el,entry,i,j,count} of labels){
      const [,,,layer,a,b,c]=entry;
      const mirror=Math.cos(y)<0;
      const sign=(j?1:-1)*(mirror?-1:1);
      // Project the actual local surface point, including its offset, before screen layout.
      const surfaceX={antenna:-7.37,bridge:7.02,shield:-7.15};
      const ax=surfaceX[id]??(horizontal||id==='pins'?a:a+(j?1:-1)*entry[7]*.32);
      const ay=horizontal&&back?b+(j?1:-1)*entry[8]*.25:b;
      const [px,py]=project(boards[device].layers[layer],ax,ay,c);
      const active=chosen===id;
      el.classList.toggle('active',active);
      el.hidden=false;
      const ew=el.offsetWidth,eh=el.offsetHeight;
      let left,cy,path;
      if(horizontal){
        left=clamp(w*(.5+(mirror?1-i:i-1)*(mobile?.32:.285))-ew/2,4,w-ew-4);
        cy=h/2+sign*Math.min(h*.32,scale*4.3+(mobile?68:99));
        const ex=left+ew/2,ey=cy-sign*eh/2;
        const mid=sign>0?Math.max((ey+py)/2,h/2+scale*3.9):Math.min((ey+py)/2,h/2-scale*3.9);
        path='M'+ex+' '+ey+' V'+mid+' L'+px+' '+(mid-sign*10)+' V'+py;
      }else{
        const gap=Math.min(w*(mobile?.275:.247),scale*12.9+w*.145);
        left=clamp(w/2+sign*gap-(sign>0?0:ew),mobile?4:16,w-ew-(mobile?4:16));
        const extent=Math.min(h-194,scale*59);
        const row=j?[.09,.36,.54,.745,.965][i]:i/(count-1);
        cy=h/2+extent*(row-.5);
        const ex=sign>0?left:left+ew,mid=ex+(px-ex)*.42;
        const knee=mid+clamp(px-mid,-25,25);
        path='M'+ex+' '+cy+' H'+mid+' L'+knee+' '+py+' H'+px;
      }
      el.style.left=left+'px';el.style.top=cy+'px';
      const show=px>0&&px<w&&py>0&&py<h&&zoom<=1.27;
      el.hidden=!show;
      if(show)lines+='<path stroke="'+(active?'#f64c19':'#757970')+'" fill="none" stroke-width="'+(active?2.5:1.35)+'" d="'+path+'"/><circle cx="'+px+'" cy="'+py+'" r="'+(mobile?3.4:5)+'" fill="#ee5424" stroke="white" stroke-width="2"/>';
    }
    svg.innerHTML=lines;
    $('#axes').innerHTML=['X','Y','Z'].map((name,i)=>{
      const v=new T.Vector3().setComponent(i,1).applyEuler(stage.rotation);
      const color=['#e14146','#19a25a','#363934'][i];
      return '<path d="M0 0L'+v.x*31+' '+(-v.y*31)+'" stroke="'+color+'" stroke-width="2.6"/><text x="'+v.x*40+'" y="'+(-v.y*40+4)+'" text-anchor="middle" font-size="12" font-weight="600" fill="'+color+'">'+name+'</text>';
    }).join('')+'<circle r="4" fill="#232521"/>';
  }
  const tag=$('#radarLabel'),mount=new T.Vector3();
  function setPath(frames,c,imported){
    mount.set(c.rx,c.rz,-c.ry);dirty=true;
    return room.setPath(frames,c,imported);
  }
  function render(dt,time,index,changed){
    if(auto)ty+=dt*.56;
    const ease=1-Math.exp(-dt*10);
    const next=(a,b)=>Math.abs(a-b)<.0005?b:a+(b-a)*ease;
    if(!dirty&&x===tx&&y===ty&&spread===target&&!(changed&&page==='sense'))return;
    const moved=dirty||x!==tx||y!==ty;
    x=next(x,tx);y=next(y,ty);spread=next(spread,target);dirty=false;
    const mobileScene=page==='sense'&&matchMedia('(max-width:820px)').matches;
    const editing=page==='sense'&&!mobileScene&&!$('#settings').hidden;
    const inset=page!=='sense'||mobileScene?0:editing?Math.min(w*.69,422):80;
    stage.position.set(dx+inset/2,-dy,0);
    stage.rotation.set(x,y,0,'XYZ');
    let scale;
    if(page==='board'){
      const esp=device==='esp';
      scale=(esp?Math.min((h-148)/65,h*.81/65,w*(w<=760?.38:.31)/26):Math.min(w*.76/35,(h-230)/8.5))*zoom;
      scale=Math.max(.8,scale)/(1+spread*(esp?.12:.29));
      const radius=scale*(esp?43:24);
      const sc=key.shadow.camera;
      Object.assign(sc,{left:-radius,right:radius,top:radius,bottom:-radius,near:2,far:4200});
      sc.updateProjectionMatrix();
      key.target.position.copy(stage.position);key.target.updateMatrixWorld();
      key.position.set(-4,6,10).setLength(1800).add(stage.position);
      boards[device].root.scale.setScalar(scale);
      boards[device].explode(spread);
    }else if(page==='link'){
      boards.ld.root.position.set(-w*.28,h*.04,0);
      boards.ld.root.scale.setScalar(Math.min(w*.32/35,h*.45/9));
      boards.esp.root.position.set(w*.28,h*.04,0);
      boards.esp.root.scale.setScalar(Math.min(w*.24/26,h*.65/65));
      boards.esp.root.rotation.set(-.1,-.21,0);
      boards.ld.root.rotation.set(-.22,.04,0);
    }else{
      if(moved){
        scale=Math.max(12,Math.min((w-inset-12)/5.86,(h-(mobileScene?174:80))/5.16)*zoom);
        $('#measure i').style.width=scale+'px';
        room.root.position.set(0,-1.03*scale,0);
        room.root.scale.setScalar(scale);
        room.root.updateWorldMatrix(true,false);
        const [ax,ay]=project(room.root,mount.x,mount.y,mount.z);
        tag.hidden=mobileScene||ax>w-170||ax<w*.5||ay<192||ay>h-45;
        tag.style.left=ax+46+'px';tag.style.top=ay-82+'px';
      }
      room.update(index,time);
    }
    renderer.render(scene,camera);
    if(page==='board')drawLabels(scale);
  }
  const pointers=new Map();
  let drag,pinch;
  const distance=()=>{const [a,b]=pointers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  canvas.onpointerdown=e=>{
    if(page==='link')return;
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);setAuto(false);
    if(pointers.size===2){pinch=distance();drag=null;return}
    drag={sx:e.clientX,sy:e.clientY,x,y,dx,dy,pan:e.button===2||e.shiftKey,moved:false};
  };
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,e);
    if(pointers.size===2){const d=distance();if(pinch>0)setZoom(zoom*d/pinch);pinch=d;return}
    if(!drag)return;
    const a=e.clientX-drag.sx,b=e.clientY-drag.sy;
    if(Math.hypot(a,b)>3)drag.moved=true;
    if(!drag.moved)return;
    if(drag.pan){dx=drag.dx+a;dy=drag.dy+b}
    else{ty=y=drag.y+a*.009;tx=x=page==='sense'?clamp(drag.x+b*.009,.04,pi/2):drag.x+b*.009}
    dirty=true;
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointercancel=e=>{pointers.delete(e.pointerId);drag=null};
  canvas.onpointerup=e=>{
    pointers.delete(e.pointerId);
    if(drag&&!drag.moved&&page==='board'){
      const rect=canvas.getBoundingClientRect();
      ray.setFromCamera({x:(e.clientX-rect.x)/w*2-1,y:1-(e.clientY-rect.y)/h*2},camera);
      const hit=ray.intersectObject(boards[device].root).find(r=>r.object.visible&&r.object.userData.id);
      select(hit?.object.userData.id||'',hit?.object);
    }
    drag=null;
  };
  canvas.onwheel=e=>{if(page!=='link'){e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.001))}};
  $('#less').onclick=()=>setZoom(zoom-.15);$('#more').onclick=()=>setZoom(zoom+.15);
  $('#reset').onclick=()=>reset();$('#turn').onclick=()=>setAuto(!auto);
  $('#tags').onclick=()=>{tags=!tags;$('#tags').classList.toggle('ink',tags);dirty=true};
  function preset(angle){
    reset(true);
    if(angle==='top'){tx=pi/2;ty=0}
    if(angle==='front'){tx=.1;ty=0}
    if(angle==='side'){tx=.2;ty=-pi/2}
    dirty=true;
  }
  function separate(ratio){
    target=clamp(ratio,0,1);
    dirty=true;
  }
  return {configure,render,highlight,preset,separate,reframe(){resize();dirty=true},setPath,isBack:()=>Math.cos(x)*Math.cos(y)<0};
}
