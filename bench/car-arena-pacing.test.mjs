import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createContext,runInContext} from 'node:vm';
import {arenaPacingSource,profileArenaWindow} from './car-arena-pacing.mjs';

function browserMock(){
  let time=0,pending=[],starts=0,done=false,pose=0;
  const scene={};
  const renderer={info:{render:{calls:42,triangles:4140},memory:{geometries:18},programs:[]},getPixelRatio:()=>1};
  renderer.render=target=>{
    if(target!==scene){time+=.25;return;}
    starts++;
    renderer.render({shadow:true});
    time+=4;
    if(starts===9)renderer.info.programs.push({});
  };
  const window={performanceSnapshot:()=>({
    active:!done,player:{x:pose,z:0},
    rivals:Array.from({length:5},(_,i)=>({alive:starts<5||i!==0,x:pose+i+1,z:0})),
    respawns:starts>10?1:0,fx:{visible:starts>6?2:0,reducedMotion:false},
    settings:{graphics:'Balanced',view:'Low',camera:'Chase',seed:'test'}
  })};
  class Observer {
    static supportedEntryTypes=['longtask'];
    observe(){}
    takeRecords(){const out=pending;pending=[];return out;}
  }
  const sandbox=createContext({window,renderer,scene,performance:{now:()=>time},PerformanceObserver:Observer});
  runInContext(arenaPacingSource,sandbox);
  Object.defineProperty(sandbox,'veArenaPacing',{value:window.veArenaPacing});
  const evaluate=async source=>structuredClone(runInContext(source,sandbox));
  return {evaluate,step:ms=>{time+=ms;pose++;renderer.render(scene);},offscreen:()=>renderer.render({}),
    task:(start,ms)=>pending.push({startTime:start,duration:ms}),stop:()=>done=true};
}

test('samples the named main scene only, with live coverage and hitches',async()=>{
  const b=browserMock();
  const out=await profileArenaWindow({evaluate:b.evaluate,label:'mock burst',
    snapshotSource:'()=>window.performanceSnapshot()',exercise:async({mark})=>{
      for(let i=0;i<19;i++){
        if(i===8){await mark('fixture action');b.task(130,103);}
        b.offscreen();b.step(i===8?112:16);
      }
      return {trusted:false};
    }});
  assert.equal(out.exercised.trusted,false);
  assert.equal(out.frames,19);
  assert.deepEqual(out.hitches.largest,[{at:276.3,ms:116.5,precedingRenderCpuMs:4.3,precedingPrograms:0,programs:1}]);
  assert.equal(out.hitches.gte100,1);
  assert.equal(out.sceneFrameMs.p50,20.5);
  assert.equal(out.drawCalls.p95,42);
  assert.equal(out.triangles.p95,4140); assert.deepEqual(out.residentGeometries,[18,18]);
  assert.deepEqual(out.dpr,[1,1]);
  assert.deepEqual(out.programs,{start:0,end:1,max:1});
  assert.deepEqual(out.liveCars,[5,6]);
  assert.deepEqual(out.respawns,[0,1]);
  assert.deepEqual(out.visibleFx,[0,2]);
  assert.ok(out.nearbyRivals.samplesWithThreeOrMore>=3);
  assert.deepEqual(out.marks,[{name:'fixture action',atMs:164,nextSceneFrameMs:112.3}]);
  assert.deepEqual(out.longTasks,[{at:130,ms:103}]);
});

test('rejects a non-active or empty window and can retry without leaking samples',async()=>{
  const b=browserMock();
  const profile=exercise=>profileArenaWindow({evaluate:b.evaluate,label:'valid same browser retry',
    snapshotSource:'()=>window.performanceSnapshot()',exercise});
  await assert.rejects(profile(()=>{throw Error('exercise failed');}),/exercise failed/);
  await assert.rejects(profile(()=>{}),/sample too short/);
  const next=await profile(()=>{for(let i=0;i<15;i++)b.step(16);});
  assert.equal(next.frames,15);
  b.stop();
  await assert.rejects(profile(()=>{for(let i=0;i<15;i++)b.step(16);}),/active six-slot match/);
});
