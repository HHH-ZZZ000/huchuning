import {analyzeRun} from './analysis.js';
import {saveExperiment} from './archive.js';
import {methodNames,shortId} from './workbook.js';

const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?n.toFixed(2):'—';
const percent=n=>Number.isFinite(n)?(100*n).toFixed(1)+'%':'—';
const table=(columns,rows)=>`<div class="scrollTable"><table><thead><tr>${columns.map(h=>'<th>'+h+'</th>').join('')}</tr></thead>
  <tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;

function results({metrics,events,evidence,valid},data,c){
  const keys=Object.keys(events);
  const frameStats=metrics?table(['方法','TP','FP','TN','FN','准确率','精确率','召回率','F1','误报率','漏报率'],keys.map(k=>{
    const f=metrics[k].frames;
    return [methodNames[k],f.TP,f.FP,f.TN,f.FN,...['accuracy','precision','recall','f1','fpr','fnr'].map(v=>percent(f[v]))];
  })):'';
  const eventStats=metrics?table(['方法','触发','命中','漏报','误报','重复','不可评估','事件召回','P95 延迟'],keys.map(k=>{
    const m=metrics[k];
    return [methodNames[k],events[k].length,m.hits,m.misses,m.falseAlarms,m.repeats,m.unobserved,percent(m.recall),m.p95===null?'—':fmt(m.p95)+' s'];
  })):'';
  const reasons={
    single:p=>'高度 '+p.z.toFixed(4)+' m',
    rule:p=>'下降 '+fmt(p.drop)+' m · 均速 '+fmt(p.descent)+' m/s · 低位 '+fmt(p.hold)+' s · 位移 '+fmt(p.activity)+' m',
    ai:p=>'合成模型分数 '+p.score.toFixed(4)
  };
  const triggers=keys.flatMap(k=>evidence[k].map(p=>[methodNames[k],
    '<button class="jump" data-time="'+p.time+'" title="回到原轨迹">↗ '+fmt(p.time)+' s</button>',
    '#'+p.i,[p.x,p.y,p.z].map(fmt).join(' / '),reasons[k](p)]));
  return `<div class="line separate"><h3>事件匹配</h3><small>${data.labels===null?'未标注，仅列候选触发':(data.external?'外部标注':'脚本标注')+' · '+data.labels.length+' 个区间'}　/　有效判断 ${valid} 帧，共 ${data.frames.length} 帧</small></div>
    ${eventStats}
    ${metrics?`<h3>逐帧分类</h3>${frameStats}
      <small>区间内为正类，区间外为负类。异常及自检帧不参与计算。无有效判断的事件单列，零分母显示 —。延迟从标注起点算至首次命中。仅在事件召回水平相近时比较正常行为误报，逐帧误报率不能换算成每设备日误报。</small>`:''}
    <h3>定位触发帧 <small>点击时间回放 · 每种方法展示前 12 次</small></h3>
    ${triggers.length?table(['方法','时刻','帧号','X / Y / Z  (m)','触发依据'],triggers):'<small>当前设置下未触发</small>'}
    <p class="basis">共同窗口 ${c.window} s，连续采样满 0.5 s 才判断，恢复至 0.85 m 以上后可再次触发。
    ${events.single?'单阈值判断 Z &lt; '+c.singleZ+' m。':''}
    ${events.rule?`组合规则要求 Z &lt; ${c.lowZ} m、降幅 ≥ ${c.minDrop} m、平均下降速度 ≥ ${c.descent} m/s、低位 ≥ ${c.hold} s，低位后水平移动与回升的合位移 ≤ ${c.activity} m。`:''}
    ${events.ai?'时序 AI 采用六点高度逻辑回归，仅用合成序列训练，分数未经校准，阈值 '+c.threshold+'。':''}</p>`;
}

export function bindReport({show,state,seek}){
  function open(saved){
    const {data,c,actions,result,log}=state();
    const preview=saved||analyzeRun(data,c,'all',result);
    show('算法对照　/　'+data.source,`<div class="sheet analysis">
      <div class="line separate runBar">
        <div><b>${shortId(data.experiment_id)}</b>　${data.data_source}<br>
        <small id="runNote" role="status">${saved?'历史结果 · '+new Date(saved.created).toLocaleString('zh-CN'):'当前预览 · 运行后将轨迹、参数和结果保存到本机'}</small></div>
        <div class="line"><select id="method" aria-label="选择算法">${Object.entries(methodNames).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')}</select>
        <button id="runAnalysis" class="primary">运行并保存</button></div>
      </div>
      <div id="summary">${results(preview,data,c)}</div>
      <details><summary>组合规则预警模拟 · ${log.length} 条记录 · 未实际发送</summary>
      ${log.slice(0,30).map(e=>e.id+'　'+fmt(e.time)+' s　'+e.status).join('<br>')||'暂无事件'}</details>
    </div>`);
    $('method').value=preview.method;
    $('summary').onclick=e=>{
      if(!e.target.hasAttribute('data-time'))return;
      document.querySelector('dialog').close();seek(Number(e.target.dataset.time));
    };
    $('runAnalysis').onclick=async e=>{
      const button=e.currentTarget,note=$('runNote');
      button.disabled=true;
      try{
        const run=analyzeRun(data,c,$('method').value);
        $('summary').innerHTML=results(run,data,c);
        await saveExperiment(data,c,actions,run);
        note.textContent='已保存 · '+methodNames[run.method]+' · '+new Date(run.created).toLocaleTimeString('zh-CN');
      }catch{note.textContent='运行或保存失败，请检查本机存储权限及空间。'}
      finally{button.disabled=false}
    };
  }
  $('report').onclick=()=>open();
  return open;
}
