import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults as c,synth,visible,compare,findFrame,parseRecording,evaluate,alarm,methods} from '../src/experiment.js';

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
