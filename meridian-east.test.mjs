import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {B} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {reshapeCompounds} from './js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';
import {brCarBounds,brCarLeadClear,brCarSupport,packedCarFloor} from './js/br-car-support.js';
import {advanceZone,createZoneState} from './js/br-zone.js';
import {MERIDIAN_EAST,QUAY_CURB,withMeridianEast,prepareMeridianEast,meridianEastRoad,brMapContains,clampBrArea,meridianZone,meridianHeavyFloor} from './js/br-meridian-east.js';

const plain=BR_MAPS.find(x=>x.id==='cheminecraft'),map=withMeridianEast(plain);
const key=(x,z)=>(Math.floor(x)>>4)+','+(Math.floor(z)>>4);
const slot=(x,z)=>(Math.floor(x)&15)+(Math.floor(z)&15)*16;
function imported(){
  const b=gunzipSync(readFileSync(plain.packUrl)),chunks=new Map();
  let i=24;
  for(let z=0;z<b.readUInt32LE(16);z++)for(let x=0;x<b.readUInt32LE(12);x++){
    const h=b.readUInt16LE(i);i+=2;
    chunks.set(x+b.readInt32LE(4)+','+(z+b.readInt32LE(8)),{height:h,data:b.subarray(i,i+h*256)});i+=h*256;
  }
  reshapeCompounds(chunks,map,B);
  prepareBrServiceRoad(chunks,map,B);
  prepareBrDrivingRoads(chunks,map,B);
  return chunks;
}
const prepared=imported(),stats=prepareMeridianEast(prepared,map,B);
const block=(x,y,z,c=prepared)=>c.get(key(x,z))?.data[slot(x,z)+y*256]??B.AIR;
const floor=(x,z,y)=>packedCarFloor(prepared.get(key(x,z))?.data,slot(x,z),y,B);

test('East Quay is opted into for Meridian only, appended without overwriting an unsafe approach',()=>{
  assert.deepEqual(stats,{links:432,columns:5376,added:30});
  assert.equal(plain.eastDistrict,undefined);
  assert.equal(withMeridianEast(map),map);
  assert.equal(withMeridianEast(BR_MAPS[0]),BR_MAPS[0]);
  assert.ok(map.pois.some(p=>p.name==='MERIDIAN EAST QUAY'));
  assert.equal(prepareMeridianEast(prepared,plain,B),null);
  const c=imported(),k=key(199,104);
  c.get(k).data[slot(199,104)+20*256]=B.STEEL;
  assert.equal(prepareMeridianEast(c,map,B),null);
  assert.equal(c.size,600);
  assert.equal(block(240,19,104,c),B.AIR);
});

test('both nine-wide East Quay arms and their turnaround are supported through the old seams',()=>{
  const surface=new Set([B.ASPHALT,QUAY_CURB,B.ROAD_YELLOW]);
  for(let x=184;x<=266;x++)for(const z0 of [100,120])for(let z=z0;z<z0+9;z++){
    assert.ok(surface.has(block(x,19,z)),x+','+z);
    assert.equal(block(x,20,z),B.AIR,x+','+z);
    assert.equal(block(x,21,z),B.AIR,x+','+z);
    assert.notEqual(block(x,18,z),B.AIR,x+','+z);
  }
  for(let i=0;i<=120;i++){
    const a=i*Math.PI/120, x=MERIDIAN_EAST.bend+Math.sin(a)*10,z=114.5-Math.cos(a)*10;
    assert.ok(meridianEastRoad(x,z));
    assert.equal(brCarSupport(map,x,z,20,floor)?.samples,9);
  }
  for(const z of [104.5,124.5])for(let x=184.5;x<266;x+=.5){
    assert.equal(brCarSupport(map,x,z,20,floor)?.height,20);
    assert.ok(brCarLeadClear(map,x,z,20,+1,0,5,floor));
    assert.ok(brCarLeadClear(map,x,z,20,-1,0,5,floor));
  }
  assert.ok(brCarBounds(map,291,129));
  assert.ok(!brCarBounds(map,305,129));assert.ok(!brCarBounds(map,290,94));
  assert.ok(!brCarBounds(map,-280,129));
  assert.equal(brCarLeadClear(map,300,134,20,1,0,5,floor),false);
  assert.equal(floor(310,134,20),null);
  assert.equal(block(303,20,134),B.STEEL);
  assert.equal(block(249,36,99),B.NEON_GOLD);
  assert.equal(block(294,41,102),B.NEON_GOLD);
  for(const z of [100,104,108,120,124,128])for(let y=20;y<29;y++)assert.equal(block(250,y,z),B.AIR);
  assert.equal(block(246,25,135),B.GLASS);
  const [x,z]=clampBrArea(map,275,78,8);
  assert.ok(brMapContains(map,x,z,8));
  for(const [cx,cz,spread] of map.lootZones.slice(-3)){
    for(let x=cx-spread;x<=cx+spread;x++)for(let z=cz-spread;z<=cz+spread;z++)assert.equal(floor(x,z,64),20,x+','+z);
  }
});

test('Quay hardscape does not trigger automatic tree rows and retains planted beds',()=>{
  const {minX,maxX,minZ,maxZ,floor:grade}=MERIDIAN_EAST;
  let automatic=0, concrete=0, trees=0;
  for(let z=minZ;z<maxZ;z++)for(let x=minX;x<maxX;x++){
    const base=block(x,grade-1,z);
    if(base===B.SIDEWALK)automatic++;
    if(base===B.CONCRETE)concrete++;
    if(block(x,grade,z)===B.BIRCH_LOG)trees++;
  }
  assert.equal(automatic,0);
  assert.ok(concrete>1200);
  assert.equal(trees,5);
  assert.equal(block(184,19,104),B.ROAD_YELLOW);
  assert.equal(block(240,19,100),QUAY_CURB);
});

test('heavy vehicles get packed support only inside the authored quay road beds',()=>{
  for(const z of [104.5,124.5])for(let x=206.5;x<=269;x+=.5){
    assert.equal(meridianHeavyFloor(map,x,z,20,floor),20);
  }
  assert.equal(meridianHeavyFloor(map,302.5,134,20,floor),null);
  assert.equal(meridianHeavyFloor(map,310,134,20,floor),null);
  assert.equal(meridianHeavyFloor(map,231,121,20,(x,z,y)=>x>231?null:floor(x,z,y)),null);
});

test('Meridian opening ring covers the quay and every nested target and delivery has packed support',()=>{
  const policy=meridianZone(map,floor);
  assert.deepEqual([policy.x,policy.z],[24,-19]);
  const {minX,maxX,minZ,maxZ}=MERIDIAN_EAST;
  const corners=[[minX,minZ],[maxX,minZ],[minX,maxZ],[maxX,maxZ],[-240,-160],[240,160]];
  for(const [x,z] of corners)assert.ok(Math.hypot(x-policy.x,z-policy.z)<=map.zoneStartR);
  const finishes=new Set();
  for(let seed=1;seed<=64;seed++){
    const state=createZoneState(seed,map.zoneStartR,policy);
    for(let i=0;i<480;i++){
      const {cur,next}=state;
      assert.ok(policy.accept(next.x,next.z));
      assert.ok(Math.hypot(cur.x-next.x,cur.z-next.z)+next.r<=cur.r+.0001);
      const evt=advanceZone(state,1);
      if(evt.airDrop)assert.ok(policy.accept(evt.airDrop.x,evt.airDrop.z));
    }
    assert.equal(state.cur.r,12);
    finishes.add(Math.round(state.cur.x)+','+Math.round(state.cur.z));
  }
  assert.ok(finishes.size>40);
});
