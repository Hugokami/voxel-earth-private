import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {B,BUILD_CATALOG,H} from './js/world.js';
import {planWorldEdit,protectsRealmLandmark} from './js/world-authoring.js';
import {slotKey,worldSlotUrl} from './js/world-library.js';
import {CRAFT_RECIPES,CraftingAndLoot,recipeGrid,gridMatches} from './js/crafting.js';
import {readSurvival} from './js/survival-rules.js';

const center={hit:[2,7,4],place:[2,8,4]};
const grid=(...blocks)=>{const values=new Map(blocks.map(([at,id])=>[at.join(','),id]));
  return {read:(...at)=>values.get(at.join(','))??B.AIR,write:([k,id])=>values.set(k,id)};
};
test('world picker opens the original slots and exact named worlds without carrying an event or another slot',()=>{
  const page=new URL('https://example.test/play/?event=arena&slot=prior');
  const id='cafe'.repeat(8);
  assert.equal(worldSlotUrl(page,{mode:'survival'}).href,'https://example.test/play/?world=survival&launch=survival');
  assert.equal(worldSlotUrl(page,{mode:'creative',id}).search,'?slot='+id+'&launch=creative');
  assert.equal(worldSlotUrl(page,{mode:'survival',id}).search,'?world=survival&slot='+id+'&launch=survival');
  assert.equal(slotKey('survival'),'voxel_earth_rural_v1');
  assert.equal(slotKey('creative'),'voxel_earth_save_v1');
  assert.notEqual(slotKey('survival',id),slotKey('creative',id));
  const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  assert.match(html,/<nav class="launch-tools"[\s\S]*?<button id="worlds-open"[^>]+aria-controls="world-library">/);
});

test('placement rejects absent ownership, occupied cells, linked interiors and the player body',()=>{
  const world=grid([center.hit,B.STONE]);
  const args={read:world.read,selected:B.COBBLE,survival:true};
  assert.match(planWorldEdit('place',center,args).error,/Equip/);
  assert.match(planWorldEdit('place',center,{...args,owned:1,player:{x:2.5,y:7.5,z:4.5}}).error,/Step back/);
  assert.match(planWorldEdit('place',center,{...args,owned:1,occupied:()=>true}).error,/occupied/);
  const touch=planWorldEdit('place',center,{...args,owned:1});
  assert.deepEqual(touch.row,['2,8,4',B.COBBLE,null,null]);
  world.write(touch.row);
  assert.match(planWorldEdit('place',center,{...args,owned:1}).error,/occupied/);
  assert.match(planWorldEdit('place',{...center,place:[11,8,4]},{...args,owned:1}).error,/side/);
});

test('native plans protect unopened chests, mechanism heads, transit, spawn and uncached or out-of-bounds cells',()=>{
  for(const id of [B.AIR,B.WATER,B.CHEST,B.HEAD,B.STICKY_HEAD,B.TRANSIT]){
    assert.ok(planWorldEdit('mine',center,{read:()=>id}).error,id);
  }
  for(const y of [0,H-1])assert.ok(planWorldEdit('mine',{hit:[2,y,4]},{read:()=>B.STONE}).error);
  assert.ok(planWorldEdit('mine',center,{read:()=>B.STONE,protectedAt:()=>true}).error);
  assert.ok(planWorldEdit('mine',center,{read:()=>B.STONE,resident:()=>false}).error);
  const realm={x:100,y:20,z:100};
  assert.ok(protectsRealmLandmark(realm,[100,21,104]));
  assert.ok(protectsRealmLandmark(realm,[102,35,28]));
  assert.equal(protectsRealmLandmark(realm,[100,20,64]),false);
});

test('Creative may place from its palette; piston direction and metadata round-trip through the established edit row',()=>{
  const world=grid([center.hit,B.STONE]);
  const output=planWorldEdit('place',center,{read:world.read,selected:B.PISTON});
  assert.deepEqual(output.row,['2,8,4',B.PISTON,2,null]);
  world.write(output.row);
  const removed=planWorldEdit('mine',{hit:center.place},{read:world.read});
  assert.deepEqual(removed.row,['2,8,4',B.AIR,null,null]);
  assert.equal(removed.block,B.PISTON);
});

test('fresh Survival can harvest then craft and place both a table and a supported sleeping bag',()=>{
  const inventory=new Map(),profile=readSurvival();
  const craft=new CraftingAndLoot((item,qty)=>inventory.set(item,(inventory.get(item)||0)+qty),()=>{},()=>{},()=>profile);
  craft.survival=true;craft.freeCraft=false;craft.itemCount=item=>inventory.get(item)||0;craft.bag.wood=0;craft.bag.stick=0;
  const logs=[[0,8,3],[1,8,3],[2,8,3],[3,8,3]];
  const world=grid([center.hit,B.STONE],[[4,7,3],B.STONE],...logs.map(at=>[at,B.OAK_LOG]));
  for(const at of logs){
    const mined=planWorldEdit('mine',{hit:at},{read:world.read});
    world.write(mined.row);craft.harvestBlock(mined.block);
    assert.ok(planWorldEdit('mine',{hit:at},{read:world.read}).error,'No second harvest from air');
  }
  assert.equal(craft.bag.wood,8);
  for(const name of ['CRAFTING TABLE','Cut Sticks','Sleeping Bag']){
    const index=CRAFT_RECIPES.findIndex(entry=>entry.name===name);
    const recipe=craft.recipe(index);
    assert.ok(recipeGrid(recipe,2)&&gridMatches(recipe,recipeGrid(recipe,2),2),name);
    assert.ok(craft.craft(index),name);
  }
  for(const [selected,target] of [[B.CRAFT_TABLE,center],[B.BEDROLL,{hit:[4,7,3],place:[4,8,3]}]]){
    const index=BUILD_CATALOG.findIndex(b=>b.id===selected);
    const p=planWorldEdit('place',target,{read:world.read,survival:true,owned:inventory.get(index),selected});
    assert.deepEqual(p.row,[target.place.join(','),selected,null,null]);world.write(p.row);
    assert.equal(world.read(...target.place),selected);
  }
  assert.match(planWorldEdit('place',{hit:[5,8,3],place:[5,8,4]},
    {read:world.read,survival:true,owned:1,selected:B.BEDROLL}).error,/solid ground/);
});
