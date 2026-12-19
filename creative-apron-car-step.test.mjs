import assert from 'node:assert/strict';
import test from 'node:test';
import {B} from './js/world.js';
import {getMetropolisCreativeTerrain as terrain,getMetropolisCreativeBlock as block} from './js/metropolis-creative-apron.js';
import {creativeApronCarStepY} from './js/creative-apron-car-step.js';

test('keeps an accepted single step only with loaded authored support and a clear raised hull',()=>{
  const stepOnly=y=>y===21,loaded=y=>y===22;
  assert.equal(creativeApronCarStepY(21.02,21,22,stepOnly,loaded),22);
  assert.equal(creativeApronCarStepY(22.02,21,22,stepOnly,loaded),22,'hold raised support until the centre crosses');
  assert.equal(creativeApronCarStepY(21.02,21,22,stepOnly,()=>false),null,'unloaded or unrelated legacy tiles');
  assert.equal(creativeApronCarStepY(21.02,21,22,()=>true,loaded),null,'walls remain solid');
  assert.equal(creativeApronCarStepY(21.02,21,22,()=>false,loaded),null,'do not lift over air');
  assert.equal(creativeApronCarStepY(21.02,21,23,stepOnly,()=>true),null,'never double-step');
  assert.equal(creativeApronCarStepY(20.5,21,22,stepOnly,loaded),null,'do not lift a falling car to an unrelated ledge');
  assert.equal(creativeApronCarStepY(21.02,21,null,stepOnly,loaded),null,'no accepted move');
});

const xs=[-1.05,0,1.05];
const nudges=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]];
const groundSkip=new Set([B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES]);
const hullSkip=new Set([...groundSkip,B.RAIL,B.BOOST_RAIL,B.BRAKE_RAIL,B.REDSTONE,B.TORCH,B.REDSTONE_TORCH,B.PRESSURE_PLATE]);
const columnCache=new Map();
function column(x,z){
  x=Math.floor(x);z=Math.floor(z);
  const key=x+','+z;
  if(columnCache.has(key))return columnCache.get(key);
  const info=terrain(x,z);
  const c={info,bytes:Uint8Array.from({length:36},(_,y)=>block(x,y,z,info))};
  columnCache.set(key,c);
  return c;
}
function floor(x,z,ref){
  const {bytes}=column(x,z);
  for(let y=Math.min(bytes.length-1,Math.floor(ref)+2);y>=0;y--)if(!groundSkip.has(bytes[y]))return y+1;
  return 16;
}
function blocked(x,y,z){
  for(let bx=Math.floor(x-1.05);bx<=Math.floor(x+1.05);bx++)
    for(let bz=Math.floor(z-1.05);bz<=Math.floor(z+1.05);bz++){
      const {bytes}=column(bx,bz);
      for(let by=Math.floor(y+.35);by<=Math.floor(y+1.70);by++)if(!hullSkip.has(bytes[by]??B.AIR))return true;
    }
  return false;
}
function loadedSupport(x,z,y){
  for(const dx of xs)for(const dz of xs){
    const p=column(x+dx,z+dz).info.metropolisApron;
    if(p?.road&&p.top+1===y&&floor(x+dx,z+dz,y-1)===y)return true;
  }
  return false;
}
const routes=[
  {id:'cedar',axis:'x',sign:-1,cross:a=>Math.max(.5,9.5-Math.max(0,a-449)/3)},
  {id:'windward',axis:'z',sign:-1,cross:()=>.5},
  {id:'glasswater',axis:'z',sign:1,cross:()=>.5},
  {id:'sunbreak',axis:'x',sign:1,cross:a=>.5-Math.min(58,Math.max(0,(a-455)*.72))}
];
function drive({axis,sign,cross},enable,limit=550){
  const xAxis=axis==='x';
  let x=xAxis?sign*438.5:cross(438.5),z=xAxis?cross(438.5):sign*438.5,y=21.025;
  const climbed=new Set();
  let clearMoves=0;
  const along=()=>sign*(xAxis?x:z);
  for(let frame=0;frame<750&&along()<limit;frame++){
    if(blocked(x,y,z))restore:for(let i=1;i<=20;i++)for(const [dx,dy,dz] of nudges){
      const d=i*.25;
      if(!blocked(x+dx*d,y+dy*d,z+dz*d)){
        x+=dx*d;y+=dy*d;z+=dz*d;clearMoves++;break restore;
      }
    }
    const a=along()+.17,desired=cross(a);
    let wheelFloor;
    function accept(nx,nz){
      let f=-Infinity;
      for(const dx of xs)for(const dz of xs){
        const h=floor(nx+dx,nz+dz,y);
        if(h<=y+1.45)f=Math.max(f,h);
      }
      if(f>=16.5&&f<=y+1.45&&!blocked(nx,Math.max(y,f),nz)){
        x=nx;z=nz;wheelFloor=f;
      }
    }
    accept(xAxis?sign*a:desired,z);
    accept(x,xAxis?desired:sign*a);
    let settled=floor(x,z,y);
    if(enable){
      const step=creativeApronCarStepY(y,settled,wheelFloor,h=>blocked(x,h,z),h=>loadedSupport(x,z,h));
      if(step!==null){y=Math.max(y,step+.02);settled=step;climbed.add(step);}
    }
    y+=(settled+.02-y)*(1-Math.exp(-18/60));
  }
  return {along:along(),climbed:[...climbed],clearMoves};
}

test('actual Cedar west and Windward north cells reproduce the old overlap loop; all four grades cross after the fix',()=>{
  const legacyCedar=drive(routes[0],false),legacyNorth=drive(routes[1],false);
  assert.ok(legacyCedar.along<443&&legacyCedar.clearMoves>50,JSON.stringify(legacyCedar));
  assert.ok(legacyNorth.along<461&&legacyNorth.clearMoves>50,JSON.stringify(legacyNorth));
  const lengths={cedar:[22,23,24,25],windward:[22,23,24,25],glasswater:[22,23,24],sunbreak:[22,23]};
  for(const route of routes){
    const r=drive(route,true);
    assert.ok(r.along>=550,JSON.stringify({route:route.id,...r}));
    assert.deepEqual(r.climbed,lengths[route.id],route.id);
    assert.equal(r.clearMoves,0,route.id+' should no longer require an overlap nudge');
  }
});
