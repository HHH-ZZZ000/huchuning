import {compare,evaluate,findFrame,methods,syntheticModel} from './experiment.js';
import {truthAtFrames} from './dataset.js';

const ratio=(a,b)=>b?a/b:null;
export function rates({TP,FP,TN,FN}){
  return {TP,FP,TN,FN,accuracy:ratio(TP+TN,TP+FP+TN+FN),precision:ratio(TP,TP+FP),
    recall:ratio(TP,TP+FN),f1:ratio(2*TP,2*TP+FP+FN),fpr:ratio(FP,FP+TN),fnr:ratio(FN,FN+TP)};
}

// Event matches are counted once. Frame classification excludes all invalid,
// interrupted and warming samples. Undefined ratios remain null in JSON.
export function summarize(data,{samples,events}){
  const {frames,labels}=data;
  const truth=truthAtFrames(frames,labels),selected=Object.keys(events);
  const counts=Object.fromEntries(selected.map(k=>[k,{TP:0,FP:0,TN:0,FN:0}]));
  const observed=new Set();
  let valid=0;
  samples.forEach((s,i)=>{
    if(s.quality!=='ok')return;
    valid++;
    if(!truth)return;
    const positive=truth[i]>=0;
    if(positive)observed.add(truth[i]);
    for(const k of selected)counts[k][positive?s[k]?'TP':'FN':s[k]?'FP':'TN']++;
  });
  const metrics=evaluate(events,labels);
  if(metrics)for(const k of selected){
    const m=metrics[k],delays=m.delays.map(d=>d.seconds).sort((a,b)=>a-b);
    m.unobserved=labels.length-observed.size;
    m.misses-=m.unobserved;
    m.recall=ratio(m.hits,observed.size);
    m.p95=delays[Math.ceil(delays.length*.95)-1]??null;
    m.frames=rates(counts[k]);
  }
  const evidence=Object.fromEntries(selected.map(k=>[k,events[k].slice(0,12).map(time=>{
    const i=findFrame(frames,time),{x,y,z}=frames[i],{speed,drop,hold,descent,activity,score}=samples[i];
    return {i,time,x,y,z,speed,drop,hold,descent,activity,score};
  })]));
  return {events,metrics,valid,evidence};
}

export function analyzeRun(data,c,method,preview){
  const keys=method==='all'?methods:[method];
  const results=preview||compare(data.frames,c,keys);
  return {id:crypto.randomUUID(),experiment_id:data.experiment_id,method,created:new Date().toISOString(),
    version:'MA-lab-2',model:keys.includes('ai')?syntheticModel.id:null,...summarize(data,results)};
}
