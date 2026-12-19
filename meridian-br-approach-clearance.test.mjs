import {test} from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';import {furnish} from './js/room-details.js';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {B} from './js/world.js';import {BR_MAPS} from './js/custom-maps.js';import {fleetSites} from './js/fleet-sites.js';import {reshapeCompounds} from './js/footprints.js';
import {prepareBrDrivingRoads,prepareBrServiceRoad} from './js/br-service-road.js';import {withMeridianEast,prepareMeridianEast} from './js/br-meridian-east.js';import {withBrEntryways,prepareBrEntryways,isBrEntrywayDoor} from './js/br-entryways.js';
import {meridianSharedDoor,prepareMeridianDoors} from './js/meridian-doors.js';import {withBrMeridianRowhouse,applyBrMeridianRowhouse,appliedBrMeridianHouses} from './js/meridian-br-rowhouse.js';import {withMeridianCityRoads,applyMeridianCityRoads} from './js/meridian-br-city-roads.js';
import {doorway} from './js/room-layout.js';
const stock=BR_MAPS.find(m=>m.id==='cheminecraft'),map=withBrMeridianRowhouse(withMeridianCityRoads(withBrEntryways(withMeridianEast({...stock,...fleetSites[stock.id],brFacade:true}))),true);
const bytes=gunzipSync(readFileSync(stock.packUrl));let chunks=new Map(),off=24;
const cx0=bytes.readInt32LE(4),cz0=bytes.readInt32LE(8),w=bytes.readUInt32LE(12),depth=bytes.readUInt32LE(16);
for(let z=0;z<depth;z++)for(let x=0;x<w;x++){const h=bytes.readUInt16LE(off);off+=2;chunks.set((x+cx0)+','+(z+cz0),{height:h,data:bytes.subarray(off,off+h*256)});off+=h*256;}
reshapeCompounds(chunks,map,B);prepareBrServiceRoad(chunks,map,B);prepareBrDrivingRoads(chunks,map,B);prepareMeridianEast(chunks,map,B);
map.brOpenEntries=prepareBrEntryways(chunks,map,B);prepareMeridianDoors(chunks,map);chunks=applyMeridianCityRoads(applyBrMeridianRowhouse(chunks,map),map,B);
const read=(x,y,z)=>chunks.get((x>>4)+','+(z>>4))?.data[(x&15)+(z&15)*16+y*256]??0;

assert.equal(appliedBrMeridianHouses(map).length,4,"the packed clearance fixture uses all four restored Meridian houses");
assert.equal(map.brOpenEntries.length,8,"keep the two native and six housing passages open");
const ids=["-119,21,-62,0","-103,21,-64,0","-58,21,-43,1","-22,21,-43,1","13,21,-43,1","49,21,-43,1","85,21,-43,1","-52,21,5,1","-16,21,5,1","19,21,5,1","55,21,5,1","91,21,5,1"];
function candidate(id){
  const [x,y,z,a]=id.split(',').map(Number);
  const raw=doorway(x,y,z,a,1-a,read);
  assert.ok(raw,'known dry rectangular voxel opening '+id);
  const d=meridianSharedDoor(raw,read);
  assert.equal(d.id,id);assert.equal(d.width,1);
  assert.equal(isBrEntrywayDoor(map,d),false,'not an intentional open entrance');
  return d;
}
const pose=(d,n,u=0)=>({x:d.x+d.az*n+d.ax*u,y:d.y+.02,z:d.z-d.ax*n+d.az*u});
function rawSupport(p){
  const xs=[p.x-.28,p.x+.28].map(Math.floor),zs=[p.z-.28,p.z+.28].map(Math.floor),j=Math.floor(p.y);
  let supports=false;
  for(const x of xs)for(const z of zs){
    supports ||= read(x,j-1,z)!==B.AIR;
    if(read(x,j,z)!==B.AIR||read(x,j+1,z)!==B.AIR)return false;
  }
  return supports;
}
function openFrom(room,where,cfg,brCombat=true){
  const p=room.physics;
  for(let i=0;i<9;i++){room.update(where,cfg,true,.06,brCombat);p.tick(where,true,.06);}
  assert.equal(p.tick(where,true,.06),'Open door');
  assert.equal(p.toggle(where),true);
  for(let i=0;i<10;i++)p.tick(where,true,.06);
  assert.equal(p.tick(where,true,.06),'Close door');
}
test('all twelve formerly blocked native Meridian openings clear a normal supported player capsule on both sides',()=>{
  const room=furnish(new T.Scene(),read,()=>null);
  for(const id of ids){
    const d=candidate(id),near=pose(d,-.71);
    room.reset();
    for(let i=0;i<9;i++){room.update(near,map,true,.06,true);room.physics.tick(near,true,.06);}
    assert.ok(room.physics.hasDoor(id),id);
    assert.ok(room.physics.blocked(d.x,d.y+.02,d.z,.28,1.72),'the real closed leaf still collides '+id);
    openFrom(room,near,map);
    for(const lateral of [0,-.16,.16])for(let i=0;i<=28;i++){
      const p=pose(d,-1.25+i*2.5/28,lateral);
      assert.ok(rawSupport(p),'live supporting voxel footprint '+id+' '+JSON.stringify(p));
      assert.equal(room.physics.blocked(p.x,p.y,p.z,.28,1.72),false,'no cabinet or shelf clipping after opening '+id+' '+JSON.stringify(p));
    }
  }
});
test('generic clearance does not apply to this imported footprint without the actual BR facade capability',()=>{
  const d=candidate('55,21,5,1'),first=pose(d,-.71),elsewhere={...map,brFacade:false};
  const room=furnish(new T.Scene(),read,()=>null);
  openFrom(room,first,elsewhere,false);
  assert.equal(room.physics.blocked(first.x,first.y,first.z,.28,1.72),true,'BR-only change does not re-furnish an unrelated view of the packed world');
});