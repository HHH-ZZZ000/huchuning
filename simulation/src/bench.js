import {bindReport} from './report.js';
import {summarize} from './analysis.js';
import {createDataset} from './dataset.js';
import {interruptions,plotPoints,readout} from './readings.js';
import {bindWorkbook,shortId} from './workbook.js';
import {createPorts} from './ports.js';
import {defaults,compare,findFrame,alarm,parseRecording,methods,weights} from './experiment.js';
import {bindActions,bindFields,bindPresets,scaledDuration} from './selectors.js';
const $=s=>document.getElementById(s);
const names=['单阈值','组合规则','时序 AI'];
const quality={missing:'数据缺失',invalid:'坐标异常',lost:'目标丢失',blocked:'遮挡',multi:'多人 · 识别受限',offline:'雷达失联',blind:'几何盲区',warming:'采样 / 自检',gap:'时间缺口',switch:'目标切换',end:'采集结束'};
const fmt=n=>Number.isFinite(n)?n.toFixed(2):'—';
const faultNames={none:'无异常',missing:'数据缺失',invalid:'坐标异常',blocked:'隔断遮挡',lost:'目标丢失',multi:'多人活动',offline:'雷达失联'};
const controls=[
  ['实验参数',
    ['pace','动作速度',.6,1.6,.1,'×'],['duration','实验时长',4,24,.05,'s'],
    ['heading','运动方向',-180,180,1,'°'],['startX','起点 ΔX',-1.5,1.5,.05,'m'],['offset','起点 ΔY',-1.5,1.5,.05,'m'],
    ['fault','异常注入',faultNames],['noise','坐标噪声',0,.2,.01,'m'],['outage','网络中断 · 2–18 s']],
  ['雷达与覆盖',['mask','盲区模拟丢失'],['rx','安装 X',-2,2,.05,'m'],
    ['ry','安装 Y',-1.8,1.8,.05,'m'],['rz','高度 Z',1,2.5,.05,'m'],
    ['tilt','俯角',0,90,1,'°'],['yaw','方位角',-180,180,1,'°'],
    ['angle','水平视场',20,140,1,'°'],['vertical','垂直视场',10,140,1,'°'],['range','探测距离',1,6,.1,'m'],['plane','覆盖切面 Z',0,1.8,.1,'m']],
  ['设施布局',['block','隔断阻挡射线'],['screenX','隔断 X',-1.8,1.8,.05,'m'],['screenY','隔断 Y',-1.25,1.25,.05,'m'],
    ['toiletX','马桶 X',-1.55,.1,.05,'m'],['toiletY','马桶 Y',-.95,.65,.05,'m'],
    ['sinkX','洗手台 X',-1.35,1.35,.05,'m'],['sinkY','洗手台 Y',-1.45,1.45,.05,'m']],
  ['分析与提示',['trail','显示轨迹'],['window','观察窗口',2,5,.5,'s'],
    ['singleZ','单阈值高度',.15,.8,.05,'m'],['lowZ','组合低位',.15,.8,.05,'m'],
    ['minDrop','最小降幅',.1,1.2,.01,'m'],['hold','低位时长',.05,2,.05,'s'],
    ['descent','下降速度',.01,1,.01,'m/s'],['activity','低位位移上限',.05,1,.01,'m'],
    ['threshold','AI 阈值',.1,.95,.05,''],['wait','取消窗口',10,20,1,'s'],['retry','未确认 30 s 后重试一次']]
];
function control([id,label,min,max,step,unit]){
  if(typeof min==='number'){
    const bounds=`min="${min}" max="${max}" step="${step}"`;
    return `<div class="quantity"><label for="${id}">${label}</label>
      <input type="range" id="${id}" ${bounds}>
      <span><input type="number" aria-label="${label}数值 ${unit}" data-range="${id}" ${bounds}>${unit}</span></div>`;
  }
  const input=min===undefined?`<input type="checkbox" id="${id}">`:
    `<select id="${id}">`+Object.entries(min).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select>';
  return '<label>'+label+input+'</label>';
}
function panel([,...items],index){
  const fields=Object.fromEntries(items.map(item=>[item[0],control(item)]));
  const section=(...names)=>names.map(name=>fields[name]).join('');
  if(index===0)return `
    <h3>实验预设</h3><div id="presets" role="group" aria-label="实验预设"></div><small id="presetNote"></small>
    <h3>基础参数</h3>${section('pace','duration','heading','startX','offset')}
    <small>调速联动时长，可单独调整。方向和起点相对动作初始位置设置。</small>
    <details id="advanced"><summary>高级参数<small id="advancedState"></small></summary>
      <h4>观测干扰</h4>${section('fault','noise')}
      <small>异常作用于动作第 3–5.5 秒，随速度缩放。噪声作用于全段坐标。</small>
      <h4>通信模拟</h4>${fields.outage}<small>中断期间通知排队，恢复后补发。</small>
      <h4>几何遮挡</h4><label>盲区模拟丢失<input id="motionMask" type="checkbox"></label>
      <small>按雷达和隔断设置模拟观测丢失。</small>
    </details>`;
  if(index===1)return `<div id="fieldPanel" role="group" aria-label="覆盖模式"></div>
    <small id="fieldNote"></small>${fields.mask}<h3>雷达安装</h3>${section('rx','ry','rz','tilt','yaw')}
    <h3>视场与切面</h3>${section('angle','vertical','range','plane')}`;
  return Object.values(fields).join('');
}
function drawMarkers(labels,events,duration){
  const canvas=$('markers'),ctx=canvas.getContext('2d');
  canvas.width=1800;canvas.height=18;
  const x=t=>canvas.width*t/duration;
  ctx.fillStyle='#e480513d';
  for(const [a,b] of labels||[])ctx.fillRect(x(a),0,x(b)-x(a),17);
  ctx.fillStyle='#b4390c';
  for(const t of events)ctx.fillRect(x(t)-2,0,4,17);
}
function chart(frames,samples,t,events,spans){
  const canvas=$('plot'),ctx=canvas.getContext('2d');
  const w=540,h=170;
  if(canvas.width!==w){canvas.width=w;canvas.height=h}
  ctx.clearRect(0,0,w,h);ctx.textAlign='left';
  t=Math.min(t,frames.at(-1).t);
  const start=Math.max(0,t-8),i=findFrame(frames,t),begin=findFrame(frames,start);
  let max=1.5,min=0;
  for(const speed of [true,false])plotPoints(frames,samples,begin,i,start,speed,(_,v)=>{
    max=Math.max(max,v);min=Math.min(min,v);
  });
  max=Math.ceil(max*2)/2;min=Math.floor(min*2)/2;
  const x=time=>50+(w-50)*(time-start)/8;
  const y=value=>133-118*(value-min)/(max-min);
  ctx.fillStyle='#eddbc7';
  for(const span of spans){
    if(span.from>t)break;
    if(span.to<start)continue;
    const left=x(Math.max(start,span.from)),right=x(Math.min(t,span.to));
    ctx.fillRect(left,15,Math.max(3,right-left),118);
  }
  ctx.font='20px Consolas';ctx.fillStyle='#656961';
  for(let k=0;k<3;k++){
    const y=15+59*k;
    ctx.fillText((max-(max-min)*k/2).toFixed(1),0,y+7);
    ctx.fillStyle='#c4c7be';ctx.fillRect(50,y,w-50,1);ctx.fillStyle='#656961';
  }
  ctx.fillText(start.toFixed(1)+'s',50,h-2);ctx.textAlign='right';ctx.fillText((start+8).toFixed(1)+'s',w,h-2);
  ctx.fillStyle='#dddcd3';
  for(let k=1;k<=8;k++)ctx.fillRect(50+k*(w-50)/8-1,15,1,118);
  canvas.dataset.start=start;
  ctx.fillStyle='#be3c12';
  for(const time of events){
    if(time>t)break;
    if(time<start)continue;
    const x=50+(w-50)*(time-start)/8;
    ctx.fillRect(x-1,15,2,117);ctx.fillRect(x-5,13,10,5);
  }
  for(const speed of [true,false]){
    ctx.beginPath();ctx.lineWidth=4;ctx.strokeStyle=speed?'#ed531e':'#326949';
    let lone=null,current=null;
    ctx.fillStyle=ctx.strokeStyle;
    const dot=(p,r)=>ctx.fillRect(p[0]-r,p[1]-r,2*r,2*r);
    plotPoints(frames,samples,begin,i,start,speed,(time,value,split,j)=>{
      if(split&&lone)dot(lone,3);
      const px=x(time),py=y(value);
      ctx[split?'moveTo':'lineTo'](px,py);
      lone=split?[px,py]:null;
      if(j===i&&t-time<=.5)current=[px,py];
    });
    if(lone)dot(lone,3);
    ctx.stroke();
    if(current){
      ctx.beginPath();
      ctx.arc(...current,5,0,Math.PI*2);
      ctx.fill();
    }
  }
}
export function createBench(view,seek,show){
  let c={...defaults},record=null,data,frames,result,actions=[],current=0,duration,source,live=false,spans;
  $('params').innerHTML=controls.map((group,i)=>'<div hidden>'+panel(group,i)+'</div>').join('');
  let fieldMode='clear';
  const syncAction=bindActions(id=>{c.action=id;rebuild()});
  const syncFields=bindFields(mode=>{
    c.coverage=mode!=='hidden';
    if(c.coverage)fieldMode=mode;
    syncFields(mode);
    view.setFieldMode(mode);
  });
  const syncPresets=bindPresets(values=>{
    Object.assign(c,values);
    $('advanced').open=values.fault!=='none';
    rebuild();
  });
  $('advanced').ontoggle=()=>{
    if($('advanced').open){
      const body=$('params'),details=$('advanced');
      const offset=details.getBoundingClientRect().top-body.getBoundingClientRect().top;
      if(offset>0)body.scrollTop+=offset;
    }
  };
  const hints=[
    '',
    '覆盖率按当前高度切面估算。仅为几何模拟，未经实测。',
    '设施位置仅影响场景布局、坐姿锚点与隔断射线。未模拟人体碰撞。',
    '调整后即时预览，手动预警操作会重置。在对照报告中运行并保存结果。'
  ];
  hints.forEach((text,i)=>{if(text)$('params').children[i].insertAdjacentHTML('beforeend','<p class="instrumentNote">'+text+'</p>')});
  const tools=[...$('rail').children];
  function openTool(index){
    $('settings').hidden=index<0;
    $('settingTitle').textContent=controls[index]?.[0]||'';
    tools.forEach((button,i)=>{
      button.setAttribute('aria-expanded',index===i);
      $('params').children[i].hidden=i!==index;
    });
    $('params').scrollTop=0;
    view.reframe();
  }
  tools.forEach((b,i)=>b.onclick=()=>openTool(b.getAttribute('aria-expanded')==='true'?-1:i));
  $('radarLabel').onclick=()=>openTool(1);
  $('editFault').onclick=()=>{openTool(0);$('advanced').open=true;$('fault').focus()};
  $('dismiss').onclick=()=>openTool(-1);
  openTool(-1);
  function sync(){
    syncAction(c.action,!!record);
    syncPresets(c,!!record);
    syncFields(c.coverage?fieldMode:'hidden');
    $('motionMask').checked=c.mask;
    $('motionMask').disabled=!!record;
    for(const [id,value] of Object.entries(c)){
      if(id==='action'||id==='coverage')continue;
      const input=$(id);
      input.disabled=!!record&&['pace','duration','heading','startX','offset','noise','fault','mask'].includes(id);
      if(input.type==='checkbox')input.checked=value;else input.value=value;
      if(input.type==='range'){
        const number=input.nextElementSibling.firstElementChild;
        number.value=value;number.disabled=input.disabled;
        input.style.setProperty('--fill',(value-input.min)/(input.max-input.min)*100+'%');
      }
    }
    $('back').hidden=!record;
  }
  function describeGap(span){
    const {reason,from,to}=span;
    const prefix=!record&&c.fault===reason?'注入':'';
    return prefix+quality[reason]+' · '+fmt(from)+(to>from?'–'+fmt(to):'')+' s';
  }
  function rebuild(at=0,keep=false,dataset,reuseAnalysis=false){
    sync();
    data=dataset||createDataset(c,record);
    ({frames,source}=data);
    $('origin').textContent=record?source:'仿真 · '+shortId(data.experiment_id);
    $('origin').title=data.data_source+' · '+data.experiment_id;
    if(!reuseAnalysis)result=compare(frames,c);
    spans=interruptions(frames);
    $('gapNote').hidden=!spans.length;
    $('editFault').hidden=!!record||c.fault==='none';
    $('gapNote').title=spans.slice(0,12).map(s=>describeGap(s)+(s.count?' · '+s.count+' 帧':'')).join('\n');
    lastPoint=null;
    $('radarLabel').querySelector('small').textContent=c.rz+' m · 俯角 '+c.tilt+'°';
    const ratio=view.setPath(frames,c,!!record,c.coverage?fieldMode:'hidden');
    $('ratio').textContent='几何覆盖 '+ratio+'% · 非实测';
    $('pathKey').hidden=!c.trail;
    duration=Math.max(c.outage?19:0,frames.at(-1).t+c.wait+1)+(c.retry?30:0);
    drawMarkers(data.labels,result.events.rule,duration);
    $('time').title='浅橙为标注区间，深橙为组合规则触发点';
    const fraction=frames.at(-1).t/duration;
    $('sampleEnd').style.left=fraction*100+'%';
    $('sampleEnd').classList.toggle('edge',fraction<.16||fraction>.84);
    $('sampleEnd').textContent=fmt(frames.at(-1).t)+' s 采集结束';
    if(!keep){actions=[];if(!record)$('message').textContent=''}
    refreshAlarms();
    seek(Math.min(at,duration));
  }
  $('params').onchange=e=>{
    const number=e.target;
    if(!number.dataset.range)return;
    const slider=$(number.dataset.range),before=slider.value;
    // The original range input clamps and snaps to the same step for both controls.
    if(Number.isFinite(number.valueAsNumber))slider.value=number.value;
    number.value=slider.value;
    if(before!==slider.value)slider.dispatchEvent(new Event('input',{bubbles:true}));
  };
  $('params').onkeydown=e=>{
    if(!e.target.dataset.range)return;
    if(e.key==='Enter')e.target.blur();
    if(e.key==='Escape'){e.stopPropagation();e.target.value=$(e.target.dataset.range).value;e.target.blur()}
  };
  $('params').oninput=e=>{
    const el=e.target.id==='motionMask'?$('mask'):e.target;
    if(el!==e.target)el.checked=e.target.checked;
    if(!(el.id in c))return;
    c[el.id]=el.type==='checkbox'?el.checked:el.id==='fault'?el.value:Number(el.value);
    if(el.id==='pace')c.duration=scaledDuration(c.pace);
    const display=['trail','plane'].includes(el.id);
    const analysis=['window','singleZ','lowZ','minDrop','hold','descent','activity','threshold'].includes(el.id);
    const sameData=display||analysis||['wait','outage','retry'].includes(el.id);
    const reuse=!analysis&&(sameData||!!record);
    rebuild(['action','fault'].includes(el.id)?0:current,display,sameData?data:null,reuse);
  };
  $('restore').onclick=()=>{c={...defaults};fieldMode='clear';$('advanced').open=false;$('params').scrollTop=0;rebuild()};
  $('back').onclick=()=>{live=false;record=null;$('message').textContent='';rebuild()};
  $('loadFile').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    try{
      if(f.size>48000000)throw Error('文件超过 48 MB');
      record=parseRecording(await f.text());live=false;
      $('message').textContent='本地回放 · '+record.frames.length+' 帧';
      rebuild();
    }catch(err){$('message').textContent='导入失败 · '+(err instanceof SyntaxError?'JSON 格式错误':err.message)}
    e.target.value='';
  };
  // Session-local integration boundary for an authorized external decoder.
  // The caller owns the serial port, byte framing, calibration and clock.
  window.maRadar={
    connect(decodeUART){
      if(typeof decodeUART!=='function')throw Error('需提供同步解码器');
      const port=createPorts({decodeUART});
      let rows=[];
      const session=Symbol();
      live=session;
      return {ingest(bytes){
        if(live!==session||document.body.dataset.page!=='sense')throw Error('实时接入已暂停');
        const batch=port.ingest(bytes);
        if(!Array.isArray(batch)||batch.some(f=>f.source!=='uart'))throw Error('需要 UART 来源数组');
        const next=rows.concat(batch).slice(-1200);
        if(next.length<2){rows=next;return}
        const parsed=parseRecording(JSON.stringify(next));
        if(rows.length>1){
          const shift=parsed.start-Number(rows[0].t??rows[0].timestamp);
          actions=actions.map(a=>({...a,time:a.time-shift})).filter(a=>a.time>=0);
        }else actions=[];
        rows=next;record={...parsed,source:'接入 · 来源未核验'};
        $('message').textContent='实时缓冲 · 最近 '+rows.length+' 帧';
        rebuild(parsed.frames.at(-1).t,true);
      },stop(){if(live!==session)return;live=false;$('message').textContent='接入停止 · 可回放'}};
    }
  };
  $('format').onclick=()=>show('HLK-LD6004 · 轨迹接口',`<p>仅在本机处理已获授权、已校准的单目标记录。需先按实物固件协议解码，转换至房间中心坐标，X 向右、Y 向后、Z 向上，单位米。原始字节不能直接导入。拖动旋转，右键平移，滚轮缩放。</p>
    <p>导出 CSV 的 experiment_id 为实验编号，timestamp 为原始秒数，elapsed_s 为相对秒数，frame_index 从 0 开始。target_id 为目标编号，x、y、z 单位米，velocity 为相邻三维点的速度（米/秒）。首帧及跨段速度为空，segment_start 标记新段。</p>
    <p>behavior_label 是实验动作，event_label 为标注区间内 1、区间外 0、无标注留空。single、rule、ai 为逐帧预测，ai_score 是合成模型分数。data_quality 区分 ok、missing 缺失、invalid 异常及下列中断。data_source 区分 SIMULATION 仿真、REAL_RADAR 外部声明、UNVERIFIED 未知，实验室不核实设备来源。</p>
    <p>CSV 示例（合成）或同字段 JSON 数组，亦可重新导入导出文件的轨迹。t 为严格递增的秒数，回放自动归零。最多 10 万帧、24 小时、48 MB。</p>
    <pre>t,x,y,z,id,quality\n0,0,0,1.2,01,ok\n0.1,0,0,1.1,01,ok\n0.2,,,,01,lost</pre>
    <p>有事件标注时导入 JSON 对象，例如 {"frames":[…],"labels":[[2.5,6.0]]}。每对数字表示相对首帧的跌倒起点及匹配截止秒数，区间不能重叠。全段正常使用 []，未标注请省略 labels。</p>
    <p>id、quality 可选。异常值 lost / blocked / multi / offline / blind 表示丢失、遮挡、多人、失联、盲区。间隔超过 0.5 s 或目标切换将重新采样。导入数据不叠加合成干扰。</p>
    <p>实时接口预留：window.maRadar.connect(decodeUART) 返回 ingest(Uint8Array) 和 stop()。同步解码器返回同格式数组，每条另带 source: 'uart'。保留最近 1200 帧。未内置串口驱动或设备协议。</p>`);
  function simulation(){
    return alarm(duration,result.events.rule,actions,c.wait,c.outage,c.retry).log;
  }
  // Precompute once per operation/parameter change. Seeking is a binary lookup,
  // including after rewinding an acknowledgement or a cancellation.
  let states;
  function refreshAlarms(){
    states=[{t:0,state:'监测中',number:0,deadline:null}];
    for(const {id,time,status} of simulation()){
      states.push({t:time,state:status,number:Number(id.slice(1)),deadline:status==='声光提示'?time+c.wait:null});
    }
  }
  $('plot').title='点击定位采样帧，竖线表示组合规则触发时间';
  $('plot').onclick=e=>{
    const f=(e.offsetX/$('plot').clientWidth*540-50)/490;
    const t=Number($('plot').dataset.start)+8*Math.max(0,Math.min(1,f));
    seek(frames[findFrame(frames,t)].t);
  };
  function snapshot({data,result,c,actions,log}){
    return {...data,...summarize(data,result),version:'MA-lab-2',units:'s,m,m/s',parameters:c,
      model:{training:'synthetic',weights},...result,actions,simulation:log};
  }
  function state(){
    seek(current);
    return {data,c:{...c},actions:actions.slice(),result,log:simulation()};
  }
  function restore(entry,run,rerun){
    live=false;
    const saved=run||entry;
    c={...defaults,...saved.parameters};
    actions=rerun?[]:saved.actions.slice();
    record=entry.data.external?entry.data:null;
    rebuild(0,true,rerun?null:entry.data);
    $('message').textContent=(rerun?'新实验 · ':'历史回放 · ')+shortId(data.experiment_id);
    if(rerun)$('restart').click();
    else if(run)openReport(run);
  }
  bindWorkbook({show,state,snapshot,restore});
  const openReport=bindReport({show,state,seek});
  for(const [id,type] of Object.entries({cancel:'cancel',helpNow:'help',ack:'ack',done:'done'})){
    $(id).onclick=()=>{actions.push({type,time:current});refreshAlarms();seek(current)};
  }
  for(const b of $('camera').children)b.onclick=()=>view.preset(b.dataset.camera);
  $('home').onclick=()=>view.preset('iso');
  $('fit').onclick=()=>view.preset('fit');
  $('prevFrame').onclick=()=>{
    const i=findFrame(frames,current);
    seek(frames[Math.max(0,current>frames[i].t+1e-6?i:i-1)].t);
  };
  $('nextFrame').onclick=()=>seek(frames[Math.min(frames.length-1,findFrame(frames,current)+1)].t);
  $('end').onclick=()=>seek(duration);
  let audio,audible=false,lastTone='';
  $('sound').onclick=async()=>{
    if(!audible){
      try{
        audio??=new AudioContext();
        await audio.resume();
      }catch{
        $('message').textContent='浏览器无法启用提示音';return;
      }
    }
    audible=!audible;
    $('sound').setAttribute('aria-pressed',audible);
    $('sound').lastChild.textContent=audible?'有声':'静音';
    lastTone='';
    update(current);
  };
  // Change only the numeric text on the playback clock, keeping the meter
  // nodes intact when multiple display frames use the same sample.
  const axes=['x','y','z','v'];
  $('coords').innerHTML=axes.map(k=>'<div><span>'+k.toUpperCase()+'</span><b></b><small>'+(k==='v'?'m/s':'m')+'</small></div>').join('');
  const readings=$('coords').querySelectorAll('b');
  $('comparison').innerHTML=names.map(name=>'<div class="row">'+name+'<b></b></div>').join('');
  const decisions=$('comparison').querySelectorAll('b');
  let lastPoint,lastQuality,revision=0,lastAlarm='',lastFault='';
  function update(t){
    current=t;
    const i=findFrame(frames,t),p=frames[i],s=result.samples[i];
    const reading=readout(frames,result.samples,i,t),q=reading.status;
    const ok=q==='ok'||q==='warming';
    const alarmState=states[findFrame(states,t)];
    const {state,deadline}=alarmState;
    $('prevFrame').disabled=t<=0;
    $('nextFrame').disabled=t>=frames.at(-1).t;
    if(lastPoint!==p||lastQuality!==q){
      lastPoint=p;lastQuality=q;revision++;
      $('frame').title='帧号从 0 开始 · 目标 '+p.id+' · '+p.t.toFixed(4)+' s';
      $('readingTitle').textContent=reading.ended?'末帧数据':'实时数据';
      $('readingTitle').classList.toggle('ended',reading.ended);
      $('frame').textContent='#'+i+(reading.ended?' · '+fmt(p.t)+' s':' / '+(frames.length-1));
      $('behaviorCode').textContent=p.behavior_label+' · 目标 '+p.id;
      const endReason=reading.ended&&reading.quality!=='ok'?' · '+quality[reading.quality]:'';
      $('behavior').textContent=(quality[q]||(s.rule?'疑似跌倒':p.z<c.lowZ?'低位':s.speed>.12?'运动中':'平稳'))+endReason;
      readings.forEach((el,j)=>el.textContent=fmt(reading.values[j]));
      readings[3].parentElement.title=reading.values[3]===null?'速度需要同一目标的两个连续有效采样点':'三维速度';
      if(spans.length){
        const span=spans.find(g=>g.to>=t)??spans.at(-1);
        $('gapNote').querySelector('span').textContent=describeGap(span)+(spans.length>1?' · 共 '+spans.length+' 处':'');
      }
      chart(frames,result.samples,t,result.events.rule,spans);
      methods.forEach((m,j)=>{
        const event=result.events[m].findLast(time=>time<=t),seen=event!==undefined;
        decisions[j].textContent=(q==='ok'&&s[m]?'疑似跌倒':seen?'已触发':q==='ok'?'未触发':'—')+(seen?' · '+fmt(event)+' s':'');
        decisions[j].classList.toggle('gold',seen);
      });
      $('score').textContent='合成训练 · AI 分数 '+fmt(q==='ok'?s.score:null)+' / 阈值 '+c.threshold;
    }
    const label=(alarmState.number?'E'+alarmState.number+' · ':'')+(deadline?'声光提示 · '+Math.ceil(deadline-t-1e-9)+' s 后通知':state==='监测中'&&q!=='ok'?quality[q]:state);
    if(label!==lastAlarm){$('alarm').textContent=label;lastAlarm=label}
    const tone=deadline===null?'':alarmState.number+'-'+Math.ceil(deadline-t-1e-9);
    if(audible&&tone&&lastTone!==tone){
      const oscillator=audio.createOscillator(),gain=audio.createGain();
      const now=audio.currentTime;
      oscillator.frequency.value=680;
      gain.gain.setValueAtTime(.045,now);
      gain.gain.exponentialRampToValueAtTime(.0001,now+.14);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(now);oscillator.stop(now+.15);
    }
    lastTone=tone;
    $('alarm').classList.toggle('ring',deadline!==null);
    $('alarm').classList.toggle('warn',!!deadline||state==='已送达'||state==='断网排队'||!ok&&q!=='end');
    $('cancel').disabled=deadline===null;$('ack').disabled=state!=='已送达';$('done').disabled=state!=='已确认';
    const faultText=(c.outage&&t>=2&&t<18?'网络中断 · ':'')+(quality[q]||'数据可用')+' · 未实际发送';
    if(faultText!==lastFault){$('faultState').textContent=faultText;lastFault=faultText}
    return i;
  }
  return {rebuild,update,get revision(){return revision},get sampleEnd(){return frames.at(-1).t},get duration(){return duration},get current(){return current},get ready(){return !!frames}};
}
