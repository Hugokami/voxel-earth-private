import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {B} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {fleetSites} from './js/fleet-sites.js';
import {reshapeCompounds} from './js/footprints.js';
import {packedCarFloor,brCarBounds,brCarSupport,brCarLeadClear,brChaseFraction} from './js/br-car-support.js';
import {MERIDIAN_LOOP,meridianRoadLine,prepareBrServiceRoad,prepareBrDrivingRoads,BR_DRIVE_ROADS} from './js/br-service-road.js';
import {prepareMeridianEast,withMeridianEast} from './js/br-meridian-east.js';

function readMap(cfg){
  const b=gunzipSync(readFileSync(cfg.packUrl)),chunks=new Map();let at=24;
  for(let z=0;z<b.readUInt32LE(16);z++)for(let x=0;x<b.readUInt32LE(12);x++){
    const height=b.readUInt16LE(at);at+=2;
    chunks.set([x+b.readInt32LE(4),z+b.readInt32LE(8)].join(),{height,data:b.subarray(at,at+height*256)});
    at+=height*256;
  }
  reshapeCompounds(chunks,cfg,B);
  return chunks;
}
function chunkAt(chunks,x,z){return chunks.get([Math.floor(x)>>4,Math.floor(z)>>4].join());}
function read(chunks,x,y,z){
  const c=chunkAt(chunks,x,z);return c?.data[(Math.floor(x)&15)+(Math.floor(z)&15)*16+y*256]??B.AIR;
}
function usePacked(chunks){
  return (x,z,y)=>packedCarFloor(chunkAt(chunks,x,z)?.data,(Math.floor(x)&15)+(Math.floor(z)&15)*16,y,B);
}

