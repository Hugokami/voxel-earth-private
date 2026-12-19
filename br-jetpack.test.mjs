
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BR_MAPS} from './js/custom-maps.js';
import {B} from './js/world.js';
import {findBrJetpackStash,stepBrJetpack} from './js/br-jetpack.js';
const input={dt:1/60,requested:true,grounded:false,canLift:true};
const pack=()=>({equipped:true,fuel:100,maxFuel:100,active:false,regenDelay:0});

test('BR thrust expires after a single full burst, even if jet remains held',()=>{
 const p=pack();
 let ticks=0;
 for(let i=0;i<600;i++)ticks+=Number(stepBrJetpack(p,input));
 assert.ok(ticks>=249&&ticks<=251,ticks);
 assert.equal(p.fuel,0); assert.equal(p.active,false); assert.equal(p.exhausted,true);
});
test('airborne release cannot refill; landing and releasing rearms after delay',()=>{
 const p={...pack(),fuel:0,regenDelay:.85,exhausted:true};
 for(let i=0;i<600;i++)stepBrJetpack(p,{...input,requested:false});
 assert.equal(p.fuel,0);
 for(let i=0;i<120;i++)stepBrJetpack(p,{...input,grounded:true});
 assert.equal(p.fuel,0);
 assert.equal(stepBrJetpack(p,{...input,dt:1,requested:false,grounded:true}),false);
 assert.ok(p.fuel>0&&p.fuel<25); assert.equal(p.exhausted,true);
 stepBrJetpack(p,{...input,dt:1,requested:false,grounded:true});
 assert.equal(p.exhausted,false);
 assert.equal(stepBrJetpack(p,input),true);
});
test('authored stash chooses a dry walkable spot and never chooses a roof or single pedestal',()=>{
 const map={id:'cheminecraft',waterY:18,borderY:20};
 assert.equal(findBrJetpackStash(map,()=>18,()=>true),null);
 assert.equal(findBrJetpackStash(map,()=>30,()=>true),null);
 assert.equal(findBrJetpackStash(map,()=>20,(x,y,z)=>y===19&&x===138&&z===15),null);
 const site=findBrJetpackStash(map,()=>20,(_x,y)=>y===19);
 assert.deepEqual(site,{name:'East Campus',x:138.5,y:20,z:15.5});
 assert.equal(findBrJetpackStash({id:'creative'},()=>20,()=>true),null);
});
test('named sites fit the actual source packs with a continuous 5-cell dry approach',()=>{
 for(const map of BR_MAPS){
  const b=gunzipSync(readFileSync(new URL(map.packUrl,import.meta.url)));
  const x0=b.readInt32LE(4),z0=b.readInt32LE(8),w=b.readUInt32LE(12),d=b.readUInt32LE(16),chunks=new Map();
  let i=24;
  for(let z=0;z<d;z++)for(let x=0;x<w;x++){
   const h=b.readUInt16LE(i);i+=2;
   chunks.set((x+x0)+','+(z+z0),b.subarray(i,i+h*256));i+=h*256;
  }
  const column=(x,z)=>chunks.get((x>>4)+','+(z>>4));
  const block=(x,y,z)=>column(x,z)?.[(x&15)+16*(z&15)+256*y]??B.AIR;
  const height=(x,z)=>{
   x=Math.floor(x);z=Math.floor(z);
   for(let y=(column(x,z)?.length??0)/256-1;y>=0;y--){
    if(![B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES].includes(block(x,y,z)))return y+1;
   }
   return 0;
  };
  const site=findBrJetpackStash(map,height,(x,y,z)=>![B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES].includes(block(x,y,z)));
  assert.ok(site?.name, map.id);
  assert.ok(site.y>map.waterY, map.id);
 }
});

