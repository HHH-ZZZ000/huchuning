// Read-only storyboard. Its eight-second clock is shared with the transport,
// not a firmware timing model, and all delivery receipts are simulated.
const stories={
  alert:{
    label:'跌倒预警',
    stages:[[0,'雷达上报','由 UART 传输合成目标坐标'],[1.5,'轨迹关联','主控按目标编号检查连续性'],[3.6,'本地提示','疑似跌倒，等待用户取消'],[5.5,'通知升级','未取消，经家庭网络转发事件摘要'],[6.7,'手机送达','等待授权家属确认'],[7.6,'家属确认','家属已读，仍需核实与处置']]
  },
  help:{
    label:'主动求助',
    stages:[[0,'设备待命','求助按钮独立于行为判断'],[1.3,'按键求助','跳过模型判断和取消窗口'],[1.8,'通知升级','转发主动求助事件摘要'],[3,'手机送达','等待授权家属确认'],[5.2,'家属确认','家属联系使用者'],[7,'事件处理','家属记录处置结果']]
  },
  network:{
    label:'断网补发',
    stages:[[0,'雷达上报','主控在本地接收目标坐标'],[2,'网络中断','本地感知继续运行'],[3.6,'本地提示','疑似跌倒，等待用户取消'],[5,'断网排队','未取消，事件摘要等待联网'],[6.1,'恢复补发','按事件编号去重并注明延迟'],[7.5,'手机送达','送达延迟，尚未收到家属确认']]
  },
  fault:{
    label:'雷达失联',
    stages:[[0,'雷达上报','主控在本地接收目标坐标'],[1.8,'串口中断','暂停更新，无法判断人员状态'],[3,'故障提示','标记数据不足并记录中断区间'],[5.8,'恢复自检','重新检查帧间隔和数据质量'],[7.3,'恢复监测','保留中断记录，等待新的连续轨迹']]
  }
};

const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const rect=(x,y,w,h,r,color,edge='none')=>
  '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'" stroke="'+edge+'"/>';
const layers=(x,y,w,h,r,color,edge='#c5c9ba',depth=5)=>
  repeat(depth,i=>rect(x,y+depth-i,w,h,r,i<2?'#151815':'#53574f'))+rect(x,y,w,h,r,color,edge);
const nickel='url(#maNickel)';

function router(){
  return `<g>
    <g transform="matrix(.9 .4 -.76 .53 0 24)">
      ${layers(-69,-50,138,100,10,nickel,'#eeeada',18)}
      ${repeat(8,i=>rect(-47+i*6,2,2,23,1,'#8b8f81'))}
      ${repeat(4,i=>rect(29+i*7,32,4,4,2,'currentColor'))}
    </g>
    <path stroke="#4b5149" stroke-width="11" stroke-linecap="round" d="M-24-18v-61m90 100v-61"/>
    <path stroke="#c3c6b9" stroke-width="8" stroke-linecap="round" d="M-26-20v-60m90 100v-61"/>
    <g transform="translate(21 -20)" stroke="currentColor" fill="none" stroke-width="4" stroke-linecap="round">
      ${repeat(3,i=>`<path d="M${-10-8*i} ${-9-8*i}q${10+8*i} ${-10-8*i} ${20+16*i} 0"/>`)}
      <circle r="2"/>
    </g>
  </g>`;
}
function phone(){
  return `<g transform="matrix(.93 .38 -.48 .79 0 0)">
    ${layers(-50,-103,100,206,15,nickel,'#f6eddf',10)}
    ${rect(-48,-101,96,202,13,'#111310')}
    ${rect(-44,-97,88,194,10,'url(#maScreen)')}
    ${rect(-13,-94,26,6,3,'#111310')}
    <path d="M-35-48q40-45 68 2T35 28M-30-46q37-43 58 0T30 25" fill="none" stroke="#687267"/>
    <circle r="25" fill="#202520" stroke="currentColor" stroke-width="1.6"/>
    <path d="M-13 7h26l-4-6v-5a9 9 0 0 0-18 0v5zM-2 11h4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
    <text class="tp-notice" y="50" text-anchor="middle" fill="currentColor" font-size="13"></text>
    ${rect(-14,89,28,2,1,'#eeeede')}
  </g>`;
}
const stations=[
  ['01','HLK-LD6004','目标报告','ld'],
  ['02','ESP32-S3','轨迹处理','esp'],
  ['03','家庭网络','事件摘要',null,router],
  ['04','授权手机','家属回执',null,phone]
];

