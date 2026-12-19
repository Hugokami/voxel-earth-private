import test from 'node:test';
import assert from 'node:assert/strict';
import {lotPlan,reshapeCompounds} from './js/footprints.js';
import {BR_MAPS} from './js/custom-maps.js';
import {B} from './js/world.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

test('seven distinct plans retain street access and omit rectangular corners',()=>{
 const plans=new Set();
 for(let i=0;i<=6;i++){
   const plan=lotPlan(i);
   assert.equal(plan[19],0);
   assert.ok(plan[18*8+1]&2);
   plans.add(plan.join(''));
 }
 assert.equal(plans.size,7);
 for(let z=3;z<=14;z++)for(let x=2;x<=4;x++)assert.ok(lotPlan(6)[x+18*z]);
});
for(const map of BR_MAPS)test(map.name+' rebuilt footprints retain loot and doors',()=>{
 const bytes=gunzipSync(readFileSync(map.packUrl));
 const chunks=new Map();
 let off=24;
 for(let z=0;z<bytes.readUInt32LE(16);z++)for(let x=0;x<bytes.readUInt32LE(12);x++){
   const size=bytes.readUInt16LE(off)*256;off+=2;
   chunks.set([x+bytes.readInt32LE(4),z+bytes.readInt32LE(8)].join(','),{data:bytes.subarray(off,off+size)});
   off+=size;
 }
 const get=(x,y,z)=>chunks.get([x>>4,z>>4].join(',')).data[(x&15)+(z&15)*16+256*y];
 const loot=()=>map.interiorLootSpots.map(([x,z,y])=>[get(x,Math.floor(y),z),get(x,Math.floor(y)-1,z)]);
 const before=loot();
 assert.equal(reshapeCompounds(chunks,map,B),5);
 assert.deepEqual(loot(),before);
 for(const [cx,cz] of map.lootZones.slice(0,5)){
   const marker=map.interiorLootSpots.find(([x,z,,,id])=>id==='m416'&&x===cx+1&&z===cz+1||id==='scar_l'&&x===cx+4&&z===cz);
   const hall=marker[4]==='m416',x=hall?12:9,z=hall?9:8,y=Math.floor(marker[2]);
   assert.equal(get(cx+x,y,cz+z),0);
   assert.equal(get(cx,y,cz+z),0);
   assert.equal(get(cx+x,y,cz),0);
   assert.ok(get(cx+x,y,cz+z-(hall?5:4)));
 }
});
