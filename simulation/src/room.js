import * as T from '../vendor/three.module.min.js';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {pose} from './experiment.js';
import {bathroom,point,contactShadow} from './bathroom.js';

export function createRoom(){
  const root=new T.Group();
  const ivory=new T.MeshStandardMaterial({color:0xddd8cc,roughness:.34});
  const joint=new T.MeshStandardMaterial({color:0x363833,roughness:.46,metalness:.42});
  const stripe=new T.MeshStandardMaterial({color:0xda4c17,roughness:.37});
  const glow=new T.MeshBasicMaterial({color:0xf34c17,depthTest:false,transparent:true});
  function mesh(g,m,x=0,y=0,z=0,group=root){
    const obj=new T.Mesh(g,m);obj.position.set(x,y,z);group.add(obj);return obj;
  }
  const layout=bathroom(root);
  const shadow=contactShadow();
  function shade(w,d){
    const disc=mesh(new T.PlaneGeometry(w,d),shadow);
    disc.rotation.x=-Math.PI/2;disc.renderOrder=3;
    return disc;
  }
  const floorShade=shade(1.14,.83);
  const ball=(r,m)=>mesh(new T.SphereGeometry(r,20,14),m);
  const head=ball(.134,ivory);head.scale.set(.96,1.18,.91);
  const visor=ball(.098,joint);visor.scale.set(.5,.48,1.08);
  const neck=ball(.088,joint);neck.scale.y=1.5;
  const profile=[[.01,-.241],[.103,-.241],[.136,-.212],[.117,-.135],[.13,-.042],[.164,.116],[.156,.19],[.114,.24],[.01,.253]];
  const torso=mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24),ivory);
  torso.scale.set(.84,1,1.23);
  const pelvis=ball(.133,joint);pelvis.scale.z=1.3;
  const target=ball(.044,glow);
  target.renderOrder=6;
  const sides=[-1,1].map(side=>{
    const limb=(r,m)=>mesh(new T.CapsuleGeometry(r,1,4,12),m);
    return {
      side,thigh:limb(.083,ivory),shin:limb(.064,ivory),
      upper:limb(.057,ivory),lower:limb(.047,ivory),
      knee:ball(.07,joint),elbow:ball(.051,joint),hand:ball(.048,joint),
      shoulder:ball(.069,joint),cap:ball(.054,stripe),contact:shade(.42,.24),
      shoe:mesh(new RoundedBoxGeometry(.227,.113,.134,2,.051),joint)
    };
  });
  const up=new T.Vector3(0,1,0);
  const bottle=new T.Group();root.add(bottle);
  mesh(new T.CylinderGeometry(.046,.052,.15,18),stripe,0,-.015,0,bottle);
  mesh(new T.CylinderGeometry(.029,.031,.034,18),ivory,0,.077,0,bottle);
  const pickup=new T.Vector3();
  function segment(obj,a,b){
    const d=b.clone().sub(a);
    obj.position.lerpVectors(a,b,.5);
    obj.scale.y=d.length()*.94;
    obj.quaternion.setFromUnitVectors(up,d.normalize());
  }
  const trail=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xf34c17,depthTest:false,transparent:true,depthWrite:false}));
  trail.renderOrder=5;root.add(trail);
  const body=[head,visor,torso,neck,pelvis,floorShade,...sides.flatMap(s=>Object.values(s).filter(o=>o.isMesh))];
  const actor=new T.Group();root.add(actor);actor.add(...body);
  // The second participant is a visual cue for the unsupported multi-target interval.
  const second=new T.Group();root.add(second);
  second.rotation.y=Math.PI;
  mesh(torso.geometry,ivory,0,1.22,0,second).scale.copy(torso.scale);
  mesh(head.geometry,ivory,0,1.66,0,second).scale.copy(head.scale);
  mesh(pelvis.geometry,joint,0,.93,0,second).scale.copy(pelvis.scale);
  for(const side of [-1,1]){
    mesh(new T.CapsuleGeometry(.074,.77,4,10),ivory,0,.462,.105*side,second);
    mesh(new T.CapsuleGeometry(.05,.5,4,10),joint,0,1.19,.239*side,second);
  }
  let cfg,frames,external;
  function setPath(data,c,imported){
    cfg=c;external=imported;
    if(frames!==data){
      frames=data;
      const points=new Float32Array((data.length-1)*6);
      for(let i=1;i<data.length;i++){
        const a=data[i-1],b=data[i];
        if(a.quality==='ok'&&b.quality==='ok'&&a.id===b.id&&b.t-a.t<=.5){
          points.set([a.x,a.z,-a.y,b.x,b.z,-b.y],(i-1)*6);
        }
      }
      trail.geometry.dispose();
      trail.geometry=new T.BufferGeometry();
      trail.geometry.setAttribute('position',new T.BufferAttribute(points,3));
    }
    trail.visible=c.trail;
    actor.visible=!external;
    bottle.visible=!external&&c.action===1;
    if(bottle.visible){
      const p=pose(c,4/c.pace);
      // The reaching hand has a vertical upper arm and a slightly flexed wrist.
      pickup.set(.465*Math.sin(p.theta)+.265*Math.sin(.34),.09,-.211)
        .applyAxisAngle(up,p.angle).add(new T.Vector3(p.x,0,-p.y));
    }
    return layout(c);
  }
  function update(i,t){
    if(!cfg)return;
    const f=frames[i];
    trail.geometry.setDrawRange(0,i*2);
    target.visible=f.quality==='ok'&&t-f.t<=.5&&t<=frames.at(-1).t;
    if(target.visible)target.position.copy(point(f.x,f.y,f.z));
    second.visible=!external&&f.quality==='multi';
    second.position.set(.7+.45*Math.sin(f.t),0,1.05);
    if(external)return;
    const p=pose(cfg,f.t);
    actor.position.set(p.x,0,-p.y);actor.rotation.y=p.angle;
    const {h,theta,stride}=p;
    const hip=new T.Vector3(0,h,0);
    const axis=new T.Vector3(Math.sin(theta),Math.cos(theta),0);
    const at=d=>hip.clone().addScaledVector(axis,d);

    pelvis.position.copy(hip);torso.position.copy(at(.29));torso.rotation.z=-theta;
    head.position.copy(at(.728));head.rotation.z=-theta;
    visor.position.copy(head.position).add(new T.Vector3(.088*Math.cos(theta),-.088*Math.sin(theta),0));
    visor.rotation.z=-theta;
    neck.position.copy(at(.553));
    neck.rotation.z=-theta;
    const grounded=(1-h)*Math.abs(Math.sin(theta));
    floorShade.position.set(p.foot/2+.18*grounded,.024,0);
    floorShade.scale.x=1+grounded;
    for(const s of sides){
      const side=s.side;
      const ankle=new T.Vector3(p.foot+side*stride,.09+(side*stride>0?p.lift:0),side*.105);
      const socket=hip.clone();socket.z=ankle.z;
      const leg=ankle.clone().sub(socket);
      const bend=Math.sqrt(Math.max(0,.435**2-leg.lengthSq()/4));
      const knee=socket.clone().lerp(ankle,.5).addScaledVector(new T.Vector3(-leg.y,leg.x,0).normalize(),bend);
      knee.y=Math.max(.08,knee.y);
      s.knee.position.copy(knee);segment(s.thigh,socket,knee);segment(s.shin,knee,ankle);
      s.shoe.position.copy(ankle).add(new T.Vector3(.042,-.032,0));
      s.contact.position.set(ankle.x+.04,.025,ankle.z);
      const shoulder=at(.465);shoulder.z+=side*.211;
      s.shoulder.position.copy(shoulder);
      s.cap.position.copy(shoulder);s.cap.position.z+=side*.037;
      // As a fall reaches the floor, extend the arms instead of shrinking them.
      const support=Math.acos(T.MathUtils.clamp((shoulder.y-.072)/.545,0,1));
      const angle=Math.max(p.arm-side*stride*2.3,theta>.8?support:-Math.PI);
      const elbow=shoulder.clone().add(new T.Vector3(.28*Math.sin(angle),-.28*Math.cos(angle),0));
      const wrist=angle+.34*(1-support/(Math.PI/2));
      const hand=elbow.clone().add(new T.Vector3(.265*Math.sin(wrist),-.265*Math.cos(wrist),0));
      elbow.y=Math.max(.075,elbow.y);hand.y=Math.max(.065,hand.y);
      s.elbow.position.copy(elbow);s.hand.position.copy(hand);segment(s.upper,shoulder,elbow);segment(s.lower,elbow,hand);
    }
    if(bottle.visible){
      if(f.t*cfg.pace<4)bottle.position.copy(pickup);
      else{
        bottle.position.copy(sides[0].hand.position).applyAxisAngle(up,p.angle).add(actor.position);
        bottle.position.y=Math.max(.09,bottle.position.y-.04);
      }
    }
  }
  return {root,update,setPath};
}
