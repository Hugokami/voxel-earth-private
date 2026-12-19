import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {furnish} from './js/room-details.js';
import {brDoorFurnitureLanes,doorway} from './js/room-layout.js';
import {B} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {fleetSites} from './js/fleet-sites.js';
import {reshapeCompounds} from './js/footprints.js';
import {prepareBrDrivingRoads,prepareBrServiceRoad} from './js/br-service-road.js';
import {withMeridianEast,prepareMeridianEast} from './js/br-meridian-east.js';
import {withBrEntryways,prepareBrEntryways,isBrEntrywayDoor} from './js/br-entryways.js';
import {meridianDoorFix,meridianSharedDoor,prepareMeridianDoors} from './js/meridian-doors.js';
import {withBrMeridianRowhouse,applyBrMeridianRowhouse} from './js/meridian-br-rowhouse.js';
import {withMeridianCityRoads,applyMeridianCityRoads} from './js/meridian-br-city-roads.js';
import {applyCreativeMeridianShop} from './js/meridian-shop-world.js';
function prepare(id){
  const base=BR_MAPS.find(m=>m.id===id),map=withMeridianCityRoads(withBrMeridianRowhouse(withBrEntryways(withMeridianEast({...base,...fleetSites[id],brFacade:true})),true));
  const pack=gunzipSync(readFileSync(base.packUrl)),chunks=new Map();let i=24;
  for(let z=0;z<pack.readUInt32LE(16);z++)for(let x=0;x<pack.readUInt32LE(12);x++){
    const height=pack.readUInt16LE(i);i+=2;
    chunks.set([x+pack.readInt32LE(4),z+pack.readInt32LE(8)].join(),{height,data:pack.subarray(i,i+height*256)});i+=height*256;
  }
  reshapeCompounds(chunks,map,B);prepareBrServiceRoad(chunks,map,B);prepareBrDrivingRoads(chunks,map,B);
  if(map.eastDistrict&&!prepareMeridianEast(chunks,map,B))throw Error('East Quay fixture failed');
  map.brOpenEntries=prepareBrEntryways(chunks,map,B);
  prepareMeridianDoors(chunks,map);
  const prepared=applyMeridianCityRoads(applyBrMeridianRowhouse(applyCreativeMeridianShop(chunks,map),map),map,B);
  const read=(x,y,z)=>prepared.get([x>>4,z>>4].join())?.data[(x&15)+(z&15)*16+y*256]||0;
  return {map,read};
}
function aperture(terrain,p){
  const {map,read}=terrain,results=new Map();
  for(let x=Math.floor(p.x)-5;x<=Math.floor(p.x)+5;x++)for(let z=Math.floor(p.z)-5;z<=Math.floor(p.z)+5;z++)
    for(const a of [0,1]){
      let d=doorway(x,p.y,z,a,1-a,read);if(!d)continue;
      if(meridianDoorFix(map))d=meridianSharedDoor(d,read);
      if(d.x===p.x&&d.z===p.z&&!isBrEntrywayDoor(map,d))results.set(d.id,d);
    }
  return [...results.values()][0];
}
function testPass({map,read},d,without=false,br=true){
  const scene=new T.Scene();
  const solid=(x,y,z)=>{const id=read(Math.floor(x),Math.floor(y),Math.floor(z));return id&&id!==B.WATER&&id!==B.OAK_LEAVES&&id!==B.SPRUCE_LEAVES;};
  const wallHit=(origin,dir,distance)=>{
    for(let q=.025;q<distance;q+=.035)if(solid(origin.x+q*dir.x,origin.y+q*dir.y,origin.z+q*dir.z))return true;
    return false;
  };
  const room=furnish(scene,read,wallHit,undefined,{reservesFurniture:()=>without});
  let steps=[],clear=true,opened=false;
  for(let t=2;t>=-2;t-=.25){
    const p={x:d.x+t*d.az,y:d.y,z:d.z+t*d.ax};
    for(const x of [p.x-.28,p.x,p.x+.28])for(const z of [p.z-.28,p.z,p.z+.28]){
      if(!solid(x,p.y-.475,z)||solid(x,p.y+.06,z)||solid(x,p.y+1.71,z))clear=false;
    }
    let cue;
    for(let i=0;i<12;i++){room.update(p,map,true,.07,br);cue=room.physics.tick(p,true,.07,[],true);}
    opened||=cue==='Close door';
    const block=room.physics.blocked(p.x,p.y,p.z,.28,1.72);
    if(block)steps.push({p,cue});
  }
  const meshes=scene.getObjectByName('Interior fittings').children;
  return {clear,opened,blocked:steps,instances:meshes.reduce((sum,m)=>sum+m.count,0)};
}

test('native BR aperture cells preserve exact width, stacked levels, two approaches and already-applied passive openings',()=>{
  const clear=brDoorFurnitureLanes(
    [{x:5,y:21,z:4,ax:1,az:0,width:2,span:2}],
    [{x:-4,y:23,z:2,nx:-1,nz:0,width:3}]
  );
  for(const x of [4,5])for(let z=1;z<=6;z++)assert.equal(clear(x,21,z),true);
  assert.equal(clear(3,21,4),false);
  assert.equal(clear(5,21,7),false);
  assert.equal(clear(4,22,4),false);
  for(let x=-6;x<=-2;x++)for(const z of [1,2,3])assert.equal(clear(x,23,z),true);
  assert.equal(clear(-7,23,2),false);
  assert.equal(clear(-4,23,4),false);
});

for(const [id,points]of [
  ['oldvale',[[133.5,23,142.5,'133,23,141,0']]],
  ['cheminecraft',[
    [-57.5,21,-42.5,'-58,21,-43,1'],[-51.5,21,5.5,'-52,21,5,1'],
    [-118.5,21,-61.5,'-119,21,-62,0'],[-102.5,21,-63.5,'-103,21,-64,0']
  ]]
]){
  test(id+' doors open on real, fully supported packed corridors without leaving invisible or visible furniture in the route',()=>{
    const fixture=prepare(id);
    for(const [x,y,z,expectedId]of points){
      const d=aperture(fixture,{x,y,z});
      assert.equal(d?.id,expectedId,'use the exact surveyed native door, not a synthetic hole');
      const path=testPass(fixture,d),empty=testPass(fixture,d,true);
      assert.equal(path.clear,true,'same packed floor and body height remain unobstructed');
      assert.equal(path.opened,true,'the ordinary automatic door still opens');
      assert.deepEqual(path.blocked,[],'no dressed prop or lingering door collision along the four-meter route');
      assert.ok(path.instances>empty.instances,'keep real furniture outside the door approach');
    }
  });
}
