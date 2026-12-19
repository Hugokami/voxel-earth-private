import {restoreJourney} from './realms.js';
import {readLog} from './field-log.js';
import {readFields} from './fields.js';
import {restoreOutfit,benches,equipmentStats} from './equipment.js';
import {readSkills} from './skills.js';
import {restoreStations} from './stations.js';
import {villageRecords} from './settlements.js';
export function restoredHealth(value,max){
  return Number.isFinite(value)&&value>0?Math.min(max,value):max;
}
export const expeditions=[
  {id:'cache',name:'Survey Camp',x:50.5,z:-45.5,color:0x70ead1,
   task:'Recover a trail cache. Its plans unlock Trail Boots.',stock:{wood:5,copper:4,redstone:3},xp:35},
  {id:'relay',name:'Copper Relay',x:132.5,z:-108.5,color:0xffba69,materials:{copper:3,redstone:2},
   task:'Bring 3 copper and 2 redstone to restore the relay.',stock:{iron:5,coal:3},xp:50},
  {id:'watch',name:'Frost Watch',x:-83.5,z:-64.5,color:0x8fdfff,
   task:'Light the watch beacon and defeat its Frostlings.',stock:{iron:4,lapis:4,coal:3},xp:65},
  {id:'ruins',name:'Sunken Observatory',x:-273.5,z:126.5,color:0xffd889,
   task:'Collect both survey crystals, then return to the observatory console.',stock:{gold:4,redstone:5,diamond:1},xp:75}
];

export const gear={
  boots:{name:'Trail Boots',requires:'cache',hint:'Move 7% faster on foot per tier.',
    base:{wood:3,copper:2,stick:2}},
  tools:{name:'Prospector Kit',requires:'relay',hint:'Recover one extra ore per tier when mining.',
    base:{iron:3,copper:3,coal:2}},
  vest:{name:'Stormweave Vest',requires:'watch',hint:'Reduce incoming damage by 8% per tier.',
    base:{iron:4,lapis:2,slime:1}},
  kit:{name:'Field Medic Kit',requires:'ruins',hint:'Field Dressings heal 28 HP, plus 11 per tier.',
    base:{gold:2,slime:2,redstone:2}}
};
export const fieldEvents=[
  {id:'meteor',name:'Fallen Star',hint:'Reach the impact and recover its crystal.',color:0xffa668,reward:{lapis:4,redstone:5,gold:2}},
  {id:'caravan',name:'Wayfarer Exchange',hint:'Trade 3 wood for ore, rations and a dressing.',color:0x83ead2,cost:{wood:3},reward:{copper:4,iron:3,gold:2}},
  {id:'breach',name:'Signal Breach',hint:'Clear the creatures guarding the damaged beacon.',color:0xea8eff,reward:{diamond:2,iron:5,redstone:5}},
  {id:'eclipse',name:'Eclipse',action:'Align the shadow dial',hint:'Find the dark dial and capture its shadow.',color:0xff844a,reward:{coal:6,lapis:3}},
  {id:'festival',name:'Harvest Festival',action:'Donate 2 wood',hint:'Bring 2 wood for the festival stalls and collect apples.',color:0xf8d74f,cost:{wood:2},reward:{emerald:2},apples:3},
  {id:'awakening',name:'Ancient Awakening',action:'Wake the sentinels',hint:'Defend the old stone seals against three guardians.',color:0xb2a1ff,mobs:['ridgeguard','scuttler','ridgeguard'],reward:{diamond:1,gold:4}},
  {id:'bloom',name:'Crystal Bloom',action:'Harvest the bloom',hint:'Gather the flowering crystals before they fade.',color:0xf889ef,reward:{lapis:6,emerald:2}},
  {id:'migration',name:'Highland Migration',action:'Mark the crossing',hint:'Mark a trail through the pass for the migrating herd.',color:0xc6ef92,reward:{wood:6,slime:2}},
  {id:'storm',name:'Thunderfront',action:'Ground the mast',hint:'Bring 2 copper to ground a charged mast.',color:0x75ccff,cost:{copper:2},reward:{redstone:9,iron:3}},
  {id:'explorer',name:'Stranded Explorer',action:'Supply 3 sticks',hint:'Bring 3 sticks for a splint. Recover the lost pack together.',color:0xfee1a5,cost:{stick:3},reward:{gold:3,iron:3}},
  {id:'fleet',name:'Treasure Fleet',action:'Salvage washed-up cargo',hint:'Recover a crate swept ashore near the observatory.',color:0xfcc974,site:3,reward:{gold:6,emerald:2}},
  {id:'aurora',name:'Northern Lights',action:'Record the northern lights',hint:'Collect the readings at Frost Watch.',color:0x74ffce,site:2,reward:{lapis:5,diamond:1}},
  {id:'emergency',name:'Camp Emergency',action:'Defend the camp',hint:'Repel creatures near Survey Camp.',color:0xff706d,site:0,mobs:['scuttler','scuttler','ridgeguard'],reward:{iron:6,copper:5}}
];

