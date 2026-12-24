import * as T from '../vendor/three.module.min.js';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {pose} from './experiment.js';
import {bathroom,point} from './bathroom.js';
import {contactShadow} from './finishes.js';

export function createRoom(){
  const root=new T.Group();
  const ivory=new T.MeshStandardMaterial({color:0xd3d4ce,roughness:.39});
  const joint=new T.MeshStandardMaterial({color:0x303537,roughness:.38,metalness:.34});
  const shell=new T.MeshStandardMaterial({color:0x858a84,roughness:.32,metalness:.62});
  const stripe=new T.MeshStandardMaterial({color:0xdf5019,roughness:.37});
  const glow=new T.MeshBasicMaterial({color:0xf34c17,depthTest:false,transparent:true});
  function mesh(g,m,x=0,y=0,z=0,group=root){
    const obj=new T.Mesh(g,m);obj.position.set(x,y,z);group.add(obj);return obj;
  }
  const {layout,setFieldMode,mirror,field}=bathroom(root);
  const shadow=contactShadow();
  function shade(w,d){
    const disc=mesh(new T.PlaneGeometry(w,d),shadow);
    disc.rotation.x=-Math.PI/2;disc.renderOrder=3;
    return disc;
  }
  const floorShade=shade(1.14,.83);
  const ball=(r,m)=>mesh(new T.SphereGeometry(r,20,14),m);
  function shellMesh(profile,m=ivory){
    return mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),28),m);
  }
  const head=shellMesh([[0,-.139],[.055,-.132],[.082,-.099],[.103,-.04],[.114,.025],[.107,.069],[.085,.104],[.049,.126],[0,.133]]);
  head.scale.z=.88;
  const visor=ball(.096,joint);visor.scale.set(.49,.38,.97);
  const neck=ball(.07,joint);neck.scale.y=1.58;
  const collar=shellMesh([[.066,0],[.088,.004],[.088,.023],[.07,.026]],shell);
  const torso=shellMesh([[0,-.218],[.108,-.218],[.124,-.198],[.125,-.13],[.142,-.046],[.164,.08],
    [.167,.123],[.159,.177],[.145,.202],[.108,.232],[.072,.244],[0,.244]]);
  torso.scale.set(.79,1,1.21);
  const waist=shellMesh([[.094,-.077],[.1,-.052],[.098,.047],[.088,.08]],joint);
  waist.scale.set(.94,1,1.28);
  const pelvis=ball(.12,ivory);pelvis.scale.set(1,.95,1.46);
  const sternum=mesh(new RoundedBoxGeometry(.016,.023,.064,2,.008),stripe);
  const target=ball(.044,glow);
  target.renderOrder=6;
  const sides=[-1,1].map(side=>{
    // Segment axis is normalized; endpoint radii taper into exposed joint bearings.
    const limb=(a,b,bulge)=>shellMesh([[0,-.46],[a*.86,-.455],[a,-.4],
      [Math.max(a,b)*bulge,-.17],[b*1.09,.22],[b,.398],[b*.82,.44],[0,.446]]);
    const pivot=(r,m)=>mesh(new T.CylinderGeometry(r,r,.014,24).rotateX(Math.PI/2),m);
    return {
      side,thigh:limb(.087,.069,1.04),shin:limb(.066,.041,1.09),
      upper:limb(.057,.047,1.08),lower:limb(.046,.032,1.11),
      knee:ball(.064,joint),kneeCap:pivot(.042,shell),elbow:ball(.046,joint),elbowCap:pivot(.03,shell),
      hand:ball(.045,joint),thumb:ball(.022,shell),ankle:ball(.046,joint),
      shoulder:ball(.073,joint),cap:pivot(.054,stripe),pin:pivot(.027,shell),ear:pivot(.028,shell),
      contact:shade(.41,.21),shoe:mesh(new RoundedBoxGeometry(.236,.095,.119,3,.044),joint),
      sole:mesh(new RoundedBoxGeometry(.25,.024,.126,2,.012),shell)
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
    obj.scale.y=d.length();
    obj.quaternion.setFromUnitVectors(up,d.normalize());
  }
  const trail=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xf34c17,depthTest:false,transparent:true,depthWrite:false}));
  trail.renderOrder=5;root.add(trail);
  const body=[head,visor,torso,neck,collar,waist,pelvis,sternum,floorShade,...sides.flatMap(s=>Object.values(s).filter(o=>o.isMesh))];
  const actor=new T.Group();root.add(actor);actor.add(...body);
  // The second participant is a visual cue for the unsupported multi-target interval.
  const second=new T.Group();root.add(second);
  second.rotation.y=Math.PI;
  let cfg,frames,external;
  function setPath(data,c,imported,mode){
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
    return layout(c,mode);
  }
  function articulate(p){
    const {h,theta,stride}=p;
    const hip=new T.Vector3(0,h,0);
    const axis=new T.Vector3(Math.sin(theta),Math.cos(theta),0);
    const at=d=>hip.clone().addScaledVector(axis,d);

    pelvis.position.copy(hip);pelvis.rotation.z=-theta*.4;
    waist.position.copy(at(.092));torso.position.copy(at(.29));
    collar.position.copy(at(.518));neck.position.copy(at(.565));
    sternum.position.copy(at(.397)).add(new T.Vector3(.131*Math.cos(theta),-.131*Math.sin(theta),0));
    for(const part of [torso,sternum,waist,collar,neck])part.rotation.z=-theta;
    const nod=theta-Math.sin(2*theta)*.16;
    head.position.copy(at(.707));head.rotation.z=-nod;
    visor.position.copy(head.position).add(new T.Vector3(.085*Math.cos(nod),-.085*Math.sin(nod),0));
    visor.rotation.z=-nod;
    const grounded=(1-h)*Math.abs(Math.sin(theta));
    floorShade.position.set(p.foot/2+.18*grounded,.024,0);
    floorShade.scale.x=1+grounded;
    for(const s of sides){
      const side=s.side;
      s.ear.position.copy(head.position);s.ear.position.z=side*.097;
      const ankle=new T.Vector3(p.foot+side*stride,.09+(side*stride>0?p.lift:0),side*.105);
      const socket=hip.clone();socket.z=ankle.z;
      const leg=ankle.clone().sub(socket);
      const bend=Math.sqrt(Math.max(0,.435**2-leg.lengthSq()/4));
      const knee=socket.clone().lerp(ankle,.5).addScaledVector(new T.Vector3(-leg.y,leg.x,0).normalize(),bend);
      knee.y=Math.max(.08,knee.y);
      s.knee.position.copy(knee);segment(s.thigh,socket,knee);segment(s.shin,knee,ankle);
      s.kneeCap.position.copy(knee);s.kneeCap.position.z+=side*.055;
      s.ankle.position.copy(ankle);
      const roll=(ankle.y-.09)*1.75;
      s.shoe.rotation.z=s.sole.rotation.z=roll;
      s.shoe.position.copy(ankle).add(new T.Vector3(.043,-.029,0));
      s.sole.position.copy(s.shoe.position).add(new T.Vector3(.004,-.049,0));
      s.contact.scale.x=1-(ankle.y-.09)*3;
      s.contact.position.set(ankle.x+.04,.025,ankle.z);
      const shoulder=at(.465);shoulder.z+=side*.211;
      s.shoulder.position.copy(shoulder);
      s.cap.position.copy(shoulder);s.cap.position.z+=side*.057;
      s.pin.position.copy(shoulder);s.pin.position.z+=side*.068;
      // As a fall reaches the floor, extend the arms instead of shrinking them.
      const support=Math.acos(T.MathUtils.clamp((shoulder.y-.072)/.545,0,1));
      const angle=Math.max(p.arm-side*stride*2.3,theta>.8?support:-Math.PI);
      const elbow=shoulder.clone().add(new T.Vector3(.28*Math.sin(angle),-.28*Math.cos(angle),0));
      const wrist=angle+.34*(1-support/(Math.PI/2));
      const hand=elbow.clone().add(new T.Vector3(.265*Math.sin(wrist),-.265*Math.cos(wrist),0));
      elbow.y=Math.max(.075,elbow.y);hand.y=Math.max(.065,hand.y);
      s.elbow.position.copy(elbow);s.hand.position.copy(hand);segment(s.upper,shoulder,elbow);segment(s.lower,elbow,hand);
      s.elbowCap.position.copy(elbow);s.elbowCap.position.z+=side*.04;
      s.hand.scale.set(.95,1.43,.77);s.hand.rotation.z=wrist;
      s.thumb.position.copy(hand).add(new T.Vector3(.037*Math.cos(wrist),.037*Math.sin(wrist),-side*.013));
    }
  }
  // Reuse meshes and materials for the second (untracked) person.
  articulate({h:.93,theta:0,stride:0,foot:0,arm:0});
  for(const part of body)second.add(part.clone());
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
    articulate(p);
    if(bottle.visible){
      if(f.t*cfg.pace<4)bottle.position.copy(pickup);
      else{
        bottle.position.copy(sides[0].hand.position).applyAxisAngle(up,p.angle).add(actor.position);
        bottle.position.y=Math.max(.09,bottle.position.y-.04);
      }
    }
  }
  return {root,update,setPath,setFieldMode,mirror,field,target,trail};
}
