import {B,districtBlocks} from './world.js';
import {factoryWindows} from './archive-world.js';
import {bounds,transform} from './build-tools.js';

const known=new Set([...Object.values(B),...districtBlocks.map((_,i)=>39+i)]);
const key=p=>[p.x,p.y,p.z].join(',');
const invalid=()=>{throw Error('Incomplete or unsupported blueprint');};
const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;

export function selectionLinks(clip,min,windows){
  const wanted=new Set(clip.cells.filter(c=>c[3]===B.TRANSIT).map(c=>c.slice(0,3).map((n,i)=>min[i]+n).join(',')));
  const links=[];
  for(let i=0;i+1<windows.length;i+=2){
    const a=windows[i],b=windows[i+1];
    if(!wanted.has(key(a))||!wanted.has(key(b)))continue;
    for(const p of [a,b]){
      links.push([p.x-min[0],p.y-min[1],p.z-min[2],((Math.round(p.angle/(Math.PI/2))%4)+4)%4]);
      wanted.delete(key(p));
    }
  }
  if(wanted.size)throw Error('Include both ends of each player-built transit link. Factory windows stay in place.');
  return links;
}
export function relocated(clip,to,turns,mirror){
  const [w,,d]=clip.size;
  return (clip.links??[]).map(([x,y,z,q])=>{
    const [u,v]=transform(x,z,w,d,turns,mirror);
    return {x:to[0]+u,y:to[1]+y,z:to[2]+v,angle:((mirror?-q:q)-turns+8)%4*Math.PI/2};
  });
}
export function mergeWindows(original,remove,insert){
  if(!remove.length&&!insert.length)return original;
  const taken=new Set(remove.map(key));
  const incoming=new Set(insert.map(key));
  if(factoryWindows.some(p=>incoming.has(p.join(','))))throw Error('Destination overlaps a factory window.');
  const keep=[];
  for(let i=0;i<original.length;i+=2){
    const pair=original.slice(i,i+2);
    const count=pair.filter(p=>taken.has(key(p))).length;
    if(count===2)continue;
    if(count||pair.some(p=>incoming.has(key(p))))throw Error('Destination overlaps an existing or reserved transit link.');
    keep.push(...pair);
  }
  return [...insert,...keep];
}
function normalize(clip){
  const {size,cells,links=[]}=clip;
  if(!Array.isArray(size)||size.length!==3||!size.every(n=>integer(n,120000)&&n>0))invalid();
  const box=bounds([0,1,0],[size[0]-1,size[1],size[2]-1]);
  if(!Array.isArray(cells)||cells.length!==box.volume||!Array.isArray(links)||links.length%2||links.length>2048)invalid();
  const seen=new Set(),ports=new Set(),blocks=new Set();
  const rows=cells.map(row=>{
    if(!Array.isArray(row)||row.length<4||row.length>6)invalid();
    const [x,y,z,id,dir=null,m=null]=row;
    const pos=[x,y,z].join(',');
    if(![x,y,z].every((n,i)=>integer(n,size[i]-1))||seen.has(pos)||!known.has(id))invalid();
    seen.add(pos);blocks.add(id);
    if(id===B.TRANSIT)ports.add(pos);
    if(dir!==null&&(!integer(dir,5)||![B.PISTON,B.STICKY_PISTON].includes(id)))invalid();
    if(id===B.HEAD||id===B.STICKY_HEAD||m?.extended)throw Error('Retract pistons before saving a blueprint.');
    if(m!==null&&(!integer(m.dirIdx,5)||!integer(m.delay,4)||m.delay<1||!integer(m.pitch,24)))invalid();
    return [x,y,z,id,dir,m===null?null:{dirIdx:m.dirIdx,delay:m.delay,pitch:m.pitch,extended:false,timer:0,prevPow:false}];
  });
  for(const p of links){
    if(!Array.isArray(p)||p.length!==4||!p.every((n,i)=>integer(n,i===3?3:size[i]-1))||!ports.delete(p.slice(0,3).join(',')))invalid();
  }
  if(ports.size)invalid();
  return {size,cells:rows,links,blocks:[...blocks].sort((a,b)=>a-b)};
}
async function checksum(body){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(body)));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function blueprint(name,clip){
  if(typeof name!=='string'||!name.trim()||name.length>48)throw Error('Choose a name up to 48 characters.');
  const body={format:'Voxel Earth blueprint',version:1,name:name.trim(),...normalize(clip)};
  return {...body,checksum:await checksum(body)};
}
export async function decodeBlueprint(file){
  if(file.size>24*1024*1024)throw Error('Blueprint exceeds 24 MiB.');
  const data=JSON.parse(await file.text());
  if(data?.format!=='Voxel Earth blueprint'||data.version!==1)invalid();
  const clean=await blueprint(data.name,data);
  if(data.checksum!==clean.checksum||JSON.stringify(data.blocks)!==JSON.stringify(clean.blocks))throw Error('Blueprint checksum mismatch.');
  return clean;
}
export async function shelf(action,value){
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('ve_blueprints',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('builds');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('builds',action==='save'?'readwrite':'readonly');
      const store=tx.objectStore('builds');
      const req=action==='save'?store.add(value,value.name):action==='list'?store.getAllKeys():store.get(value);
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(Error(tx.error?.name==='ConstraintError'?'Name already used. Choose a different name.':'Blueprint storage unavailable.'));
    });
  }finally{db.close();}
}
