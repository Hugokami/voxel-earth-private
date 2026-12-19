import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BR_MAPS,RACING_WORLD} from './js/custom-maps.js';
import {B} from './js/world.js';
import {CREATIVE_APRON_WIDTH,creativeExpandedConfig,createCreativeApron,creativeApronContains,creativeApronCarStepArea,
  creativeApronColumn,creativeApronVoxel,generateCreativeApronChunk} from './js/creative-expanded-terrain.js';

const read=path=>readFileSync(new URL(path,import.meta.url));
function pack(map){
  const bytes=gunzipSync(read(map.packUrl));
  const cx=bytes.readInt32LE(4),cz=bytes.readInt32LE(8),w=bytes.readUInt32LE(12),d=bytes.readUInt32LE(16),out=new Map();
  let i=24;
  for(let z=0;z<d;z++)for(let x=0;x<w;x++){
    const height=bytes.readUInt16LE(i);i+=2;
    const data=bytes.subarray(i,i+height*256);i+=height*256;
    out.set((cx+x)+','+(cz+z),{height,data});
  }
  assert.equal(i,bytes.length);
  return out;
}
const outside=(a,side,t,n)=>side===0?[-a.baseHalfX-n,t]:side===1?[a.baseHalfX+n-1,t]:
  side===2?[t,-a.baseHalfZ-n]:[t,a.baseHalfZ+n-1];

test('stock pack descriptors stay untouched outside the opted-in Creative copy',()=>{
  for(const raw of [...BR_MAPS,RACING_WORLD]){
    const before=JSON.stringify(raw),cfg=creativeExpandedConfig(raw);
    assert.notEqual(raw,cfg);
    assert.equal(JSON.stringify(raw),before);
    assert.equal(raw.creativeApron,undefined);
    assert.equal(cfg.halfX,raw.halfX+64);assert.equal(cfg.halfZ,raw.halfZ+64);
    assert.equal(cfg.packUrl,raw.packUrl);
    assert.equal(creativeExpandedConfig(cfg),cfg);
    assert.equal(createCreativeApron(raw,new Map()),null);
  }
  const other={id:'unrelated',packUrl:'file.gz',halfX:320,halfZ:320};
  assert.equal(creativeExpandedConfig(other),other);
});

for(const map of [...BR_MAPS,RACING_WORLD])test(map.id+' dimension, dry connections, seam render and original bytes',()=>{
  const source=pack(map),memo=[...source.entries()].map(([key,i])=>[key,i.height,i.data[0],i.data.at(-1)]);
  const a=createCreativeApron(creativeExpandedConfig(map),source);
  assert.ok(a.edges.reduce((bytes,e)=>bytes+e.top.byteLength+e.blend.byteLength,0)<=7200);
  assert.equal(creativeApronContains(a,0,0),false);
  for(let side=0;side<4;side++){
    for(const d of [1,32,64]){
      const [x,z]=outside(a,side,0,d);assert.ok(creativeApronContains(a,x,z));
    }
    const [x,z]=outside(a,side,0,65);assert.equal(creativeApronColumn(a,x,z),null);
    assert.equal(creativeApronCarStepArea(a,x,z),false);
    const edge=a.edges[side];
    if(map.id==='oldvale'&&side===3){
      assert.equal(edge.port,-1,'do not paint a road into Oldvale’s uncut coastal cliffs');
      assert.equal(creativeApronCarStepArea(a,265,a.baseHalfZ-2),false);
      continue;
    }
    assert.ok(edge.port>=0);
    const t=edge.port-(side<2?a.baseHalfZ:a.baseHalfX),height=edge.top[edge.port];
    const near=outside(a,side,t+.5,-2),deep=outside(a,side,t+.5,-8);
    assert.ok(creativeApronCarStepArea(a,...near),'short packed approach before crossing');
    assert.equal(creativeApronCarStepArea(a,...deep),false,'legacy interior stays outside the step gate');
    for(let d=1;d<=CREATIVE_APRON_WIDTH;d++){
      const [x,z]=outside(a,side,t,d),column=creativeApronColumn(a,x,z);
      assert.equal(column.height,height,'center line continues at the real packed seam grade');
      assert.ok(column.height>a.waterY+1);
      assert.ok([B.COBBLE,B.ASPHALT,B.ROAD_YELLOW].includes(column.top));
      assert.equal(creativeApronVoxel(column,height),B.AIR);
    }
  }
  const chunk=generateCreativeApronChunk(a,-a.halfX/16,-a.halfZ/16);
  assert.ok(chunk.height>0&&chunk.data.length===chunk.height*256);
  assert.deepEqual(chunk,generateCreativeApronChunk(structuredClone(a),-a.halfX/16,-a.halfZ/16));
  for(let z=0;z<16;z++)for(let x=0;x<16;x++){
    const column=creativeApronColumn(a,x-a.halfX,z-a.halfZ);
    for(let y=0;y<chunk.height;y++)assert.equal(chunk.data[x+z*16+y*256],creativeApronVoxel(column,y));
  }
  assert.equal(generateCreativeApronChunk(a,0,0),null);
  assert.equal(generateCreativeApronChunk(a,-a.halfX/16-1,0),null);
  assert.deepEqual([...source.entries()].map(([key,i])=>[key,i.height,i.data[0],i.data.at(-1)]),memo);
});