export function nextOffer(cycle,seed){
  let n=Math.imul(cycle+1,0x9e3779b1)^(seed|0);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return 480+((n^(n>>>16))>>>0)%421;
}
// Advance only during play. An accepted fight freezes the entire event clock.
export function tickOffers(p,pos,dt,moving,seed=0){
  if(!(dt>0)||!Number.isFinite(dt))return;
  if(p.event){
    p.event.remaining-=dt;
    if(p.event.remaining<=0){p.event=null;return 'expired';}
    return;
  }
  if(!moving||!p.discovered.length)return;
  p.offerIn=Math.max(0,(p.offerIn??nextOffer(p.eventCycle,seed))-dt);
  if(p.offerIn>0)return;
  const nearby=expeditions.map((s,i)=>({i,d:Math.hypot(pos.x-s.x-10,pos.z-s.z+8)}))
    .filter(s=>s.d>32&&s.d<220).sort((a,b)=>a.d-b.d);
  if(!nearby.length){p.offerIn=5;return;}
  const options=fieldEvents.filter(e=>!p.recent.includes(e.id)&&(e.site==null||nearby.some(s=>s.i===e.site)));
  const type=options[(nextOffer(p.eventCycle,seed)+nearby[0].i)%options.length];
  const site=type.site??nearby[p.eventCycle%Math.min(2,nearby.length)].i;
  p.event={id:type.id,site,remaining:300,dismissed:false};
  p.recent=[...p.recent,type.id].slice(-5);
  p.offerIn=nextOffer(++p.eventCycle,seed);
  return 'offered';
}

const count=(value,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(value)&&value>=0?Math.min(max,value):0;
export function readSurvival(raw){
  const flags=(list,valid)=>[...new Set((Array.isArray(list)?list:[]).filter(id=>valid.includes(id)))];
  const ids=expeditions.map(site=>site.id);
  const outfit=restoreOutfit(raw?.outfit);
  const event=raw?.event;
  const remaining=Number.isFinite(event?.remaining)?event.remaining:
    Number.isFinite(event?.expires)?(event.expires-Date.now())/1000:0;
  return {
    ...restoreJourney(raw),log:readLog(raw?.log),fields:readFields(raw?.fields),outfit,facilities:flags(raw?.facilities,Object.keys(benches)),
    serial:outfit.reduce((n,g)=>Math.max(n,g.id),count(raw?.serial)),
    skills:readSkills(raw?.skills,raw?.level),stations:restoreStations(raw?.stations),towns:villageRecords(raw?.towns),seasonDays:[1,3,7].includes(raw?.seasonDays)?raw.seasonDays:3,frost:raw?.frost!==false,
    discovered:flags(raw?.discovered,ids),
    completed:flags(raw?.completed,ids),
    gear:Object.fromEntries(Object.keys(gear).map(id=>[id,count(raw?.gear?.[id],3)])),
    crystals:flags(raw?.crystals,[0,1]),
    dressings:count(raw?.dressings,99),apples:count(raw?.apples,99),
    level:Math.max(1,count(raw?.level)),xp:count(raw?.xp),events:count(raw?.events),eventCycle:count(raw?.eventCycle),
    recent:flags(raw?.recent,fieldEvents.map(e=>e.id)).slice(-5),
    offerIn:Number.isFinite(raw?.offerIn)?Math.min(900,Math.max(0,raw.offerIn)):null,
    event:fieldEvents.some(e=>e.id===event?.id)&&Number.isInteger(event.site)&&expeditions[event.site]&&
      remaining>0?{id:event.id,site:event.site,remaining:Math.min(300,remaining),dismissed:event.dismissed===true}:null
  };
}
export function gearRecipe(profile,id){
  const def=gear[id],tier=profile.gear[id];
  const limit=tier>=3;
  const cost=limit?{}:Object.fromEntries(Object.entries(def.base).map(([k,v])=>[k,v+tier*2]));
  return {name:def.name+' · Tier '+Math.min(3,tier+1),cost,description:def.hint,limit,
    locked:profile.completed.includes(def.requires)?'':'Blueprint from '+expeditions.find(s=>s.id===def.requires).name};
}
export function survivalBonuses(profile){
  const kit=equipmentStats(profile.outfit);
  return {kit,speed:1+kit.speed+.07*profile.gear.boots+.03*profile.skills.exploration,extraOre:profile.gear.tools,
    damage:1-.08*profile.gear.vest,dressing:28+11*profile.gear.kit+4*profile.skills.alchemy};
}
export const ores=new Set(['coal','iron','copper','gold','diamond','redstone','lapis','emerald']);
export const dressingCost={wood:2,slime:1,coal:1};

