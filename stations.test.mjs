import test from 'node:test';
import assert from 'node:assert/strict';
import {readSurvival} from './js/survival-rules.js';
import {stations,stationAction} from './js/stations.js';
import {CraftingAndLoot,CRAFT_RECIPES} from './js/crafting.js';

test('stations enforce workbench, prerequisites, combined costs and capacity across reload',()=>{
  let p=readSurvival();
  const bag={cobble:11,iron:4,copper:2,wood:3,coal:998};
  const run=(i,index,t=10,bench=true)=>stationAction(p,bag,stations[i],index,t,bench);
  assert.equal(run(0,'build',0,false),false);
  assert.equal(run(1,'build'),false);
  assert.equal(run(0,'build'),true);
  assert.equal(run(0,'build'),false);
  assert.equal(run(1,'build'),true);
  assert.equal(run(0,0),false);
  assert.equal(bag.wood,3);
  bag.wood++;
  assert.ok(run(0,0));
  assert.equal(bag.wood,0);
  assert.equal(run(0,'collect',25),false);
  p=readSurvival(JSON.parse(JSON.stringify(p)));
  assert.equal(run(0,'collect',26),false);
  assert.equal(bag.coal,998);
  bag.coal--;
  assert.ok(run(0,'collect',26));
  assert.equal(run(0,'collect',26),false);
  assert.equal(bag.coal,999);
  bag.iron=2;
  assert.ok(run(1,2));
  assert.ok(run(1,'collect',24));
  assert.equal(bag.steel,1);
});

test('stove reserves fruit and fuel once and keeps full outputs',()=>{
  const p=readSurvival({apples:4}),bag={wood:4,cobble:3,meals:98};
  const run=(index,t=0)=>stationAction(p,bag,stations[2],index,t,true);
  assert.ok(run('build'));
  assert.ok(run(0));
  assert.equal(run(0),false);
  assert.equal(p.apples,2);
  assert.equal(bag.wood,1);
  assert.equal(run('collect',10),false);
  bag.meals--;
  assert.ok(run('collect',11));
  assert.equal(bag.meals,99);
});

test('batch crafting rejects overflow, invalid counts and stale repeat submissions',()=>{
  const p=readSurvival();
  let changes=0;
  const inv=new CraftingAndLoot(()=>{},()=>{},()=>changes++,()=>p);
  inv.survival=true;
  const index=CRAFT_RECIPES.findIndex(r=>r.name==='Cut Sticks');
  Object.assign(inv.bag,{wood:12,stick:991});
  assert.equal(inv.craftLimit(inv.recipe(index)),2);
  for(const count of [0,-1,1.5,3,NaN])assert.equal(inv.craft(index,count),false);
  assert.ok(inv.craft(index,2));
  assert.equal(inv.craft(index,2),false);
  assert.equal(inv.bag.wood,8);
  assert.equal(inv.bag.stick,999);
  assert.equal(changes,1);
  inv.itemCount=()=>996;
  inv.bag.steel=2;
  const beams=CRAFT_RECIPES.findIndex(r=>r.name==='Steel Beams');
  assert.equal(inv.craft(beams),false);
  assert.equal(inv.bag.steel,2);
});
