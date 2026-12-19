import test from 'node:test';
import assert from 'node:assert/strict';
import {forecast,advanceClimate,restoreClimate} from './js/climate.js';
import {terrainFor,landOptions} from './js/world-presets.js';
import {B} from './js/world.js';

test('saved natural fronts preserve clock, regional precipitation and dry starting period',()=>{
  const saved=restoreClimate({raining:true},true);
  assert.equal(saved.mode,'Natural');
  const types=new Set();
  for(let i=0;i<200;i++){
    const w=advanceClimate(saved,17,165,-49,72,'PLAINS');
    types.add(w.kind);
    const loaded=restoreClimate({climate:structuredClone(saved)},true);
    assert.deepEqual(loaded,saved);
    if(w.wet){
      assert.equal(forecast(17,loaded.seconds,-49,72,'SNOWY TAIGA'),'Snow');
      assert.equal(forecast(17,loaded.seconds,-49,72,'DESERT'),'Sandstorm');
    }
  }
  assert.deepEqual(types,new Set(['Rain','Clear','Overcast','Thunder','Fog']));
  assert.equal(forecast(17,164,0,0,'PLAINS'),'Clear');
  assert.equal(restoreClimate({raining:true},false).mode,'Rain');
});
test('custom spawn stays clear above ground in cities and wilderness across seeds',()=>{
  const defaults=Object.fromEntries(Object.entries(landOptions).map(([k,v])=>[k,v[3]]));
  const options={...defaults,version:2,weather:'Natural',spawnX:-15,spawnZ:16,forests:100,structures:100};
  for(const cities of [0,100])for(let seed=0;seed<100;seed++){
    const land=terrainFor('Custom',seed,{...options,cities});
    const [x,y,z]=land.spawn.map(Math.floor);
    const c=land.terrain(x,z);
    assert.deepEqual([x,z],[-15,16]);
    assert.equal(c.inCity,!!cities);
    assert.notEqual(land.block(x,y-1,z,c),B.AIR);
    for(let i=0;i<3;i++)assert.equal(land.block(x,y+i,z,c),B.AIR);
  }
  assert.throws(()=>terrainFor('Custom',2,{...options,density:-1}));
  assert.throws(()=>terrainFor('Custom',2,{...options,day:0}));
});

import {landing,liftAt} from './js/city-interiors.js';
test('all generated floors have an open aisle to a return lift and reject blocked exits',()=>{
  for(let seed=0;seed<40;seed++){
    const land=terrainFor('Metropolis',seed,{interiors:1});
    const read=(x,y,z)=>land.block(x,y,z,land.terrain(x,z));
    const x=seed%2?16:-10,z=20;
    const lift=liftAt(land.terrain,read,x+.5,21,z+.5);
    assert.ok(lift);
    for(let i=0;i<=lift.top;i++){
      const point=landing(lift,i,read);
      assert.ok(point);
      assert.equal(liftAt(land.terrain,read,...point).floor,i);
      for(let k=i===0?10:11;k<=20;k++){
        for(const y of [21+i*4,22+i*4])assert.equal(read(x,y,k),B.AIR);
      }
      assert.equal(landing(lift,i,(a,b,c)=>c===19?B.STONE:read(a,b,c)),null);
    }
    assert.equal(landing(lift,lift.top+1,read),null);
  }
});
