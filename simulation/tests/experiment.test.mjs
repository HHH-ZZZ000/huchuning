import {interruptions,plotPoints,readout} from '../src/readings.js';
import {rates,analyzeRun,summarize} from '../src/analysis.js';
import {createDataset,exportCSV} from '../src/dataset.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults as c,synth,visible,compare,findFrame,parseRecording,evaluate,alarm,methods,codes,pose,labelsFor} from '../src/experiment.js';

test('按原始秒数回放，缺帧、目标切换不跨段求速或报警',()=>{
  const {frames,start}=parseRecording('t,x,y,z,id\n10,0,0,1,A\n10.25,1,0,1,A\n11,1,0,.2,A\n11.2,1,0,.2,B');
  assert.equal(start,10);
  assert.equal(findFrame(frames,.9),1);
  const {samples,events}=compare(frames,c);
  assert.equal(samples[1].speed,4);
  assert.ok(samples[2].gap&&samples[3].gap);
  assert.equal(samples[3].speed,null);
  assert.deepEqual(events.rule,[]);
});
test('拒绝破损记录与错误标注，允许显式丢失帧',()=>{
  const csv='t,x,y,z,quality\n0,0,0,1,ok\n';
  for(const row of ['0,1,1,1,ok','1,1,,1,ok','1,NaN,1,1,ok','1,0,0,0,other'])assert.throws(()=>parseRecording(csv+row));
  const {frames}=parseRecording(csv+'1,,,,lost');
  assert.equal(compare(frames,c).samples[1].quality,'lost');
  assert.throws(()=>parseRecording(JSON.stringify({frames,labels:[[0,2]]})));
  assert.equal(parseRecording(JSON.stringify({frames,source:'合成'})).source,'导入 · 合成');
});
test('三种方法同窗比较，脚本仅检查演示路径，前缀推理不读取未来帧',()=>{
  for(let action=0;action<5;action++){
    const frames=synth({...c,action});
    const {samples,events}=compare(frames,c);
    for(const key of methods)assert.equal(events[key].length,Number(action>=3));
    assert.deepEqual(compare(frames.slice(0,100),c).samples,samples.slice(0,100));
  }
});
test('按标注区间统计命中、漏报、重复、误报，未标注不给指标',()=>{
  const events=Object.fromEntries(methods.map(m=>[m,[1,3,4,9]]));
  assert.equal(evaluate(events,null),null);
  assert.deepEqual(evaluate(events,[[2,5],[6,7]]).rule,{hits:1,misses:1,repeats:1,falseAlarms:2,delays:[{index:0,seconds:1}]});
});
test('覆盖计算响应距离、朝向、遮挡与切面',()=>{
  const cfg={...c,rx:2,ry:1,rz:1,yaw:0,tilt:0,angle:40};
  assert.equal(visible(cfg,0,1,1),false);
  cfg.block=false;
  assert.equal(visible(cfg,0,1,1),true);
  assert.equal(visible(cfg,0,1,0),false);
  assert.equal(visible({...cfg,yaw:180},0,1,1),false);
  assert.equal(visible({...cfg,range:1},0,1,1),false);
});
test('异常隔离、恢复后自检与确定性噪声',()=>{
  for(const fault of ['blocked','multi','lost','offline']){
    const {samples}=compare(synth({...c,fault}),c);
    assert.equal(samples[80].quality,fault);
    assert.equal(samples[110].quality,'warming');
    assert.equal(samples[120].quality,'ok');
  }
  const noisy=synth({...c,noise:.1});
  assert.notDeepEqual(noisy,synth(c));
  assert.deepEqual(noisy,synth({...c,noise:.1}));
});
test('取消窗口、主动求助、断网补发、确认处置和回拖均按实验时间执行',()=>{
  const op=(type,time)=>({type,time});
  assert.equal(alarm(14,[3],[op('cancel',12)],10).state,'已取消');
  assert.equal(alarm(14,[3],[op('cancel',13)],10).state,'已送达');
  const ops=[op('help',4),op('ack',20),op('done',21)];
  assert.equal(alarm(4,[],ops,10).state,'已送达');
  assert.equal(alarm(17,[],ops,10,true).state,'断网排队');
  const {state,log}=alarm(55,[],ops,10,true,true);
  assert.equal(state,'已处理');
  assert.equal(new Set(log.map(e=>e.id)).size,1);
  assert.equal(log.filter(e=>e.status==='已送达').length,1);
  assert.equal(alarm(55,[],[ops[0]],10,true,true).log.filter(e=>e.status==='已送达').length,2);
  assert.equal(alarm(3,[],ops,10).state,'监测中');
});

