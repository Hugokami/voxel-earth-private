import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {B,CHUNK,getTerrainInfo,computeBlockWithInfo} from './js/world.js';
import {getMetropolisInteriorTerrain,getMetropolisInteriorBlock} from './js/metropolis-building-interiors.js';

const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
const activation=source.slice(source.indexOf('async function activateCustomWorldPack('),source.indexOf('function ensureCityPack('));
const options={creativeMetropolis:{terrain:getMetropolisInteriorTerrain,block:getMetropolisInteriorBlock,liftShaft:true}};
const shaftCell=[20,25,30];

function rig({sandboxSession=false,ruralWorld=false,landscape=null,prepareMode='ready',freightMode='ready'}={}){
  const calls={prepare:0,reset:0,freight:0,lightworksReset:0,warnings:[],disposed:[],posted:[]};
  const box={sandboxSession,ruralWorld,landscape,creativeTowerLiftTerrain:false,creativeOpenTerrain:false,
    creativeLightworksTerrain:false,creativeLightworksFreight:false,
    activeCustomMap:null,activeCreativeApron:null,importedChunks:new Map([['1,1',{}]]),
    loadedChunks:new Map([['1,1',{}]]),pendingMeshUploads:new Map([['1,1',{}]]),
    workerInFlight:new Set(['2,1']),invalidChunkBuilds:new Set(),stalePackChunks:new Set(['3,1']),
    lastCenterCX:0,B,creativeTerrain:getTerrainInfo,creativeBlock:computeBlockWithInfo,
    getTerrainInfo,computeBlockWithInfo,roomDetails:{reset(){}},
    creativeTowerLift:{resetSession(){calls.reset++;}},
    creativeLightworks:{resetSession(){calls.lightworksReset++;}},
    prepareCreativeLightworks(){
      assert.equal(box.creativeLightworksFreight,false);
      calls.freight++;
      if(freightMode==='throws')throw Error('no freight cabin');
      return freightMode==='ready';
    },
    prepareCreativeTowerLift(){
      assert.equal(box.creativeTowerLiftTerrain,false);
      calls.prepare++;
      if(prepareMode==='throws')throw Error('no cabin model');
      return prepareMode==='ready';
    },
    disposeChunk(id){calls.disposed.push(id);box.loadedChunks.delete(id);},
    postAllWorkers(msg){calls.posted.push(msg);},loadImportedPack:async()=>true,
    wuwaMinimap:{resetDefaultMap(){},async bakeFromImported(){}},
    console:{warn(...args){calls.warnings.push(args);}}
  };
  const activate=runInNewContext(activation+'\nactivateCustomWorldPack;',box);
  const currentVoxel=()=>{const [x,y,z]=shaftCell;return box.computeBlockWithInfo(x,y,z,box.getTerrainInfo(x,z));};
  return {box,activate,currentVoxel,calls};
}

test('actual mode switch prepares the dynamic safety gates before unsealing and clears reused geometry',async()=>{
  const r=rig();
  await r.activate(null,options);
  assert.equal(r.calls.prepare,1);
  assert.equal(r.box.creativeOpenTerrain,true);
  assert.equal(r.box.creativeTowerLiftTerrain,true);
  assert.equal(r.currentVoxel(),B.AIR);
  assert.deepEqual(r.calls.disposed,['1,1']);
  assert.equal(r.box.importedChunks.size,0);
  assert.equal(r.box.pendingMeshUploads.size,0);
  assert.ok(r.box.invalidChunkBuilds.has('2,1'));
  assert.equal(r.box.stalePackChunks.size,0);
  await r.activate({id:'oldvale',packUrl:'pack.bin.gz'},options);
  assert.equal(r.box.creativeOpenTerrain,false);
  assert.equal(r.box.creativeTowerLiftTerrain,false);
  assert.equal(r.calls.reset,1);
  assert.equal(r.calls.prepare,1,'pack request cannot construct a lift');
  assert.equal(r.box.getTerrainInfo,getTerrainInfo);
  assert.equal(r.box.computeBlockWithInfo,computeBlockWithInfo);
});

