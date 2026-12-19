import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {B} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {fleetSites} from './js/fleet-sites.js';
import {reshapeCompounds} from './js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';
import {withMeridianEast,prepareMeridianEast} from './js/br-meridian-east.js';
import {withBrEntryways,prepareBrEntryways} from './js/br-entryways.js';
import {prepareMeridianDoors} from './js/meridian-doors.js';
import {packedCarFloor} from './js/br-car-support.js';
import {withBrMeridianRowhouse,applyBrMeridianRowhouse,appliedBrMeridianHouses} from './js/meridian-br-rowhouse.js';
import {createMeridianHouseNav} from './js/meridian-br-house-nav.js';
import {createBRBotSystem} from './js/br-bots.js';

const source=BR_MAPS.find(m=>m.id==='cheminecraft');
const stock=withBrEntryways(withMeridianEast({...source,...fleetSites[source.id],brFacade:true}));
const district=withBrMeridianRowhouse(stock,true,{remaining:true});
const bytes=gunzipSync(readFileSync(new URL(source.packUrl,import.meta.url)));
const raw=new Map(),cx=bytes.readInt32LE(4),cz=bytes.readInt32LE(8),w=bytes.readUInt32LE(12),d=bytes.readUInt32LE(16);
let pos=24;
for(let z=0;z<d;z++)for(let x=0;x<w;x++){
  const height=bytes.readUInt16LE(pos);pos+=2;
  raw.set((cx+x)+','+(cz+z),{height,data:bytes.subarray(pos,pos+height*256)});pos+=height*256;
}
reshapeCompounds(raw,stock,B);prepareBrServiceRoad(raw,stock,B);prepareBrDrivingRoads(raw,stock,B);
assert.ok(prepareMeridianEast(raw,stock,B));stock.brOpenEntries=prepareBrEntryways(raw,stock,B);
assert.equal(prepareMeridianDoors(raw,stock),10);district.brOpenEntries=stock.brOpenEntries;
const world=applyBrMeridianRowhouse(raw,district),sites=appliedBrMeridianHouses(district);
const chunk=(x,z)=>world.get((Math.floor(x)>>4)+','+(Math.floor(z)>>4));
function ground(x,z,y=321){
  const c=chunk(x,z);
  return c?packedCarFloor(c.data,(Math.floor(x)&15)+(Math.floor(z)&15)*16,y,B):0;
}
function block(x,y,z){return chunk(x,z)?.data?.[(x&15)+(z&15)*16+y*256]??B.AIR;}
function fits(x,y,z){
  for(let wx=Math.floor(x-.22);wx<=Math.floor(x+.22);wx++)for(let wz=Math.floor(z-.22);wz<=Math.floor(z+.22);wz++){
    if(!block(wx,Math.floor(y-.05),wz)||block(wx,Math.floor(y+.05),wz)||block(wx,Math.floor(y+1.61),wz))return false;
  }
  return true;
}

function drive(map,x,z,gx,gz,{radius=6,max=1500}={}){
  const bots=createBRBotSystem({scene:new THREE.Scene(),interior:null,groundY:ground});
  bots.spawnMatchBots(1,17,map,false);
  const bot=bots.bots[0];bot.aboard=bot.skydiving=false;bot.pos.set(x,20,z);bot.cellX=bot.cellZ=NaN;bot.floor=20;
  const center={x:gx,z:gz,r:radius},zone={cur:center,next:center};
  const outside=({cur},a,b)=>Math.hypot(cur.x-a,cur.z-b)>cur.r;
  const player={x:0,y:20,z:0,alive:false};
  let distance=0,maxStep=0,bad=0,time=null,priorPlan,cursor=0;
  const legs=new Set();
  for(let i=0;i<max;i++){
    const {x:a,z:b}=bot.pos;
    bots.update(1/60,i/60,player,zone,[],null,outside,0,1);
    const p=bot.pos,step=Math.hypot(p.x-a,p.z-b);
    maxStep=Math.max(maxStep,step);distance+=step;
    if(!fits(p.x,p.y,p.z))bad++;
    const plan=bot.housePlan;
    if(plan){
      legs.add(plan);
      if(priorPlan===plan)assert.ok(plan.cursor>=cursor,'the bot cannot return to an earlier turn');
      assert.equal(new Set(plan.path.map(v=>v.x+':'+v.z)).size,plan.path.length,'no cyclic waypoints');
      priorPlan=plan;cursor=plan.cursor;
    }
    if(!outside(zone,p.x,p.z)){time=(i+1)/60;break;}
  }
  const final=[bot.pos.x,bot.pos.y,bot.pos.z];bots.clear();
  return {time,distance,maxStep,bad,plans:legs.size,final};
}

