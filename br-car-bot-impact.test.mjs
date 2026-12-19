import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as T from 'three';
import {createBRBotSystem} from './js/br-bots.js';
import {brCarBotDamage,createBrCarBotImpact} from './js/br-car-bot-impact.js';

const car=(x=0,y=20,z=-6,speed=44)=>({type:'car',pos:new T.Vector3(x,y,z),speed,yaw:0});
const target=(x=0,y=20,z=0)=>({alive:true,skydiving:false,pos:new T.Vector3(x,y,z),hp:100,armorTier:2,name:'BOT',weaponId:'m416'});
function session(driver=car()){
  const state=createBrCarBotImpact(),hits=[],from=[];
  const onContact=(b,n)=>hits.push([b,n]);
  const tick=(bots,z,{dt=.09,x,y,occluded}={})=>{
    if(z!=null)driver.pos.z=z;if(x!=null)driver.pos.x=x;if(y!=null)driver.pos.y=y;
    return state.tick(dt,driver,bots,{onContact,occluded:(a,b)=>{from.push([a,b]);return occluded?.(a,b)??false;}});
  };
  return {state,hits,tick,driver,from};
}
test('bounded arcade points rise with real in-game travel; crawl and fake wheels-on-spot register nothing',()=>{
  assert.equal(brCarBotDamage(8.9),0);
  assert.ok(brCarBotDamage(27)>brCarBotDamage(15));
  assert.equal(brCarBotDamage(40+60),140);
  const s=session(car(0,20,-2.8,3)),b=target();
  s.tick([b]);s.tick([b],-2.55);
  s.driver.speed=50;s.tick([b],-2.5);
  assert.equal(s.hits.length,0);
  s.tick([b],-2.42);
  assert.equal(s.hits.length,0);
});
test('sweep catches a fast pass and reverse, only on same level and within footprint',()=>{
  for(const sign of [-1,1]){
    const s=session(car(0,20,sign*4,56));
    const b=target(),otherDeck=target(0,22),outside=target(2,20),sky=target();
    sky.skydiving=true;
    const bots=[b,otherDeck,outside,sky];
    s.tick(bots);
    assert.equal(s.tick(bots,-sign*2.7,{dt:.12}),1);
    assert.deepEqual(s.hits,[[b,140]]);
  }
});
test('walls prevent damage; no hit for vehicle changes, large warps, tank or air transfers',()=>{
  const s=session(),b=target();
  s.tick([b]);s.tick([b],-2,{occluded:()=>true});
  assert.equal(s.from.length,1);assert.equal(s.hits.length,0);
  s.tick([b],60);assert.equal(s.hits.length,0);
  s.tick([b],-6);s.tick([b],-2,{y:26});assert.equal(s.hits.length,0);
  s.driver.type='tank';s.tick([b],-2,{y:20});assert.equal(s.hits.length,0);
  s.driver.type='car';s.tick([b],0);assert.equal(s.hits.length,0);
});
test('held overlap is one impact; separation and independent time cooldown permit later distinct contact',()=>{
  const s=session(),b=target();
  s.tick([b]);s.tick([b],-2);
  for(let i=0;i<25;i++)s.tick([b],-2+(i%2)*.25);
  assert.equal(s.hits.length,1);
  s.tick([b],-5.8);
  assert.equal(s.tick([b],-2),1);
  s.tick([b],-5.8);s.tick([b],-2);assert.equal(s.hits.length,2);
  s.tick([b],-5.8);
  for(let i=0;i<12;i++)s.tick([b],-5.8);
  s.tick([b],-2);assert.equal(s.hits.length,3);
});
test('native bot damage owns armor, elimination attribution and death crate; one contact yields one elimination',()=>{
  const s=session(),bot=target(),feed=[],loot=[];
  const system=createBRBotSystem({scene:new T.Scene(),groundY:()=>20,
    onKillFeed:x=>feed.push(x),onSpawnDeathCrate:(...x)=>loot.push(x)});
  const onContact=(b,p)=>system.damageBot(b,p,0,0,'YOU','CAR IMPACT',true);
  s.state.tick(.09,s.driver,[bot],{onContact});
  s.driver.pos.z=-2;s.state.tick(.09,s.driver,[bot],{onContact});
  s.driver.pos.z=0;s.state.tick(.09,s.driver,[bot],{onContact});
  assert.equal(bot.hp,0);assert.equal(bot.alive,false);
  assert.deepEqual(feed,[{killer:'YOU',victim:'BOT',weapon:'CAR IMPACT',isPlayer:true}]);assert.equal(loot.length,1);
  const runtime=fs.readFileSync(new URL('./js/br-match.js',import.meta.url),'utf8');
  assert.match(runtime,/carBotImpact\.tick\(dt,phase==='combat'&&curMode==='car'\?ridingVeh:null,botSys\.bots,carBotHooks\)/);
  assert.match(runtime,/loadout\.damageDealt\+=dealt/);
});
