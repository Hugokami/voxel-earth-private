// Immutable edit sections are shared across the current revision and three backups.
// The browser serializes read/write transactions, including those from other tabs.
export function sectionKey(key,size){
  return key.split(',').map(n=>Math.floor(Number(n)/size)).join(',');
}
import {B,H} from './world.js';
import {templates,terrainFor} from './world-presets.js';
export function validateWorld(data){
  if(data?.template&&data.template!==templates[0]){
    if(data.mode!=='creative'||data.seed==null)throw Error('Invalid world type');
    terrainFor(data.template,data.seed,data.options);
  }
  const seen=new Set();
  if(data?.generator!=null&&data.generator!==1&&data.generator!==2)throw Error('Unsupported terrain generator');
  if(data?.generator===2||data?.seed!=null){
    if(data.generator!==2||!Number.isSafeInteger(data.seed)||data.seed<0||data.seed>4294967295)throw Error('Invalid terrain seed');
  }
  if(!data||typeof data!=='object'||Array.isArray(data)||('schema' in data&&data.schema!==1)||
    !Array.isArray(data.edits)||data.edits.some(e=>!Array.isArray(e)||
      typeof e[0]!=='string'||!/^-?\d+,\d+,-?\d+$/.test(e[0])||!Number.isSafeInteger(e[1])||e[1]<0||e[1]>B.BEDROLL)){
    throw Error('Unsupported or damaged world save');
  }
  for(const [key] of data.edits){
    const xyz=key.split(',').map(Number);
    if(xyz.join(',')!==key||xyz[1]>=H||xyz.some(n=>!Number.isSafeInteger(n))||seen.has(key))throw Error('Invalid or duplicate block position');
    seen.add(key);
  }
  return data;
}
export function validateBackup(data,mode){
  validateWorld(data);
  if(data.schema!==1||data.mode!==mode)throw Error('Choose a '+mode+' world backup');
  for(const field of ['resources','items','chests','pistonFacings']){
    const map=data[field];
    if(map!==undefined&&(!map||typeof map!=='object'||Array.isArray(map)||
      Object.values(map).some(n=>!Number.isSafeInteger(n)||n<0)))throw Error('Invalid '+field);
  }
  if(!Array.isArray(data.home)||data.home.length!==3||!data.home.every(Number.isFinite)||
    (mode==='survival'&&(!Number.isFinite(data.hp)||!Array.isArray(data.hotbar)||!data.items||
      !Array.isArray(data.position)||data.position.length!==5||!data.position.every(Number.isFinite))))throw Error('Incomplete player data');
  return data;
}
async function readRevision(db,entry){
  if(entry.schema!==1)throw Error('Newer save format');
  const store=db.transaction('worlds').objectStore('worlds');
  const sections=await Promise.all(Object.values(entry.parts).map(id=>read(store,id)));
  if(sections.some(s=>!Array.isArray(s)))throw Error('Missing section');
  const edits=sections.flat();
  if(edits.length!==entry.count)throw Error('Missing blocks');
  return validateWorld({...entry.meta,edits});
}
function openDatabase(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('voxel-earth-worlds',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('worlds');
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(Error('Close other game tabs and reload'));
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>db.close();
      resolve(db);
    };
  });
}
function read(store,key){
  return new Promise((resolve,reject)=>{
    const req=store.get(key);
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
export async function worldStore(key,size){
  const db=await openDatabase();
  const source=db.transaction('worlds').objectStore('worlds');
  const history=await read(source,key)??[];
  let revision=history[0]?.revision??0;
  let data=null,recovered=false;
  if(history.length){
    if(history[0].schema!==1)throw Error('Newer save format');
    for(const entry of history){
      try{
        data=await readRevision(db,entry);
        recovered=entry!==history[0];
        break;
      }catch(err){if(err.name!=='Error')throw err;}
    }
    if(!data)throw Error('No readable revision');
  }else{
    const legacy=localStorage.getItem(key);
    if(legacy!==null)data=validateWorld(JSON.parse(legacy));
  }
  const groups=new Map(),dirty=new Set();
  function edit(block,id){
    const section=sectionKey(block,size);
    let cells=groups.get(section);
    if(!cells)groups.set(section,cells=new Map());
    if(id===null)cells.delete(block);else cells.set(block,id);
    if(!cells.size)groups.delete(section);
    dirty.add(section);
  }
  for(const [block,id] of data?.edits??[])edit(block,id);
  if(history.length&&!recovered)dirty.clear();
  let reset=recovered,failures=0;
  function clear(){
    groups.clear();dirty.clear();reset=true;
  }
  function save(meta,count,replacement=null){
    const snapshot=structuredClone(meta);
    const pending=new Map();
    if(replacement){
      for(const cell of replacement){
        const section=sectionKey(cell[0],size);
        if(!pending.has(section))pending.set(section,[]);
        pending.get(section).push(cell);
      }
    }else for(const section of dirty)pending.set(section,[...(groups.get(section)??[])]);
    const replace=reset||!!replacement,epoch=failures;
    const tx=db.transaction('worlds','readwrite');
    const store=tx.objectStore('worlds');
    const req=store.get(key);
    dirty.clear();reset=false;
    return new Promise((resolve,reject)=>{
      let reason;
      tx.onabort=()=>{
        failures++;
        // A later retry must capture every edit, including changes made while writing.
        for(const section of groups.keys())dirty.add(section);
        reset=true;
        reject(reason||tx.error||Error('Save aborted'));
      };
      tx.oncomplete=()=>{
        revision++;
        if(replacement)db.close(); // Reload before this session can write again.
        resolve(revision);
      };
      req.onsuccess=()=>{
        try{
          const old=req.result??[];
          if(epoch!==failures)throw Error('Retry after interrupted save');
          if((old[0]?.revision??0)!==revision)throw Error('World changed in another tab');
          const parts=replace?{}:{...old[0]?.parts};
          for(const [section,cells] of pending){
            if(!cells.length){delete parts[section];continue;}
            const id=key+'/'+(revision+1)+'/'+section;
            store.put(cells,id);parts[section]=id;
          }
          const next={schema:1,revision:revision+1,savedAt:Date.now(),parts,meta:snapshot,count};
          const keep=[next,...old.slice(0,3)];
          const referenced=new Set(keep.flatMap(entry=>Object.values(entry.parts)));
          for(const entry of old.slice(3)){
            for(const id of Object.values(entry.parts))if(!referenced.has(id))store.delete(id);
          }
          store.put(keep,key);
        }catch(error){reason=error;tx.abort();}
      };
    });
  }
  async function versions(){
    const entries=await read(db.transaction('worlds').objectStore('worlds'),key)??[];
    return entries.map(entry=>({revision:entry.revision,savedAt:entry.savedAt,count:entry.count,
      load:()=>readRevision(db,entry)}));
  }
  function restore(input,mode){
    const {edits,...meta}=validateBackup(input,mode);
    return save(meta,edits.length,edits);
  }
  return {data,recovered,edit,clear,save,versions,restore,close:()=>db.close()};
}
export async function worldLibrary(){
  const db=await openDatabase();
  try{
    return await new Promise((resolve,reject)=>{
      const request=db.transaction('worlds').objectStore('worlds').getAll(IDBKeyRange.bound('@slot/','@slot/\uffff'));
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  }finally{db.close();}
}
export async function labelSlot(id,name,mode){
  if(!/^[a-f0-9]{32}$/.test(id)||!['creative','survival'].includes(mode)||!name.trim())throw Error('Invalid world');
  const db=await openDatabase();
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('worlds','readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      tx.objectStore('worlds').put({id,name:name.trim().slice(0,48),mode},'@slot/'+id);
    });
  }finally{db.close();}
}
