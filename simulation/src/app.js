import {icon} from './icons.js';
import {createView} from './view.js';
import {catalog,sources} from './catalog.js';
import {createBench} from './bench.js';
import {createTopology} from './topology.js';
import {series,analyze} from './simulation.js';
const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
let page='sense',device='esp',mode='front',index=0,t=0,playing=false;
const frames=series(4);
const topology=createTopology($('#linkOverlay'),()=>$('#restart').click());
let view,bench;
const duration=()=>page==='sense'?bench.duration:8;
function seek(time){play(false);t=time;update()}
function show(title,html){
  $('dialog h2').textContent=title;$('#info').innerHTML=html;$('dialog').showModal();
}
function select(id,hit){
  const item=catalog[device][id];
  $('#detail').hidden=!item;
  view.highlight(id,hit);
  if(!item)return;
  $('#detail strong').textContent=item[0];
  $('#detail small').textContent=item[1];
  $('#detail p').textContent=item[2];
}
function toggle(selector,attr,value){
  for(const el of all(selector)){
    const active=el.dataset[attr]===value;
    el.classList.toggle('on',active);el.setAttribute('aria-pressed',active);
  }
}
function play(active){
  playing=active;
  $('#play').innerHTML=icon(active?'pause':'play');
  $('#play').title=active?'暂停':'播放';
}
function specimen(){
  const esp=device==='esp';
  $('#specCode').textContent=esp?'01   /   CONTROLLER':'02   /   RADAR';
  $('#title').textContent=esp?'ESP32-S3':'HLK-LD6004';
  $('#partName').textContent=esp?'N16R8 主控开发板':'毫米波雷达 · 测试套装 B';
  const specs=esp?[['闪存','16 MB'],['PSRAM','8 MB'],['数据接口','UART'],['网络','Wi-Fi']]:
    [['工作频段','60 GHz'],['输出','目标报告'],['数据接口','UART'],['台架适配器','CH340']];
  $('#specs').innerHTML=specs.map(([key,value])=>'<dt>'+key+'</dt><dd>'+value+'</dd>').join('');
  $('#separate').hidden=mode!=='explode';
  $('#spread').value=100;$('#spacing').value='100%';
}
function configure(){
  document.body.dataset.page=page;
  select('');
  toggle('nav button','page',page);toggle('#models button','device',device);toggle('#views button','view',mode);
  $('#linkOverlay').hidden=page!=='link';
  if(page!=='link'&&$('#linkOverlay').classList.contains('dual'))dual(false);
  $('#playback').hidden=page==='board';
  $('#notice').hidden=page!=='board';
  if(page==='board')specimen();
  $('#modeNote').textContent=page==='board'?'三维模型 · 示意':page==='link'?'链路仿真 · 未接入设备':'';
  $('#hints').innerHTML=['拖拽旋转','滚轮缩放','右键平移','点击器件查看详情'].map(s=>'<span>'+icon('mouse')+s+'</span>').join('');
  view.configure(page,device,mode);
  if(page==='sense'){
    if(bench.ready)seek(bench.current);else bench.rebuild(3.45);
  }else if(page==='link'){t=0;play(true);update()}else play(false);
}
function showInfo(photo=false){
  const file=device==='esp'?'controller':view.isBack()?'radar-back':'radar';
  $('dialog h2').textContent=photo?'商品原图对照':'模型与仿真说明';
  $('#info').innerHTML=photo?'<img alt="用户提供的京东商品参考图" src="./assets/'+file+'.jpg"><p>商品图仅供外观对照。测试套装 B 的 CH340 和转接线未单独建模。</p>':sources;
  $('dialog').showModal();
}
function dual(on){
  const canvas=$('#world');
  $('#dual').setAttribute('aria-pressed',on);
  $('#dual').textContent=on?'系统拓扑':'双板视图';
  $('#linkOverlay').classList.toggle('dual',on);
  $(on?'.tp-stage':'#viewport').prepend(canvas);
  view.reframe();
  if(page==='link')update();
}
function bind(){
  $('#dual').onclick=()=>dual(!$('#linkOverlay').classList.contains('dual'));
  for(const b of all('nav button'))b.onclick=()=>{page=b.dataset.page;configure()};
  for(const b of all('#models button'))b.onclick=()=>{device=b.dataset.device;mode='front';configure()};
  for(const b of all('#views button'))b.onclick=()=>{mode=b.dataset.view;configure()};
  $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  $('#source').onclick=$('#help').onclick=()=>showInfo();
  $('#spread').oninput=e=>{
    view.separate(e.target.value/100);
    $('#spacing').value=e.target.value+'%';
  };
  $('#focus').onclick=()=>{
    const active=document.body.classList.toggle('focused');
    $('#focus').setAttribute('aria-pressed',active);
    $('#focus').title=active?'显示实时数据':'专注场景';
    $('#focus').setAttribute('aria-label',$('#focus').title);
  };
  $('#original').onclick=$('#photo').onclick=()=>showInfo(true);
  $('dialog button').onclick=()=>$('dialog').close();
  $('#close').onclick=()=>select('');
  document.addEventListener('keydown',e=>{
    if($('dialog').open)return;
    if(e.key==='Escape'){
      if(!$('#settings').hidden)$('#dismiss').click();
      else if(page==='sense'&&document.body.classList.contains('focused'))$('#focus').click();
      select('');
    }
    if(e.target!==document.body||page==='board')return;
    if(e.code==='Space'){e.preventDefault();$('#play').click()}
    if(page==='sense'&&e.key==='ArrowLeft')$('#prevFrame').click();
    if(page==='sense'&&e.key==='ArrowRight')$('#nextFrame').click();
  });
  $('#play').onclick=()=>{if(t>=duration()||looping()&&t>=bench.sampleEnd)t=0;play(!playing)};
  $('#stop').onclick=()=>seek(0);
  $('#loop').onclick=()=>$('#loop').setAttribute('aria-pressed',!looping());
  $('#rewind').onclick=()=>seek(Math.max(0,t-1));
  $('#forward').onclick=()=>seek(Math.min(duration(),t+1));
  $('#restart').onclick=()=>{seek(0);play(true)};
  $('#time').oninput=e=>{play(false);t=Number(e.target.value);update()};
}
function looping(){return page==='sense'&&$('#loop').getAttribute('aria-pressed')==='true'}
let changed=true;
function ruler(){
  const total=duration();
  const steps=total===8?8:10;
  $('#time').max=total;
  $('#ticks').style.setProperty('--steps',steps);
  $('#graduations').innerHTML=Array.from({length:steps+1},(_,i)=>{
    const value=i*total/steps;
    return '<span style="left:'+i*100/steps+'%">'+Number(value.toFixed(2))+'</span>';
  }).join('');
}
function update(){
  if(+$('#time').max!==duration()||!$('#graduations').childElementCount)ruler();
  $('#scale').style.setProperty('--progress',100*t/duration()+'%');
  $('#time').value=t;
  $('#clock').value=t.toFixed(2)+' / '+duration().toFixed(2)+' s';
  if(page==='sense'){
    const before=bench.revision;
    index=bench.update(t);
    changed=changed||before!==bench.revision;
    return;
  }
  changed=true;
  const {point}=analyze(frames,t);
  topology.update(t,point);
}
let last=performance.now();
function animate(now){
  const dt=Math.min(.1,(now-last)/1000);last=now;
  if(playing&&!document.hidden){
    const next=t+dt*Number($("#rate").value);
    t=looping()?next%bench.sampleEnd:Math.min(duration(),next);
    update();if(t>=duration())play(false);
  }
  if(page!=='link'||$('#linkOverlay').classList.contains('dual'))view.render(dt,t,index,changed);changed=false;
  requestAnimationFrame(animate);
}
view=await createView(select);
bench=createBench(view,seek,show);
bind();configure();
// Keep the startup error handler active through the first WebGL render.
animate(performance.now());
$('#loading').hidden=true;
