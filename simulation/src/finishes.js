import * as T from '../vendor/three.module.min.js';

// All maps are generated once, locally. A seed makes material appearance repeatable.
export function texture(w,h,paint,data=false){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  if(!data)map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function random(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647);
}

// Blend bands of different spatial frequencies so grain survives close inspection.
function grain(ctx,w,h,rng,layers){
  const buffer=document.createElement('canvas');
  for(const [width,height,opacity] of layers){
    buffer.width=width;buffer.height=height;
    const g=buffer.getContext('2d'),data=g.createImageData(width,height);
    for(let i=0;i<data.data.length;i+=4){
      data.data[i]=data.data[i+1]=data.data[i+2]=rng()*255;
      data.data[i+3]=255;
    }
    g.putImageData(data,0,0);
    ctx.globalAlpha=opacity;
    ctx.drawImage(buffer,0,0,w,h);
  }
  ctx.globalAlpha=1;
}

export function tile(cols,rows,kind){
  const floor=kind==='floor',glaze=kind==='glaze',left=kind==='left';
  const w=glaze?448:cols*132,h=floor?792:528,cw=w/cols,ch=h/rows;
  const rng=random(left?804:137);
  const relief=texture(w,h,ctx=>{
    ctx.fillStyle='#bbb';ctx.fillRect(0,0,w,h);
    grain(ctx,w,h,rng,[[26,55,.14],[74,152,.08],[w,h,glaze?.02:.055]]);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=i*cw,y=j*ch;
      ctx.strokeStyle='#787878';ctx.lineWidth=glaze?3:2;ctx.strokeRect(x,y,cw,ch);
      ctx.strokeStyle='#343434';ctx.lineWidth=1;ctx.strokeRect(x,y,cw,ch);
    }
  },true);
  const map=texture(w,h,ctx=>{
    ctx.fillStyle=glaze?'#85958e':floor?'#b2ada5':left?'#ebe8df':'#e7e4dc';
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=i*cw,y=j*ch;
      ctx.fillStyle=rng()>.5?'white':'#352614';
      ctx.globalAlpha=rng()*(glaze?.126:.065);
      ctx.fillRect(x,y,cw,ch);
    }
    grain(ctx,w,h,rng,glaze?[[19,31,.034],[w,h,.018]]:[[12,18,.048],[32,74,.043],[54,242,.036],[w,h,.074]]);
    if(!glaze){
      ctx.fillStyle='#5d514333';
      for(let i=0;i<w*h/90;i++)ctx.fillRect(rng()*w,rng()*h,.5+rng()*2,rng()*1.3);
    }
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=i*cw,y=j*ch;
      ctx.strokeStyle=glaze?'#f2f1e575':'#4c443b80';
      ctx.lineWidth=glaze?1.3:1;
      ctx.strokeRect(x,y,cw,ch);
      ctx.strokeStyle='#fffaf2a0';ctx.lineWidth=.9;
      ctx.strokeRect(x+1.2,y+1.2,cw-2.4,ch-2.4);
    }
    // Low-frequency occlusion at floor/wall junctions, fixed in room coordinates.
    function occlude(x,y,u,v){
      const grad=ctx.createLinearGradient(x,y,u,v);
      for(const [stop,alpha] of [[0,.39],[.14,.21],[.45,.07],[1,0]])grad.addColorStop(stop,'rgba(41,32,22,'+alpha+')');
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    }
    if(!glaze)occlude(left?w:0,0,left?w-105:105,0);
    if(floor)occlude(0,0,0,95);else occlude(0,h,0,h-123);
    if(left||floor){
      // Soft daylight broken up by the frame of the open side of the cutaway.
      ctx.save();ctx.filter='blur(14px)';
      ctx.transform(1,left?-.38:.27,left?-.5:-.8,1,0,0);
      ctx.fillStyle=left?'#fffde952':'#fff8df4d';
      for(let i=0;i<3;i++)ctx.fillRect((left?180:760)+i*103,left?206:148,92,left?392:413);
      ctx.restore();
    }
  });
  return new T.MeshStandardMaterial({map,bumpMap:relief,bumpScale:glaze?.005:.003,
    roughnessMap:relief,roughness:glaze?.47:floor?.92:.84});
}

export function oak(){
  const rng=random(719);
  const map=texture(640,192,(ctx,w,h)=>{
    ctx.fillStyle='#a26e43';ctx.fillRect(0,0,w,h);
    grain(ctx,w,h,rng,[[5,18,.18],[14,95,.14],[w,h,.04]]);
    for(let i=0;i<360;i++){
      const y=rng()*h,start=rng()*w-w*.6;
      ctx.beginPath();
      for(let x=start;x<w;x+=6){
        const wave=3*Math.sin(x*.012+y*.013)+1.6*Math.sin(x*.029+y*.11);
        ctx.lineTo(x,y+wave);
      }
      ctx.lineWidth=.3+rng()*.85;
      ctx.strokeStyle=rng()<.5?'#592c1350':'#ffdb9c51';
      ctx.stroke();
    }
  });
  return new T.MeshStandardMaterial({map,roughness:.49,bumpMap:map,bumpScale:.0016});
}

export function contactShadow(){
  const map=texture(96,96,ctx=>{
    const grad=ctx.createRadialGradient(48,48,2,48,48,48);
    grad.addColorStop(0,'#23180cca');grad.addColorStop(.48,'#20170d69');grad.addColorStop(1,'#20170d00');
    ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
  });
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.78});
}
