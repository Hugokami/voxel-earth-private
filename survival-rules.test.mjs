import test from 'node:test';
import assert from 'node:assert/strict';
import {readSurvival,survivalBonuses,gearRecipe} from './js/survival-rules.js';
import {ruralTerrain,ruralBlock,survivalSpawn,starterVillage} from './js/rural-world.js';
import {B} from './js/world.js';
import {gridMatches,recipeGrid} from './js/crafting.js';

test('Survival starts above a visible rural village and generates a workshop',()=>{
  const x=Math.floor(survivalSpawn.x),z=Math.floor(survivalSpawn.z),top=ruralTerrain(x,z).h;
  assert.equal(survivalSpawn.y,top+1.05);
  assert.ok(Math.hypot(survivalSpawn.x-starterVillage.x,survivalSpawn.z-starterVillage.z)>45);
  const generated=(x,y,z)=>ruralBlock(x,y,z,ruralTerrain(x,z));
  assert.equal(generated(-9,26,7),B.CRAFT_TABLE);
  assert.equal(generated(10,34,-10),B.ROOF);
  assert.equal(generated(84,20,84)!==B.RAIL,true);
});

test('manual and automatic crafting use the same grid, with bench-only tools',()=>{
  const table={name:'CRAFTING TABLE',cost:{wood:4}};
  assert.deepEqual(recipeGrid(table,2),['wood','wood','wood','wood']);
  assert.equal(gridMatches(table,['wood','wood','wood',null],2),false);
  const sword={name:'Wooden Sword',cost:{wood:2,stick:1}};
  assert.equal(recipeGrid(sword,2),null);
  assert.equal(gridMatches(sword,[null,'wood',null,null,'wood',null,null,'stick',null],3),true);
  assert.equal(gridMatches(sword,['wood','wood','stick',null,null,null,null,null,null],3),false);
});
import {CraftingAndLoot,CRAFT_RECIPES} from './js/crafting.js';

test('legacy survival saves start with sane gear and normalize saved expeditions',()=>{
  const legacy=readSurvival();
  assert.equal(legacy.level,1);
  assert.equal(gearRecipe(legacy,'boots').locked,'Blueprint from Survey Camp');
  const migrated=readSurvival({completed:['cache','cache','unknown'],gear:{boots:8,kit:-1},crystals:[0,0,1,4],event:{id:'breach',site:12},level:3,xp:18});
  assert.deepEqual(migrated.completed,['cache']);
  assert.deepEqual(migrated.crystals,[0,1]);
  assert.equal(migrated.event,null);
  assert.equal(migrated.gear.boots,3);
  assert.equal(migrated.gear.kit,0);
  assert.ok(gearRecipe(migrated,'boots').limit);
  assert.equal(migrated.xp,18);
});
test('gear and consumables require materials and an expedition blueprint in Survival',()=>{
  const profile=readSurvival();
  const inventory=new CraftingAndLoot(()=>{},()=>{},()=>{},()=>profile);
  inventory.survival=true;
  inventory.freeCraft=true;
  const boots=CRAFT_RECIPES.findIndex(r=>r.id==='boots');
  assert.equal(inventory.craft(boots),false);
  profile.completed.push('cache');
  assert.equal(inventory.craft(boots),true);
  assert.equal(profile.gear.boots,1);
  assert.equal(inventory.bag.copper,2);
  assert.equal(survivalBonuses(profile).speed,1.07);
  assert.equal(inventory.craft(boots),false);
  const dressing=CRAFT_RECIPES.findIndex(r=>r.kind==='dressing');
  assert.equal(inventory.craft(dressing),true);
  assert.equal(profile.dressings,1);
  inventory.bag.slime=0;
  assert.equal(inventory.craft(dressing),false);
  assert.equal(profile.dressings,1);
});
test('a looted chest keeps its claimed slots across a reload',()=>{
  const a=new CraftingAndLoot(()=>{},()=>{}),b=new CraftingAndLoot(()=>{},()=>{});
  assert.ok(a.takeChestItem(2,3,4,1));
  b.loadClaims(Object.fromEntries(a.claims));
  assert.equal(b.takeChestItem(2,3,4,1),null);
  assert.ok(b.takeChestItem(2,3,4,0));
});


import {fieldEvents,nextOffer,tickOffers} from './js/survival-rules.js';
test('legacy event time migrates once and freezes while a save is closed',()=>{
  for(const id of ['meteor','caravan','breach']){
    const p=readSurvival({event:{id,site:1,expires:Date.now()+55000}});
    assert.ok(p.event.remaining>54&&p.event.remaining<=55);
    p.event.dismissed=true;
    assert.deepEqual(readSurvival(p).event,p.event);
    assert.equal(tickOffers(p,{},0,true),undefined);
    assert.equal(tickOffers(p,{},56,true),'expired');
    assert.equal(p.event,null);
    assert.equal(p.events,0);
  }
});
test('regional offers use exploration time, avoid five repeats, persist and reach every event',()=>{
  const p=readSurvival({discovered:['cache']});
  const ids=new Set();
  for(let i=0;i<500;i++){
    const pos=i%2?{x:-190,z:60}:{x:0,z:0};
    const interval=nextOffer(i,32);
    assert.ok(interval>=480&&interval<=900);
    assert.equal(tickOffers(p,pos,999,false,32),undefined);
    assert.equal(tickOffers(p,pos,interval-1,true,32),undefined);
    assert.equal(readSurvival(p).offerIn,1);
    const last=p.recent;
    assert.equal(tickOffers(p,pos,1,true,32),'offered');
    assert.ok(!last.includes(p.event.id));
    const type=fieldEvents.find(t=>t.id===p.event.id);
    if(type.site!=null)assert.equal(p.event.site,type.site);
    ids.add(p.event.id);
    assert.equal(tickOffers(p,pos,299,true,32),undefined);
    assert.equal(p.event.remaining,1);
    assert.equal(tickOffers(p,pos,1,true,32),'expired');
  }
  assert.equal(ids.size,fieldEvents.length);
});