test('car support rejects an empty loaded column with no invented floor, but keeps real ground under an overhang',()=>{
  const column=19,data=new Uint8Array(35*256);
  assert.equal(packedCarFloor(data,column,23,B),null);
  data[column+16*256]=B.WATER;
  data[column+11*256]=B.STONE;
  data[column+30*256]=B.CONCRETE;
  assert.equal(packedCarFloor(data,column,21,B),12);
  assert.equal(packedCarFloor(data,column,32,B),31);
  assert.equal(packedCarFloor(null,column,21,B),null);
});
test('car boundaries, wet centers and narrow unsupported slivers are rejected, not represented as dry ground',()=>{
  const oldvale=BR_MAPS[0],city=BR_MAPS[1];
  assert.equal(brCarBounds(oldvale,-351.5,-345.5),false);
  assert.equal(brCarBounds(city,244,104.5),false);
  assert.equal(brCarSupport(oldvale,2,1,26,(x,z)=>x===2&&z===1?18:24),null);
  assert.equal(brCarSupport(city,2,1,26,(x,z)=>x===2&&z===1?24:null),null);
  assert.deepEqual(brCarSupport(city,2,1,27,()=>25),{center:25,height:25,samples:9});
  assert.equal(brCarSupport(city,2,1,24,()=>26),null,'tall wall is not a drivable step');
  assert.deepEqual(brCarSupport(city,2,1,24,()=>25),{center:25,height:25,samples:9});
});
test('edge buffer keeps the Aventador bumper on terrain without blocking reverse or a dry descent',()=>{
  const city=BR_MAPS[1],old=BR_MAPS[0],reach=5.35*.5+.15;
  const shelf=x=>x<208?20:null;
  assert.equal(brCarLeadClear(city,205.1,104.5,20,1,0,reach,shelf),true);
  assert.equal(brCarLeadClear(city,205.2,104.5,20,1,0,reach,shelf),false);
  assert.equal(brCarLeadClear(city,205.2,104.5,20,-1,0,reach,shelf),true);
  assert.equal(brCarLeadClear(city,205.2,104.5,20,1,0,reach,()=>15),true);
  assert.equal(brCarLeadClear(old,-349.5,-344,26,-1,0,reach,()=>26),false);
  assert.equal(brCarLeadClear(old,-349,-344,26,-1,0,reach,()=>18),false);
});
test('BR chase view clips to the near side of a wall, but does not change a clear camera path',()=>{
  const from={x:0,y:21,z:0},to={x:10,y:24,z:0};
  assert.equal(brChaseFraction(from,to,()=>false),1);
  const wall=brChaseFraction(from,to,(x,y)=>x>=3&&x<4&&y>20);
  assert.ok(wall>.20&&wall<.3,'camera does not pass through the wall');
  assert.ok(brChaseFraction(from,to,(x,y,z)=>x>=3&&x<4&&z>.12)<.3,'near clip plane corner is clear');
});
test('the two actual BR packs keep usable land but reject the reported sea and empty shelf approaches',()=>{
  const [oldvale,city]=BR_MAPS,old=usePacked(readMap(oldvale)),urban=usePacked(readMap(city));
  assert.ok(brCarSupport(oldvale,-347.5,-345.5,26,old));
  assert.equal(brCarSupport(oldvale,-353.16,-345.5,26,old),null);
  assert.ok(brCarSupport(city,202.5,104.5,20,urban));
  assert.equal(urban(208.5,104.5,20),null);
  assert.equal(brCarSupport(city,208.5,104.5,20,urban),null);
});
test('Meridian east service road physically follows the existing flat parking lot, stays clear of the drop and adds edge cues',()=>{
  const city=BR_MAPS[1],chunks=readMap(city);
  const result=prepareBrServiceRoad(chunks,city,B);
  assert.deepEqual(result,{road:785,stripes:24,posts:4});
  const follow=[];
  const {bend,middle,radius,floor,cliff}=MERIDIAN_LOOP;
  for(let x=154.5;x<=bend;x+=.5)follow.push([x,middle-radius]);
  for(let i=1;i<=60;i++){const a=Math.PI*i/60;follow.push([bend+Math.sin(a)*radius,middle-Math.cos(a)*radius]);}
  for(let x=bend-.5;x>=154.5;x-=.5)follow.push([x,middle+radius]);
  const support=usePacked(chunks);
  for(const [x,z] of follow){
    assert.ok(x<cliff-12.9&&meridianRoadLine(x,z));
    assert.ok([B.ASPHALT,B.ROAD_YELLOW].includes(read(chunks,x,floor-1,z)));
    assert.equal(brCarSupport(city,x,z,floor+.02,support)?.height,floor);
    for(let y=floor;y<floor+3;y++)assert.equal(read(chunks,x,y,z),B.AIR);
  }
  for(const z of [100,109,118,127]){
    assert.equal(read(chunks,cliff-5,floor,z),B.STEEL);
    assert.equal(read(chunks,cliff-5,floor+1,z),B.ROAD_YELLOW);
    assert.equal(read(chunks,cliff,floor-1,z),B.AIR,'the road does not pave the void');
  }
  for(const z of [104.5,124.5]){
    assert.equal(read(chunks,153.5,floor-1,z),B.COBBLE);
    assert.equal(read(chunks,154.5,floor-1,z),B.ASPHALT);
  }
});
test('road patch skips other maps and never partly paves a damaged route',()=>{
  const city=BR_MAPS[1],chunks=readMap(city);
  assert.equal(prepareBrServiceRoad(chunks,BR_MAPS[0],B),null);
  const x=181,z=104,c=chunkAt(chunks,x,z),cell=(x&15)+(z&15)*16;
  c.data[cell+19*256]=B.AIR;
  assert.equal(prepareBrServiceRoad(chunks,city,B),null);
  assert.notEqual(read(chunks,165.5,19,104.5),B.ASPHALT);
});