// The two PCB nodes anchor the shared Three.js models. Only the network
// and phone need illustrations in the SVG layer.
function station([num,name,desc,board,draw]){
  const illustration=board?'':`<ellipse class="tp-shadow" cx="0" cy="64" rx="99" ry="26"/>
    ${draw()}`;
  return `<g class="tp-node" ${board?'data-board="'+board+'"':''}>
    ${illustration}
    <text class="tp-model" y="149">${name}</text>
    <text class="tp-caption" y="175"><tspan fill="currentColor">${num}</tspan>　${desc}</text>
  </g>`;
}

function circuit(){
  return `<svg class="tp-map" role="img" aria-label="雷达通过 UART 向主控上报目标，主控判断后经家庭网络通知授权手机，手机回传确认">
    <defs>
      <linearGradient id="maNickel" x2="85%" y2="80%"><stop stop-color="#faf8e9"/><stop offset=".4" stop-color="#bcbfb5"/><stop offset=".83" stop-color="#919689"/><stop offset="1" stop-color="#c2c6bc"/></linearGradient>
      <linearGradient id="maScreen" x2="80%" y2="100%"><stop stop-color="#515b4e"/><stop offset=".8" stop-color="#252923"/></linearGradient>
    </defs>
    ${['UART','Wi-Fi','通知服务','回执'].map((label,i)=>`<g class="tp-wire">
      <path class="tp-trace"/><path class="tp-flow"/><text class="tp-protocol">${label}</text><path class="tp-arrow" d="M-4-5L3 0-4 5"/>
    </g>`).join('')}
    ${stations.map(station).join('')}
  </svg>`;
}

function layout(svg,vertical){
  const nodes=[...svg.querySelectorAll('.tp-node')];
  const wires=[...svg.querySelectorAll('.tp-wire')];
  svg.setAttribute('viewBox',vertical?'0 0 370 550':'0 0 1240 410');
  nodes.forEach((node,i)=>{
    node.setAttribute('transform',vertical?
      'translate('+(i===0||i===3?83:287)+' '+(i<2?100:362)+') scale(.68)':
      'translate('+(140+i*320)+' 172)');
  });
  const routes=vertical?[
    ['M151 99H224',187,84,181,99,0],
    ['M287 233V275',322,258,287,250,90],
    ['M221 363H145',185,344,187,363,180],
    ['M85 494v21q0 10 10 10h262q10 0 10-10V204',208,513,367,249,-90]
  ]:[
    ['M239 172H388',314,146,314,172,0],
    ['M530 172H701',615,146,615,172,0],
    ['M864 172H1035',948,146,948,172,0],
    ['M1100 362v12q0 10-10 10H470q-10 0-10-10v-12',780,375,584,384,180]
  ];
  wires.forEach((wire,i)=>{
    const [path,x,y,ax,ay,a]=routes[i];
    wire.querySelectorAll('path:not(.tp-arrow)').forEach(el=>el.setAttribute('d',path));
    wire.querySelector('text').setAttribute('x',x);
    wire.querySelector('text').setAttribute('y',y);
    wire.querySelector('.tp-arrow').setAttribute('transform','translate('+ax+' '+ay+') rotate('+a+')');
  });
}

