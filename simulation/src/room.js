import * as T from '../vendor/three.module.min.js';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {motion} from './simulation.js';

export function createRoom(){
  const root=new T.Group();
  const mat=(color,opacity=1)=>new T.MeshStandardMaterial({color,roughness:.62,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide});
  const white=mat(0xe7f0fd),blue=mat(0x3368d5),joint=mat(0x244778),cloth=mat(0x5a92fc);
  const glow=new T.MeshBasicMaterial({color:0x0dc1cc});
  function mesh(g,m,x=0,y=0,z=0,group=root){
    const obj=new T.Mesh(g,m);obj.position.set(x,y,z);group.add(obj);return obj;
  }
  const field=mat(0x168fff,.066);
  mesh(new T.CylinderGeometry(2.71,2.74,.095,96),white,0,-.055,0);
  const grid=new T.GridHelper(5.2,16,0x8eabd2,0xb3cceb);
  const positions=grid.geometry.attributes.position;
  for(let i=0;i<positions.count;i+=2){
    const x=positions.getX(i),z=positions.getZ(i);
    const horizontal=positions.getX(i)!==positions.getX(i+1);
    const length=Math.sqrt(2.6**2-(horizontal?z:x)**2);
    if(horizontal){positions.setX(i,-length);positions.setX(i+1,length)}
    else{positions.setZ(i,-length);positions.setZ(i+1,length)}
  }
  root.add(grid);
  const cone=mesh(new T.ConeGeometry(2.5,3,96,1,true),field,0,1.5,0);
  const ring=mesh(new T.RingGeometry(2.48,2.5,96),mat(0x4182ef),0,.008);
  ring.rotation.x=-Math.PI/2;
  const sweep=mesh(new T.CircleGeometry(2.5,50,0,.55),mat(0x1379fa,.18),0,.015);
  sweep.rotation.x=-Math.PI/2;
  const scan=mesh(new T.RingGeometry(.985,1,80),mat(0x539dff,.5));
  scan.rotation.x=-Math.PI/2;
  const seat=new T.Group();root.add(seat);
  mesh(new RoundedBoxGeometry(.5,.075,.54,2,.035),white,-.43,.43,0,seat);
  for(const a of [-.18,.18])for(const b of [-.2,.2])mesh(new T.CylinderGeometry(.025,.03,.43),joint,a-.43,.22,b,seat);
  const shade=mesh(new T.CircleGeometry(.49,48),mat(0x24569a,.14),0,.022);
  shade.rotation.x=-Math.PI/2;shade.scale.y=.58;
  const ball=(r,m)=>mesh(new T.SphereGeometry(r,24,18),m);
  const head=ball(.135,white);head.scale.set(.96,1.18,.96);
  const visor=ball(.103,joint);visor.scale.set(.5,.57,1.03);
  const torso=mesh(new RoundedBoxGeometry(.265,.535,.386,4,.11),cloth);
  const pelvis=ball(.14,joint);pelvis.scale.z=1.3;
  const target=ball(.045,glow);
  const sides=[-1,1].map(side=>{
    const limb=(r,m)=>mesh(new T.CapsuleGeometry(r,1,6,12),m);
    return {side,thigh:limb(.079,blue),shin:limb(.062,white),upper:limb(.055,white),lower:limb(.047,blue),knee:ball(.073,joint),elbow:ball(.052,joint),hand:ball(.055,white),shoe:mesh(new RoundedBoxGeometry(.225,.105,.132,2,.041),joint)};
  });
  const up=new T.Vector3(0,1,0);
  function segment(obj,a,b){
    const d=b.clone().sub(a);
    obj.position.lerpVectors(a,b,.5);
    obj.scale.y=d.length()*.94;
    obj.quaternion.setFromUnitVectors(up,d.normalize());
  }
  const trail=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x008b96,depthTest:false,transparent:true}));
  trail.renderOrder=5;root.add(trail);
  function setPath(frames){
    trail.geometry.dispose();
    trail.geometry=new T.BufferGeometry().setFromPoints(frames.map(p=>new T.Vector3(p.x,p.z,-p.y)));
  }
  function update(index,t){
    const p=motion(index,t);
    const {x,y,h,theta,stride}=p;
    const hip=new T.Vector3(x,h,-y);
    const axis=new T.Vector3(Math.sin(theta),Math.cos(theta),0);
    const at=d=>hip.clone().addScaledVector(axis,d);
    seat.visible=index===0;
    pelvis.position.copy(hip);torso.position.copy(at(.29));torso.rotation.z=-theta;
    head.position.copy(at(.728));head.rotation.z=-theta;
    visor.position.copy(head.position).add(new T.Vector3(.088*Math.cos(theta),-.088*Math.sin(theta),0));
    visor.rotation.z=-theta;
    target.position.copy(at(.245));target.position.z+=.22;
    shade.position.set(x,.024,-y);
    for(const s of sides){
      const side=s.side;
      const ankle=new T.Vector3(p.foot+side*stride,.09+(side*stride>0?p.lift:0),-y+side*.105);
      const socket=hip.clone();socket.z=ankle.z;
      const leg=ankle.clone().sub(socket);
      const bend=Math.sqrt(Math.max(0,.435**2-leg.lengthSq()/4));
      const knee=socket.clone().lerp(ankle,.5).addScaledVector(new T.Vector3(-leg.y,leg.x,0).normalize(),bend);
      knee.y=Math.max(.08,knee.y);
      s.knee.position.copy(knee);segment(s.thigh,socket,knee);segment(s.shin,knee,ankle);
      s.shoe.position.copy(ankle).add(new T.Vector3(.042,-.032,0));
      const shoulder=at(.51);shoulder.z+=side*.224;
      const angle=p.arm-side*stride*2.3;
      const elbow=shoulder.clone().add(new T.Vector3(.28*Math.sin(angle),-.28*Math.cos(angle),0));
      const hand=elbow.clone().add(new T.Vector3(.265*Math.sin(angle+.34),-.265*Math.cos(angle+.34),0));
      elbow.y=Math.max(.075,elbow.y);hand.y=Math.max(.065,hand.y);
      s.elbow.position.copy(elbow);s.hand.position.copy(hand);segment(s.upper,shoulder,elbow);segment(s.lower,elbow,hand);
    }
    trail.geometry.setDrawRange(0,Math.floor(t*20)+1);
    sweep.rotation.z=t*2.35;
    const phase=t*.81%1;
    scan.scale.setScalar(phase*2.5);scan.position.y=3*(1-phase)+.015;
  }
  return {root,update,setPath};
}
