export const scenarios=['正常坐下','弯腰','蹲下','缓慢滑落','疑似跌倒'];
const smooth=(a,b,t)=>{
  const s=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return s*s*(3-2*s);
};
// Metres in lab coordinates (X horizontal, Y depth, Z vertical).
export function motion(index,t){
  const walk=smooth(0,2,t), action=smooth(2,4,t);
  const recover=smooth(4.45,6.35,t);
  let x=(walk-1)*1.05,y=(1-walk)*.38,h=.93,theta=0;
  let foot=x,lift=0,arm=0;
  if(index===0){
    x-=.37*action; h-=.38*action; theta=.32*Math.sin(Math.PI*action)+.06*action;
  }else if(index===1){
    const k=action-recover;
    x-=.125*k;h-=.085*k;theta=1.37*k;
  }else if(index===2){
    const k=action-recover;
    x-=.22*k;h-=.605*k;theta=.48*k;arm=1.25*k;
  }else if(index===3){
    const k=smooth(2,5.7,t);
    x-=.47*k;h-=.79*k;foot+=.38*k;theta=-.68*k;arm=-.36*k;
  }else{
    const k=smooth(2.45,3.32,t);
    theta=1.53*k;h=.13+.8*Math.cos(k*Math.PI/2);
    x+=.84*Math.sin(k*Math.PI/2);arm=.92*Math.sin(Math.PI*k)-.7*k;
  }
  const stride=.155*Math.sin(4*Math.PI*walk)*Math.sin(Math.PI*walk);
  lift=Math.abs(stride)*.49;
  const target={x:x+.245*Math.sin(theta),y,z:h+.245*Math.cos(theta)};
  return {x,y,h,theta,arm,foot,lift,stride,target};
}
export function series(index){
  return Array.from({length:161},(_,i)=>({t:i/20,...motion(index,i/20).target}));
}
// Illustrative thresholds for synthesized trajectories only. No scene ID enters the classifier.
// The 0.8 s drop feature and accelerated 7 s notification are demo timings only.
export function analyze(frames,t){
  const i=Math.min(frames.length-1,Math.floor(t*20));
  const point=frames[i];
  const observed=frames.slice(0,i+1);
  const low=Math.min(...observed.map(p=>p.z));
  const drop=Math.max(...observed.map((p,k)=>observed[Math.max(0,k-16)].z-p.z));
  let label='分析中';
  if(t>=5.8){
    if(low<.4)label=drop>.62?'疑似跌倒':'缓慢滑落';
    else if(low<.69)label='蹲下';
    else label=point.z>.92?'弯腰':'正常坐下';
  }
  const risk=label==='疑似跌倒'||label==='缓慢滑落';
  return {point,label,risk,notify:risk&&t>=7,drop};
}
