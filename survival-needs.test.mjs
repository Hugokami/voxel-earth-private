import test from 'node:test';
import assert from 'node:assert/strict';
import {needsState,tickNeeds,leaveGrave,recoverGrave} from './js/survival-needs.js';
import {normalizeGraphics,preset} from './js/graphics.js';
import {configureRural,ruralBlock,ruralTerrain} from './js/rural-world.js';
import {B} from './js/world.js';
test('100 seeded starts have a clear sight line, dry footing and starter resources',()=>{
  const block=(x,y,z)=>ruralBlock(x,y,z,ruralTerrain(x,z));
  try{
    for(let i=0;i<100;i++){
      const seed=i*41943041;
      const {z,y}=configureRural(seed);
      const ridge=Math.floor(z);
      assert.ok(z>=80&&z<=140);
      assert.equal(y,ruralTerrain(0,ridge).h+1.05);
      assert.equal(block(0,33,ridge),B.GRASS);
      assert.equal(block(0,34,ridge),B.AIR);
      assert.equal(block(0,35,ridge),B.AIR);
      assert.equal(block(4,33,ridge-4),B.STONE);
      assert.equal(block(-4,33,ridge-4),B.WATER);
      assert.equal(block(4,34,ridge-3),B.HAY_BALE);
      let wood=false;
      for(let x=7;x<18&&!wood;x++)for(let z=ridge-9;z<ridge+10;z++){
        if(block(x,ruralTerrain(x,z).h+1,z)===B.OAK_LOG){wood=true;break;}
      }
      assert.ok(wood);
      for(let step=0;step<ridge-15;step++){
        const t=step/(ridge-15);
        assert.equal(block(Math.floor(.5+12*t),Math.floor(35.6-1.1*t),ridge-step),B.AIR);
      }
      assert.equal(block(12,34,15),B.ROOF);
    }
  }finally{configureRural(null);}
});
test('new worlds use graves, legacy saves keep inventory and explicit settings persist',()=>{
  assert.equal(needsState().keep,false);
  const old=needsState(null,true),items=new Map([[1,2]]);
  leaveGrave(old,[1,2,3],items,{},{});
  assert.equal(items.get(1),2);
  assert.equal(needsState({keep:false},true).keep,false);
});
test('grave transfers once and leaves overflow for later collection',()=>{
  const n=needsState(),items=new Map([[1,4]]),bag={wood:12},p={xp:100,apples:3,dressings:4};
  leaveGrave(n,[1,2,3],items,bag,p);
  assert.deepEqual([items.size,bag.wood,p.xp,p.apples,p.dressings],[0,0,90,0,0]);
  const saved=needsState(JSON.parse(JSON.stringify(n))),g=saved.graves[0];
  p.apples=98;
  const take=()=>recoverGrave(saved,g,items,bag,p,[null,{}]);
  take();take();
  assert.deepEqual([items.get(1),bag.wood,p.apples,g.apples],[4,12,99,2]);
  p.apples=90;take();
  assert.equal(take(),false);
  assert.equal(p.apples,92);
  assert.equal(saved.graves.length,0);
});
test('sprint needs recovery and oxygen loss precedes drowning',()=>{
  const n=needsState();
  tickNeeds(n,10,true,true);
  assert.ok(n.exhausted);
  tickNeeds(n,4,false,true);
  assert.ok(!n.exhausted);
  for(let i=0;i<10;i++)assert.equal(tickNeeds(n,.3,false,true),undefined);
  assert.equal(tickNeeds(n,1.5,false,true),'DROWNING');
  tickNeeds(n,4,false,false);
  assert.equal(n.air,100);
});
test('graphics preserves defaults and rejects invalid overrides',()=>{
  assert.deepEqual(normalizeGraphics('High',false),preset(2,false));
  assert.deepEqual(normalizeGraphics({level:99,limit:200},true),preset(1,true));
  assert.equal(normalizeGraphics({level:4,waves:'Still'},false).waves,'Still');
});
