import {motion} from './simulation.js';

export const defaults={
  action:3, pace:1, duration:8, heading:0, startX:0, offset:0, noise:0, fault:'none', window:4, threshold:.6, wait:10, outage:false, retry:false,
  singleZ:.4, lowZ:.4, minDrop:.48, hold:.25, descent:.12, activity:.22,
  rx:1.85,ry:.6,rz:2.15, tilt:34, yaw:-15, angle:90, vertical:50, range:4, plane:0,
  toiletX:-1.55,toiletY:0, sinkX:-.65,sinkY:1.35, screenX:.55,screenY:1.15,
  block:true, coverage:true, trail:true, mask:false
};
const rad=Math.PI/180;
export function direction(c){
  const a=c.yaw*rad,b=c.tilt*rad;
  return [-Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),-Math.sin(b)];
}
// Optical axis, lateral and vertical unit vectors in the room's Z-up system.
export function basis(c){
  const a=c.yaw*rad,b=c.tilt*rad;
  return [direction(c),[Math.sin(a),Math.cos(a),0],
    [-Math.cos(a)*Math.sin(b),Math.sin(a)*Math.sin(b),Math.cos(b)]];
}
// This is an angular field with a spherical range limit, not a device specification.
export function fieldTest(c){
  const [axis,right,up]=basis(c),h=Math.tan(c.angle*rad/2),v=Math.tan(c.vertical*rad/2);
  return (x,y,z)=>{
    const dx=x-c.rx,dy=y-c.ry,dz=z-c.rz;
    const dot=a=>dx*a[0]+dy*a[1]+dz*a[2],depth=dot(axis);
    if(depth<=0||dx*dx+dy*dy+dz*dz>c.range**2||Math.abs(dot(right))>h*depth||Math.abs(dot(up))>v*depth)return false;
    const f=(c.screenX-c.rx)/dx;
    return !(c.block&&f>0&&f<1&&Math.abs(c.ry+dy*f-c.screenY)<.55&&c.rz+dz*f<1.95);
  };
}
export const visible=(c,x,y,z)=>fieldTest(c)(x,y,z);

