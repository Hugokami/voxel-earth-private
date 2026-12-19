import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {BR_MAPS} from './js/custom-maps.js';import {B} from './js/world.js';
import {fleetSites} from './js/fleet-sites.js';
import {compounds,reshapeCompounds} from './js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';
import {withBrEntryways,prepareBrEntryways} from './js/br-entryways.js';
import {doorway} from './js/room-layout.js';
const cfg=BR_MAPS.find(x=>x.id==='oldvale'),map=withBrEntryways({...cfg,...fleetSites[cfg.id],brFacade:true});
const data=gunzipSync(readFileSync(new URL(map.packUrl,import.meta.url))),chunks=new Map();
const x0=data.readInt32LE(4),z0=data.readInt32LE(8),w=data.readUInt32LE(12),h=data.readUInt32LE(16);
let off=24;
for(let z=0;z<h;z++)for(let x=0;x<w;x++){
 const height=data.readUInt16LE(off);off+=2;
 chunks.set((x+x0)+','+(z+z0),{height,data:data.subarray(off,off+height*256)});off+=height*256;
}
reshapeCompounds(chunks,map,B);prepareBrServiceRoad(chunks,map,B);prepareBrDrivingRoads(chunks,map,B);
map.brOpenEntries=prepareBrEntryways(chunks,map,B);
const cell=(x,y,z)=>chunks.get((x>>4)+','+(z>>4))?.data?.[(x&15)+16*(z&15)+256*y]??B.AIR;
const pass=new Set([B.AIR,B.OAK_LEAVES,B.SPRUCE_LEAVES,B.RAIL,B.BOOST_RAIL,B.BRAKE_RAIL,B.REDSTONE,B.TORCH,B.REDSTONE_TORCH,B.PRESSURE_PLATE]);
const supported=(x,y,z)=>!pass.has(cell(x,y-1,z))&&cell(x,y-1,z)!==B.WATER;
const clear=(x,y,z)=>y>map.waterY&&supported(x,y,z)&&pass.has(cell(x,y,z))&&pass.has(cell(x,y+1,z));
const offsets=[[1,0],[-1,0],[0,1],[0,-1]];
function route(s){
 const q=[],seen=new Set(),seed=(x,y,z)=>{const k=[x,y,z].join();if(!seen.has(k)&&clear(x,y,z)){seen.add(k);q.push([x,y,z]);}};
 const {cx,cz,hx,hz,floor}=s;
 for(let x=cx-hx-4;x<=cx+hx+4;x++)for(let z=cz-hz-4;z<=cz+hz+4;z++){
  if(Math.abs(x-cx)<hx+3&&Math.abs(z-cz)<hz+3)continue;
  for(let y=floor-3;y<=floor+2;y++)seed(x,y,z);
 }
 for(let i=0;i<q.length;i++){
  const [x,y,z]=q[i];
  for(const [dx,dz] of offsets)for(const dy of [-1,0,1]){
   const a=x+dx,c=z+dz,b=y+dy;
   if(Math.abs(b-floor)>12||Math.abs(a-cx)>hx+4||Math.abs(c-cz)>hz+4)continue;
   if(dy>0&&!pass.has(cell(x,y+2,z))||dy<0&&!pass.has(cell(a,y+1,c)))continue;
   seed(a,b,c);
  }
 }
 return {seen,q};
}
const all=compounds(map);
test('five authored Oldvale compounds have street routes to all 26 protected interior loot anchors',()=>{
 assert.deepEqual(all.map(s=>s.name),['COPPER FOUNDRY','SUNSET KEEP','BELLWORKS','THE CLOISTER','CROWN WATCH']);
 assert.equal(map.lootZones.length,14);
 assert.equal(map.pois.length,11);
 assert.deepEqual(map.brOpenEntries.map(e=>e.id),['bellworks-north','sunset-keep-south']);
 const seenLoot=new Set();let ordinaryDoors=0;
 for(const s of all){
  const {cx,cz,hx,hz,floor}=s,{seen,q}=route(s);
  const supportedLevels=new Set(q.filter(([x,,z])=>Math.abs(x-cx)<hx&&Math.abs(z-cz)<hz).map(([,y])=>y));
  assert.ok(supportedLevels.has(floor+1),s.name);
  assert.ok(supportedLevels.has(floor+6),s.name+' upper storey via actual stair blocks');
  if(!s.hall)assert.ok(supportedLevels.has(floor+11),s.name+' roof via actual stair blocks');
  for(const sign of [-1,1])for(const d of [
   doorway(cx-2,floor+1,cz+sign*hz,1,0,cell),
   doorway(cx+sign*hx,floor+1,cz-1,0,1,cell)
  ]){
    if(!d)continue;
    ordinaryDoors++;
    assert.ok(seen.has([Math.floor(d.x),d.y,Math.floor(d.z)].join()),s.name+' recognized opening');
  }
  for(const [x,z,y] of map.interiorLootSpots){
   if(Math.abs(x-cx)>=hx||Math.abs(z-cz)>=hz)continue;
   const key=[x,Math.floor(y),z].join();
   assert.ok(seen.has(key),s.name+' protected loot at '+key);
   seenLoot.add([x,y,z].join());
  }
 }
 assert.equal(ordinaryDoors,19);
 assert.equal(seenLoot.size,26);
 assert.equal(seenLoot.size,map.interiorLootSpots.length);
});
const {Scene}=await import('three');
const {furnish}=await import('./js/room-details.js');
const surveyedWestAisle=c=>c.y===23&&c.x>=130&&c.x<=134&&c.z>=141&&c.z<=143;
const wall=(o,d,max)=>{
 for(let t=0;t<=max;t+=.018)if(!pass.has(cell(Math.floor(o.x+d.x*t),Math.floor(o.y+d.y*t),Math.floor(o.z+d.z*t))))return true;
 return false;
};
function westPass(config,flow,check,reservesFurniture){
 const rooms=furnish(new Scene(),cell,wall,undefined,{reservesFurniture});
 for(let m=2;m>=-2;m-=.25){
  const p={x:133.5+m*flow,y:23,z:142.5};
  assert.ok(clear(Math.floor(p.x),p.y,Math.floor(p.z)),'voxel threshold and immediate exit have real headroom');
  let cue='';
  for(let i=0;i<12;i++){rooms.update(p,config,true,.07);cue=rooms.physics.tick(p,true,.07,[],true);}
  check(rooms.physics,p,cue);
 }
}
test('Sunset Keep west door opens before the old furniture blocks it; reserving this aisle removes the block',()=>{
 let confirmed=false;
 const before={...map,brFacade:undefined,brEntrywaysRevision:undefined};
 westPass(before,1,(physics,p,cue)=>{
  if(p.x!==131.5)return;
  assert.equal(cue,'Close door','the leaf itself has opened before the blockage');
  assert.equal(physics.blocked(p.x,p.y,p.z,.28,1.72),true);
  confirmed=true;
 });
 assert.ok(confirmed);
 for(const flow of [-1,1])westPass(before,flow,(physics,p,cue)=>{
  if(p.x===133.5)assert.equal(cue,'Close door');
  assert.equal(physics.blocked(p.x,p.y,p.z,.28,1.72),false,JSON.stringify(p));
 },surveyedWestAisle);
});
