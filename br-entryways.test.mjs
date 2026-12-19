import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Scene} from 'three';
import {BR_MAPS} from './js/custom-maps.js';
import {B} from './js/world.js';
import {compounds,reshapeCompounds} from './js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';
import {withMeridianEast,prepareMeridianEast} from './js/br-meridian-east.js';
import {BR_ENTRYWAYS,brEntrywayCell,withBrEntryways,prepareBrEntryways,isBrEntrywayDoor} from './js/br-entryways.js';
import {doorway} from './js/room-layout.js';
import {furnish} from './js/room-details.js';

function packed(config){
  const data=gunzipSync(readFileSync(new URL(config.packUrl,import.meta.url))),chunks=new Map();
  const x0=data.readInt32LE(4),z0=data.readInt32LE(8),w=data.readUInt32LE(12),h=data.readUInt32LE(16);
  let from=24;
  for(let z=0;z<h;z++)for(let x=0;x<w;x++){
    const height=data.readUInt16LE(from);from+=2;
    chunks.set((x+x0)+','+(z+z0),{height,data:data.subarray(from,from+height*256)});
    from+=height*256;
  }
  const map=withMeridianEast(config);
  reshapeCompounds(chunks,map,B);
  prepareBrServiceRoad(chunks,map,B);
  prepareBrDrivingRoads(chunks,map,B);
  if(map.eastDistrict)assert.ok(prepareMeridianEast(chunks,map,B));
  const cell=(x,y,z)=>{
    const chunk=chunks.get((x>>4)+','+(z>>4));
    return [chunk,(x&15)+(z&15)*16+y*256];
  };
  const read=(x,y,z)=>{
    const [chunk,i]=cell(x,y,z);return chunk?.data[i]??0;
  };
  const write=(x,y,z,id)=>{
    const [chunk,i]=cell(x,y,z);chunk.data[i]=id;
  };
  return {map,chunks,read,write};
}
function pathLength(e,read){
  const [x0,z0]=brEntrywayCell(e,5),[toX,toZ]=brEntrywayCell(e,-4);
  const clear=(x,z)=>read(x,e.y-1,z)&&read(x,e.y-1,z)!==B.WATER&&!read(x,e.y,z)&&!read(x,e.y+1,z);
  const q=[[x0,z0,0]],seen=new Set([x0+','+z0]);
  for(let i=0;i<q.length;i++){
    const [x,z,dist]=q[i];
    if(x===toX&&z===toZ)return dist;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const u=x+dx,v=z+dz,k=u+','+v;
      if(Math.abs(u-e.x)>18||Math.abs(v-e.z)>18||seen.has(k)||!clear(u,v))continue;
      q.push([u,v,dist+1]);seen.add(k);
    }
  }
  return null;
}

const oldDistances={
  'bellworks-north':15,'sunset-keep-south':13,'turbine-hall-west':17,'eastern-freight-south':17
};
for(const config of BR_MAPS)test(config.id+' packed entryways offer shorter dry routes with original floors, lintels and loot',()=>{
  const {map,chunks,read}=packed(config);
  const targets=BR_ENTRYWAYS[map.id],snapshot=new Map(),remove=new Set();
  for(const e of targets){
    assert.equal(pathLength(e,read),oldDistances[e.id],e.id);
    for(let depth=-4;depth<=5;depth++)for(let tangent=-2;tangent<=2;tangent++){
      const [x,z]=brEntrywayCell(e,depth,tangent);
      for(let y=e.y-1;y<=e.y+4;y++){
        const k=[x,y,z].join(',');snapshot.set(k,read(x,y,z));
        if(depth===0&&Math.abs(tangent)<=1&&y>=e.y&&y<e.y+e.height){
          assert.ok(read(x,y,z),e.id);remove.add(k);
        }
      }
    }
  }
  assert.deepEqual(prepareBrEntryways(chunks,map,B),[],'do not mutate shared Creative map data');
  for(const [k,id] of snapshot)assert.equal(read(...k.split(',').map(Number)),id);
  const br=withBrEntryways(map);
  br.brOpenEntries=prepareBrEntryways(chunks,br,B);
  assert.deepEqual(br.brOpenEntries,targets);
  assert.equal(remove.size,18);
  for(const [k,id] of snapshot)assert.equal(read(...k.split(',').map(Number)),remove.has(k)?B.AIR:id,k);
  for(const [x,z,y] of map.interiorLootSpots)assert.ok(!remove.has([Math.floor(x),Math.floor(y),Math.floor(z)].join(',')));
  for(const e of targets){
    assert.equal(pathLength(e,read),9,e.id);
    for(let t=-1;t<=1;t++){
      const [x,z]=brEntrywayCell(e,0,t);
      assert.ok(read(x,e.y-1,z)&&read(x,e.y+3,z),'floor and lintel must remain');
    }
  }

  const rooms=furnish(new Scene(),read);
  for(const e of targets)for(const direction of [1,-1]){
    for(let i=0;i<=36;i++){
      const depth=direction===1?5-i*.25:-4+i*.25;
      const p={x:e.x+.5+e.nx*depth,y:e.y,z:e.z+.5+e.nz*depth};
      rooms.update(p,br,true,.07);
      rooms.physics.tick(p,true,.04,[],false); // must be physically clear even with automatic doors disabled
      for(const offset of [-.66,0,.66]){
        const x=p.x-e.nz*offset,z=p.z+e.nx*offset;
        assert.ok(!rooms.physics.blocked(x,p.y,z,.27,1.72),e.id+' furnishings/doorway at '+depth);
      }
    }
  }

  // A regular door in the same packed world still spawns its original sliding leaf.
  const {cx,cz,hz,floor}=compounds(map)[0];
  const regular=doorway(cx-2,floor+1,cz+hz,1,0,read);
  assert.ok(regular?.autoOpen&&!isBrEntrywayDoor(br,regular));
  const approach={x:regular.x,y:regular.y,z:regular.z+1.3};
  for(let i=0;i<7;i++)rooms.update(approach,br,true,.06);
  rooms.physics.tick(approach,true,.04,[],false);
  assert.ok(rooms.physics.blocked(regular.x,regular.y,regular.z,.27,1.72));
});

test('an unexpected item inside a chosen wall prevents that entire cut and leaves other valid entries independent',()=>{
  const {map,chunks,read,write}=packed(BR_MAPS[0]),br=withBrEntryways(map);
  const [e,other]=BR_ENTRYWAYS.oldvale;
  const [x,z]=brEntrywayCell(e);
  write(x,e.y,z,B.CHEST);
  const expected=read(x-1,e.y+2,z);
  assert.deepEqual(prepareBrEntryways(chunks,br,B),[other]);
  assert.equal(read(x,e.y,z),B.CHEST);
  assert.equal(read(x-1,e.y+2,z),expected);
  assert.equal(withBrEntryways({...map,packUrl:'assets/custom.bin.gz'}).brEntrywaysRevision,undefined);
});
