// Per-origin browser storage. Only explicit saves and recorded runs are persisted.
// Keep the searchable catalogue small even for 100k-frame recordings.
let connection;
function openArchive(){
  if(!connection)connection=new Promise((resolve,reject)=>{
    const request=indexedDB.open('muan-lab',1);
    request.onupgradeneeded=()=>{
      const db=request.result;
      db.createObjectStore('catalogue');
      db.createObjectStore('records');
      db.createObjectStore('runs');
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  return connection;
}

async function read(name,key){
  const db=await openArchive();
  return new Promise((resolve,reject)=>{
    const store=db.transaction(name).objectStore(name);
    const request=key?store.get(key):store.getAll();
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
export const listExperiments=()=>read('catalogue');
export const readExperiment=id=>read('records',id);
export const readRun=id=>read('runs',id);

async function change(id,update){
  const db=await openArchive();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['catalogue','records','runs'],'readwrite');
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error);
    const catalogue=tx.objectStore('catalogue');
    const request=catalogue.get(id);
    request.onsuccess=()=>update(request.result,catalogue,tx.objectStore('records'),tx.objectStore('runs'));
  });
}
export function saveExperiment(data,parameters,actions,run){
  const {experiment_id:id,source,frames,created,data_source}=data;
  const settings={parameters:{...parameters},actions:actions.slice()};
  return change(id,(item,catalogue,records,runs)=>{
    if(!item){
      item={id,source,created,data_source,count:frames.length,duration:frames.at(-1).t,runs:[]};
      records.put({data,...settings},id);
    }else if(!run)records.put({data,...settings},id);
    if(run){
      item.runs.push({id:run.id,method:run.method,created:run.created});
      runs.add({...run,...settings},run.id);
    }
    catalogue.put(item,id);
  });
}
export function removeExperiment(id){
  return change(id,(item,catalogue,records,runs)=>{
    if(!item)return;
    for(const run of item.runs)runs.delete(run.id);
    records.delete(id);catalogue.delete(id);
  });
}