test('七种动作使用相同的姿态、采样时钟及标注，位移旋转可复现',()=>{
  for(let action=0;action<7;action++){
    const cfg={...c,action,heading:37,startX:.15,offset:-.3,duration:10,pace:.8};
    const frames=synth(cfg);
    assert.deepEqual(frames,synth(cfg));
    assert.equal(frames.length,201);
    assert.equal(labelsFor(cfg).length,Number(action===3||action===4));
    frames.forEach((p,i)=>{
      const prev=frames[i-1];
      assert.equal(p.t,i/20);
      assert.equal(p.behavior_label,codes[action]);
      assert.deepEqual({x:p.x,y:p.y,z:p.z},pose(cfg,p.t).target);
      if(prev)assert.ok(Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z)<.15);
    });
  }
  const walk=synth({...c,action:5,heading:90});
  assert.ok(Math.abs(walk[0].x-walk.at(-1).x)<1e-9&&walk.at(-1).y-walk[0].y>2);
  const rise=synth({...c,action:6});
  assert.ok(rise.at(-1).z>rise[0].z+.3);
});
test('水平与垂直视场独立，丢失掩码与几何判定一致',()=>{
  const cfg={...c,block:false,rx:1,ry:0,rz:1,tilt:0,yaw:0,vertical:30,angle:90,mask:true};
  assert.equal(visible(cfg,0,.5,1),true);
  assert.equal(visible(cfg,0,0,.5),false);
  assert.equal(visible({...cfg,vertical:90},0,0,.5),true);
  assert.equal(visible({...cfg,angle:30},0,.5,1),false);
  for(const f of synth(cfg))assert.equal(f.quality,visible(cfg,f.x,f.y,f.z)?'ok':'blind');
});

test('CSV 截取保留实验编号、时间戳、原序号与边界速度，完整文件能回读',()=>{
  const data=createDataset(c),other=createDataset(c),{samples}=compare(data.frames,c);
  assert.notEqual(data.experiment_id,other.experiment_id);
  const range=exportCSV(data,samples,1,2).trim().split('\r\n');
  assert.equal(range.length,22);
  const row=range[1].split(',');
  assert.equal(row[0],data.experiment_id);
  assert.deepEqual(row.slice(1,4),['1','20','01']);
  assert.equal(+row[7],samples[20].speed);
  assert.deepEqual(row.slice(8,11),['SLIDE','SIMULATION','ok']);
  assert.throws(()=>exportCSV(data,samples,5,2));
  assert.throws(()=>exportCSV(data,samples,1.02,1.03));
  const back=parseRecording(exportCSV(data,samples));
  assert.deepEqual(back.labels,data.labels);
  assert.deepEqual(back.frames,data.frames);
  assert.equal(back.data_source,'SIMULATION');
  assert.equal(parseRecording(exportCSV(data,samples,5,7)).labels,null);
});
test('异常坐标、缺失、丢失及跨段速度按空值导出，未知来源不当作真实雷达',()=>{
  const csv='timestamp,x,y,z,target_id,data_quality\n100,0,0,1,A,ok\n100.1,0,,1,A,ok\n100.2,0,0,999,A,ok\n100.3,,,,A,lost\n100.4,0,0,1,A,ok';
  const data=createDataset(c,parseRecording(csv));
  assert.deepEqual(data.frames.map(f=>f.quality),['ok','missing','invalid','lost','ok']);
  assert.equal(data.data_source,'UNVERIFIED');
  const rows=exportCSV(data,compare(data.frames,c).samples).trim().split('\r\n').slice(1);
  assert.ok(rows.every(row=>row.split(',')[7]===''));
  assert.equal(rows.at(-1).split(',')[1],'100.4');
  assert.equal(rows.at(-1).split(',')[12],'1');
  assert.throws(()=>parseRecording('t,x,y,z,data_source\n0,0,0,1,SIMULATION\n1,0,0,1,REAL_RADAR'));
  const external=parseRecording('t,x,y,z,data_source\n0,0,0,1,REAL_RADAR\n1,0,0,1,REAL_RADAR');
  assert.equal(external.data_source,'REAL_RADAR');
  assert.match(external.source,/未核验/);
});

