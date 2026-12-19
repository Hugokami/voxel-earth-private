import test from 'node:test';
import assert from 'node:assert/strict';
import {make,manage,wear,equipmentStats,restoreOutfit} from './js/equipment.js';
import {needsState,leaveGrave,recoverGrave} from './js/survival-needs.js';
import {readSurvival} from './js/survival-rules.js';
import {layout} from './js/pack.js';

test('workbench, quality, materials, sockets, breakage and repair',()=>{
  const p=readSurvival(),bag={wood:30,copper:30,iron:20,cobble:4,gold:2,lapis:6,diamond:1,glass:4,coal:1};
  const run=(action,bench=true)=>manage(p,bag,1,action,bench,'head','copper');
  assert.equal(run('smith',false),false);
  assert.equal(run('make'),false);
  for(const action of ['smith','make','equip','anvil','improve','altar','lapis'])assert.ok(run(action));
  assert.equal(run('improve'),false);
  assert.equal(run('lapis'),false);
  assert.equal(bag.gold,1);
  assert.equal(equipmentStats(p.outfit).air,.9);
  assert.equal(p.outfit[0].life,36);
  for(let i=0;i<35;i++)wear(p.outfit);
  assert.deepEqual(wear(p.outfit),['Helmet']);
  assert.equal(equipmentStats(p.outfit).air,1);
  assert.equal(equipmentStats(p.outfit).guard,0);
  assert.ok(run('repair'));
  assert.equal(equipmentStats(p.outfit).guard,4);
  assert.equal(run('salvage'),false);
  assert.ok(run('equip'));assert.ok(run('salvage'));
  assert.equal(run('salvage'),false);
});

test('set bonus and backpack apply once, missing slots return stock to overflow',()=>{
  const rows=['head','chest','legs','feet','hand','back'].map((slot,i)=>({...make(slot,'steel',i+1),equipped:true}));
  const kit=equipmentStats(restoreOutfit([...rows,rows[0],{...rows[0],id:11}]));
  assert.equal(kit.guard,40);assert.equal(kit.extra,27);
  const stock=new Map([['wood',64*50]]);
  const expanded=layout(stock,null,kit.extra);
  assert.equal(expanded.slots.length,54);
  assert.equal(layout(stock,expanded).overflow[0].qty,64*23);
  rows[0].life=0;
  assert.equal(equipmentStats(rows).guard,28);
});

test('recovery preserves a replacement helmet and retrieves original just once',()=>{
  const p=readSurvival({outfit:[{...make('head','iron',7),equipped:true}]}),n=needsState(),items=new Map(),bag={};
  n.keep=true;
  leaveGrave(n,[1,1,1],items,bag,p);
  assert.equal(p.outfit.length,1);
  n.keep=false;
  leaveGrave(n,[1,1,1],items,bag,p);
  assert.equal(p.outfit.length,0);
  const reload=needsState(JSON.parse(JSON.stringify(n)));
  const grave=reload.graves[0];
  p.outfit.push({...make('head','copper',8),equipped:true});
  assert.ok(recoverGrave(reload,grave,items,bag,p,[]));
  assert.equal(recoverGrave(reload,grave,items,bag,p,[]),false);
  assert.equal(p.outfit.length,2);
  assert.equal(equipmentStats(p.outfit).guard,3);
});
