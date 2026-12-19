import {restoreOutfit} from './equipment.js';
const percent=n=>Number.isFinite(n)?Math.max(0,Math.min(100,n)):100;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const stock=items=>Object.fromEntries(Object.entries(items??{}).filter(([,n])=>positive(n)));
export const difficulties=['Peaceful','Easy','Normal','Hard','Hardcore','Custom'];
export function damageRate(n){
  return {Peaceful:.5,Easy:.65,Normal:1,Hard:1.35,Hardcore:1.35,Custom:n.damage}[n.difficulty];
}
export function needsState(raw,legacy=false){
  const anchor=value=>Array.isArray(value)&&value.length===3&&value.every(Number.isSafeInteger)?value:null;
  return {
    difficulty:difficulties.includes(raw?.difficulty)?raw.difficulty:'Normal',
    ended:raw?.difficulty==='Hardcore'&&raw?.ended===true,
    damage:[.5,1,1.5,2].includes(raw?.damage)?raw.damage:1,
    hunger:raw?.hunger!==false,breathing:raw?.breathing!==false,
    bed:anchor(raw?.bed),camp:anchor(raw?.camp),
    food:percent(raw?.food),energy:percent(raw?.energy),air:percent(raw?.air),
    exhausted:!!raw?.exhausted,keep:typeof raw?.keep==='boolean'?raw.keep:legacy,
    elapsed:Number.isFinite(raw?.elapsed)?Math.max(0,raw.elapsed):0,
    damageClock:0,log:Array.isArray(raw?.log)?raw.log.filter(row=>typeof row==='string').slice(-6):[],
    graves:(Array.isArray(raw?.graves)?raw.graves:[]).filter(g=>Array.isArray(g?.at)&&
      g.at.length===3&&g.at.every(Number.isFinite)).map(g=>({at:g.at,items:stock(g.items),
        outfit:restoreOutfit(g.outfit),bag:stock(g.bag),apples:positive(g.apples)?g.apples:0,dressings:positive(g.dressings)?g.dressings:0}))
  };
}
export function tickNeeds(n,dt,running,submerged,rank=0,airRate=1){
  n.elapsed+=dt;
  const custom=n.difficulty==='Custom';
  const rate=['Hard','Hardcore'].includes(n.difficulty)?1.35:n.difficulty==='Easy'?.65:1;
  n.food=custom&&!n.hunger||n.difficulty==='Peaceful'?100:percent(n.food-dt*(running?.17:.055)*rate*(1-.08*rank));
  n.energy=percent(n.energy+dt*(running?-11:n.food>0?8:3));
  if(!n.energy)n.exhausted=true;
  if(n.energy>=25)n.exhausted=false;
  n.air=custom&&!n.breathing?100:percent(n.air+dt*(submerged?-6*airRate:32));
  if(n.air&&n.food){n.damageClock=0;return;}
  n.damageClock+=dt;
  if(n.damageClock>=(n.air?5:1.5)){
    n.damageClock=0;
    return n.air?'HUNGER':'DROWNING';
  }
}
export function leaveGrave(n,at,items,bag,profile){
  n.food=n.energy=n.air=100;n.exhausted=false;n.damageClock=0;
  if(n.keep)return;
  const grave={at,outfit:profile.outfit??[],items:stock(Object.fromEntries(items)),bag:stock(bag),
    apples:profile.apples,dressings:profile.dressings};
  profile.xp=Math.floor(profile.xp*(n.difficulty==='Easy'?.97:.9));
  if(!grave.outfit?.length&&!Object.keys(grave.items).length&&!Object.keys(grave.bag).length&&!grave.apples&&!grave.dressings)return;
  n.graves.push(grave);
  if(profile.outfit)profile.outfit=[];
  items.clear();
  for(const key of Object.keys(bag))bag[key]=0;
  profile.apples=profile.dressings=0;
  return grave;
}
export function recoverGrave(n,grave,items,bag,profile,catalog){
  const index=n.graves.indexOf(grave);
  if(index<0)return false;
  if(grave.outfit?.length){
    profile.outfit??=[];
    const worn=new Set(profile.outfit.filter(g=>g.equipped).map(g=>g.slot));
    const ids=new Set(profile.outfit.map(g=>g.id));
    for(const g of grave.outfit){
      if(ids.has(g.id))continue;
      if(worn.has(g.slot))g.equipped=false;
      profile.outfit.push(g);
    }
    grave.outfit=[];
  }
  for(const [key,count] of Object.entries(grave.items)){
    const id=Number(key);
    if(!Number.isSafeInteger(id)||!catalog[id])continue;
    items.set(id,(items.get(id)||0)+count);
    delete grave.items[key];
  }
  for(const [key,count] of Object.entries(grave.bag)){
    if(!Object.hasOwn(bag,key))continue;
    bag[key]+=count;delete grave.bag[key];
  }
  for(const key of ['apples','dressings']){
    const take=Math.min(99-profile[key],grave[key]);
    profile[key]+=take;grave[key]-=take;
  }
  if(!grave.outfit?.length&&!Object.keys(grave.items).length&&!Object.keys(grave.bag).length&&!grave.apples&&!grave.dressings)n.graves.splice(index,1);
  return true;
}
