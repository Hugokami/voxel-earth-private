import test from 'node:test';
import * as T from 'three';
import {buildChunkGeometry} from './js/mesher.js';
import {contourBorder} from './js/landscape-mesh.js';
import {edgeColumns} from './js/architecture.js';
import {BR_CLEAR_WINDOWS,brClearGlazing} from './js/br-clear-glass.js';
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
import {applyOldvaleCompoundRefit} from './js/oldvale-compound-refit.js';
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
    applyMeridianCityRoads,applyOldvaleCompoundRefit,sameCreativeMeridianShop,sameMeridianCityRoads,sameBrMeridianRowhouse,
    Response,DecompressionStream,DataView,Uint8Array,Map,console,importedChunks,
    fetch(url){loads.push(url);return new Response(readFileSync(new URL(url,import.meta.url)));},
    activeCustomMap:null,activeCreativeApron:null,creativeTowerLiftTerrain:false,creativeLightworksTerrain:false,creativeLightworksFreight:false,creativeOpenTerrain:false,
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

function windowPoint({x,y,z,nx,nz},u,v){
  return [x+Math.abs(nz)*u,y+v,z+Math.abs(nx)*u];
}
function nativeMeshes(g){
  const material=new T.MeshBasicMaterial({side:T.DoubleSide});
  const opaque=new T.BufferGeometry(),pane=new T.BufferGeometry();
  opaque.setAttribute('position',new T.BufferAttribute(g.pos,3));
  opaque.setIndex(new T.BufferAttribute(g.ind,1));
  pane.setAttribute('position',new T.BufferAttribute(g.panes,3));
  return {opaque:new T.Mesh(opaque,material),pane:new T.Mesh(pane,material)};
}

test('surveyed Meridian panes transmit view in both directions but preserve native ray and voxel cover',async()=>{
  const {world,read,importedChunks}=nativeLoader();
  const map=world.map(meridian);
  await world.activate(map);
  const windowCells=new Map();
  for(const b of BR_CLEAR_WINDOWS.cheminecraft)for(let u=0;u<b.width;u++)for(let v=0;v<b.height;v++){
    const [x,y,z]=windowPoint(b,u,v);
    assert.equal(read(x,y,z),B.MERIDIAN_FROST,b.id);
    for(const d of [-2,-1,1,2]){
      assert.equal(read(x+d*b.nx,y,z+d*b.nz),B.AIR,b.id+' has real air in front and behind');
      assert.ok([B.GRASS,B.STONE,B.SIDEWALK].includes(read(x+d*b.nx,19,z+d*b.nz)),b.id+' dry support');
      if(Math.abs(d)===2)assert.equal(read(x+d*b.nx,20,z+d*b.nz),B.AIR,b.id+' reachable standing point beyond either sill');
    }
    const key=(x>>4)+','+(z>>4);
    if(!windowCells.has(key))windowCells.set(key,[]);
    windowCells.get(key).push({b,x,y,z});
  }
  assert.equal(windowCells.size,5);
  const traceStart=main.indexOf('function traceVoxels(');
  const traceSource=main.slice(traceStart,main.indexOf('function raycastVoxel(',traceStart));
  const solidSource=main.match(/^function isStaticVoxelSolid.*$/m)?.[0];
  assert.ok(traceStart>=0&&solidSource);
  const trace=runInNewContext(traceSource+'\n'+solidSource+'\n(origin,dir)=>traceVoxels(origin,dir,3,isStaticVoxelSolid)',{B,getBlock:read});
  let count=0,oldTriangles=0,newTriangles=0;
  for(const [key,points] of windowCells){
    const [cx,cz]=key.split(',').map(Number),chunk=importedChunks.get(key),copy=chunk.data.slice();
    const make=(br,far=false,coarse=false)=>buildChunkGeometry(cx,cz,chunk.data,chunk.height,read,far,coarse,new Map(),map.id,
      contourBorder(cx,cz,k=>importedChunks.get(k)?.data),br,null,Boolean(br));
    const before=make(0),after=make(1),high=make(2);
    assert.deepEqual(chunk.data,copy,'resident collision bytes were never mutated');
    assert.equal(after.panes.length-before.panes.length,points.length*18);
    assert.deepEqual(after.panes,high.panes,'all graphics presets show the exact same surveyed panes');
    assert.deepEqual(make(1,true).panes,make(0,true).panes,'old far appearance kept');
    assert.deepEqual(make(1,true,true).panes,make(0,true,true).panes,'no horizon panes added');
    const base=nativeMeshes(before),view=nativeMeshes(after);
    oldTriangles+=before.ind.length/3;newTriangles+=after.ind.length/3+points.length*2;
    for(const {b,x,y,z} of points){
      count++;
      for(const side of [-1,1]){
        const origin=new T.Vector3(x+.5+side*b.nx*1.27,y+.43,z+.5+side*b.nz*1.27);
        const rayDir=new T.Vector3(-side*b.nx,0,-side*b.nz);
        const ray=new T.Raycaster(origin,rayDir,0,2.1);
        assert.ok(ray.intersectObject(base.opaque).length,b.id+' old opaque face at the clear cell');
        assert.equal(ray.intersectObject(view.opaque).length,0,b.id+' no opaque shell hides the pane');
        assert.ok(Math.abs(ray.intersectObject(view.pane)[0]?.distance-1.27)<1e-5,b.id+' true glass plane at its depth');
        assert.deepEqual(Array.from(trace(origin,rayDir).hit),[x,y,z],b.id+' existing game ray still sees cover');
      }
    }
  }
  assert.equal(count,28);
  assert.ok(newTriangles<=oldTriangles,'glass adds no combined triangle budget after removing opaque window faces');
});

