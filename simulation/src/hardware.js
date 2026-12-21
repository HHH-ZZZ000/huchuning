import * as T from '../vendor/three.module.min.js';
import {controller} from './controller.js';
import {radar} from './radar.js';
import {batch} from './parts.js';

async function readCAD(name){
  const path='./assets/'+name+'.json.gz';
  const model=name==='s3'?'ESP32-S3':'HLK-LD6004';
  const source=model+'（'+path+'）';
  if(!window.DecompressionStream)throw Error(source+' 需要支持 gzip 解压的新版浏览器');
  const signal=AbortSignal.timeout(15000);
  let response;
  try{
    response=await fetch(path,{signal});
    if(!response.ok)throw Error('HTTP '+response.status+' '+response.statusText);
    return await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
  }catch(err){
    if(signal.aborted)throw Error(source+' 加载超过 15 秒，服务器未及时响应');
    const stage=response?.ok?'解压或 JSON 解析失败':'请求失败';
    throw Error(source+' '+stage+'：'+err.message,{cause:err});
  }
}

function geometry([,positions,normals,indices]){
  const geo=new T.BufferGeometry();
  for(const [k,v] of [['position',positions],['normal',normals]]){
    geo.setAttribute(k,new T.Float32BufferAttribute(v.map(x=>x/10000),3));
  }
  geo.setIndex(indices);
  return geo;
}
function assembly(){
  const root=new T.Group();
  const layers={},occlusion=[];
  function layer(name,offset){
    const g=new T.Group();
    g.userData.offset=offset;
    root.add(g); layers[name]=g;
    return g;
  }
  function explode(t){
    for(const ao of occlusion)ao.fade(t);
    for(const g of Object.values(layers))g.position.z=t*g.userData.offset;
  }
  return {root,layer,layers,explode,occlusion};
}

async function build(name,construct){
  const data=await readCAD(name);
  try{
    const meshes=data.map(item=>[item[0],geometry(item)]);
    const unit=construct(assembly(),meshes);
    for(const layer of Object.values(unit.layers))batch(layer);
    return unit;
  }catch(err){
    throw Error('assets/'+name+'.json.gz 模型构建失败：'+err.message,{cause:err});
  }
}

export async function hardware(){
  const [esp,ld]=await Promise.all([build('s3',controller),build('ld',radar)]);
  return {esp,ld};
}
