import test from 'node:test';
import assert from 'node:assert/strict';
import {B} from './js/world.js';
import {configureRural,ruralBlock,ruralTerrain,localSite,localSpoils} from './js/rural-world.js';
import {CraftingAndLoot} from './js/crafting.js';
const centers=[[98,80],[-90,93],[88,-98]];
test('all nine layouts have a reversible path to a unique claimable chest',()=>{
  const tested=new Set();
  try{
    for(let seed=1;seed<=100;seed++){
      configureRural(seed,3);
      for(const [cx,cz] of centers){
        const site=localSite(cx,cz);
        const key=site.kind+site.variant;
        if(tested.has(key))continue;
        tested.add(key);
        const chest=[site.x,site.y+(site.kind==='mine'?-7:1),site.z-8];
        const cache=new Map();
        function read(x,y,z){
          const id=x+','+z;
          if(!cache.has(id))cache.set(id,ruralTerrain(cx+x,cz+z));
          const value=ruralBlock(cx+x,y,cz+z,cache.get(id));
          assert.ok(Number.isInteger(value));return value;
        }
        assert.equal(read(0,chest[1],-8),B.CHEST);
        const q=[[0,site.y+1,site.kind==='wreck'?18:11]],seen=new Set();
        let reached=false;
        function open(x,y,z){
          return ![B.AIR,B.WATER,B.CHEST].includes(read(x,y-1,z))&&read(x,y,z)===B.AIR&&read(x,y+1,z)===B.AIR;
        }
        assert.ok(open(...q[0]),key);
        for(let i=0;i<q.length;i++){
          const [x,y,z]=q[i];
          if(x===0&&z===-7&&y===chest[1]){reached=true;break;}
          for(const [a,b] of [[x-1,z],[x+1,z],[x,z+1],[x,z-1]]){
            if(Math.abs(a)>8||b>18||b< -10)continue;
            for(const level of [y,y-1,y+1]){
              const id=[a,level,b].join(',');
              if(seen.has(id)||!open(a,level,b))continue;
              if(y!==level&&(read(a,Math.max(level,y)+1,b)!==B.AIR||read(x,Math.max(level,y)+1,z)!==B.AIR))continue;
              seen.add(id);q.push([a,level,b]);
            }
          }
        }
        assert.ok(reached,key);
        const inv=new CraftingAndLoot(()=>{},()=>{});
        inv.survival=true;inv.siteLoot=localSpoils;
        assert.equal(inv.takeChestItem(...chest,0).res,({ruin:'lapis',mine:'diamond',wreck:'emerald'})[site.kind]);
        const restored=new CraftingAndLoot(()=>{},()=>{});
        restored.survival=true;restored.siteLoot=localSpoils;
        restored.loadClaims(Object.fromEntries(inv.claims));
        assert.equal(restored.takeChestItem(...chest,0),null);
      }
    }
    assert.equal(tested.size,9);
  }finally{configureRural(null);}
});
test('prior generators never gain new sites, negative districts have stable layouts',()=>{
  for(const version of [1,2]){
    configureRural(321,version);
    assert.equal(localSite(98,80),null);
  }
  configureRural(321,3);
  const original=localSite(-174,-192);
  assert.equal(original.kind,'ruin');
  configureRural(null);configureRural(321,3);
  assert.deepEqual(localSite(-174,-192),original);
  configureRural(null);
});