test('sealed stairs remain when construction fails or saved/Survival modes ignore an opt-in',async()=>{
  for(const prepareMode of ['throws','declined']){
    const r=rig({prepareMode});
    await r.activate(null,options);
    assert.equal(r.calls.prepare,1);
    assert.equal(r.box.creativeOpenTerrain,true);
    assert.equal(r.box.creativeTowerLiftTerrain,false);
    assert.notEqual(r.currentVoxel(),B.AIR);
    assert.equal(r.calls.warnings.length,prepareMode==='throws'?1:0);
  }
  for(const guards of [{sandboxSession:true},{ruralWorld:true},{landscape:{}}]){
    const r=rig(guards);
    await r.activate(null,options);
    assert.equal(r.calls.prepare,0);
    assert.equal(r.box.creativeOpenTerrain,false);
    assert.equal(r.box.creativeTowerLiftTerrain,false);
  }
});

test('actual Quick Metropolis capability keeps freight sealed unless all safety hooks prepare',async()=>{
  const config={creativeMetropolis:{...options.creativeMetropolis,lightworks:true}};
  const cell=r=>r.box.computeBlockWithInfo(125,25,43,r.box.getTerrainInfo(125,43));
  for(const mode of ['ready','declined','throws']){
    const r=rig({freightMode:mode});
    await r.activate(null,config);
    assert.equal(r.calls.freight,1);
    assert.equal(r.box.creativeLightworksTerrain,true,'the site and separate stairs can remain even when cabin fails');
    assert.equal(r.box.creativeLightworksFreight,mode==='ready');
    assert.equal(cell(r),mode==='ready'?B.AIR:B.STEEL);
    await r.activate({id:'cheminecraft',packUrl:'pack.bin.gz'},config);
    assert.equal(r.calls.lightworksReset,1);
    assert.equal(r.box.creativeLightworksTerrain,false);
    assert.equal(r.box.creativeLightworksFreight,false);
  }
  for(const guard of [{sandboxSession:true},{ruralWorld:true},{landscape:{}}]){
    const r=rig(guard);await r.activate(null,config);
    assert.equal(r.calls.freight,0);
    assert.equal(r.box.creativeLightworksTerrain,false);
    assert.equal(r.box.creativeLightworksFreight,false);
  }
});

test('shipped worker shaft cells match canonical terrain in near, coarse and resident promotions with colliders ready',async()=>{
  const original=globalThis.self,replies=[];
  globalThis.self={postMessage:result=>replies.push(result)};
  try{
    await import('./js/chunk-worker.js');
    const send=data=>self.onmessage({data});
    const build=opts=>{
      send({type:'build',cx:1,cz:1,lodFar:false,lodCoarse:false,...opts});
      return replies.shift();
    };
    const read=(r,x,y,z)=>r.data[(x-CHUNK)+(z-CHUNK)*CHUNK+y*256];
    const enabled={creativeOpen:true,creativeTowerLift:true};
    const sealed=build({creativeOpen:true}),near=build(enabled),coarse=build({...enabled,lodFar:true,lodCoarse:true});
    assert.notEqual(read(sealed,...shaftCell),B.AIR);
    assert.equal(read(near,...shaftCell),B.AIR);
    assert.deepEqual(coarse.data,near.data);
    const promoted=build({...enabled,creativeOpenResident:true,imported:coarse.data.slice()});
    assert.deepEqual(promoted.geo.pos,near.geo.pos);
    assert.deepEqual(promoted.geo.ind,near.geo.ind);
    for(let y=20;y<176;y++)for(const x of [20,21,22])for(const z of [28,29,30,31]){
      const info=getMetropolisInteriorTerrain(x,z,true);
      assert.equal(read(near,x,y,z),getMetropolisInteriorBlock(x,y,z,info),[x,y,z].join(','));
    }
    const ordinary=build({});
    assert.deepEqual(build({creativeTowerLift:true}).data,ordinary.data,'a bare worker shaft flag is inert');
    const named={template:'Metropolis',seed:8,options:{interiors:1}};
    assert.deepEqual(build({...enabled,...named}).data,build(named).data);
    send({type:'customMap',active:true});
    assert.deepEqual(build(enabled).data,build({}).data);
    send({type:'customMap',active:false});
    assert.deepEqual(build({creativeOpen:true}).data,sealed.data,'no retained shaft after leaving the lift scene');
  }finally{globalThis.self=original;}
});