export const actions=['正常坐下','弯腰取物','蹲下','缓慢滑落','快速跌倒','正常行走','正常起身'];
export const codes=['SIT','BEND','SQUAT','SLIDE','FALL','WALK','RISE'];
export function labelsFor(c){
  const onset=({3:4.3,4:2.45})[c.action]/c.pace;
  return onset<c.duration?[[onset,c.duration]]:[];
}
function localPose(c,time){
  const seated=[0,3,6].includes(c.action);
  const rise=c.action===6;
  const p=motion(seated?0:c.action===5?1:c.action,rise?Math.max(2,4-time):time);
  if(c.action===5||rise){
    const u=Math.min(1,Math.max(0,rise?(time-2)/4:time/8));
    const step=u*u*(3-2*u),distance=rise?1.84:2.46;
    p.x=p.foot=rise?p.x+distance*step:-1.23+distance*step;
    p.y=rise?0:-.45;
    p.stride=.177*Math.sin((rise?6:8)*Math.PI*step)*Math.sin(Math.PI*u);
    p.lift=.5*Math.abs(p.stride);
    if(!rise){p.h=.93+.018*Math.abs(p.stride)/.177;p.theta=.035;p.arm=0}
  }
  // Bend the knees so the extended hand reaches the bottle at the low point.
  if(c.action===1)p.h-=.28*p.theta/1.37;
  if(c.action===3){
    let k=Math.min(1,Math.max(0,(time-4.3)/2.2));k=k*k*(3-2*k);
    p.x+=.63*k;p.foot+=.78*k;p.h-=.39*k;p.theta-=.7*k;p.arm-=.38*k;
  }
  const shift=seated?c.toiletX+.85:0;
  const approach=seated&&!rise?Math.max(0,1-time/2)*1.98:0;
  p.x+=shift+approach;p.foot+=shift+approach;
  p.y+=seated?c.toiletY:0;
  return p;
}
export function pose(c,t){
  const p=localPose(c,t*c.pace),origin=localPose(c,0);
  const angle=c.heading*rad,cos=Math.cos(angle),sin=Math.sin(angle);
  const dx=p.x-origin.x,dy=p.y-origin.y;
  const foot=p.foot-p.x;
  const x=origin.x+c.startX+dx*cos-dy*sin,y=origin.y+c.offset+dx*sin+dy*cos;
  const lean=.245*Math.sin(p.theta);
  return {...p,x,y,foot,angle,target:{x:x+lean*cos,y:y+lean*sin,z:p.h+.245*Math.cos(p.theta)}};
}
export function synth(c){
  const inside=fieldTest(c);
  return Array.from({length:Math.round(c.duration*20)+1},(_,i)=>{
    const t=i/20,{x,y,z}=pose(c,t).target;
    const fault=t*c.pace>=3&&t*c.pace<5.5?c.fault:'none';
    const quality=fault!=='none'?fault:c.mask&&!inside(x,y,z)?'blind':'ok';
    const jitter=k=>c.noise*Math.sin((i+1)*k)*Math.cos(i*1.79);
    return {t,x:x+jitter(12),y:y+jitter(7),z:z+jitter(23),quality,id:'01',behavior_label:codes[c.action]};
  });
}
const qualities=['ok','lost','blocked','multi','offline','blind','missing','invalid'];
export function parseRecording(text){
  text=text.trim();
  if(!text||text.length>48000000)throw Error('文件为空或超过 48 MB');
  let rows,labels=null,source='导入 · 来源未核验',declaration,origin=0;
  if(/^[\[{]/.test(text)){
    const data=JSON.parse(text);
    rows=Array.isArray(data)?data:data?.frames;
    labels=data?.labels??null;
    if(data?.source?.includes?.('合成'))source='导入 · 合成';
    declaration=data?.data_source;
    if(data?.version&&Number.isFinite(data.start))origin=data.start;
  }else{
    const [head,...lines]=text.split(/\r?\n/);
    const keys=head.split(',').map(k=>k.trim());
    if(!keys.includes('t')&&!keys.includes('timestamp')||!['x','y','z'].every(k=>keys.includes(k))||new Set(keys).size!==keys.length)throw Error('请提供 t 或 timestamp 以及 x,y,z 列');
    rows=lines.map(line=>{
      const fields=line.split(',').map(s=>s.trim());
      if(fields.length!==keys.length)throw Error('CSV 列数不一致');
      return Object.fromEntries(keys.map((k,i)=>[k,fields[i]]));
    });
  }
  if(!Array.isArray(rows)||rows.length<2||rows.length>100000)throw Error('需 2～100000 行目标记录');
  const number=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()?Number(v):NaN;
  const timestamp=row=>number(row?.t??row?.timestamp);
  const start=timestamp(rows[0]);
  const sources=new Set([declaration,...rows.map(r=>r?.data_source)].filter(Boolean));
  if(sources.size>1)throw Error('单份实验不能混合数据来源');
  if(source==='导入 · 合成'||sources.has('SIMULATION'))source='导入 · 合成';
  else if(sources.has('REAL_RADAR'))source='导入 · 雷达声明未核验';
  const data_source=source==='导入 · 合成'?'SIMULATION':sources.has('REAL_RADAR')?'REAL_RADAR':'UNVERIFIED';
  const experiment=rows[0]?.experiment_id;
  let last=-Infinity;
  const frames=rows.map((row,i)=>{
    const t=timestamp(row)-start,id=String(row?.id??row?.target_id??'01');
    let quality=row?.quality||row?.data_quality||'ok';
    const behavior_label=row?.behavior_label||'UNKNOWN';
    if(row?.experiment_id!==experiment||!/^\w{1,32}$/.test(behavior_label))throw Error('请提供单个实验，行为标签应为英文、数字或下划线');
    const [x,y,z]=['x','y','z'].map(k=>number(row?.[k]));
    if(quality==='ok'&&row?.timestamp!=null){
      if(['x','y','z'].some(k=>row[k]==null||String(row[k]).trim()===''))quality='missing';
      else if(![x,y,z].every(v=>Number.isFinite(v)&&Math.abs(v)<=100))quality='invalid';
    }
    if(!Number.isFinite(t)||t<=last||t>86400||!qualities.includes(quality)||!/^[-\w]{1,48}$/.test(id)||
       (quality==='ok'&&![x,y,z].every(v=>Number.isFinite(v)&&Math.abs(v)<=100)))
      throw Error('第 '+(i+1)+' 条记录无效，检查时间顺序、坐标、质量和目标编号');
    last=t;
    const frame={t,id,quality,behavior_label};
    if(quality==='ok')Object.assign(frame,{x,y,z});
    return frame;
  });
  if(labels===null&&rows.some(r=>r?.event_label!=null&&r.event_label!=='')){
    labels=[];
    for(const row of rows){
      if(String(row.event_label)==='0')continue;
      const a=number(row.onset_timestamp),b=number(row.end_timestamp);
      if(String(row.event_label)!=='1'||!Number.isFinite(a)||!Number.isFinite(b)||a>b||timestamp(row)<a||timestamp(row)>b)
        throw Error('事件标注与时间不一致');
      // A cropped event has no trustworthy onset for latency measurement.
      if(a<start||b>start+last){labels=null;break}
      if(labels.at(-1)?.[0]!==a-start)labels.push([a-start,b-start]);
    }
  }
  if(labels!==null&&(!Array.isArray(labels)||labels.some((r,i)=>!Array.isArray(r)||r.length!==2||
      !r.every(Number.isFinite)||r[0]<0||r[0]>=r[1]||r[1]>last+1e-6||(i&&r[0]<=labels[i-1][1]))))
    throw Error('标注区间应按归零时间递增，不重叠且在采样范围内');
  return {frames,source,start:start+origin,labels,data_source};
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
// Replaceable synchronous inference contract. The six causal samples contain
// only seconds and room coordinates, never script identity or annotations.
export const syntheticModel={
  id:'synthetic-logistic-1',training:'synthetic',weights,
  predict(sequence){return sigmoid(dot(weights,[...sequence.map(p=>1-p.z),1]))}
};
export function compare(frames,c,selected=methods,model=syntheticModel){
  if(!selected.length||selected.some(key=>!methods.includes(key)))throw Error('未知算法');
  let begin=0,low=null,head=0;
  const peaks=[];
  const events=Object.fromEntries(selected.map(k=>[k,[]]));
  const armed={single:true,rule:true,ai:true};
  const samples=frames.map((p,i)=>{
    const prev=frames[i-1],dt=p.t-prev?.t;
    const gap=!!prev&&(dt>.5||prev.id!==p.id||prev.quality!=='ok');
    if(gap||p.quality!=='ok'){begin=i;low=null;head=peaks.length=0}
    if(p.quality!=='ok')return {quality:p.quality};
    while(frames[begin].t<p.t-c.window)begin++;
    const speed=i&&!gap?Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z)/dt:null;
    const span=p.t-frames[begin].t;
    const result={quality:span<.5?'warming':'ok',speed,gap};
    if(selected.includes('rule')){
      while(head<peaks.length&&peaks[head]<begin)head++;
      while(peaks.length>head&&frames[peaks.at(-1)].z<=p.z)peaks.pop();
      peaks.push(i);
      if(p.z<c.lowZ)low??=p;else low=null;
      if(span>=.5){
        const peak=frames[peaks[head]],drop=peak.z-p.z;
        const descent=drop/Math.max(p.t-peak.t,.001),hold=low?p.t-low.t:0;
        const activity=low?Math.hypot(p.x-low.x,p.y-low.y,Math.max(0,p.z-low.z)):0;
        Object.assign(result,{drop,descent,hold,activity,
          rule:!!low&&hold+1e-9>=c.hold&&drop>=c.minDrop&&descent>=c.descent&&activity<=c.activity});
      }
    }
    if(span<.5)return result;
    if(selected.includes('single'))result.single=p.z<c.singleZ;
    if(selected.includes('ai')){
      const seq=Array.from({length:6},(_,k)=>{
        const {t,x,y,z}=frames[Math.max(begin,findFrame(frames,p.t-span*(5-k)/5))];
        return {t,x,y,z};
      });
      const score=model.predict(seq);
      if(!Number.isFinite(score)||score<0||score>1)throw Error('时序模型分数必须在 0 到 1 之间');
      result.score=score;result.ai=score>=c.threshold;
    }
    for(const key of selected){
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
  return Object.fromEntries(Object.keys(events).map(key=>{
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
