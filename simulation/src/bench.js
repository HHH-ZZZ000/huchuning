import {scenarios} from './simulation.js';
import {createPorts} from './ports.js';
import {defaults,synth,compare,findFrame,alarm,parseRecording,methods,weights,evaluate} from './experiment.js';
const $=s=>document.getElementById(s);
const names=['单阈值','组合规则','时序 AI'];
const quality={lost:'目标丢失',blocked:'遮挡',multi:'多人 · 识别受限',offline:'雷达失联',blind:'几何盲区',warming:'采样 / 自检',gap:'缺帧',end:'采集结束'};
const fmt=n=>Number.isFinite(n)?n.toFixed(2):'—';
const faultNames={none:'无异常',blocked:'隔断遮挡',lost:'目标丢失',multi:'多人活动',offline:'雷达失联'};
const controls=[
  ['动作与干扰',true,['action','实验动作',Object.fromEntries(scenarios.map((v,i)=>[i,i===4?'突然跌倒':v]))],
    ['pace','动作速度',.6,1.6,.1,'×'],['offset','横向偏移',-.45,.45,.05,'m'],
    ['fault','异常注入',faultNames],['outage','断网 2–18 s'],['noise','坐标噪声',0,.2,.01,'m']],
  ['雷达与覆盖',true,['coverage','显示覆盖与盲区'],['mask','盲区模拟丢失'],['rx','安装 X',-2,2,.05,'m'],
    ['ry','安装 Y',-1.8,1.8,.05,'m'],['rz','安装高度',1,2.5,.05,'m'],
    ['tilt','俯角',0,90,1,'°'],['yaw','方位角',-180,180,1,'°'],
    ['angle','视场角',20,140,1,'°'],['range','探测距离',1,6,.1,'m'],['plane','覆盖切面 Z',0,1.8,.1,'m']],
  ['设施布局',false,['block','隔断阻挡射线'],['screenX','隔断 X',-1.8,1.8,.05,'m'],['screenY','隔断 Y',-1.25,1.25,.05,'m'],
    ['toiletX','马桶 X',-1.55,.1,.05,'m'],['toiletY','马桶 Y',-.95,.65,.05,'m'],
    ['sinkX','洗手台 X',-1.35,1.35,.05,'m'],['sinkY','洗手台 Y',-1.45,1.45,.05,'m']],
  ['分析与提示',false,['trail','显示轨迹'],['window','观察窗口',2,5,.5,'s'],['threshold','AI 阈值',.1,.95,.05,''],['wait','取消窗口',10,20,1,'s'],['retry','未确认 30 s 后重试一次']]
];
function control([id,label,min,max,step,unit]){
  const input=min===undefined?'<input type="checkbox">':typeof min==='object'?
    '<select>'+Object.entries(min).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select>':
    '<input type="range" min="'+min+'" max="'+max+'" step="'+step+'"><output data-unit="'+unit+'"></output>';
  return '<label>'+label+input.replace(/<(input|select)/,'<$1 id="'+id+'"')+'</label>';
}
function chart(frames,samples,t){
  const canvas=$('plot'),ctx=canvas.getContext('2d');
  const w=540,h=170;
  if(canvas.width!==w){canvas.width=w;canvas.height=h}
  ctx.clearRect(0,0,w,h);ctx.textAlign='left';
  const start=Math.max(0,t-8),i=findFrame(frames,t),begin=findFrame(frames,start);
  let max=1.5;
  for(let j=begin;j<=i;j++)max=Math.max(max,frames[j].quality==='ok'?frames[j].z:0,samples[j].speed||0);
  max=Math.ceil(max*2)/2;
  ctx.font='20px Consolas';ctx.fillStyle='#656961';
  for(let k=0;k<3;k++){
    const y=15+59*k;
    ctx.fillText((max*(1-k/2)).toFixed(1),0,y+7);
    ctx.fillStyle='#c4c7be';ctx.fillRect(50,y,w-50,1);ctx.fillStyle='#656961';
  }
  ctx.fillText(start.toFixed(1)+'s',50,h-2);ctx.textAlign='right';ctx.fillText((start+8).toFixed(1)+'s',w,h-2);
  ctx.fillStyle='#dddcd3';
  for(let k=1;k<=8;k++)ctx.fillRect(50+k*(w-50)/8-1,15,1,118);
  for(const speed of [true,false]){
    ctx.beginPath();ctx.lineWidth=4;ctx.strokeStyle=speed?'#ed531e':'#326949';
    let pen=false;
    for(let j=begin;j<=i;j++){
      const f=frames[j],v=speed?samples[j].speed:f.z;
      if(f.quality!=='ok'||!Number.isFinite(v)||f.t<start){pen=false;continue}
      if(samples[j].gap)pen=false;
      ctx[pen?'lineTo':'moveTo'](50+(w-50)*(f.t-start)/8,133-118*Math.max(0,v)/max);pen=true;
    }
    ctx.stroke();
    const v=speed?samples[i].speed:frames[i].z;
    if(frames[i].quality==='ok'&&Number.isFinite(v)&&t-frames[i].t<=.5){
      ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();
      ctx.arc(50+(w-50)*(frames[i].t-start)/8,133-118*Math.max(0,v)/max,5,0,Math.PI*2);
      ctx.fill();
    }
  }
}
export function createBench(view,seek,show){
  let c={...defaults},record=null,frames,result,actions=[],current=0,duration,source,live=false;
  $('params').innerHTML=controls.map(([,,...items])=>'<div hidden>'+items.map(control).join('')+'</div>').join('');
  const tools=[...$('rail').children];
  function openTool(index){
    $('settings').hidden=index<0;
    $('settingTitle').textContent=controls[index]?.[0]||'';
    tools.forEach((button,i)=>{
      button.setAttribute('aria-expanded',index===i);
      $('params').children[i].hidden=i!==index;
    });
    $('settings').scrollTop=0;
    view.reframe();
  }
  tools.forEach((b,i)=>b.onclick=()=>openTool(b.getAttribute('aria-expanded')==='true'?-1:i));
  $('radarLabel').onclick=()=>openTool(1);
  $('dismiss').onclick=()=>openTool(-1);
  $('action').setAttribute('aria-label','实验动作');
  const label=$('action').parentElement;
  $('actionSlot').append($('action'));label.remove();
  openTool(-1);
  function sync(){
    for(const [id,value] of Object.entries(c)){
      const input=$(id);
      if(input.type==='checkbox')input.checked=value;else input.value=value;
      if(input.type==='range'){
        const out=input.nextElementSibling;
        out.value=value+out.dataset.unit;
      }
      input.disabled=!!record&&['action','pace','offset','noise','fault','mask'].includes(id);
    }
    $('back').hidden=!record;
  }
  function rebuild(at=0,keep=false){
    sync();
    frames=record?.frames||synth(c);
    source=record?.source||'合成 · '+$('action').selectedOptions[0].text;
    $('origin').textContent=record?source:'合成轨迹';
    $('actionSlot').hidden=!!record;
    result=compare(frames,c);lastPoint=null;
    $('radarLabel').querySelector('small').textContent=c.rz+' m · 俯角 '+c.tilt+'°';
    const ratio=view.setPath(frames,c,!!record);
    $('ratio').textContent='估算覆盖 '+ratio+'%';
    $('ratio').hidden=$('blind').hidden=!c.coverage;
    $('pathKey').hidden=!c.trail;
    duration=Math.max(c.outage?19:0,frames.at(-1).t+c.wait+1)+(c.retry?30:0);
    const fraction=frames.at(-1).t/duration;
    $('sampleEnd').style.left=fraction*100+'%';
    $('sampleEnd').classList.toggle('edge',fraction<.16||fraction>.84);
    $('sampleEnd').textContent=fmt(frames.at(-1).t)+' s 采集结束';
    if(!keep)actions=[];
    seek(Math.min(at,duration));
  }
  $('action').oninput=$('params').oninput=e=>{
    const el=e.target;
    if(!(el.id in c))return;
    c[el.id]=el.type==='checkbox'?el.checked:el.id==='fault'?el.value:Number(el.value);
    rebuild(['action','fault'].includes(el.id)?0:current,['coverage','trail'].includes(el.id));
  };
  $('restore').onclick=()=>{c={...defaults};rebuild()};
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
          const shift=parsed.start-Number(rows[0].t);
          actions=actions.map(a=>({...a,time:a.time-shift})).filter(a=>a.time>=0);
        }else actions=[];
        rows=next;record={...parsed,source:'接入 · 来源未核验'};
        $('message').textContent='实时缓冲 · 最近 '+rows.length+' 帧';
        rebuild(parsed.frames.at(-1).t,true);
      },stop(){if(live!==session)return;live=false;$('message').textContent='接入停止 · 可回放'}};
    }
  };
  $('format').onclick=()=>show('HLK-LD6004 · 轨迹接口',`<p>仅在本机处理已获授权、已校准的单目标记录。需先按实物固件协议解码，转换至房间中心坐标，X 向右、Y 向后、Z 向上，单位米。原始字节不能直接导入。拖动旋转，右键平移，滚轮缩放。</p>
    <p>CSV 示例（合成）或同字段 JSON 数组，亦可重新导入导出文件的轨迹。t 为严格递增的秒数，回放自动归零。最多 10 万帧、24 小时、48 MB。</p>
    <pre>t,x,y,z,id,quality\n0,0,0,1.2,01,ok\n0.1,0,0,1.1,01,ok\n0.2,,,,01,lost</pre>
    <p>有事件标注时导入 JSON 对象，例如 {"frames":[…],"labels":[[2.5,6.0]]}。每对数字表示相对首帧的跌倒起点及匹配截止秒数，区间不能重叠。全段正常使用 []，未标注请省略 labels。</p>
    <p>id、quality 可选。异常值 lost / blocked / multi / offline / blind 表示丢失、遮挡、多人、失联、盲区。间隔超过 0.5 s 或目标切换将重新采样。导入数据不叠加合成干扰。</p>
    <p>实时接口预留：window.maRadar.connect(decodeUART) 返回 ingest(Uint8Array) 和 stop()。同步解码器返回同格式数组，每条另带 source: 'uart'。保留最近 1200 帧。未内置串口驱动或设备协议。</p>`);
  function snapshot(){
    const labels=record?record.labels:c.action<3?[]:[[(c.action===3?4.3:2.45)/c.pace,frames.at(-1).t]];
    return {source,labels,metrics:evaluate(result.events,labels),version:'MA-lab-1',start:record?.start??0,units:'s,m',parameters:c,frames,
      model:{training:'synthetic',weights},...result,actions,simulation:alarm(duration,result.events.rule,actions,c.wait,c.outage,c.retry).log};
  }
  $('save').onclick=()=>{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot())],{type:'application/json'}));
    link.download='MA-'+(record?'import':'synthetic')+'-'+Date.now()+'.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  $('report').onclick=()=>{
    const {events,samples,simulation,metrics}=snapshot();
    show('全段对照 · '+source,`<p>输入 ${frames.length} 帧 · ${fmt(frames.at(-1).t)} s · 有效判断 ${samples.filter(s=>s.quality==='ok').length} 帧。${metrics?record?'按文件提供的标注统计，来源未核验。':'按脚本标注统计，仅用于合成演示。':'无标注，仅列候选事件。'}</p>
      ${methods.map((m,i)=>'<p><b>'+names[i]+'　'+events[m].length+' 次</b>　'+events[m].slice(0,12).map(t=>fmt(t)+' s').join(' / ')+'</p>').join('')}
      ${metrics?'<table><tr><th>方法</th><th>命中</th><th>漏报</th><th>误报</th><th>重复</th><th>首次延迟</th></tr>'+methods.map((k,i)=>'<tr>'+[names[i],metrics[k].hits,metrics[k].misses,metrics[k].falseAlarms,metrics[k].repeats,fmt(metrics[k].delays[0]?.seconds)+' s'].map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table>':''}
      <p>按同一目标过去最多 ${c.window} 秒计算，至少连续采样 0.5 秒。单阈值为 Z &lt; 0.4 m，组合规则另需降幅 ≥ 0.48 m 且低位持续 ≥ 0.25 s。时序 AI 为六点高度序列的逻辑回归，仅用合成序列训练，阈值 ${c.threshold}，分数未经校准。恢复至 0.85 m 以上后可重新触发。显示前 12 次，完整结果见导出。</p>
      <p><b>模拟事件 · 含剩余时间推演</b><br>${simulation.slice(0,30).map(e=>e.id+'　'+fmt(e.time)+' s　'+e.status).join('<br>')||'暂无事件'}</p>
      <p>无真实推送。时间轴末尾预留取消与通知时间。调整实验参数会重算并清除手动操作。</p>`);
  };
  for(const [id,type] of Object.entries({cancel:'cancel',helpNow:'help',ack:'ack',done:'done'})){
    $(id).onclick=()=>{actions.push({type,time:current});seek(current)};
  }
  $('camera').onchange=e=>view.preset(e.target.value);
  $('home').onclick=()=>{$('camera').value='iso';view.preset('iso')};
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
  let lastPoint,lastQuality;
  function update(t){
    current=t;
    const i=findFrame(frames,t),p=frames[i],s=result.samples[i];
    const q=t>frames.at(-1).t?'end':t-p.t>.5?'gap':s.quality;
    const ok=q==='ok'||q==='warming';
    const alarmState=alarm(t,result.events.rule,actions,c.wait,c.outage,c.retry);
    const {state,deadline}=alarmState;
    $('prevFrame').disabled=t<=0;
    $('nextFrame').disabled=t>=frames.at(-1).t;
    if(lastPoint!==p||lastQuality!==q){
      lastPoint=p;lastQuality=q;
      $('frame').title='目标 '+p.id+' · '+p.t.toFixed(4)+' s';
      $('frame').textContent='#'+(i+1)+' / '+frames.length;
      $('behavior').textContent=quality[q]||(s.rule?'疑似跌倒':p.z<.4?'低位':s.speed>.12?'运动中':'平稳');
      axes.forEach((k,j)=>readings[j].textContent=fmt(ok?k==='v'?s.speed:p[k]:null));
      chart(frames,result.samples,t);
      methods.forEach((m,j)=>{
        const first=result.events[m][0],seen=first<=t;
        decisions[j].textContent=q==='ok'&&s[m]?'疑似跌倒':seen?'已触发 '+fmt(first)+' s':q==='ok'?'未触发':'—';
        decisions[j].classList.toggle('gold',seen);
      });
      $('score').textContent='合成训练 · AI 分数 '+fmt(q==='ok'?s.score:null)+' / 阈值 '+c.threshold;
    }
    $('alarm').textContent=(alarmState.number?'E'+alarmState.number+' · ':'')+(deadline?'声光提示 · '+Math.ceil(deadline-t)+' s 后通知':state==='监测中'&&q!=='ok'?quality[q]:state);
    const tone=deadline===null?'':alarmState.number+'-'+Math.ceil(deadline-t);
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
    $('faultState').textContent=(c.outage&&t>=2&&t<18?'网络中断 · ':'')+(quality[q]||'数据可用')+' · 未实际发送';
    return i;
  }
  return {rebuild,update,get duration(){return duration},get current(){return current},get ready(){return !!frames}};
}
