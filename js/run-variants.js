import {missions,perks} from './challenge-rules.js';
const version=1;
export function hashRun(text){
  let h=2166136261;
  for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);
  return h>>>0;
}
export function variant(id,kind,stage=0,now=new Date()){
  if(!Object.hasOwn(missions,id)||!['daily','practice','endless'].includes(kind)||
    !Number.isInteger(stage)||!missions[id].stages[stage])throw Error('Unknown challenge');
  const day=now.toISOString().slice(0,10);
  const name=kind==='daily'?'Daily '+day:kind==='practice'?'Practice':'Endless';
  const key=['ve_runs',version,id,kind,kind==='daily'?day:kind==='practice'?stage:'all'].join('.');
  const seed=kind==='endless'?crypto.getRandomValues(new Uint32Array(1))[0]:hashRun(key);
  return {id,kind,name,key,seed,stage,vehicle:({car:'ferrari458',plane:'viper'})[id],
    map:id==='tower'?seed%2:0,levels:missions[id].tracks.map(()=>0),loadout:perks[id][0][0]};
}
export function nextLayout(id,stage,seed,cleared){
  const count=missions[id].stages.length;
  if(id==='tower')return (stage+1)%count;
  const n=hashRun([seed,cleared,'layout'].join('/'))%(count-1);
  return n>=stage?n+1:n;
}
export function personalBest(storage,variant,score=0){
  try{
    const n=Number(storage.getItem(variant.key));
    const best=Number.isSafeInteger(n)&&n>0?n:0;
    if(Number.isSafeInteger(score)&&score>best){storage.setItem(variant.key,String(score));return score;}
    return best;
  }catch{return null;}
}
export function stream(seed){
  let n=seed;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