test('native thin Oldvale pane geometry is unchanged and the BR material is a single translucent pass',async()=>{
  const {world,read,importedChunks}=nativeLoader();
  await world.activate(world.map(oldvale));
  // Native imported thin window along the Bellworks upper facade.
  const [cx,cz]=[-2,-12],chunk=importedChunks.get(cx+','+cz);
  assert.ok(chunk?.data.includes(B.GLASS),'sample includes an existing real pane, not a painted masonry band');
  const make=br=>buildChunkGeometry(cx,cz,chunk.data,chunk.height,read,false,false,new Map(),oldvale.id,contourBorder(cx,cz,k=>importedChunks.get(k)?.data),br,null,Boolean(br));
  assert.deepEqual(make(1).panes,make(0).panes);
  assert.match(main,/new THREE.MeshBasicMaterial\(\{color:0x94aeb0,transparent:true,opacity:\.27,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true\}\)/);
  assert.match(main,/new THREE.Mesh\(geo, activeCustomMap\?\.brFacade\?brPaneMat:paneMat\)/);
});

test('unapproved, backed, damp or unsupported matching cells never gain holes',()=>{
  const b=BR_CLEAR_WINDOWS.cheminecraft[0],[x,y,z]=windowPoint(b,0,0),cx=x>>4,cz=z>>4;
  const map=new Map(),write=(x,y,z,id)=>map.set([x,y,z].join(),id);
  const read=(lx,y,lz)=>map.get([lx+cx*16,y,lz+cz*16].join())??B.AIR;
  write(x,y,z,B.MERIDIAN_FROST);write(x+1,y,z,B.MERIDIAN_FROST);write(x+2,y,z,B.MERIDIAN_FROST);
  for(let d=0;d<3;d++){
    write(x+d,y-2,z-1,B.STONE);write(x+d,y-2,z+1,B.STONE);write(x+d,y+3,z-1,B.STONE);
  }
  const index=(x&15)+(z&15)*16+y*256;
  assert.equal(brClearGlazing(cx,cz,'cheminecraft',read)?.has(index),true);
  assert.equal(brClearGlazing(cx,cz,'cheminecraft',read)?.has(index+2),false,'extra glazed voxel is not surveyed');
  write(x,y,z,B.BRICK);
  assert.equal(brClearGlazing(cx,cz,'cheminecraft',read)?.has(index),false,'painted solid masonry never converts');
  write(x,y,z,B.MERIDIAN_FROST);write(x,y,z-1,B.CONCRETE);
  assert.equal(brClearGlazing(cx,cz,'cheminecraft',read)?.has(index),false,'sealed cavity stays opaque');
  write(x,y,z-1,B.AIR);write(x,y,z+1,B.WATER);
  assert.equal(brClearGlazing(cx,cz,'cheminecraft',read)?.has(index),false,'wet face does not convert');
  write(x,y,z+1,B.AIR);write(x,y-2,z-1,B.AIR);
  assert.equal(brClearGlazing(cx,cz,'cheminecraft',read)?.has(index),false,'unknown packed neighbor without support cannot convert');
  assert.equal(brClearGlazing(cx,cz,'oldvale',read),null);
});

test('real worker transfers render panes separately from unchanged BR voxel storage',async()=>{
  const {world,importedChunks}=nativeLoader();
  await world.activate(world.map(meridian));
  const cx=11,cz=6,source=importedChunks.get(cx+','+cz).data;
  const previous=globalThis.self,result=[];
  try{
    globalThis.self={postMessage:(message,transfers)=>result.push({message,transfers})};
    await import('./js/chunk-worker.js');
    const worker=globalThis.self;
    worker.onmessage({data:{type:'customMap',active:true,waterY:19}});
    for(const brFacade of [0,1])worker.onmessage({data:{
      type:'build',cx,cz,imported:source.slice(),region:meridian.id,brFacade,
      border:contourBorder(cx,cz,k=>importedChunks.get(k)?.data),
      edges:edgeColumns(cx,cz,k=>importedChunks.get(k)?.data)
    }});
  }finally{
    if(previous===undefined)delete globalThis.self;else globalThis.self=previous;
  }
  assert.equal(result.length,2);
  const [before,after]=result.map(({message})=>message);
  assert.equal(before.type,'built');
  assert.equal(after.type,'built');
  assert.deepEqual(after.data,source);
  assert.deepEqual(before.data,after.data);
  assert.equal(after.geo.panes.length-before.geo.panes.length,12*18,'two real shopfronts, even at their chunk edge');
  assert.ok(result[1].transfers.includes(after.geo.panes.buffer));
  assert.notEqual(after.geo.panes.buffer,after.data.buffer);
});
