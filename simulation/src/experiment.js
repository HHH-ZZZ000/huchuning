import {motion} from './simulation.js';

export const defaults={
  action:3, pace:1, offset:0, noise:0, fault:'none', window:4, threshold:.6, wait:10, outage:false, retry:false,
  rx:1.85,ry:.6,rz:2.15, tilt:34, yaw:-15, angle:90, range:4, plane:0,
  toiletX:-1.55,toiletY:0, sinkX:-.65,sinkY:1.35, screenX:.55,screenY:1.15,
  block:true, coverage:true, trail:true, mask:false
};
const rad=Math.PI/180;
export function direction(c){
  const a=c.yaw*rad,b=c.tilt*rad;
  return [-Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),-Math.sin(b)];
}
// Room coordinates are metres, Z up. Only the optional screen blocks rays.
export function visible(c,x,y,z){
  const [a,b,d]=direction(c),u=x-c.rx,v=y-c.ry,w=z-c.rz;
  const dist=Math.hypot(u,v,w);
  if(dist>c.range||u*a+v*b+w*d<dist*Math.cos(c.angle*rad/2))return false;
  const f=(c.screenX-c.rx)/u;
  return !(c.block&&f>0&&f<1&&Math.abs(c.ry+v*f-c.screenY)<.55&&c.rz+w*f<1.95);
}
export function pose(c,t){
  // Sit, pause, then slide off the front of the seat.
  const time=t*c.pace;
  const p=motion(c.action===3?0:c.action,time);
  if(c.action===3){
    let k=Math.min(1,Math.max(0,(time-4.3)/2.2));k=k*k*(3-2*k);
    p.x+=.63*k;p.foot+=.78*k;p.h-=.39*k;p.theta-=.7*k;p.arm-=.38*k;
  }
  const seated=c.action===0||c.action===3;
  const shift=seated?c.toiletX+.85:0;
  const approach=seated?Math.max(0,1-time/2)*1.98:0;
  p.x+=shift+approach;p.foot+=shift+approach;
  p.y+=(seated?c.toiletY:0)+c.offset;
  return p;
}
export function synth(c){
  return Array.from({length:Math.ceil(160/c.pace)+1},(_,i)=>{
    const t=i/20,p=pose(c,t),x=p.x+.245*Math.sin(p.theta),y=p.y,z=p.h+.245*Math.cos(p.theta);
    const fault=t*c.pace>=3&&t*c.pace<5.5?c.fault:'none';
    const quality=fault!=='none'?fault:c.mask&&!visible(c,x,y,z)?'blind':'ok';
    const jitter=k=>c.noise*Math.sin((i+1)*k)*Math.cos(i*1.79);
    return {t,x:x+jitter(12),y:y+jitter(7),z:z+jitter(23),quality,id:'01'};
  });
}
const qualities=['ok','lost','blocked','multi','offline','blind'];
export function parseRecording(text){
  text=text.trim();
  if(!text||text.length>48000000)throw Error('文件为空或超过 48 MB');
  let rows,labels=null,source='导入 · 来源未核验';
  if(/^[\[{]/.test(text)){
    const data=JSON.parse(text);
    rows=Array.isArray(data)?data:data?.frames;
    labels=data?.labels??null;
    if(data?.source?.includes?.('合成'))source='导入 · 合成';
  }else{
    const [head,...lines]=text.split(/\r?\n/);
    const keys=head.split(',').map(k=>k.trim());
    if(!['t','x','y','z'].every(k=>keys.includes(k))||new Set(keys).size!==keys.length)throw Error('请提供 t,x,y,z 列');
    rows=lines.map(line=>{
      const fields=line.split(',').map(s=>s.trim());
      if(fields.length!==keys.length)throw Error('CSV 列数不一致');
      return Object.fromEntries(keys.map((k,i)=>[k,fields[i]]));
    });
  }
  if(!Array.isArray(rows)||rows.length<2||rows.length>100000)throw Error('需 2～100000 行目标记录');
  const number=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()?Number(v):NaN;
  const start=number(rows[0]?.t);
  let last=-Infinity;
  const frames=rows.map((row,i)=>{
    const t=number(row?.t)-start,quality=row?.quality||'ok',id=String(row?.id??'01');
    const [x,y,z]=['x','y','z'].map(k=>number(row?.[k]));
    if(!Number.isFinite(t)||t<=last||t>86400||!qualities.includes(quality)||!/^[-\w]{1,48}$/.test(id)||
       (quality==='ok'&&![x,y,z].every(v=>Number.isFinite(v)&&Math.abs(v)<=100)))
      throw Error('第 '+(i+1)+' 条记录无效，检查时间顺序、坐标、质量和目标编号');
    last=t;
    return quality==='ok'?{t,x,y,z,id,quality}:{t,id,quality};
  });
  if(labels!==null&&(!Array.isArray(labels)||labels.some((r,i)=>!Array.isArray(r)||r.length!==2||
      !r.every(Number.isFinite)||r[0]<0||r[0]>=r[1]||r[1]>last+1e-6||(i&&r[0]<=labels[i-1][1]))))
    throw Error('标注区间应按归零时间递增，不重叠且在采样范围内');
  return {frames,source,start,labels};
}
export function findFrame(frames,t){
  let lo=0,hi=frames.length;
  while(lo+1<hi){
    const mid=(lo+hi)>>1;
    if(frames[mid].t<=t)lo=mid;else hi=mid;
  }
  return lo;
}

// Small temporal classifier: train a sigmoid readout on synthetic height
// sequences sampled at six equally spaced lags. No recording enters training.
const sigmoid=x=>1/(1+Math.exp(-x));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function train(){
  const w=Array(7).fill(0);
  for(let epoch=0;epoch<60;epoch++){
    for(let i=0;i<120;i++){
      const risk=i%2,low=risk ? .1+(i%11)*.019 : .46+(i%9)*.055;
      const seq=Array.from({length:6},(_,j)=>{
        const phase=Math.min(1,Math.max(0,(j-i%3)/(1+i%4)));
        const h=1.16+phase*(low-1.16);
        return 1-(i%6===0&&j===5?1.1:h+.04*Math.sin(i*j));
      });
      seq.push(1);
      const error=risk-sigmoid(dot(w,seq));
      for(let k=0;k<w.length;k++)w[k]+=.07*error*seq[k];
    }
  }
  return w;
}
export const weights=train();
export const methods=['single','rule','ai'];
export function compare(frames,c){
  let begin=0,lowSince=null,head=0;
  const peaks=[];
  const events={single:[],rule:[],ai:[]},armed={single:true,rule:true,ai:true};
  const samples=frames.map((p,i)=>{
    const prev=frames[i-1],dt=p.t-prev?.t;
    const gap=!!prev&&(dt>.5||prev.id!==p.id||prev.quality!=='ok');
    if(gap||p.quality!=='ok'){begin=i;lowSince=null;head=peaks.length=0}
    if(p.quality!=='ok')return {quality:p.quality};
    while(frames[begin].t<p.t-c.window)begin++;
    while(head<peaks.length&&peaks[head]<begin)head++;
    while(peaks.length>head&&frames[peaks.at(-1)].z<=p.z)peaks.pop();
    peaks.push(i);
    const peak=peaks[head];
    const speed=i&&!gap?Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z)/dt:null;
    if(p.z<.4)lowSince??=p.t;else lowSince=null;
    const span=p.t-frames[begin].t,drop=frames[peak].z-p.z;
    if(span<.5)return {quality:'warming',speed,gap};
    const seq=Array.from({length:6},(_,k)=>1-frames[Math.max(begin,findFrame(frames,p.t-span*(5-k)/5))].z);
    const score=sigmoid(dot(weights,[...seq,1]));
    const result={quality:'ok',speed,score,drop,single:p.z<.4,
      rule:lowSince!==null&&p.t-lowSince>=.25&&drop>=.48,ai:score>=c.threshold};
    for(const key of methods){
      if(p.z>.85)armed[key]=true;
      if(armed[key]&&result[key]){events[key].push(p.t);armed[key]=false}
    }
    return result;
  });
  return {samples,events};
}
// Non-overlapping matching intervals in relative seconds.
export function evaluate(events,labels){
  if(!labels)return null;
  return Object.fromEntries(methods.map(key=>{
    let i=0,hits=0,repeats=0,falseAlarms=0;
    const delays=[];
    for(const time of events[key]){
      while(i<labels.length&&time>labels[i][1])i++;
      if(i===labels.length||time<labels[i][0]){falseAlarms++;continue}
      if(delays.at(-1)?.index===i){repeats++;continue}
      hits++;delays.push({index:i,seconds:time-labels[i][0]});
    }
    return [key,{hits,misses:labels.length-hits,falseAlarms,repeats,delays}];
  }));
}

export function alarm(t,events,inputs,wait,outage=false,retry=false){
  // Replay user operations in experiment time, including when seeking back.
  let state='监测中',at=null,deadline=null,number=0;
  const log=[];
  const record=(time,status)=>{state=status;log.push({id:'E'+number,time,status})};
  let queued=false,retryAt=null;
  function send(time){
    if(outage&&time>=2&&time<18){queued=true;record(time,'断网排队');return}
    record(time,'已发送');record(time,'已送达');retryAt=retry?time+30:null;
  }
  function tick(time){
    if(deadline!==null&&time>=deadline){
      send(deadline);deadline=null;
    }
    if(queued&&time>=18){queued=false;record(18,'恢复补发');send(18)}
    if(retryAt!==null&&time>=retryAt&&state==='已送达'){
      record(retryAt,'未确认重试');record(retryAt,'已送达');retryAt=null;
    }
  }
  for(const op of [...events.map(time=>({time,type:'risk'})),...inputs].sort((a,b)=>a.time-b.time)){
    if(op.time>t)break;
    tick(op.time);
    if(op.type==='help'){
      if(!queued)number++;
      at=op.time;deadline=null;record(at,'主动求助');send(at);
    }else if(op.type==='risk'&&['监测中','已取消','已处理'].includes(state)){
      number++;at=op.time;deadline=at+wait;record(at,'声光提示');
    }else if(op.type==='cancel'&&deadline!==null){deadline=null;record(op.time,'已取消')}
    else if(op.type==='ack'&&state==='已送达')record(op.time,'已确认');
    else if(op.type==='done'&&state==='已确认')record(op.time,'已处理');
  }
  tick(t);
  return {state,deadline,log,at,number};
}
