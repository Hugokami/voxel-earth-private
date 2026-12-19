import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {furnish} from './js/room-details.js';
import {MERIDIAN_EXTERIOR_DOORS,meridianExteriorDoors,surveyMeridianExteriorDoor,exteriorDoorScope} from './js/meridian-exterior-doors.js';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {B} from './js/world.js';import {BR_MAPS} from './js/custom-maps.js';import {fleetSites} from './js/fleet-sites.js';import {compounds,reshapeCompounds} from './js/footprints.js';
import {prepareBrDrivingRoads,prepareBrServiceRoad} from './js/br-service-road.js';import {withMeridianEast,prepareMeridianEast} from './js/br-meridian-east.js';import {withBrEntryways,prepareBrEntryways,isBrEntrywayDoor} from './js/br-entryways.js';
import {meridianSharedDoor,prepareMeridianDoors} from './js/meridian-doors.js';import {withBrMeridianRowhouse,applyBrMeridianRowhouse} from './js/meridian-br-rowhouse.js';import {withMeridianCityRoads,applyMeridianCityRoads} from './js/meridian-br-city-roads.js';
import {roomTile,doorway} from './js/room-layout.js';
const stock=BR_MAPS.find(m=>m.id==='cheminecraft'),map=withMeridianCityRoads(withBrMeridianRowhouse(withBrEntryways(withMeridianEast({...stock,...fleetSites[stock.id],brFacade:true})),true));
const bytes=gunzipSync(readFileSync(stock.packUrl));let chunks=new Map(),off=24;
const cx0=bytes.readInt32LE(4),cz0=bytes.readInt32LE(8),w=bytes.readUInt32LE(12),depth=bytes.readUInt32LE(16);
for(let z=0;z<depth;z++)for(let x=0;x<w;x++){const h=bytes.readUInt16LE(off);off+=2;chunks.set((x+cx0)+','+(z+cz0),{height:h,data:bytes.subarray(off,off+h*256)});off+=h*256;}
reshapeCompounds(chunks,map,B);prepareBrServiceRoad(chunks,map,B);prepareBrDrivingRoads(chunks,map,B);prepareMeridianEast(chunks,map,B);
map.brOpenEntries=prepareBrEntryways(chunks,map,B);prepareMeridianDoors(chunks,map);chunks=applyMeridianCityRoads(applyBrMeridianRowhouse(chunks,map),map,B);
const read=(x,y,z)=>chunks.get((x>>4)+','+(z>>4))?.data[(x&15)+(z&15)*16+y*256]??0;

const quartz=MERIDIAN_EXTERIOR_DOORS.find(d=>d[0]===17&&d[1]===22&&d[2]===8);
const target={x:18,y:22.02,z:9};
const wide={x:-25,y:22.02,z:9},near={x:16.45,y:22.02,z:9};
const distanceTo=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('every surveyed distant panel matches an existing actual live aperture; wrong scope and native passive cuts are excluded',()=>{
  assert.ok(exteriorDoorScope(map));assert.equal(meridianExteriorDoors(read).update(wide,map,true,.20,()=>false).length>0,true);
  assert.ok(map.brOpenEntries.length>=2);
  for(const seed of MERIDIAN_EXTERIOR_DOORS){
    const door=surveyMeridianExteriorDoor(seed,map,read);
    assert.ok(door,seed.join());assert.equal(isBrEntrywayDoor(map,door),false);
  }
  const forcedPassive={...map,brOpenEntries:[...map.brOpenEntries,{x:17,y:22,z:8,nx:1,nz:0,width:2,height:2}]};
  assert.equal(surveyMeridianExteriorDoor(quartz,forcedPassive,read),null);
  for(const variant of [stock,{...map,creativeApron:{kind:'packed'}},{...map,circuit:{}},{...map,id:'oldvale'},{...map,packUrl:'test'}])
    assert.equal(meridianExteriorDoors(read).update(wide,variant,true,.20,()=>false).length,0);
  const invalid=(x,y,z)=>x===17&&y===22&&z===8?B.CONCRETE:read(x,y,z);
  assert.equal(surveyMeridianExteriorDoor(quartz,map,invalid),null);
});

