// Research-only adapter for separately authorized samples. No transport is registered.
// Product notifications carry event summaries, never raw target trajectories.
export function createPorts({decodeUART,postTargets}={}){
  return {
    ingest(bytes){
      if(!(bytes instanceof Uint8Array))throw TypeError('UART 需要 Uint8Array');
      if(!decodeUART)throw Error('未配置 UART 解码器');
      return decodeUART(bytes); // stateful decoder owns framing, validation and unit conversion
    },
    async upload(frames){
      if(!postTargets)throw Error('未配置后端 API');
      if(!Array.isArray(frames)||!frames.every(p=>p.source==='uart'&&[p.t,p.x,p.y,p.z].every(Number.isFinite))){
        throw TypeError('只允许已标明 UART 来源的有效目标数据');
      }
      return postTargets(frames);
    }
  };
}
