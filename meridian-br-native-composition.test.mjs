import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {B} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {fleetSites} from './js/fleet-sites.js';
import {reshapeCompounds} from './js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';
import {withMeridianEast,prepareMeridianEast,QUAY_CURB} from './js/br-meridian-east.js';
import {withBrEntryways,prepareBrEntryways,isBrEntrywayDoor} from './js/br-entryways.js';
import {prepareMeridianDoors} from './js/meridian-doors.js';
import {findBrJetpackStash} from './js/br-jetpack.js';
import {applyCreativeMeridianShop,sameCreativeMeridianShop} from './js/meridian-shop-world.js';
import {BR_MERIDIAN_ROWHOUSE_PILOT,withBrMeridianRowhouse,applyBrMeridianRowhouse,
  sameBrMeridianRowhouse,appliedBrMeridianHouses} from './js/meridian-br-rowhouse.js';
import {withMeridianCityRoads,applyMeridianCityRoads,sameMeridianCityRoads,appliedMeridianCityRoads}
  from './js/meridian-br-city-roads.js';

const main=readFileSync(new URL('js/main.js',import.meta.url),'utf8');
const launch=main.match(/function launchBattleRoyale\(/)?.index;
const config=main.slice(main.indexOf('    activeBrMap=',launch),main.indexOf('    creativeSandbox?.stop();',launch));
const packed=main.slice(main.indexOf('async function loadImportedPack('),main.indexOf('function ensureCityPack('));
const oldvale=BR_MAPS[0],meridian=BR_MAPS.find(m=>m.id==='cheminecraft');
const ids=['br-glass-verge-rowhouse','br-glass-verge-shop','br-glass-verge-court','br-glass-verge-corner'];
const roads={revision:1,streets:18,surveyedColumns:20017,painted:19692,filled:541,chunks:189};
const paths=[[171,101],[180,101],[187,101],[192,102]];

function nativeLoader(){
  const importedChunks=new Map(),loads=[],bakes=[];
  assert.ok(config.includes('activeBrMap=')&&packed.includes('activateCustomWorldPack'),'read real launcher configuration and loader');
  const env={
    B,BR_MAPS,fleetSites,withMeridianEast,withBrEntryways,withMeridianCityRoads,withBrMeridianRowhouse,
    BR_MERIDIAN_ROWHOUSE_PILOT,reshapeCompounds,prepareBrServiceRoad,prepareBrDrivingRoads,
    prepareMeridianEast,prepareBrEntryways,prepareMeridianDoors,applyCreativeMeridianShop,applyBrMeridianRowhouse,
    applyMeridianCityRoads,sameCreativeMeridianShop,sameMeridianCityRoads,sameBrMeridianRowhouse,
    Response,DecompressionStream,DataView,Uint8Array,Map,console,importedChunks,
    fetch(url){loads.push(url);return new Response(readFileSync(new URL(url,import.meta.url)));},
    activeCustomMap:null,activeCreativeApron:null,creativeTowerLiftTerrain:false,creativeOpenTerrain:false,
    pendingMeshUploads:new Map(),loadedChunks:new Map(),invalidChunkBuilds:new Set(),stalePackChunks:new Set(),
    workerInFlight:new Set(),roomDetails:{reset(){}},postAllWorkers(){},lastCenterCX:0,
    wuwaMinimap:{bakeFromImported(_chunks,map){bakes.push(map);}},
  };
  const world=runInNewContext(`${packed}
    ({map(mapCfg){let activeBrMap;${config}return activeBrMap;},activate:activateCustomWorldPack})`,env);
  const read=(x,y,z)=>importedChunks.get((x>>4)+','+(z>>4))?.data[(x&15)+(z&15)*16+y*256]??B.AIR;
  return {world,read,loads,bakes,importedChunks};
}

test('native Meridian launch and warm repeat deploy the four existing houses and city roads together',async()=>{
  const {world,read,loads,bakes,importedChunks}=nativeLoader();
  const cold=world.map(meridian);
  await world.activate(cold);
  const plots=appliedBrMeridianHouses(cold);
  assert.deepEqual(plots.map(p=>p.id),ids);
  assert.deepEqual(appliedMeridianCityRoads(cold),roads);
  assert.equal(cold.brOpenEntries.length,8);
  for(const [x,z] of paths){
    assert.ok([B.ASPHALT,B.ROAD_WHITE,B.ROAD_YELLOW,QUAY_CURB].includes(read(x,19,z)));
    assert.equal(read(x,20,z),B.AIR);
  }
  for(const plot of plots)for(const {id,x,y,z,nx,width,height} of plot.openings){
    assert.ok(cold.brOpenEntries.some(e=>e.id===id));
    assert.ok(isBrEntrywayDoor(cold,{x,y,z,ax:nx===0?1:0,width}));
    for(let yUp=0;yUp<height;yUp++)
      for(const side of [-.48,.48]){
        const u=Math.floor(x+(nx===0?side:0)),v=Math.floor(z+(nx===0?0:side));
        assert.equal(read(u,y+yUp,v),B.AIR,id);
      }
  }
  for(const [x,z,y] of meridian.interiorLootSpots){
    assert.notEqual(read(x,Math.floor(y)-1,z),B.AIR,'authored loot retains support');
    assert.equal(read(x,Math.floor(y),z),B.AIR,'authored loot is not covered by either overlay');
  }
  const solid=(x,y,z)=>![B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES].includes(read(x,y,z));
  const ground=(x,z)=>{
    for(let y=meridian.maxY+12;y>=0;y--)if(solid(Math.floor(x),y,Math.floor(z)))return y+1;
    return meridian.waterY;
  };
  assert.deepEqual(findBrJetpackStash(cold,ground,solid),{name:'East Campus',x:138.5,y:20,z:15.5});
  const sample=importedChunks.get('11,4');
  const warm=world.map(meridian);
  assert.deepEqual(appliedBrMeridianHouses(warm),[],'do not leak preflight state into a new launch');
  await world.activate(warm);
  assert.deepEqual(loads,[meridian.packUrl],'no extra terrain load on warm re-entry');
  assert.equal(importedChunks.get('11,4'),sample);
  assert.strictEqual(bakes.at(-1),warm);
  assert.strictEqual(appliedBrMeridianHouses(warm),plots);
  assert.strictEqual(appliedMeridianCityRoads(warm),appliedMeridianCityRoads(cold));
  assert.deepEqual(warm.brOpenEntries,cold.brOpenEntries);
});

test('native map change does not leak Meridian houses or city roads into Oldvale',async()=>{
  const {world,loads}=nativeLoader();
  await world.activate(world.map(meridian));
  const other=world.map(oldvale);
  await world.activate(other);
  assert.deepEqual(loads,[meridian.packUrl,oldvale.packUrl]);
  assert.deepEqual(appliedBrMeridianHouses(other),[]);
  assert.equal(appliedMeridianCityRoads(other),null);
  assert.deepEqual(other.brOpenEntries.map(e=>e.id),['bellworks-north','sunset-keep-south']);
});
