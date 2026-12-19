import test from 'node:test';
import assert from 'node:assert/strict';
import {B} from './js/world.js';
import {configureRural,townAt,ruralBlock,ruralTerrain} from './js/rural-world.js';
import {roster,walkRoute,projectCells,orchardYield,villageRecords} from './js/settlements.js';

const read=(x,y,z)=>ruralBlock(x,y,z,ruralTerrain(x,z));
test('all settlement styles have connected residential routes, water, access and protected project footprints',()=>{
  const visited=new Set(),roles=new Set();
  try{
    for(let seed=1;seed<=100;seed++){
      configureRural(seed,2);
      for(const town of [townAt(0,0),townAt(272,0)]){
        visited.add(town.name);
        const cell=(x,y,z)=>read(town.x+x,town.h+y,town.z+z);
        const open=(x,z)=>![B.WATER,B.AIR].includes(cell(x,0,z))&&cell(x,1,z)===B.AIR&&cell(x,2,z)===B.AIR;
        assert.equal(cell(0,0,0),B.WATER);
        const seen=new Set();
        for(let i=0;i<3;i++)for(const [key] of projectCells(town,i)){
          assert.ok(!seen.has(key),key);seen.add(key);
          const [x,y,z]=key.split(',').map(Number);
          if(y>town.h)assert.equal(read(x,y,z),B.AIR,key);
        }
        for(const [x,z,,d] of town.lots)assert.ok(open(x,z+d),town.name);
        for(const r of roster(town,seed)){
          roles.add(r.job);
          for(const [a,b] of [['home','work'],['work','square'],['square','home']]){
            assert.ok(open(...r[a]),r.job+' '+a+' '+town.name);
            assert.ok(walkRoute(r[a],r[b],open).length,r.job+' '+a+' '+b+' '+town.name);
          }
        }
      }
    }
    assert.equal(roles.size,14);assert.equal(visited.size,10);
  }finally{configureRural(null);}
});
test('old seeded villages keep previous layouts after changing worlds',()=>{
  configureRural(77);
  const before=read(0,38,-13);
  configureRural(77,2);
  assert.equal(read(0,38,-13),B.COPPER);
  configureRural(77);assert.equal(read(0,38,-13),before);assert.equal(before,B.AIR);
  configureRural(null);
});
test('crop cooldown, frost and greenhouse yield persist with a reputation cap',()=>{
  const rec=villageRecords({'0,0':{level:2,rep:120,harvestAt:60}})['0,0'];
  assert.equal(rec.rep,100);
  assert.equal(orchardYield(rec,59,1,true),0);
  assert.equal(orchardYield(rec,60,1,true),1);
  assert.equal(orchardYield(rec,1200,1,true),2);
  assert.equal(orchardYield(rec,1600,1,true),0);
  rec.level=3;assert.equal(orchardYield(rec,1600,1,true),2);
});
