import {createServer,request} from 'node:http';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',jpg:'image/jpeg',gz:'application/gzip',txt:'text/plain; charset=utf-8'};
const host='127.0.0.1';
const preferred=Number(process.env.PORT || 4173);
const instance=createHash('sha256').update(import.meta.url).digest('hex');
const server=createServer(async(req,res)=>{
  const path=req.url.split('?')[0];
  if(path==='/'&&req.method==='HEAD'){
    res.writeHead(200,{'X-MA-Simulation':instance}).end();return;
  }
  const file=path==='/'?'index.html':path.slice(1);
  if(!/^(index\.html|(?:src|assets|vendor)\/[\w.-]+\.(js|css|jpg|gz|txt))$/.test(file)){
    res.writeHead(404).end(); return;
  }
  try{
    const content=await readFile(new URL(file,import.meta.url));
    res.writeHead(200,{'Content-Type':types[file.split('.').pop()],'Cache-Control':'no-cache'});
    res.end(content);
  }catch(err){res.writeHead(err.code==='ENOENT'?404:500).end()}
});

// Bind first so even simultaneous double-clicks cannot start two listeners on one port.
function runningHere(port){
  return new Promise(resolve=>{
    const probe=request({host,port,method:'HEAD',agent:false,signal:AbortSignal.timeout(1500)},res=>{
      res.resume();
      resolve(res.statusCode===200&&res.headers['x-ma-simulation']===instance);
    });
    probe.on('error',()=>resolve(false));
    probe.end();
  });
}

async function start(){
  if(!Number.isInteger(preferred)||preferred<1||preferred>65535)throw Error('PORT must be 1..65535');
  for(let port=preferred;port<=Math.min(preferred+9,65535);port++){
    const url='http://'+host+':'+port+'/';
    try{
      server.listen(port,host);
      await once(server,'listening');
      console.log('MA simulation ready: '+url+'  (Ctrl+C to stop)');
    }catch(err){
      if(err.code!=='EADDRINUSE')throw err;
      if(!await runningHere(port)){
        console.log('Port '+port+' is occupied by another service. Skipping.');
        continue;
      }
      console.log('MA simulation already running: '+url);
    }
    if(process.argv.includes('--open')&&process.platform==='win32'){
      execFile('cmd.exe',['/d','/c','start',url],{windowsHide:true},err=>{
        if(err)console.error('Browser launch failed. Open '+url+' manually. '+err.message);
      });
    }
    return;
  }
  throw Error('No free local port. Set PORT to another port and retry.');
}
start().catch(err=>{console.error('MA startup failed: '+err.message);process.exitCode=1});
