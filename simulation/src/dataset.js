import {actions,synth,labelsFor} from './experiment.js';

export function createDataset(c,record){
  const input=record||{source:'合成 · '+actions[c.action],data_source:'SIMULATION',
    start:0,frames:synth(c),labels:labelsFor(c)};
  return {...input,external:!!record,experiment_id:'MA-'+crypto.randomUUID(),created:new Date().toISOString()};
}

// Positive means inside an annotated interval. Missing annotations are not negatives.
export function truthAtFrames(frames,labels){
  if(!labels)return null;
  let k=0;
  return frames.map(({t})=>{
    while(k<labels.length&&labels[k][1]<t)k++;
    return k<labels.length&&labels[k][0]<=t?k:-1;
  });
}

export function exportCSV(data,samples,from=0,to=data.frames.at(-1).t){
  const {experiment_id,frames,start,labels,data_source}=data;
  if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to<from||to>frames.at(-1).t)
    throw Error('时间范围须在采样段内，起点不能晚于终点');
  const truth=truthAtFrames(frames,labels);
  const rows=['experiment_id,timestamp,frame_index,target_id,x,y,z,velocity,behavior_label,data_source,data_quality,elapsed_s,segment_start,event_label,onset_timestamp,end_timestamp,single,rule,ai,ai_score'];
  // IDs, labels and provenance are validated tokens. Preserve original indices,
  // sampling instants and derivatives even when selecting a subset.
  for(let i=0;i<frames.length;i++){
    const f=frames[i],s=samples[i];
    if(f.t<from||f.t>to)continue;
    const usable=f.quality==='ok',interval=labels?.[truth[i]];
    const prediction=key=>s.quality==='ok'?Number(s[key]):null;
    rows.push([experiment_id,start+f.t,i,f.id,usable?f.x:null,usable?f.y:null,usable?f.z:null,
      s.speed,f.behavior_label,data_source,f.quality,f.t,Number(usable&&(i===0||!!s.gap)),
      truth?Number(!!interval):null,interval?start+interval[0]:null,interval?start+interval[1]:null,
      prediction('single'),prediction('rule'),prediction('ai'),s.score].join(','));
  }
  if(rows.length===1)throw Error('此范围没有采样帧');
  return '\uFEFF'+rows.join('\r\n')+'\r\n';
}
