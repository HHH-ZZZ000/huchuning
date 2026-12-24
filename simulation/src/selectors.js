import {icon} from './icons.js';
import {actions,codes,defaults} from './experiment.js';

const $=id=>document.getElementById(id);
// Look up the original action index by code. Presentation order is independent of the dataset.
const groups=[
  ['日常行为',[
    ['WALK','沿设定方向连续迈步'],
    ['SIT','靠近座位，屈膝坐稳'],
    ['RISE','从坐姿站起，向前走动'],
    ['BEND','俯身拾起地面的物品'],
    ['SQUAT','屈膝下蹲后恢复站姿']
  ]],
  ['风险行为模拟',[
    ['SLIDE','坐下后继续滑向地面'],
    ['FALL','行走后快速向前倒地']
  ]]
];

export function bindActions(select){
  const trigger=$('action'),list=$('actionList'),slot=$('actionSlot');
  list.innerHTML=groups.map(([name,items])=>
    `<div role="group" aria-label="${name}"><h3 aria-hidden="true">${name}</h3>`+
    items.map(([code,description])=>{
      const i=codes.indexOf(code);
      return `<button role="option" tabindex="-1" value="${i}">${icon(code.toLowerCase())}
        <span>${actions[i]}<small>${description}</small></span>${icon('check')}</button>`;
    }).join('')+'</div>').join('');
  const options=[...list.querySelectorAll('button')];
  function close(restore=false){
    list.hidden=true;
    trigger.setAttribute('aria-expanded','false');
    if(restore)trigger.focus();
  }
  function open(){
    list.hidden=false;
    trigger.setAttribute('aria-expanded','true');
    options.find(o=>o.getAttribute('aria-selected')==='true').focus();
  }
  trigger.onclick=()=>list.hidden?open():close();
  slot.onfocusout=e=>{if(!slot.contains(e.relatedTarget))close()};
  document.addEventListener('pointerdown',e=>{if(!list.hidden&&!slot.contains(e.target))close()});
  slot.onkeydown=e=>{
    if(e.key==='Escape'&&!list.hidden){e.stopPropagation();close(true);return}
    const i=options.indexOf(e.target),n=options.length;
    const j={ArrowDown:(i+1)%n,ArrowUp:(i+n-1)%n,Home:0,End:n-1}[e.key];
    if(j===undefined)return;
    e.preventDefault();
    if(list.hidden)open();else options[j].focus();
  };
  for(const option of options)option.onclick=()=>{
    close(true);
    if(option.getAttribute('aria-selected')!=='true')select(Number(option.value));
  };
  return (id,external)=>{
    if(external)close();
    slot.hidden=external;
    trigger.querySelector('span').textContent=actions[id];
    trigger.setAttribute('aria-label','实验动作 · '+actions[id]);
    for(const option of options)option.setAttribute('aria-selected',Number(option.value)===id);
  };
}

const fieldModes=[
  ['rays','完整射线','rays'],['heat','覆盖热力','heat'],
  ['clear','透明覆盖','layers'],['hidden','隐藏覆盖','hidden']
];
export function bindFields(select){
  const containers=[$('fieldModes'),$('fieldPanel')];
  for(const group of containers){
    group.innerHTML=fieldModes.map(([mode,name,glyph])=>
      `<button data-field="${mode}" title="${name}" aria-label="${name}">${icon(glyph)}<b>${name}</b></button>`).join('');
    group.onclick=e=>{
      const button=e.target.closest('button');
      if(button&&button.getAttribute('aria-pressed')!=='true')select(button.dataset.field);
    };
  }
  return mode=>{
    for(const group of containers)for(const b of group.children)b.setAttribute('aria-pressed',b.dataset.field===mode);
    $('ratio').hidden=$('blind').hidden=mode==='hidden';
    $('ratio').parentElement.dataset.field=mode;
    $('fieldNote').textContent={
      rays:'射线按视场、距离和房间边界裁剪，启用隔断阻挡时止于隔断。',
      heat:'深绿近、浅绿远，橙色为盲区。颜色只表示几何距离，不代表信号强度。',
      clear:'半透明区域连接雷达与切面内的可见边界，浅橙色表示盲区。',
      hidden:'只隐藏图层。几何计算与盲区模拟仍按当前参数运行。'
    }[mode];
  };
}

const scaledDuration=pace=>Math.round(160/pace)/20;
const standard=Object.fromEntries(['pace','duration','heading','startX','offset','fault','noise','outage','mask'].map(k=>[k,defaults[k]]));
const presets=[
  ['标准实验',standard],
  ['慢速运动',{...standard,pace:.7,duration:scaledDuration(.7)}],
  ['快速运动',{...standard,pace:1.5,duration:scaledDuration(1.5)}],
  ['异常数据实验',{...standard,fault:'missing',noise:.05,outage:true}]
];
export {scaledDuration};
export function bindPresets(apply){
  const group=$('presets');
  for(const [label,values] of presets){
    const b=document.createElement('button');
    b.textContent=label;
    b.onclick=()=>apply(values);
    group.append(b);
  }
  return (c,external)=>{
    [...group.children].forEach((b,i)=>{
      b.disabled=external;
      b.setAttribute('aria-pressed',!external&&Object.entries(presets[i][1]).every(([k,v])=>c[k]===v));
    });
    $('presetNote').textContent=external?'回放中仅使用导入轨迹。返回合成实验可选择预设。':'预设仅调整运动和干扰参数，保留所选动作。';
    const flags=[c.fault!=='none'&&'注入',c.noise>0&&'噪声',c.outage&&'断网',c.mask&&'盲区'];
    $('advancedState').textContent=flags.filter(Boolean).join(' · ')||'未启用';
  };
}
