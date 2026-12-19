import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Scene} from 'three';
import {B} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {fleetSites} from './js/fleet-sites.js';
import {reshapeCompounds} from './js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';
import {brCarSupport,brCarLeadClear,packedCarFloor} from './js/br-car-support.js';
import {brMapContains,meridianHeavyFloor,meridianZone,prepareMeridianEast,withMeridianEast} from './js/br-meridian-east.js';
import {withBrEntryways,prepareBrEntryways} from './js/br-entryways.js';
import {prepareMeridianDoors} from './js/meridian-doors.js';
import {applyBrMeridianRowhouse,BR_MERIDIAN_ROWHOUSE_PILOT,withBrMeridianRowhouse} from './js/meridian-br-rowhouse.js';
import {applyCreativeMeridianShop} from './js/meridian-shop-world.js';
import {createBRVehicleManager} from './js/br-vehicles.js';
import {quayWarmCarIndex} from './js/br-render-warmup.js';

const base=BR_MAPS.find(m=>m.id==='cheminecraft');
const map=withBrMeridianRowhouse(withBrEntryways(withMeridianEast({...base,...fleetSites[base.id],brFacade:true})),BR_MERIDIAN_ROWHOUSE_PILOT);
const quayIndex=11;
function prepare(){
  const raw=gunzipSync(readFileSync(new URL('./'+map.packUrl,import.meta.url)));
  let offset=24;
  const decoded=new Map();
  for(let z=0;z<raw.readUInt32LE(16);z++)for(let x=0;x<raw.readUInt32LE(12);x++){
    const height=raw.readUInt16LE(offset);offset+=2;
    const end=offset+height*256;
    decoded.set((x+raw.readInt32LE(4))+','+(z+raw.readInt32LE(8)),{height,data:raw.subarray(offset,end)});
    offset=end;
  }
  assert.equal(offset,raw.length);
  reshapeCompounds(decoded,map,B);
  prepareBrServiceRoad(decoded,map,B);
  prepareBrDrivingRoads(decoded,map,B);
  assert.ok(prepareMeridianEast(decoded,map,B));
  map.brOpenEntries=prepareBrEntryways(decoded,map,B);
  prepareMeridianDoors(decoded,map);
  return applyBrMeridianRowhouse(applyCreativeMeridianShop(decoded,map),map);
}
const packed=prepare();
const key=(x,z)=>(Math.floor(x)>>4)+','+(Math.floor(z)>>4);
const col=(x,z)=>(Math.floor(x)&15)+(Math.floor(z)&15)*16;
const read=(x,y,z)=>packed.get(key(x,z))?.data[col(x,z)+y*256]??B.AIR;
const floor=(x,z,y=map.maxY+12)=>packedCarFloor(packed.get(key(x,z))?.data,col(x,z),y,B);
const dir=yaw=>[-Math.round(Math.sin(yaw)),-Math.round(Math.cos(yaw))];
const planar=(x,z,X,Z)=>Math.hypot(x-X,z-Z);

test('Meridian has fourteen distinct map-wide bays and one separate tank, keeping Quay warmup and other map layout',()=>{
  const {carSpots,rareSpawns:{tank}}=map;
  assert.equal(carSpots.length,14);
  assert.equal(quayWarmCarIndex(map),quayIndex);
  assert.deepEqual(carSpots[quayIndex],[155.5,105.5,-Math.PI/2]);
  assert.equal(quayWarmCarIndex({...map,eastDistrict:null}),-1);
  assert.equal(carSpots.filter(([x,z])=>x>=110&&x<=173&&z>=-7&&z<=57).length,1,'East Campus has one due to its own district');
  assert.equal(carSpots.filter(([x,z])=>x>=208&&z>=96).length,1,'supported East Quay also has a bay');
  for(const signX of [-1,1])for(const signZ of [-1,1]){
    assert.ok(carSpots.filter(([x,z])=>signX*x>0&&signZ*z>0).length>=2,'each map quadrant has access');
  }
  const opening=meridianZone(map,floor);
  assert.ok(opening);
  carSpots.forEach(([x,z],i)=>{
    assert.ok(planar(x,z,opening.x,opening.z)<map.zoneStartR);
    carSpots.slice(i+1).forEach(([X,Z])=>assert.ok(planar(x,z,X,Z)>=40,'same-road clustering returns'));
    assert.ok(planar(x,z,tank.x,tank.z)>=75,'tank remains on a separate site');
  });
  assert.equal(fleetSites.oldvale.carSpots.length,14);
  assert.deepEqual(fleetSites.oldvale.carSpots[0],[-45.5,-81.5,-Math.PI/2]);
  assert.deepEqual(map.rareSpawns.plane,{x:-107.5,y:21.06,z:92.5,yaw:0,maxHp:620,name:'VIPER FIGHTER JET'});
  assert.deepEqual(map.rareSpawns.heli,{x:82.5,y:20.06,z:-127.5,yaw:Math.PI/2,maxHp:560,name:'HAWK-9 HELICOPTER'});
});