export function createTopology(host,restart){
  host.innerHTML=`
    <div class="tp-top">
      <h2>通信链路<button id="dual" aria-pressed="false">双板视图</button></h2>
      <div class="tp-switch">${Object.entries(stories).map(([key,s])=>'<button data-story="'+key+'">'+s.label+'</button>').join('')}</div>
    </div>
    <div class="tp-stage">${circuit()}
      <div id="pair"><span>HLK-LD6004</span><div>UART →<i></i><small>合成目标报告</small></div><span>ESP32-S3</span></div>
    </div>
    <div class="tp-bottom">
      <section class="tp-telemetry">
        <div class="tp-head"><b>UART 监视</b><span>115200 baud · 演示值</span></div>
        <div id="packet"></div>
      </section>
      <section class="tp-event">
        <div class="tp-head"><b>事件进程</b><span>压缩时序 · 无实际推送</span></div>
        <div class="tp-message"><strong></strong><span></span></div>
        <div class="tp-ticks"></div>
      </section>
    </div>`;
  const $=s=>host.querySelector(s);
  const svg=$('.tp-map'),buttons=[...host.querySelectorAll('[data-story]')];
  const nodes=[...svg.querySelectorAll('.tp-node')],wires=[...svg.querySelectorAll('.tp-wire')];
  const flows=wires.map(w=>w.querySelector('.tp-flow'));
  const media=matchMedia('(max-width:660px)');
  const resize=()=>layout(svg,media.matches);
  media.addEventListener('change',resize);
  resize();
  let mode='alert',lastT=0,lastPoint,lastStage=-1,lastFrame=-1;
  const choose=key=>{
    mode=key;
    lastStage=lastFrame=-1;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.story===mode)));
    $('.tp-ticks').innerHTML=stories[key].stages.map(([t,name])=>'<i title="'+t+' s · '+name+'"></i>').join('');
    if(lastPoint)update(lastT,lastPoint);
  };
  buttons.forEach(b=>b.onclick=()=>{choose(b.dataset.story);restart?.()});
  choose(mode);

  function update(t,point){
    lastT=t;lastPoint=point;
    const stages=stories[mode].stages;
    const stage=stages.findLastIndex(s=>s[0]<=t);
    const lost=mode==='fault'&&stage>=1&&stage<3;
    const offline=mode==='network'&&stage>=1&&stage<4;
    const sending=(mode==='alert'&&stage>=3)||(mode==='network'&&stage>=4)||(mode==='help'&&stage>=2);
    const delivered=(mode==='alert'&&stage>=4)||(mode==='network'&&stage>=5)||(mode==='help'&&stage>=3);
    const acknowledged=(mode==='alert'&&stage===5)||(mode==='help'&&stage>=4);
    if(stage!==lastStage){
      lastStage=stage;
      const [,title,description]=stages[stage];
      $('.tp-message strong').textContent=title;
      $('.tp-message span').textContent=description;
      $('.tp-notice').textContent=acknowledged?'已确认':delivered?'已送达':'待接收';
      [...$('.tp-ticks').children].forEach((tick,i)=>tick.classList.toggle('on',i<=stage));
      const states=[lost?'fault':'active',offline?'fault':sending?'active':'idle',sending?'active':'idle',acknowledged?'active':'idle'];
      wires.forEach((wire,i)=>wire.dataset.state=states[i]);
      nodes[0].dataset.state=states[0];
      nodes[1].dataset.state=lost?'fault':'active';
      nodes[2].dataset.state=states[1];
      nodes[3].dataset.state=delivered?'active':'idle';
      $('.tp-message').classList.toggle('tp-fault',lost||offline);
    }
    if(host.classList.contains('dual')){
      $('#pair i').style.setProperty('--phase',(t*125)%100+'%');
      $('#pair').classList.toggle('lost',lost);
    }
    for(const flow of flows)flow.style.strokeDashoffset=String(-t*100);
    const frame=Math.floor(t*20)+1;
    if(frame!==lastFrame){
      lastFrame=frame;
      $('#packet').textContent=lost?'雷达失联　·　无有效坐标':
        '仿真 #'+String(frame).padStart(3,'0')+'　'+['x','y','z'].map(k=>k.toUpperCase()+' '+point[k].toFixed(2)).join('　')+' m';
    }
  }
  return {update};
}
