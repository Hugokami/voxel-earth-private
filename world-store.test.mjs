import test from 'node:test';
import assert from 'node:assert/strict';
import {sectionKey,validateWorld,validateBackup} from './js/world-store.js';
test('restore rejects wrong world, duplicate cells, corrupt inventory and invalid coordinates',()=>{
  const good={schema:1,mode:'creative',home:[0,30,0],edits:[['0,1,2',1]]};
  assert.equal(validateBackup(good,'creative'),good);
  assert.throws(()=>validateBackup(good,'survival'));
  for(const patch of [{edits:[...good.edits,...good.edits]},{edits:[['0,322,0',1]]},
    {edits:[['1,1,1',1000]]},{resources:{ore:-3}},{schema:'1'},{home:null}]){
    assert.throws(()=>validateBackup({...good,...patch},'creative'));
  }
});
import {restoredHealth} from './js/survival-rules.js';
import {files} from './bench/runtime.mjs';
import {templates,terrainFor} from './js/world-presets.js';
import {slotKey,exportWorld,readBackup} from './js/world-library.js';
import {B} from './js/world.js';
test('named slots separate modes, signed exports detect edited payloads',async()=>{
  const id='a'.repeat(32);
  assert.notEqual(slotKey('survival',id),slotKey('creative',id));
  const data={schema:1,mode:'creative',edits:[['-1,2,3',4]],home:[1,30,2],navigation:{pin:{x:0,z:-8}}};
  const file=await exportWorld(data);
  const load=()=>readBackup(new Blob([JSON.stringify(file)]));
  assert.deepEqual(await load(),data);
  file.world.edits[0][1]=7;
  await assert.rejects(load(),/Checksum/);
  assert.deepEqual(await readBackup(new Blob([JSON.stringify(data)])),data);
});
test('new terrain presets have dry starts, consistent edge blocks and bounded settings',()=>{
  for(const name of templates.slice(1)){
    const land=terrainFor(name,3424),peer=terrainFor(name,3424);
    const at=(world,x,y,z)=>world.block(x,y,z,world.terrain(x,z));
    assert.ok(![B.WATER,B.AIR].includes(at(land,0,Math.floor(land.spawn[1])-1,0)));
    assert.equal(at(land,0,Math.floor(land.spawn[1]),0),B.AIR);
    for(const x of [-17,-16,-1,0,15,16])for(let y=0;y<70;y++){
      assert.equal(at(land,x,y,16),at(peer,x,y,16));
    }
  }
  assert.throws(()=>terrainFor('Custom',44,{scale:-1}));
});

test('save sections include height and round down across negative coordinates',()=>{
  assert.equal(sectionKey('-1,15,16',16),'-1,0,1');
  assert.equal(sectionKey('-17,320,-16',16),'-2,20,-1');
});
test('legacy saves accept valid air and solid edits but reject invalid or future payloads',()=>{
  const legacy={edits:[['0,21,-1',0],['-32,5,0',7]]};
  assert.equal(validateWorld(legacy),legacy);
  for(const invalid of [null,{},[],{...legacy,schema:2},{edits:[['x',1]]},{edits:[['0,2,3',-1]]}]){
    assert.throws(()=>validateWorld(invalid));
  }
});
test('health survives reload with fractional healing and safe legacy defaults',()=>{
  assert.equal(restoredHealth(37.4,100),37.4);
  for(const value of [undefined,null,0,-5,Infinity,103,'10'])assert.equal(restoredHealth(value,100),100);
});
test('runtime manifest includes game assets and excludes tooling and secrets',()=>{
  for(const path of ['/index.html','/js/chunk-worker.js','/js/world-store.js','/assets/models/car_concept.glb','/assets/creatures/vent-crawler.glb','/assets/future_city.bin.gz']){
    assert.ok(files.get(path)?.size>0,path);
  }
  for(const path of files.keys())assert.doesNotMatch(path,/^\/(bench|graphify-out|\.)|\.test\./);
});
