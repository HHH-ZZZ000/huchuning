// Rendering must respect the observation mask even when a simulation has
// ground-truth coordinates for an unavailable observation.
function qualityOf(frame){
  if(frame.quality!=='ok')return frame.quality||'missing';
  const {x,y,z}=frame;
  if(x==null||y==null||z==null)return 'missing';
  return Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z)?'ok':'invalid';
}

// Invalid runs end at the first following sample, exclusive. A change of
// target breaks the path without claiming that the new target is missing.
export function interruptions(frames){
  const spans=[];
  for(let i=0;i<frames.length;i++){
    const f=frames[i],prev=frames[i-1],reason=qualityOf(f);
    if(reason!=='ok'){
      const first=i;
      while(i+1<frames.length&&qualityOf(frames[i+1])===reason)i++;
      spans.push({reason,from:f.t,to:frames[i+1]?.t??frames[i].t,count:i-first+1});
    }else if(prev&&qualityOf(prev)==='ok'){
      if(f.t-prev.t>.5)spans.push({reason:'gap',from:prev.t,to:f.t});
      else if(prev.id!==f.id)spans.push({reason:'switch',from:f.t,to:f.t});
    }
  }
  return spans;
}

function segmentStart(frames,samples,i){
  if(!i||samples[i].gap)return true;
  const a=frames[i-1],b=frames[i];
  return a.id!==b.id||b.t-a.t>.5||qualityOf(a)!=='ok';
}

// The notification clock runs past the recording. Show the actual terminal
// frame there, never search backwards for an older valid position.
export function readout(frames,samples,i,t){
  const f=frames[i],s=samples[i],ended=t>frames.at(-1).t;
  const quality=qualityOf(f);
  const stale=!ended&&t-f.t>.5;
  const usable=quality==='ok'&&!stale;
  const status=ended?'end':stale?'gap':quality==='ok'?s.quality:quality;
  const speed=usable&&!segmentStart(frames,samples,i)&&Number.isFinite(s.speed)?s.speed:null;
  return {status,quality,ended,values:usable?[f.x,f.y,f.z,speed]:[null,null,null,null]};
}

// Iterate only the visible time window. Keep isolated points and explicitly
// start a new path after an invalid sample, a time gap or a target change.
export function plotPoints(frames,samples,begin,end,start,speed,visit){
  let pen=false;
  for(let i=begin;i<=end;i++){
    const f=frames[i],v=speed?samples[i].speed:f.z;
    const split=segmentStart(frames,samples,i);
    if(f.t<start||qualityOf(f)!=='ok'||!Number.isFinite(v)||(speed&&split)){
      pen=false;
      continue;
    }
    visit(f.t,v,!pen||split,i);
    pen=true;
  }
}
