import {exportCSV} from './dataset.js';
import {listExperiments,readExperiment,readRun,removeExperiment,saveExperiment} from './archive.js';

const $=id=>document.getElementById(id);
const close=()=>document.querySelector('dialog').close();
const date=s=>new Date(s).toLocaleString('zh-CN',{hour12:false});
export const shortId=id=>id.slice(0,11);
export const methodNames={all:'三法对照',single:'单阈值',rule:'组合规则',ai:'时序 AI'};
const errorText='无法使用本机实验库，请检查浏览器存储权限和剩余空间。仍可导出文件。';

function download(filename,contents,type){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([contents],{type}));
  link.download=filename;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

export function bindWorkbook({show,state,snapshot,restore}){
  $('save').onclick=()=>{
    const current=state(),{data,result}=current;
    const {frames,source,experiment_id:id}=data,last=frames.at(-1).t;
    show('导出实验数据',`<div class="sheet">
      <p><b>${source}</b>　${shortId(id)}　·　${frames.length} 帧　·　${data.data_source}</p>
      <h3>轨迹 CSV <small>按实验时间截取，包含两端采样点</small></h3>
      <div class="line bounds"><label>起点（秒）<input id="from" type="number" min="0" max="${last}" step="any" value="0"></label>
      <label>终点（秒）<input id="until" type="number" min="0" max="${last}" step="any" value="${last}"></label>
      <button id="allTime">全段</button><button id="csv" class="primary">导出 CSV</button></div>
      <p id="exportNote" role="status"></p>
      <small>UTF-8 · 米、秒、米/秒。保留原帧号和时间，缺失值留空。模拟轨迹仅供研发验证。</small>
      <div class="line separate"><div><b>完整实验 JSON</b><br><small>全部轨迹、参数、算法输出与预警操作</small></div><button id="json">导出 JSON</button></div>
      </div>`);
    $('allTime').onclick=()=>{$('from').value=0;$('until').value=last};
    $('csv').onclick=()=>{
      const a=$('from').valueAsNumber,b=$('until').valueAsNumber;
      try{
        const content=exportCSV(data,result.samples,a,b);
        download(shortId(id)+'_'+a+'-'+b+'s.csv',content,'text/csv;charset=utf-8');
        $('exportNote').textContent='已生成 '+frames.filter(f=>f.t>=a&&f.t<=b).length+' 帧 CSV';
      }catch(e){$('exportNote').textContent=e.message}
    };
    $('json').onclick=()=>download(shortId(id)+'.json',JSON.stringify(snapshot(current)),'application/json');
  };

  $('library').onclick=async()=>{
    const {data,c,actions}=state();
    show('实验库',`<div class="sheet library">
      <div class="line separate"><div>当前实验　<b>${data.source}</b><br><small>${shortId(data.experiment_id)}　·　${data.frames.length} 帧　·　${data.data_source}</small></div>
      <button id="store" class="primary">保存实验</button></div>
      <p>仅保存在当前浏览器和端口。相同编号更新设置，重新运行生成独立编号。只保存已获授权的记录。</p>
      <div class="line separate"><h3>历史实验</h3><input id="search" type="search" aria-label="搜索实验" placeholder="动作、编号、来源或日期"></div>
      <div id="archives"></div><p id="storeNote" role="status"></p></div>`);
    const list=$('archives'),note=$('storeNote'),search=$('search');
    let all=[];
    const guard=async fn=>{
      try{await fn()}catch{note.textContent=errorText}
    };
    async function refresh(){
      all=(await listExperiments()).sort((a,b)=>b.created.localeCompare(a.created));
      render();
    }
    function render(){
      const query=search.value.trim().toLowerCase();
      const entries=all.filter(e=>[e.id,e.source,e.data_source,date(e.created)].join(' ').toLowerCase().includes(query));
      list.innerHTML=entries.map(e=>`<article data-id="${e.id}">
        <div class="line separate"><b>${e.source}</b><small>${date(e.created)}</small></div>
        <small title="${e.id}">${shortId(e.id)}　·　${e.count} 帧　·　${e.duration.toFixed(2)} s　·　${e.data_source}</small>
        <div class="line"><select aria-label="实验与算法记录"><option value="">原实验 · ${e.runs.length} 次分析</option>${e.runs.map((r,i)=>'<option value="'+r.id+'">#'+(i+1)+' '+methodNames[r.method]+' · '+date(r.created)+'</option>').join('')}</select>
        <button data-mode="open">回放</button><button data-mode="rerun">重新运行</button><button data-mode="delete">删除</button></div>
        </article>`).join('')||'<p>'+(query?'没有匹配的记录':'还没有保存的实验')+'</p>';
    }
    search.oninput=render;
    $('store').onclick=()=>guard(async()=>{
      await saveExperiment(data,c,actions);
      search.value='';await refresh();note.textContent='已保存 '+shortId(data.experiment_id);
    });
    list.onclick=e=>guard(async()=>{
      const mode=e.target.dataset.mode;
      if(!mode)return;
      const article=e.target.closest('article'),id=article.dataset.id;
      if(mode==='delete'){
        if(!confirm('删除 '+shortId(id)+' 及其全部算法记录？此操作无法撤销。'))return;
        await removeExperiment(id);await refresh();note.textContent='已删除本机记录';return;
      }
      const runId=article.querySelector('select').value;
      const entry=await readExperiment(id),run=runId?await readRun(runId):null;
      if(!entry||runId&&!run){note.textContent='记录已删除';await refresh();return}
      close();restore(entry,run,mode==='rerun');
    });
    await guard(refresh);
  };
}
