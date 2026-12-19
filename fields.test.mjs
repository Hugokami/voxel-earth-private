import test from 'node:test';
import assert from 'node:assert/strict';
import {B} from './js/world.js';
import {conditions,grow,harvest,soil} from './js/fields.js';
import {readSurvival} from './js/survival-rules.js';
import {advanceClimate} from './js/climate.js';

test('soil requires clear space and irrigation increases speed without changing the terrain',()=>{
  const read=(x,y,z)=>y!==20?B.AIR:x===2?B.WATER:B.DIRT;
  const p=readSurvival({fields:{'0,20,0':{crop:'grain'},'4,20,0':{crop:'berry',hive:true}}});
  const f=p.fields['0,20,0'];
  assert.ok(soil(read,0,20,0));
  assert.equal(soil(()=>B.DIRT,0,20,0),false);
  const c=conditions(p,f,0,false,read);
  assert.ok(c.water&&c.bees);
  grow(f,48,c);
  assert.equal(f.progress,1);
  const bag={grain:997};
  assert.equal(harvest(f,bag,c),false);
  assert.equal(f.progress,1);
  bag.grain=0;
  assert.ok(harvest(f,bag,c));
  assert.equal(bag.grain,3);
  assert.equal(harvest(f,bag,c),false);
});

test('frost pauses exposed beds and automatic bins cap catch-up after reload',()=>{
  const p=readSurvival({seasonDays:1,fields:{'0,20,0':{crop:'grain',feeder:true,hive:true,last:1500}}});
  const f=p.fields['0,20,0'];
  const climate=()=>conditions(p,f,1600,true,()=>B.AIR);
  grow(f,1600,climate());assert.equal(f.progress,0);
  f.canopy=true;
  assert.equal(climate().frost,false);
  grow(f,1e6,climate());
  assert.equal(f.cycles,6);
  assert.equal(f.stored,18);
  const again=readSurvival(JSON.parse(JSON.stringify(p))).fields['0,20,0'];
  grow(again,2e6,climate());
  assert.equal(again.stored,24);
  assert.equal(again.honey,8);
  assert.equal(again.progress,1);
  const bag={};
  assert.ok(harvest(again,bag,climate()));
  assert.equal(bag.grain,27);
  assert.equal(bag.honey,8);
});

test('natural fronts shift in spring and winter, manual weather stays fixed',()=>{
  const sky=(season,seconds,mode='Natural')=>advanceClimate({mode,seconds,cover:0},12,0,0,0,'PLAINS',season).kind;
  const time=Array.from({length:120},(_,i)=>165*i).find(t=>sky(null,t)==='Overcast');
  assert.ok(time);
  assert.equal(sky('Spring',time),'Rain');
  assert.equal(sky('Winter',time),'Snow');
  assert.equal(sky('Winter',time,'Rain'),'Rain');
});