test('genuine outside-zone bots navigate layered native lots, guard and room exits without teleporting',()=>{
  assert.equal(sites.length,4);
  for(const run of [[159.5,74.5,203.5,79.5],[176.5,62.5,208.5,104.5],[188.5,60.5,186.5,108.5],
    [186.5,105.5,187.5,60.5],[205.5,80.5,175.5,102.5],[174.5,76.5,180.5,100.5],[202.5,90.5,188.5,62.5]]){
    const [x,z]=run;assert.ok(fits(x,20,z),'authored initial foot support');
    const proof=drive(district,...run);
    assert.ok(proof.time>3&&proof.time<22&&proof.plans===1,JSON.stringify({run,proof}));
    assert.ok(proof.maxStep<.09&&proof.bad===0,JSON.stringify({run,proof}));
  }
  const longest=drive(district,176.5,62.5,208.5,104.5);
  assert.ok(longest.distance>59);
});

test('one bounded cold graph search, cached afterward; a distant bot sees exactly the old path',()=>{
  let probes=0;
  const nav=createMeridianHouseNav(sites,(...args)=>{probes++;return ground(...args);});
  assert.equal(nav.step(12,20,12,-200,-200,null),null);
  assert.equal(nav.step(189,29,74,205,90,null),null,'above ground scope');
  assert.equal(probes,0);
  const begin=performance.now();
  const plan=nav.step(176.5,20,62.5,208.5,104.5,null).plan;
  const ms=performance.now()-begin;
  assert.equal(nav.stats().cells,3976);
  assert.ok(nav.stats().maxVisited<=3100&&nav.stats().maxSamples<=3200);
  assert.equal(nav.stats().plans,1);
  const cold=probes;
  for(let i=0;i<200;i++)assert.equal(nav.step(176.5,20,62.5,208.5,104.5,plan,.016).plan,plan);
  assert.equal(probes,cold);
  assert.equal(nav.stats().plans,1);
  console.log('Meridian exact native cold local plan (no browser): '+ms.toFixed(3)+'ms; '+JSON.stringify(nav.stats()));
  const path=[130.5,86.5,115.5,86.5];
  assert.deepEqual(drive(district,...path,{max:65}),drive(stock,...path,{max:65}));
});

test('small target motion retains the current plan, and persistent obstruction cannot churn paths',()=>{
  const nav=createMeridianHouseNav(sites,ground),start=[176.5,20,62.5],goal=[208.5,104.5];
  let plan=nav.step(...start,...goal,null).plan;
  for(let i=0;i<100;i++)assert.equal(nav.step(...start,goal[0]+1.4,goal[1]-.9,plan,.04).plan,plan);
  assert.equal(nav.stats().plans,1);
  for(let i=0;i<400;i++)plan=nav.step(...start,...goal,plan,.04,true).plan;
  assert.ok(nav.stats().plans>1&&nav.stats().plans<=3,'one original route and at most two collision diversions');
  assert.equal(new Set(plan.path.map(p=>p.x+' '+p.z)).size,plan.path.length);
});

test('exact roof redirection never claims open courtyard or existing nonlocal seeded spawns',()=>{
  const nav=createMeridianHouseNav(sites,ground);
  const roofPos=[];
  for(const site of sites){
    const x=(site.x0+site.x1)/2,z=(site.z0+site.z1)/2,y=site.roofAt(x,z);
    if(y==null){assert.equal(nav.roofLanding(x,z,34),null);continue;}
    const p=nav.roofLanding(x,z,y);
    assert.ok(p&&p.y===20&&fits(p.x,p.y,p.z),site.id);
    assert.equal(nav.roofLanding(x,z,20),null,'grounded candidates are not moved');
    roofPos.push(site.kit);
  }
  assert.equal(roofPos.length,3);
  const botSystem=createBRBotSystem({scene:new THREE.Scene(),interior:null,groundY:ground});
  function roster(map,seed){
    botSystem.spawnMatchBots(29,seed,map,true);
    return botSystem.bots.map(b=>[b.id,b.landingX,b.landingY,b.landingZ]);
  }
  let relocated=0;
  for(const seed of [12,20,38,52,61,74,98,131,155]){
    const old=roster(stock,seed),next=roster(district,seed);
    assert.equal(next.length,29);
    for(let i=0;i<old.length;i++){
      const [id,x,y,z]=old[i],p=nav.roofLanding(x,z,y);
      assert.deepEqual(next[i],p?[id,p.x,p.y,p.z]:old[i]);
      if(p)relocated++;
    }
  }
  botSystem.clear();
  assert.ok(relocated>0,'fixture covered real seeded drops');
});
