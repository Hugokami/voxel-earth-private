import test from 'node:test';
import assert from 'node:assert/strict';
import {B} from './js/world.js';
import {destination,realms,restoreJourney,unlocked,regionTerrain,regionBlock} from './js/realms.js';
import {attune,safeLanding} from './js/gateway.js';
import {advanceTrial,claimTrial,startTrial,targetSeal} from './js/trials.js';
import {CRAFT_RECIPES,recipeGrid,RESOURCE_DEFS} from './js/crafting.js';

test('gate recovery requires a valid return, keeps known progress and checks adjacent landings',()=>{
  const p=restoreJourney({realm:'void',anchor:[1,NaN,3,4,5],attuned:['ember','ember','bad']});
  assert.equal(p.realm,null);
  assert.deepEqual(p.attuned,['ember']);
  assert.equal(unlocked(p,realms.at(-1)),false);
  assert.equal(safeLanding([2,3,4],()=>false),null);
  assert.deepEqual(safeLanding([2,3,4],([x,y,z])=>x===1&&y===4&&z===4),[1,4,4]);
});

for(const spec of realms){
  test(spec.name+' has headroom, reachable terrain and a clear landing',()=>{
    for(let seed=0;seed<16;seed++){
      const r=destination(spec.id,seed);
      let gap=0;
      for(let b=0;b>=-70;b--){
        const a=Math.round(7*r.side*Math.sin(b*Math.PI/36));
        const t=regionTerrain(r,r.x+a,r.z+b);
        if(!t.h){
          assert.ok(t.island&&++gap<=3);continue;
        }
        gap=0;
        assert.ok(regionBlock(t.h,t)>0);
        for(const y of [t.h+1,t.h+2])assert.ok([B.AIR,B.WATER,B.LADDER].includes(regionBlock(y,t)),b+' at '+y);
      }
      assert.equal(gap,0);
    }
  });

  test(spec.name+' guardian resets on retreat, pauses, allows a retry and pays once',()=>{
    const r=destination(spec.id,42);
    const p={...restoreJourney({}),realm:r.id,completed:[r.site],attuned:r.site?[]:realms.slice(0,4).map(s=>s.id)};
    assert.ok(unlocked(p,r));
    let xp=0,qty=0;
    const bag={addResource:(id,n)=>{assert.equal(id,r.material);qty+=n;}};
    for(let n=0;n<2;n++)attune(p,r,bag,n=>xp+=n);
    assert.equal(xp,75);assert.equal(qty,3);
    const rec=CRAFT_RECIPES.find(v=>v.cost?.[r.material]);
    assert.ok(RESOURCE_DEFS[rec.out[0]]);
    assert.equal(recipeGrid(rec,2)[0],r.material);
    const t=startTrial(r);
    const center={x:t.x,y:t.y,z:t.z};
    assert.equal(advanceTrial(t,center,11,r.id),'miss');
    while(t.index<t.pattern.length){
      const pos=targetSeal(t);
      assert.equal(advanceTrial(t,pos,0,r.id),'pause');
      assert.equal(advanceTrial(t,pos,1,null),'retreat');
      assert.equal(advanceTrial(t,{...pos,z:r.z},1,r.id),'retreat');
      const terrain=regionTerrain(r,Math.floor(pos.x),Math.floor(pos.z));
      assert.equal(terrain.h,r.y);
      for(const y of [r.y+1,r.y+2])assert.equal(regionBlock(y,terrain),B.AIR);
      const result=advanceTrial(t,pos,.1,r.id);
      assert.equal(result,t.index===t.pattern.length?'win':'next');
    }
    assert.equal(claimTrial(p,r.id),true);
    const restored=restoreJourney({...p,anchor:[10,21,12,0,0]});
    assert.equal(restored.realm,r.id);
    assert.equal(claimTrial(restored,r.id),false);
    assert.equal(restored.finale,r.id==='void');
  });
}
