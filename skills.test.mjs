import test from 'node:test';
import assert from 'node:assert/strict';
import {paths,available,train} from './js/skills.js';
import {readSurvival,survivalBonuses} from './js/survival-rules.js';
import {needsState,tickNeeds} from './js/survival-needs.js';
import {CraftingAndLoot,CRAFT_RECIPES} from './js/crafting.js';
import {stations,stationAction} from './js/stations.js';

test('each branch respects level budget, cap, refunds and migration',()=>{
  for(const key of Object.keys(paths)){
    const p=readSurvival({level:4});
    assert.equal(available(p),3);
    assert.equal(train(p,key,-1),false);
    for(let i=0;i<3;i++)assert.ok(train(p,key,1));
    assert.equal(train(p,key,1),false);
    assert.equal(available(p),0);
    assert.deepEqual(readSurvival(JSON.parse(JSON.stringify(p))).skills,p.skills);
    for(let i=0;i<3;i++)assert.ok(train(p,key,-1));
    assert.equal(available(p),3);
  }
  const p=readSurvival({level:3,skills:{mining:8,combat:2,unknown:1},credits:999});
  assert.equal(p.skills.mining,2);
  assert.equal(p.skills.combat,0);
  assert.equal(train(p,'combat',1),false);
  assert.equal(train(p,'unknown',1),false);
});

test('specializations stack with legacy gear once and leave existing jobs intact',()=>{
  const p=readSurvival({level:33,gear:{boots:2,kit:1}});
  for(const key of Object.keys(paths))for(let i=0;i<3;i++)assert.ok(train(p,key,1));
  assert.equal(available(p),0);
  assert.equal(survivalBonuses(p).dressing,51);
  assert.ok(Math.abs(survivalBonuses(p).speed-1.23)<.00001);
  const n=needsState();tickNeeds(n,10,false,false,p.skills.survival);
  assert.equal(n.food,100-.55*.76);
  const inventory=new CraftingAndLoot(()=>{},()=>{},()=>{},()=>p);
  inventory.survival=true;
  const sticks=CRAFT_RECIPES.findIndex(r=>r.name==='Cut Sticks');
  assert.equal(inventory.recipe(sticks).out[1],7);
  assert.ok(stationAction(p,inventory.bag,stations[0],'build',0,true));
  assert.ok(stationAction(p,inventory.bag,stations[0],0,0,true));
  assert.ok(train(p,'engineering',-1));
  assert.equal(p.stations.kiln.job.end,12);
});
