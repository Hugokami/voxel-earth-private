import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createProfile} from './js/profile.js';
import {rebind} from './js/keymap.js';
import {defenseMaps,placeOnRoute,reactor} from './js/tower-defense.js';

test('achievements persist once per player and unlock cosmetic choices only',()=>{
  const data=new Map();
  const store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const player=createProfile(store,()=> 'first');
  assert.equal(player.award('carWin'),100);
  player.select(1);
  const next=createProfile(store,()=> 'second');
  assert.equal(next.award('carWin'),0);
  assert.equal(next.award('invalid'),0);
  const {id,xp,color,colors,level}=next.snapshot();
  assert.deepEqual([id,xp,level,color],['first',100,2,colors[1]]);
  const offline=createProfile(null,()=> 'temp');
  assert.equal(offline.award('builder'),25);
  assert.equal(offline.award('builder'),0);
  assert.ok(offline.snapshot().temporary);
});

test('remaps swap conflicts and preserve a one-to-one mapping in each mode',()=>{
  const table={};
  rebind(table,'creative','KeyW','KeyA');
  rebind(table,'creative','KeyW','KeyJ');
  assert.deepEqual(table.creative,{KeyW:'KeyA',KeyA:'KeyJ',KeyJ:'KeyW'});
  assert.equal(rebind(table,'survival','KeyG','KeyA'),false);
  assert.equal(rebind(table,'car','KeyA','Escape'),false);
  assert.equal(table.survival,undefined);
});

test('all map routes reach reactor, with build pads clear of lane centers',()=>{
  for(const {routes,pads,gates} of defenseMaps){
    assert.equal(pads.length,15);
    for(const [lane,route] of routes.entries()){
      let point;
      const target={set(x,y,z){point=[x,z];}};
      for(let i=0;i<=500;i++){
        placeOnRoute(target,lane,i/500,0,routes);
        if(i===0)assert.deepEqual(point,gates[lane].path[0]);
        if(i===500)assert.deepEqual(point,reactor);
        for(const [x,z] of pads)assert.ok(Math.hypot(x-point[0],z-point[1])>2.32, [x,z].join());
      }
      assert.ok(route.length>30);
    }
  }
});

import {waves,wavePlan,enemyTypes} from './js/tower-defense.js';
test('defense remixes preserve budgets, final titan and open routes across campaign seeds',()=>{
  assert.equal(defenseMaps.length,7);
  for(let map=0;map<defenseMaps.length;map++)for(let seed=0;seed<64;seed++){
    for(let stage=0;stage<waves.length;stage++){
      const plan=wavePlan(map,stage,seed);
      const budget=wave=>wave.spawns.map(m=>m.type).sort();
      assert.deepEqual(budget(plan),budget(waves[stage]));
      for(const m of plan.spawns){
        assert.ok(defenseMaps[map].routes[m.lane]);
        if(map===2&&enemyTypes[m.type].height)assert.equal(m.lane,1);
        if(map===3)assert.notEqual(m.lane,stage===9?2*(seed%2):(stage+seed)%3);
        if(m.type==='boss')assert.equal(m.lane,1);
        if(m.dock)assert.equal(map,6);
      }
    }
  }
});
