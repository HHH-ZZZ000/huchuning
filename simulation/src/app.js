import {icon} from './icons.js';
import {createView} from './view.js';
import {catalog,sources} from './catalog.js';
import {scenarios,series,analyze} from './simulation.js';
const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
let page='board',device='esp',mode='front',index=0,t=0,playing=false;
let frames=series(index),view;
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
function scenario(i){
  index=i;frames=series(i);t=0;
  toggle('#scenes button','index',String(i));view.setPath(frames);play(true);update();
}
function configure(){
  document.body.dataset.page=page;
  select('');
  toggle('nav button','page',page);toggle('#models button','device',device);toggle('#views button','view',mode);
  $('#linkOverlay').hidden=page!=='link';
  $('#scenes').hidden=$('#results').hidden=page!=='sense';
  $('#playback').hidden=page==='board';
  $('#notice').hidden=page!=='board';
  const title=device==='esp'?'ESP32-S3 N16R8':'HLK-LD6004 · 60 GHz · 套装 B';
  $('#title').textContent=page==='board'?title:page==='link'?'UART · 仿真':'顶装雷达 · 仿真';
  $('#hints').innerHTML=page==='board'?['拖拽旋转','滚轮缩放','右键平移'].map(s=>'<span>'+icon('mouse')+s+'</span>').join(''):page==='sense'?'假设挂高 3 m · 半径 2.5 m · 地面中心为原点 · 规则演示，未运行训练模型':'坐标为合成数据 · 非原始协议帧 · 不代表实物接线';
  view.configure(page,device,mode);
  if(page==='board')play(false);else scenario(page==='link'?0:index);
}
function showInfo(photo=false){
  const file=device==='esp'?'controller':view.isBack()?'radar-back':'radar';
  $('dialog h2').textContent=photo?'商品原图对照':'模型与仿真说明';
  $('#info').innerHTML=photo?'<img alt="用户提供的京东商品参考图" src="./assets/'+file+'.jpg"><p>商品图仅供外观对照。测试套装 B 的 CH340 和转接线未单独建模。</p>':sources;
  $('dialog').showModal();
}
function bind(){
  for(const b of all('nav button'))b.onclick=()=>{page=b.dataset.page;configure()};
  for(const b of all('#models button'))b.onclick=()=>{device=b.dataset.device;mode='front';configure()};
  for(const b of all('#views button'))b.onclick=()=>{mode=b.dataset.view;configure()};
  $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  $('#source').onclick=$('#help').onclick=()=>showInfo();
  $('#photo').onclick=()=>showInfo(true);
  $('dialog button').onclick=()=>$('dialog').close();
  $('#close').onclick=()=>select('');
  document.addEventListener('keydown',e=>{if(e.key==='Escape')select('')});
  scenarios.forEach((label,i)=>{
    const b=document.createElement('button');b.textContent=label;b.dataset.index=i;
    b.onclick=()=>scenario(i);$('#scenes').append(b);
  });
  $('#play').onclick=()=>{if(t>=8)t=0;play(!playing)};
  $('#restart').onclick=()=>scenario(index);
  $('#time').oninput=e=>{play(false);t=Number(e.target.value);update()};
}
let changed=true;
const fmt=n=>n.toFixed(2);
function update(){
  changed=true;
  $('#time').value=t;
  $('#clock').value=t.toFixed(1)+' / 8.0 s';
  const {point,label,risk,notify,drop}=analyze(frames,t);
  const values=['x','y','z'].map(key=>key.toUpperCase()+' '+fmt(point[key]));
  if(page==='link'){
    all('.channel i').forEach((el,i)=>el.style.left=((t*1.25+i/3)%1)*100+'%');
    $('#packet').textContent='仿真 #'+String(Math.floor(t*20)+1).padStart(3,'0')+'   '+values.join('  ')+' m';
    return;
  }
  $('#xyz').innerHTML=values.map(v=>'<span>'+v+'</span>').join('');
  const points=frames.slice(0,Math.floor(t*20)+1).map(p=>[30+262*p.t/8,88-52*p.z]);
  $('#curve').setAttribute('d','M'+points.map(v=>v.join(',')).join('L'));
  $('#dot').setAttribute('cx',points.at(-1)[0]);$('#dot').setAttribute('cy',points.at(-1)[1]);
  const status=['目标 01',t<1?'采样中':'最大降幅 '+fmt(drop)+' m',label,t<5.8?'待判断':notify?'预警已模拟':risk?'生成中':'未触发'];
  all('#flow li').forEach((li,i)=>{
    li.classList.toggle('done',t>=[0,1,5.8,7][i]);li.querySelector('span').textContent=status[i];
  });
  $('#outcome').classList.toggle('alert',risk);
  const msg=notify?'模拟家属通知 · 假设未取消，检测到'+label+'，请确认安全。未实际发送。':risk?'模拟本地提示，已压缩等待时间。':t<5.8?'仿真分析中 · 观察 0.8 秒内的高度下降和恢复情况。':'仿真判断为'+label+'，未触发预警。';
  if($('#outcome').textContent!==msg)$('#outcome').textContent=msg;
}
let last=performance.now();
function animate(now){
  const dt=Math.min(.1,(now-last)/1000);last=now;
  if(playing&&!document.hidden){
    t=Math.min(8,t+dt);
    update();if(t===8)play(false);
  }
  view.render(dt,t,index,changed);changed=false;
  requestAnimationFrame(animate);
}
view=await createView(select);
bind();configure();
// Keep the startup error handler active through the first WebGL render.
animate(performance.now());
$('#loading').hidden=true;
