import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHUNK} from './js/world.js';
import {chunkDetail as defaultChunkDetail} from './js/chunk-streaming.js';
import {metroInteriorMeshChunk} from './js/metropolis-interior-mesh.js';

const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
function pick(start,end){
  const a=source.indexOf(start),b=source.indexOf(end,a+1);
  assert.ok(a>=0&&b>a,'missing production fixture boundary: '+start);
  return source.slice(a,b);
}
const code=[
  pick('function flushPendingMeshUploads','\ntry {\n  const workerCount'),
  pick('function applyBuiltChunk','\nfunction buildChunkNow'),
  pick('let lastCenterCX = Infinity','// Save-backed Creative is a separate world policy.'),
  pick('function updateInfiniteChunks','/* ============================================================\n   7. VERIFIED GLB'),
  'const reply=('+pick('    w.onmessage = ','    w.onerror = ').trim().replace(/^w\.onmessage = /,'').replace(/;$/,'')+');',
].join('\n');

// Keep the real queue, result handler, upload and detail thresholds. Stub only
// ambient rendering, neighboring resident meshes and controllable worker IO.
function scenario({creativeOpenTerrain=true,coarse=false,atPilot=true,cross=true,obsolete=false,alreadyPending=false}={}){
  const cx=atPilot?1:8,cz=1,key=cx+','+cz;
  const radius=coarse?22:14;
  const oldDistance=(coarse?21:13)+(cross?0:1);
  const getRenderRadii=()=>({foot:radius,flight:38,train:44});
  const streamPriority=()=>{throw Error('Unexpected streaming path')};
  const forwardChunks=streamPriority;
  const LEGACY_PLAY_BOUNDS={},activePlayBounds=()=>LEGACY_PLAY_BOUNDS,allowPlayChunk=()=>true;
  const activeCustomMap=null,brMatch=null,riding=null,ruralWorld=false;
  const vehicles={car:{speed:0}},state={mode:'foot',loading:false,px:(cx-oldDistance)*CHUNK,pz:cz*CHUNK};
  const compactDevice=false,roomDetails={changed(){}},importedChunks=new Map(),activeCreativeApron=null,modifiedBlocks=new Map();
  const creativeApronContains=()=>false,standardEarth=true;
  const chunkBuildQueue=[],loadedChunks=new Map(),windowChunks=new Set(),pendingMeshUploads=new Map();
  const stalePackChunks=new Set(),workerInFlight=new Set(),invalidChunkBuilds=new Set(),requests=[];
  const w={pending:new Set()},chunkWorkers=[w];
  let forwardStream=null,streamFocus=null;
  function disposeChunk(key){loadedChunks.delete(key);}
  function requestChunkBuild(cx,cz,lodFar,lodCoarse){
    w.pending.add(cx+','+cz);
    requests.push({cx,cz,lodFar,lodCoarse});
  }
  let frame,comeBack,flush;
  eval(code+'\nframe=()=>updateInfiniteChunks(state.px,state.pz);'+
    'comeBack=({lodFar,lodCoarse})=>reply({data:{cx,cz,lodFar,lodCoarse,data:new Uint8Array(256),geo:{pos:[],panes:[],lPos:[]}}});'+
    'flush=()=>flushPendingMeshUploads(state.px/CHUNK,state.pz/CHUNK,8,null);');
  for(let x=cx-oldDistance-radius-1;x<=cx-oldDistance+radius+2;x++)
    for(let z=cz-radius-1;z<=cz+radius+1;z++)if(x!==cx||z!==cz)
      loadedChunks.set(x+','+z,{cx:x,cz:z,lodFar:false,lodCoarse:false});
  frame();
  assert.deepEqual(requests,[{cx,cz,lodFar:true,lodCoarse:coarse}]);
  assert.ok(!alreadyPending||!obsolete);
  if(alreadyPending)comeBack(requests[0]);
  state.px+=CHUNK;
  frame(); // Desired detail changes while the same chunk is in flight or pending.
  assert.equal(requests.length,1,'existing cap excludes a duplicate in-flight job');
  if(obsolete)invalidChunkBuilds.add(key);
  if(!alreadyPending)comeBack(requests[0]);
  flush();
  if(obsolete){
    assert.ok(!loadedChunks.has(key),'stale revision must never upload');
    frame();
    assert.equal(requests.length,2,'can still request the current revision');
    return;
  }
  assert.equal(loadedChunks.get(key).lodFar,true);
  assert.equal(loadedChunks.get(key).lodCoarse,coarse);
  assert.equal(requests.length,1,'upload defers work to the normal consumer');
  for(let i=0;i<120;i++)frame();
  if(!creativeOpenTerrain||!atPilot||!cross){
    assert.equal(requests.length,1,'no retry when mode, scope, or quality does not require it');
    return;
  }
  assert.deepEqual(requests[1],{cx,cz,lodFar:coarse,lodCoarse:false});
  assert.equal(requests.length,2);
  comeBack(requests[1]);
  flush();
  assert.equal(loadedChunks.get(key).lodFar,coarse);
  assert.ok(!loadedChunks.get(key).lodCoarse);
  for(let i=0;i<120;i++)frame();
  assert.equal(requests.length,2,'satisfied promotion must not loop');
}

test('Quick Metropolis promotes a late far or coarse reply while the player stays still',()=>{
  scenario();
  scenario({coarse:true});
  scenario({alreadyPending:true});
});
test('unchanged quality, nonpilot chunks, and other modes do not reschedule',()=>{
  scenario({creativeOpenTerrain:false});
  scenario({creativeOpenTerrain:false,coarse:true});
  scenario({atPilot:false});
  scenario({cross:false});
  scenario({cross:false,coarse:true});
});
test('old-world replies still cannot upload even inside the Metro footprint',()=>{
  scenario({obsolete:true});
});
test('renderer and retry share exactly the original eight Metro chunks',()=>{
  const actual=[];
  for(let x=-4;x<8;x++)for(let z=-4;z<8;z++)if(metroInteriorMeshChunk(x,z))actual.push([x,z]);
  assert.deepEqual(actual,[[1,1],[1,2],[1,3],[2,1],[2,2],[2,3],[3,1],[3,2]]);
});
