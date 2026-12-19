import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {B} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {reshapeCompounds} from './js/footprints.js';
import {prepareBrDrivingRoads,prepareBrServiceRoad} from './js/br-service-road.js';
import {withBrEntryways,prepareBrEntryways,isBrEntrywayDoor} from './js/br-entryways.js';
import {withMeridianEast,prepareMeridianEast} from './js/br-meridian-east.js';
import {creativeExpandedConfig} from './js/creative-expanded-terrain.js';
import {doorway} from './js/room-layout.js';
import {furnish} from './js/room-details.js';
import {meridianDoorFix,meridianSharedDoor,prepareMeridianDoors} from './js/meridian-doors.js';

const stock=BR_MAPS.find(m=>m.id==='cheminecraft');
const creative=creativeExpandedConfig(stock);
const worldBytes=gunzipSync(readFileSync(new URL(stock.packUrl,import.meta.url)));
const floors=[21,25,29,33,37];
function pack(map){
  const voxels=Buffer.from(worldBytes),chunks=new Map();
  const cx0=voxels.readInt32LE(4),cz0=voxels.readInt32LE(8);
  let offset=24;
  for(let dz=0;dz<voxels.readUInt32LE(16);dz++)for(let dx=0;dx<voxels.readUInt32LE(12);dx++){
    const height=voxels.readUInt16LE(offset);offset+=2;
    chunks.set((cx0+dx)+','+(cz0+dz),{data:voxels.subarray(offset,offset+height*256),height});
    offset+=height*256;
  }
  reshapeCompounds(chunks,map,B);
  prepareBrServiceRoad(chunks,map,B);
  prepareBrDrivingRoads(chunks,map,B);
  if(map.eastDistrict)assert.ok(prepareMeridianEast(chunks,map,B));
  if(map.brEntrywaysRevision)map.brOpenEntries=prepareBrEntryways(chunks,map,B);
  const read=(x,y,z)=>{
    const c=chunks.get((x>>4)+','+(z>>4));
    return c&&y>=0&&y<c.height?c.data[(x&15)+(z&15)*16+y*256]:B.AIR;
  };
  return {chunks,read};
}
function entry(read,map,p){
  const room=furnish(new T.Scene(),read);
  for(let i=0;i<8;i++)room.update(p,map,true,.06);
  assert.equal(room.physics.tick(p,true,.06),'Open door');
  return room.physics;
}
const pose=(y,axis,n,t)=>axis==='x'?{x:n,y:y+.02,z:t}:{x:t,y:y+.02,z:n};
const solidBody=(read,p)=>{
  for(let x=Math.floor(p.x-.28);x<=Math.floor(p.x+.28);x++)
    for(let z=Math.floor(p.z-.28);z<=Math.floor(p.z+.28);z++)
      for(let y=Math.floor(p.y);y<=Math.floor(p.y+1.72);y++)if(read(x,y,z)!==B.AIR)return true;
  return false;
};
function prove(read,map,y,axis,a,b,t){
  const start=pose(y,axis,a,t),physics=entry(read,map,start);
  let closed=false;
  for(let k=0;k<=80;k++){
    const p=pose(y,axis,a+(b-a)*k/80,t);
    closed||=physics.blocked(p.x,p.y,p.z,.28,1.72);
  }
  assert.ok(closed,'the closed leaf still collides');
  assert.equal(physics.toggle(start),true);
  physics.tick(start,true,.5);
  for(let k=0;k<=80;k++){
    const p=pose(y,axis,a+(b-a)*k/80,t);
    assert.equal(solidBody(read,p),false,'native voxel clearance');
    assert.equal(physics.blocked(p.x,p.y,p.z,.28,1.72),false,'no second leaf or furniture in the crossing');
  }
}

test('real pre-fix quartz through-wall shaft gets stuck on a second closed leaf',()=>{
  const {read}=pack(stock);
  const start=pose(22,'x',16.45,9);
  const ph=entry(read,stock,start);
  assert.equal(ph.toggle(start),true);
  ph.tick(start,true,.5);
  assert.equal(ph.blocked(17.5,22.02,9,.28,1.72),false);
  assert.equal(solidBody(read,pose(22,'x',18.5,9)),false);
  assert.equal(ph.blocked(18.5,22.02,9,.28,1.72),true);
});

test('one leaf serves the two real ground copies and retained upper passage',()=>{
  const {chunks,read}=pack(creative);
  assert.equal(prepareMeridianDoors(chunks,creative),10);
  for(const x of [17,53]){
    const group=meridianSharedDoor(doorway(x,22,8,0,1,read),read);
    assert.deepEqual(meridianSharedDoor(doorway(x+1,22,8,0,1,read),read),group);
    assert.equal(group.x,x+1);
    assert.equal(group.span,2);
    prove(read,creative,22,'x',x-.55,x+2.45,9);
    prove(read,creative,22,'x',x+1.72,x-.55,9);
  }
  const group=meridianSharedDoor(doorway(16,27,15,1,0,read),read);
  assert.equal(group.span,3);
  assert.equal(group.z,14.5);
  prove(read,creative,27,'z',12.65,16.15,17);
  prove(read,creative,27,'z',15.62,12.65,17);
});

test('all ten tower apertures get 2m clear width and 3m height with their native slabs',()=>{
  const {chunks,read}=pack(creative);
  assert.equal(prepareMeridianDoors(chunks,creative),10);
  for(const y of floors)for(const z of [-23,-10]){
    const opening=doorway(-125,y,z,0,1,read);
    assert.equal(opening.width,2);
    assert.equal(opening.h,3);
    for(let x=-127;x<=-123;x++)for(let w=z;w<=z+1;w++)assert.equal(read(x,y-1,w),B.ROOF);
    prove(read,creative,y,'x',-126.64,-122.55,z+1.60);
    prove(read,creative,y,'x',-122.55,-126.64,z+.40);
  }
});