test('逐帧混淆矩阵与区间命中独立，未标注、无有效帧、零分母不填零',()=>{
  assert.deepEqual(rates({TP:2,FP:1,TN:3,FN:2}),{TP:2,FP:1,TN:3,FN:2,
    accuracy:5/8,precision:2/3,recall:.5,f1:4/7,fpr:.25,fnr:.5});
  const normal=rates({TP:0,FP:0,TN:1,FN:0});
  assert.equal(normal.precision,null);assert.equal(normal.f1,null);
  assert.equal(normal.recall,null);assert.equal(normal.fnr,null);
  assert.equal(normal.fpr,0);
  const data={frames:Array.from({length:7},(_,t)=>({t})),labels:[[1,3],[5,6]]};
  const output={events:{single:[0,2,3]},samples:['ok','ok','ok','ok','ok','lost','warming'].map((quality,i)=>({quality,single:[0,2,3].includes(i)}))};
  const metric=summarize(data,output).metrics.single;
  assert.equal(metric.hits,1);assert.equal(metric.misses,0);assert.equal(metric.falseAlarms,1);
  assert.equal(metric.repeats,1);assert.equal(metric.unobserved,1);assert.equal(metric.p95,1);
  assert.deepEqual(metric.frames,rates({TP:2,FP:1,TN:1,FN:1}));
  assert.equal(summarize({...data,labels:null},output).metrics,null);
});
test('单跑和对照使用相同数据，五种正常动作与两个正例按事件复核',()=>{
  for(let action=0;action<7;action++){
    const data=createDataset({...c,action}),all=analyzeRun(data,c,'all');
    for(const m of methods){
      const one=analyzeRun(data,c,m);
      assert.deepEqual(Object.keys(one.metrics),[m]);
      assert.deepEqual(one.metrics[m],all.metrics[m]);
      assert.deepEqual(one.events[m],all.events[m]);
      assert.equal(one.metrics[m].hits,data.labels.length);
      assert.equal(one.metrics[m].falseAlarms,0);
    }
  }
  const squat=createDataset({...c,action:2});
  assert.equal(analyzeRun(squat,{...c,singleZ:.7},'single').metrics.single.falseAlarms,1);
  const slide=createDataset(c);
  for(const change of [{minDrop:1.5},{descent:1},{hold:3},{lowZ:.3}]){
    assert.equal(analyzeRun(slide,{...c,...change},'rule').metrics.rule.misses,1);
  }
  const moving=slide.frames.map(f=>({...f,x:f.x+2*f.t}));
  assert.equal(compare(moving,c).events.rule.length,0);
});
test('时序接口只接收六个历史坐标样本，未选中时不调用，无效分数被拒绝',()=>{
  const frames=synth(c);
  let calls=0;
  const model={predict(seq){
    assert.equal(seq.length,6);
    assert.deepEqual(Object.keys(seq[0]),['t','x','y','z']);
    assert.ok(seq.every(p=>p.t<=seq.at(-1).t));
    calls++;return .2;
  }};
  compare(frames,c,['single'],model);
  assert.equal(calls,0);
  assert.deepEqual(compare(frames,c,['ai'],model).events.ai,[]);
  assert.equal(calls,151);
  assert.throws(()=>compare(frames,c,['ai'],{predict:()=>NaN}));
});

// Match the panel's visible samples to the underlying observations, including
// the first point of each stroke (Canvas moveTo vs lineTo).
function plotted(frames,samples,speed,start=0){
  const points=[];
  plotPoints(frames,samples,findFrame(frames,start),frames.length-1,start,speed,
    (t,v,split,i)=>points.push({t,v,split,i}));
  return points;
}

