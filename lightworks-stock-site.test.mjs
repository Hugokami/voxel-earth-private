import test from 'node:test';
import assert from 'node:assert/strict';
import {B} from './js/world.js';
import {getMetropolisCreativeTerrain,getMetropolisCreativeBlock} from './js/metropolis-creative-apron.js';
import {lightworksColumn,lightworksBlock,LIGHTWORKS_SITE} from './js/metropolis-lightworks.js';

const memo=new Map(),info=(x,z)=>{
  const key=x+','+z;
  if(!memo.has(key))memo.set(key,getMetropolisCreativeTerrain(x,z));
  return memo.get(key);
};
const stock=(x,y,z)=>getMetropolisCreativeBlock(x,y,z,info(x,z),info);
const get=(x,y,z)=>lightworksBlock(x,y,z,lightworksColumn(x,z))??stock(x,y,z);
const natural=new Set([B.AIR,B.WATER,B.GRASS,B.DIRT,B.STONE,B.SAND,B.SANDSTONE,B.SNOW,
  B.OAK_LOG,B.OAK_LEAVES,B.BIRCH_LOG,B.SPRUCE_LEAVES,B.CORAL]);
const isFree=b=>b===B.AIR;
const hasBody=(x,y,z)=>{
  for(const dx of [-.28,.28])for(const dz of [-.28,.28])for(const dy of [.05,1.71])
    if(!isFree(get(Math.floor(x+dx),Math.floor(y+dy),Math.floor(z+dz))))return false;
  return true;
};
function floor(x,z){
  for(let y=22;y>=14;y--){
    const b=get(x,y-1,z);
    if(b!==B.AIR&&b!==B.WATER&&hasBody(x+.5,y,z+.5))return y;
  }
  return null;
}

test('the original mainland harbor path connects to Lightworks in both directions without an unsupported step',()=>{
  const curb=[];
  for(let x=85;x<=100;x++){
    for(const z of [19,20]){
      const y=floor(x,z),prior=x===85?y:floor(x-1,z);
      assert.ok(y!==null&&Math.abs(y-prior)<=1,[x,y,z,prior].join());
      const high=Math.max(y,prior);
      if(x>85)for(const fraction of [.25,.5,.75])assert.ok(hasBody(x-.5+fraction,high,z+.5));
    }
    curb.push(floor(x,19));
  }
  assert.deepEqual(curb.slice(0,6),[21,21,20,19,18,18]);
  for(let z=19;z<=27;z++)assert.equal(floor(100,z),18,[100,z].join());
  for(let x=100;x<=110;x++)assert.equal(floor(x,27),18,[x,27].join());
  for(let z=27;z<=35;z++){
    assert.ok(hasBody(110.5,18,z+.5),[110,18,z].join());
    assert.notEqual(get(110,17,z),B.AIR);
  }
  assert.ok(get(96,17,19)===B.OAK_PLANK,'native pier untouched at the join');
  assert.equal(LIGHTWORKS_SITE.entry.x,110.5);
});

test('harbor overlay replaces no native building, rail, road or pier blocks',()=>{
  let authored=0;
  const chunks=new Set();
  for(let z=14;z<=60;z++)for(let x=84;x<=139;x++){
    const col=lightworksColumn(x,z);
    if(!col)continue;
    for(let y=0;y<=45;y++){
      const before=stock(x,y,z),after=lightworksBlock(x,y,z,col);
      if(after===null||after===before)continue;
      assert.ok(natural.has(before),[x,y,z,before,after].join());
      authored++;chunks.add((x>>4)+','+(z>>4));
    }
  }
  assert.ok(authored>=3900&&authored<=4700,authored+' actual native changes');
  assert.ok(chunks.size<=10,chunks.size+' chunk columns');
});
