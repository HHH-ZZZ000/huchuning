import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,series,scenarios} from '../src/simulation.js';
import {createPorts} from '../src/ports.js';

for(const [i,label] of scenarios.entries()){
  test(label+' · 轨迹、判断和预警时序',()=>{
    const frames=series(i);
    assert.equal(frames.length,161);
    for(const p of frames){
      assert.ok(Math.hypot(p.x,p.y)<2.5 && p.z>=0 && p.z<3);
    }
    assert.equal(analyze(frames,4).label,'分析中');
    assert.equal(analyze(frames,6).notify,false);
    const end=analyze(frames,8);
    assert.equal(end.label,label);
    assert.equal(end.notify,i>=3);
    assert.equal(analyze(frames,1).notify,false);
  });
}
test('未接硬件和 API 时不产生数据或上传',async()=>{
  const ports=createPorts();
  assert.throws(()=>ports.ingest(new Uint8Array()),/未配置/);
  await assert.rejects(ports.upload([]),/未配置/);
});
test('适配器注入和模拟数据隔离',async()=>{
  const mock={source:'uart',t:1,x:0,y:1,z:1};
  const ports=createPorts({decodeUART:bytes=>bytes.length?[mock]:[],postTargets:async f=>f.length});
  await assert.rejects(ports.upload(series(0)),/UART/);
  assert.equal(await ports.upload(ports.ingest(new Uint8Array([1]))),1);
});