test('the five repeated central fronts and nearby broad return leaves appear early with no change to their near renderer',()=>{
  const scene=new T.Scene(),room=furnish(scene,read,()=>null);
  const shape=scene.getObjectByName('Sliding entry doors'),m=new T.Matrix4(),color=new T.Color(),point=new T.Vector3();
  const sample=(p,n=9)=>{for(let i=0;i<n;i++){room.update(p,map,true,.055,true);room.physics.tick(p,true,.055);}};
  const pairAt=(x,y,z)=>{const out=[];
    for(let i=0;i<shape.count;i++){
      shape.getMatrixAt(i,m);shape.getColorAt(i,color);point.setFromMatrixPosition(m);
      if(Math.abs(point.x-x)<.01&&Math.abs(point.z-z)<1&&Math.abs(point.y-y)<1.7&&color.getHex()===0x81533b)out.push(m.toArray());
    }
    return out;
  };
  for(const rawX of [-51,-15,20,56,92]){
    room.reset();
    const x=rawX+.5;
    const far={x:x-36,y:20.02,z:17},lower={x:x-.9,y:20.02,z:17},nearby={x:x+.9,y:21.02,z:17};
    sample(far);
    const atDistance=pairAt(x,21,17);
    assert.equal(atDistance.length,2,'brown pair is rendered from the supported court approach '+rawX);
    sample(lower);
    assert.deepEqual(pairAt(x,21,17),atDistance,'keeps the real raised leaf from the low sidewalk');
    assert.equal(room.physics.blocked(x,21.02,17,.28,1.72),false,'lower exterior camera does not add a physical barrier');
    sample(nearby);
    assert.equal(room.physics.tick(nearby,true,.05),'Open door');
    assert.deepEqual(pairAt(x,21,17),atDistance,'correct handoff for repeated frontage '+rawX);
    assert.equal(room.physics.blocked(x,21.02,17,.28,1.72),true);
  }
});

test('one visual batch matches near leaves at handoff, persists open-state when receding, and never inserts far collisions',()=>{
  const scene=new T.Scene(),room=furnish(scene,read,()=>null,()=>false,{exteriorReady:()=>true});
  const shape=scene.getObjectByName('Sliding entry doors'),m=new T.Matrix4(),c=new T.Color(),pos=new T.Vector3();
  const leaves=()=>{
    const out=[];
    for(let i=0;i<shape.count;i++){
      shape.getMatrixAt(i,m);shape.getColorAt(i,c);pos.setFromMatrixPosition(m);
      if(Math.abs(pos.x-target.x)<.04&&Math.abs(pos.z-target.z)<1&&c.getHex()===0x81533b)
        out.push(m.toArray());
    }
    return out;
  };
  const tick=(p,enabled=true)=>{room.update(p,map,enabled,.06,true);return room.physics.tick(p,enabled,.06);};
  for(let i=0;i<9;i++)tick(wide);
  const distant=leaves();
  assert.equal(distant.length,2,'draws the real paired wood leaves before the room scan reaches them');
  assert.equal(room.physics.blocked(target.x,target.y,target.z,.28,1.72),false);
  assert.equal(room.physics.trace(new T.Vector3(16,22.8,9),new T.Vector3(1,0,0),10),null);
  for(let i=0;i<9;i++)tick(near);
  assert.deepEqual(leaves(),distant,'near draw takes over with identical geometry, no doubled leaves or flash');
  assert.equal(room.physics.blocked(target.x,target.y,target.z,.28,1.72),true);
  assert.equal(tick(near),'Open door');
  assert.equal(room.physics.toggle(near),true);
  for(let i=0;i<10;i++)tick(near);
  assert.equal(leaves().length,0);assert.equal(room.physics.blocked(target.x,target.y,target.z,.28,1.72),false);
  for(let i=0;i<9;i++)tick(wide,false);
  assert.equal(leaves().length,0,'opened leaves are not replaced by closed placeholders in vehicle/recede mode');
  room.reset();
  assert.equal(shape.visible,false);
  tick(wide,false);
  assert.equal(leaves().length,2,'fresh load does not reuse an open state');
});

test('exterior selection throttles polls, keeps a bounded queue, and requires resident jamb terrain',()=>{
  let reads=0,ready=false;
  const planner=meridianExteriorDoors((...args)=>{reads++;return read(...args);},()=>ready);
  const now=(p=wide,dt=.20,enabled=true,nearFound=()=>false)=>planner.update(p,map,enabled,dt,nearFound);
  assert.equal(now().length,0);assert.equal(reads,0);
  ready=true;
  const initial=now();
  assert.ok(initial.length<=8&&initial.some(d=>distanceTo(d,target)<.1));assert.ok(reads>0);
  const afterDiscovery=reads;
  assert.strictEqual(now(wide,.01),initial);assert.strictEqual(now(),initial);
  assert.equal(reads,afterDiscovery,'resident aperture is not rescanned on stable frames');
  assert.equal(now(near).some(d=>distanceTo(d,target)<.1),false,'an unattached visual never blocks the immediate view');
  assert.equal(now(near,.20,true,()=>true).some(d=>distanceTo(d,target)<.1),true);
  assert.equal(now(wide,.20,false).length,0);
  assert.ok(now().some(d=>distanceTo(d,target)<.1));
  planner.changed();
  assert.ok(now().some(d=>distanceTo(d,target)<.1));assert.ok(reads>afterDiscovery);
});