test('the three BR street links are solid, clear and visibly paved across the real packs',()=>{
  for(const map of BR_MAPS){
    const chunks=readMap(map);
    prepareBrServiceRoad(chunks,map,B);
    const roads=BR_DRIVE_ROADS[map.id];
    assert.deepEqual(prepareBrDrivingRoads(chunks,map,B),roads.map(({name,x0,x1,z0,z1})=>
      ({name,cells:(x1-x0+1)*(z1-z0+1),length:x1-x0+1,width:z1-z0+1})));
    const ground=usePacked(chunks);
    for(const {name,x0,x1,z0,z1,floor} of roads){
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        assert.ok([B.ASPHALT,B.ROAD_WHITE,B.ROAD_YELLOW].includes(read(chunks,x,floor-1,z)),name);
        assert.ok(![B.AIR,B.WATER].includes(read(chunks,x,floor-2,z)),name);
        for(let y=floor;y<floor+3;y++)assert.equal(read(chunks,x,y,z),B.AIR,name);
      }
      for(let x=x0+.5;x<x1+1;x+=.5){
        assert.equal(brCarSupport(map,x,(z0+z1+1)/2,floor+.05,ground)?.center,floor,name);
      }
    }
  }
});
test('the new avenue skips a damaged packed lane rather than paving across a hole',()=>{
  const city=BR_MAPS[1],chunks=readMap(city);
  const chunk=chunkAt(chunks,3,-19);
  const col=(3&15)+16*(-19&15);
  for(let y=0;y<chunk.height;y++)chunk.data[col+256*y]=B.AIR;
  assert.deepEqual(prepareBrDrivingRoads(chunks,city,B),[]);
  assert.notEqual(read(chunks,8,19,-19),B.ASPHALT);
});
test('all 28 car bays and both tank pads have an unobstructed dry 25m departure on the authored heading',()=>{
  for(const baseMap of BR_MAPS){
    const map=withMeridianEast(baseMap);
    const chunks=readMap(map),ground=usePacked(chunks);
    prepareBrServiceRoad(chunks,map,B);
    prepareBrDrivingRoads(chunks,map,B);
    if(map.eastDistrict)assert.ok(prepareMeridianEast(chunks,map,B));
    const {carSpots,rareSpawns}=fleetSites[map.id];
    assert.equal(carSpots.length,14);
    const tank=rareSpawns.tank;
    const spots=[...carSpots,[tank.x,tank.z,tank.yaw]];
    for(const [i,[x,z,yaw]] of spots.entries()){
      const label=map.id+' vehicle '+i;
      const isTank=i===14, half=isTank?4:2;
      const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
      const h=ground(x,z,map.maxY+12);
      assert.ok(h>map.waterY&&h<=(map.id==='oldvale'?31:22),label);
      if(isTank)assert.equal(h,Math.floor(tank.y),label);
      let precedingFloor;
      for(let d=-4;d<=25;d+=.5){
        const cx=x+dx*d,cz=z+dz*d,ht=ground(cx,cz,map.maxY+12);
        assert.ok(ht>map.waterY&&ht<=(map.id==='oldvale'?32:22),label+' centered '+d);
        assert.ok(precedingFloor===undefined||Math.abs(ht-precedingFloor)<=1,label+' grade '+d);
        precedingFloor=ht;
        assert.ok(brCarSupport(map,cx,cz,ht+.04,ground),label+' physical support');
        for(let side=-half;side<=half;side++){
          const tx=cx-dz*side,tz=cz+dx*side,dy=ground(tx,tz,map.maxY+12);
          assert.ok(dy>map.waterY&&Math.abs(dy-ht)<=1,label+' shoulder '+d+'/'+side);
          for(let y=dy;y<dy+3;y++)assert.equal(read(chunks,tx,y,tz),B.AIR,label+' headroom');
        }
        if(d>=0)for(const [j,[ox,oz]] of spots.entries()){
          if(j!==i)assert.ok(Math.hypot(cx-ox,cz-oz)>=(isTank||j===14?3:3.8),label+' ahead of '+j);
        }
      }
    }
  }
});