function validateLane(label,x,z,yaw,length,cross){
  const y=floor(x,z);
  assert.ok(y===20||y===21,label+' spawns at street height, not atop decor');
  const [dx,dz]=dir(yaw);
  for(let t=-5;t<=length;t++)for(let side=-cross;side<=cross;side++){
    const X=x+t*dx+side*dz,Z=z+t*dz-side*dx;
    const msg=label+' '+X+','+Z;
    assert.ok(brMapContains(map,X,Z,1.05),msg+' valid map bounds');
    assert.equal(floor(X,Z),y,msg+' contiguous same-grade support at actual spawn scan depth');
    assert.notEqual(read(X,y-2,Z),B.AIR,msg+' actual subgrade');
    assert.notEqual(read(X,y-1,Z),B.WATER,msg+' dry tire support');
    for(let n=0;n<3;n++)assert.equal(read(X,y+n,Z),B.AIR,msg+' clear hull and camera approach');
  }
  return y;
}
test('all actual imported parking bays have full packed support and a clear departure with room to back up',()=>{
  for(const [i,[x,z,yaw]] of map.carSpots.entries()){
    const y=validateLane('car_'+i,x,z,yaw,18,2);
    const [dx,dz]=dir(yaw);
    for(let t=-2;t<=15;t++){
      const X=x+t*dx,Z=z+t*dz;
      assert.equal(brCarSupport(map,X,Z,y,floor)?.samples,9,'car_'+i+' has nine wheel-footprint samples');
      assert.ok(brCarLeadClear(map,X,Z,y,dx,dz,2.85,floor),'car_'+i+' forward bumper supported');
      assert.ok(brCarLeadClear(map,X,Z,y,-dx,-dz,2.85,floor),'car_'+i+' reverse bumper supported');
    }
  }
  const t=map.rareSpawns.tank,y=validateLane('tank',t.x,t.z,t.yaw,32,3);
  assert.equal(t.y,y+.05);
  for(let i=0;i<=30;i++)assert.equal(meridianHeavyFloor(map,t.x,t.z-i,y,floor),y);
});

test('existing BR manager spawns the same roster and native anchor heights using the prepared map',()=>{
  const scene=new Scene(),carFleet=Array.from({length:5},(_,i)=>({name:'Test stock slot '+i}));
  const garage=createBRVehicleManager({scene,carFleet,groundY:(x,z)=>floor(x,z)});
  garage.spawnParkedCars(map);
  assert.equal(garage.vehicles.length,15);
  assert.equal(scene.children.length,15);
  const carRows=garage.vehicles.slice(0,-1);
  carRows.forEach((c,i)=>{
    const [x,z,yaw]=map.carSpots[i];
    assert.equal(c.id,'car_'+i);
    assert.equal(c.type,'car');
    assert.equal(c.specIdx,i%5);
    assert.equal(c.hp,380);
    assert.deepEqual(c.pos.toArray(),[x,floor(x,z)+.04,z]);
    assert.equal(c.yaw,yaw);
    assert.equal(c.mesh.parent,scene);
  });
  const t=map.rareSpawns.tank,actual=garage.vehicles.at(-1);
  assert.equal(actual.id,'tank_0');
  assert.equal(actual.type,'tank');
  assert.equal(actual.name,t.name);
  assert.equal(actual.hp,t.maxHp);
  assert.deepEqual(actual.pos.toArray(),[t.x,floor(t.x,t.z)+.04,t.z]);
  assert.equal(actual.yaw,t.yaw);
  garage.clear();
  assert.equal(garage.vehicles.length,0);
  assert.equal(scene.children.length,0);
});