test('WALK 缺失注入保留 161 个采样时刻，图表与 CSV 同步遮去 50 帧，恢复首帧只显示高度',()=>{
  const cfg={...c,action:5,fault:'missing'},data=createDataset(cfg),{frames}=data;
  const {samples}=compare(frames,cfg);
  assert.deepEqual(frames,synth(cfg));
  assert.equal(frames.length,161);
  assert.ok(frames.every((f,i)=>f.t===i/20&&f.id==='01'&&f.behavior_label==='WALK'&&Number.isFinite(f.z)));
  assert.deepEqual(interruptions(frames),[{from:3,to:5.5,reason:'missing',count:50}]);
  const rows=exportCSV(data,samples).trim().split('\r\n').slice(1).map(s=>s.split(','));
  for(const speed of [false,true]){
    const points=plotted(frames,samples,speed);
    assert.deepEqual(points.filter(p=>p.split).map(p=>p.i),speed?[1,111]:[0,110]);
    assert.equal(points.length,speed?109:111);
    const field=speed?7:6;
    assert.deepEqual(points.map(({i,t,v})=>[i,t,v]),rows.filter(r=>r[field]!=='').map(r=>[+r[2],+r[1],+r[field]]));
  }
  assert.deepEqual(readout(frames,samples,60,3).values,[null,null,null,null]);
  assert.equal(readout(frames,samples,110,5.5).values[3],null);
  assert.equal(readout(frames,samples,111,5.55).values[3],samples[111].speed);
  const end=readout(frames,samples,160,8.811);
  assert.equal(end.status,'end');assert.equal(end.ended,true);
  assert.deepEqual(end.values,[frames[160].x,frames[160].y,frames[160].z,samples[160].speed]);
});

test('无异常 WALK 连续，改变可见窗口不丢弃首个可见速度',()=>{
  const frames=synth({...c,action:5}),{samples}=compare(frames,c);
  assert.deepEqual(interruptions(frames),[]);
  for(const speed of [true,false]){
    const points=plotted(frames,samples,speed);
    assert.equal(points.length,speed?160:161);
    assert.equal(points.filter(p=>p.split).length,1);
    assert.deepEqual(plotted(frames,samples,speed,3.02)[0],{...points.find(p=>p.i===61),split:true});
  }
});

test('目标丢失、长时间缺帧及目标切换均断线，末帧丢失时不回填旧坐标',()=>{
  const rows='timestamp,x,y,z,target_id,data_quality,data_source\n'+[
    '0,0,0,1,A,ok','0.1,0,0,1,A,ok','0.2,,,,A,lost','0.3,0,0,0,A,ok','0.4,0,0,0,A,ok',
    '1.2,1,0,1,A,ok','1.3,1,0,1,B,ok','1.4,1,0,1,B,ok','1.5,,,,B,lost'
  ].map(s=>s+',REAL_RADAR').join('\n');
  const data=createDataset(c,parseRecording(rows)),{frames}=data,{samples}=compare(frames,c);
  assert.deepEqual(interruptions(frames).map(g=>g.reason),['lost','gap','switch','lost']);
  assert.deepEqual(plotted(frames,samples,false).filter(p=>p.split).map(p=>p.i),[0,3,5,6]);
  assert.deepEqual(plotted(frames,samples,true).map(p=>p.i),[1,4,7]);
  assert.deepEqual(readout(frames,samples,3,.3).values,[0,0,0,null]);
  assert.deepEqual(readout(frames,samples,4,1).values,[null,null,null,null]);
  assert.deepEqual(readout(frames,samples,8,3).values,[null,null,null,null]);
  assert.match(exportCSV(data,samples),/REAL_RADAR,lost/);
});

test('非有限坐标和空值不被当成零，速度单独缺失时保留有效高度',()=>{
  for(const invalid of [null,undefined,NaN,Infinity]){
    const frames=synth(c).slice(0,5),{samples}=compare(frames,c);
    frames[1].x=invalid;
    assert.deepEqual(plotted(frames,samples,false).map(p=>p.i),[0,2,3,4]);
    assert.deepEqual(readout(frames,samples,1,.05).values,[null,null,null,null]);
    samples[3].speed=invalid;
    assert.deepEqual(plotted(frames,samples,true).map(p=>p.i),[4]);
    assert.equal(readout(frames,samples,3,.15).values[2],frames[3].z);
    assert.equal(readout(frames,samples,3,.15).values[3],null);
  }
});