test('protected geometry, unrelated modes and unfamiliar native apertures are not rewritten',()=>{
  const {chunks,read}=pack(creative);
  assert.equal(meridianDoorFix(stock),false);
  assert.equal(prepareMeridianDoors(chunks,stock),0);
  assert.equal(prepareMeridianDoors(chunks,{...creative,circuit:{id:'racing'}}),0);
  assert.equal(prepareMeridianDoors(chunks,{...creative,packUrl:'elsewhere.bin.gz'}),0);
  const snapshot=Array.from(chunks,([k,c])=>[k,Buffer.from(c.data)]);
  assert.equal(prepareMeridianDoors(chunks,creative),10);
  let changed=0;
  for(const [key,previous] of snapshot){
    const [cx,cz]=key.split(',').map(Number);
    const next=chunks.get(key).data;
    assert.equal(previous.length,next.length);
    if(previous.equals(next))continue;
    for(let i=0;i<next.length;i++)if(previous[i]!==next[i]){
      const x=cx*16+(i&15),y=i>>8,z=cz*16+((i>>4)&15);
      assert.ok(floors.some(f=>y>=f&&y<f+3));
      assert.ok(x===-125&&[-23,-22,-10,-9].includes(z)||
        x===-127&&[-23,-22].includes(z));
      assert.equal(next[i],B.AIR);
      changed++;
    }
  }
  assert.equal(changed,50);
  const other=pack(creative);
  const c=other.chunks.get((-125>>4)+','+(-10>>4));
  c.data[(-125&15)+16*(-10&15)+256*21]=B.CHEST;
  assert.equal(prepareMeridianDoors(other.chunks,creative),9);
  assert.equal(other.read(-125,21,-10),B.CHEST);
  assert.equal(other.read(-125,22,-10),B.GLASS);
  assert.notEqual(read(-125,24,-10),B.AIR);
});

test('separated doors in a legitimate vestibule keep their original positions and distinct IDs',()=>{
  const read=(x,y,z)=>y===0||y===4||(x===0||x===2)&&(z<0||z>=2)?B.CONCRETE:B.AIR;
  const first=doorway(0,1,0,0,1,read),second=doorway(2,1,0,0,1,read);
  assert.deepEqual(meridianSharedDoor(first,read),first);
  assert.deepEqual(meridianSharedDoor(second,read),second);
  assert.notEqual(first.id,second.id);
});


test('active Meridian BR uses the same passages without altering loot or its authored open entrances',()=>{
  const map=withBrEntryways(withMeridianEast({...stock,brFacade:true}));
  const originalLoot=structuredClone(map.interiorLootSpots);
  const {chunks,read}=pack(map);
  assert.equal(map.brOpenEntries.length,2);
  const pre=map.brOpenEntries.map(e=>read(e.x,e.y,e.z));
  assert.deepEqual(pre,[B.AIR,B.AIR]);
  assert.equal(prepareMeridianDoors(chunks,map),10);
  assert.deepEqual(map.interiorLootSpots,originalLoot);
  assert.deepEqual(map.brOpenEntries.map(e=>read(e.x,e.y,e.z)),pre);
  for(const e of map.brOpenEntries){
    const door={x:e.x+.5+e.nx*.5,y:e.y,z:e.z+.5+e.nz*.5,ax:Math.abs(e.nz),width:3};
    assert.equal(isBrEntrywayDoor(map,door),false);
    assert.equal(isBrEntrywayDoor(map,{...door,span:2}),true,'a grouped door cannot cover an authored passive cut');
  }
  // Opposite-side approach has native support at both authored test sites.
  for(const a of [16.45,18.72]){
    let rays=0;
    const room=furnish(new T.Scene(),read,(origin,direction,reach)=>{
      rays++;
      for(let t=0;t<=reach;t+=.05)if(read(Math.floor(origin.x+direction.x*t),
        Math.floor(origin.y+direction.y*t),Math.floor(origin.z+direction.z*t)))return true;
      return false;
    });
    const p={x:a,y:22.02,z:9},physics=room.physics;
    for(let i=0;i<8;i++)room.update(p,map,true,.06);
    const tick=(where=p,dt=.04)=>physics.tick(where,true,dt,[],true);
    const hinge={x:18,y:p.y,z:p.z},blocked=()=>physics.blocked(hinge.x,hinge.y,hinge.z,.28,1.72);
    assert.equal(tick(),'Close door');
    assert.ok(blocked(),'keeps actual sliding animation');
    for(let i=0;i<14;i++)tick();
    assert.equal(rays,1,'one opening transition per visit, left or right');
    assert.equal(blocked(),false);
    assert.equal(physics.toggle(hinge),'Move clear of the doorway');
    assert.equal(physics.toggle(p),true);
    for(let i=0;i<14;i++)tick();
    assert.ok(blocked(),'manual close is respected without auto-open chatter');
    assert.equal(rays,1);
    for(let i=0;i<5;i++)tick({...p,x:a<18?15.3:20.7});
    for(let i=0;i<14;i++)tick();
    assert.equal(rays,2);
    assert.equal(blocked(),false);
    for(let x=16.5;x<=18.75;x+=.05)assert.equal(physics.obstructsBot(x,p.y,p.z),false);
  }
});