test('Mountain north packed approach needs one approved car rise before reaching the apron',()=>{
  const source=pack(RACING_WORLD),a=createCreativeApron(creativeExpandedConfig(RACING_WORLD),source);
  const x=-146.5,z=-429.98,oldY=37.025;
  assert.equal(creativeApronContains(a,x,z),false,'the obstruction is in untouched stock cells');
  assert.equal(creativeApronCarStepArea(a,x,z),true,'the footprint can already reach the front riser');
  assert.equal(creativeApronCarStepArea(a,x+16,z),false,'leave adjacent packed trails alone');
  function cell(x,y,z){
    x=Math.floor(x);y=Math.floor(y);z=Math.floor(z);
    const chunk=source.get((x>>4)+','+(z>>4));
    return chunk?.data[(x&15)+(z&15)*16+y*256]??B.AIR;
  }
  const solid=(x,y,z)=>![B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES].includes(cell(x,y,z));
  const floor=(x,z)=>{
    for(let y=Math.floor(oldY)+2;y>=0;y--)if(solid(x,y,z))return y+1;
    return RACING_WORLD.waterY;
  };
  function occupied(bottom){
    for(let y=Math.floor(bottom);y<=Math.floor(bottom+1.35);y++)
      for(let i=Math.floor(x-1.05);i<=Math.floor(x+1.05);i++)
        for(let j=Math.floor(z-1.05);j<=Math.floor(z+1.05);j++)if(solid(i,y,j))return true;
    return false;
  }
  let step=0;
  for(const ox of [-1.05,0,1.05])for(const oz of [-1.05,0,1.05]){
    const y=floor(x+ox,z+oz);
    if(y<=oldY+1.45)step=Math.max(step,y);
  }
  assert.equal(floor(x,z),37,'centre settling cannot climb yet');
  assert.equal(step,38,'complete 2.1m car footprint can make this one-block rise');
  assert.equal(occupied(oldY+.35),true,'stale Y creates an overlap and backward correction');
  assert.equal(occupied(step+.35),false,'the already validated lift is clear');
});

test('the actual worker builds the exact on-demand apron and drops it when a stock pack re-enters',async()=>{
  const map=BR_MAPS[0],a=createCreativeApron(creativeExpandedConfig(map),pack(map));
  const [x,z]=outside(a,0,a.edges[0].port-a.baseHalfZ,5);
  const cx=x>>4,cz=z>>4,expected=generateCreativeApronChunk(a,cx,cz);
  let message;
  globalThis.self={postMessage:result=>{message=result;}};
  await import('./js/chunk-worker.js');
  const send=data=>self.onmessage({data});
  const stock={type:'customMap',active:true,borderY:map.borderY,borderBlock:map.borderBlock,waterY:map.waterY};
  const job={type:'build',cx,cz,lodFar:false,lodCoarse:false,region:map.id};
  send(stock);
  send({type:'creativeApron',apron:structuredClone(a)});
  send(job);
  assert.equal(message.type,'built');
  assert.deepEqual(message.data,expected.data);
  assert.ok(message.geo.pos.length>0);
  send(stock);
  send(job);
  assert.notDeepEqual(message.data,expected.data);
  assert.equal(message.data[(x&15)+(z&15)*16+map.waterY*256],B.WATER);
});
