import {B,H} from './world.js';
import {season} from './settlements.js';

export const crops={
  grain:{name:'Rye',seconds:90,color:0xe7b943},
  berry:{name:'Sunberry',seconds:140,color:0xfb5268}
};
export const improvements={
  canopy:{label:'Glasshouse',cost:{glass:5,wood:2}},
  hive:{label:'Bee box',cost:{wood:6,stick:3}},
  feeder:{label:'Auto harvester',cost:{copper:4,redstone:3,iron:2}}
};
export function readFields(raw){
  const fields={};
  for(const [key,f] of Object.entries(raw??{})){
    if(Object.keys(fields).length>=64)break;
    if(!/^-?\d{1,8},\d{1,3},-?\d{1,8}$/.test(key)||!f||!Object.hasOwn(crops,f.crop))continue;
    const [x,y,z]=key.split(',').map(Number);
    if(y<1||y>=H-3||key!==[x,y,z].join(','))continue;
    const number=(v,max)=>Number.isFinite(v)?Math.min(max,Math.max(0,v)):0;
    fields[key]={x,y,z,crop:f.crop,progress:number(f.progress,1),last:number(f.last,1e12),
      stored:Math.floor(number(f.stored,24)),honey:Math.floor(number(f.honey,8)),
      cycles:Math.floor(number(f.cycles,1e8)),fertile:f.fertile===true,
      canopy:f.canopy===true,hive:f.hive===true,feeder:f.feeder===true};
  }
  return fields;
}
export function soil(read,x,y,z){
  return y>=1&&y<H-3&&[B.GRASS,B.DIRT].includes(read(x,y,z))&&read(x,y+1,z)===B.AIR&&read(x,y+2,z)===B.AIR;
}
export function conditions(p,f,now,wet,read){
  const current=season(now,p.seasonDays);
  let water=wet&&!f.canopy;
  for(let i=-2;!water&&i<=2;i++)for(let j=-2;j<=2;j++){
    if(read(f.x+i,f.y,f.z+j)===B.WATER){water=true;break;}
  }
  const bees=f.hive||Object.values(p.fields).some(o=>o.hive&&Math.hypot(o.x-f.x,o.y-f.y,o.z-f.z)<=5);
  const frost=p.frost&&current==='Winter'&&!f.canopy;
  const rate=frost?0:(water?1.5:1)*(current==='Spring'?1.25:1)*(1+.1*p.skills.farming)*(f.fertile?1.5:1);
  return {current,water,bees,frost,rate,yield:2+Number(bees)+(current==='Autumn'?2:0)};
}
function cut(f){
  f.progress=0;f.cycles++;f.fertile=false;
  if(f.hive)f.honey=Math.min(8,f.honey+1);
}
export function grow(f,now,c){
  const elapsed=Math.min(600,Math.max(0,now-f.last));
  f.last=now;
  let seconds=elapsed*c.rate/crops[f.crop].seconds;
  // A full bin preserves the standing crop. Bound work after a long absence.
  for(let i=0;i<12;i++){
    const next=f.progress+seconds;
    f.progress=Math.min(1,next);
    if(next<1||!f.feeder||f.stored+c.yield>24)break;
    seconds=(next-1)/(f.fertile?1.5:1);
    f.stored+=c.yield;cut(f);
    if(!seconds)break;
  }
}
export function harvest(f,bag,c){
  const n=f.stored+(f.progress>=1?c.yield:0);
  if(!n&&!f.honey||(bag[f.crop]||0)+n>999||(bag.honey||0)+f.honey>999)return false;
  bag[f.crop]=(bag[f.crop]||0)+n;
  bag.honey=(bag.honey||0)+f.honey;
  f.stored=f.honey=0;
  if(f.progress>=1)cut(f);
  return true;
}
