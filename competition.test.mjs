import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {career} from './js/career.js';
import {placement,progress,crossedLine} from './js/competition.js';
import {formats,ghostFrame,cupResult} from './js/race-events.js';
import {OBSTACLE_FORMAT} from './js/race-obstacles.js';
import {ghostRecordKey} from './js/race-pace.js';
import {circuitPoints} from './js/circuit-bed.js';
import {shiftLane} from './js/track-rewards.js';
import {marketShiftLane} from './js/market-racing.js';
import {cinderShiftLane,raceRecordCourse} from './js/cinder-racing.js';
import {hazardRecordCourse} from './js/race-course-hazards.js';
import {TRACK_SIGNATURES} from './js/race-signatures.js';
import {createRacingController,RACE_TRACKS} from './js/racing-mode.js';
import {islandSchedule} from './js/island-events.js';
import {B,computeBlockWithInfo,getTerrainInfo} from './js/world.js';

const storage=()=>{
  const map=new Map();
  return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
};
test('both credit pools migrate once and share a persisted balance',()=>{
  const db=storage();
  db.setItem('ve_challenges_v1',JSON.stringify({credits:2000,levels:{train:[2]}}));
  db.setItem('ve_challenge_workshop',JSON.stringify({credits:1000}));
  const c=career(db);
  assert.equal(c.load().credits,3000);
  assert.equal(c.equip(1).credits,0);
  assert.equal(c.equip(2),false);
  assert.equal(career(db).load().credits,0);
  c.award(0,{mode:'br',receipt:'contest-br-migration',finished:true,time:110,combat:true,combatTime:80,kills:2,rank:3});
  const win=c.award(0,{mode:'race',receipt:'contest-race-migration',finished:true,car:'X',track:'A',discipline:'Grand Prix',complete:true,time:45,rank:1});
  assert.equal(win.data.credits,2665);
  assert.equal(win.data.career.records['A · Grand Prix'],45);
  assert.deepEqual(c.load().levels,{train:[2]});
});
test('daily and weekly bonuses pay once and reset on UTC boundaries',()=>{
  let now=0;const c=career(storage(),()=>now);
  let receipt=0;
  const finish=()=>c.award(0,{mode:'br',receipt:'utc-bonus-'+(++receipt),finished:true,time:100,combatTime:80,combat:true,kills:0,rank:4}).bonus;
  assert.deepEqual(Array.from({length:11},finish),[0,250,0,0,0,0,0,0,0,1250,0]);
  now=8*86400000;
  assert.equal(finish(),0);assert.equal(finish(),250);
});
test('rank counts each remaining opponent once',()=>{
  for(let i=1;i<=29;i++)assert.equal(placement(false,i),i+1);
  assert.equal(placement(true,0),1);
});
test('last gate precedes crossing the line and a reverse crossing does not count',()=>{
  assert.ok(progress(0,9,10,0)<progress(0,0,10,250));
  assert.ok(progress(0,0,10,0)<progress(1,1,10,250));
  const a={x:-1,z:0},b={x:1,z:0},s={pos:{x:0,z:0},tan:{x:1,z:0}};
  assert.equal(crossedLine(a,b,s),true);assert.equal(crossedLine(b,a,s),false);
});
test('island fronts and rail events rotate deterministically',()=>{
  for(let i=0;i<12;i++){
    const s=islandSchedule(i);assert.deepEqual(s,islandSchedule(i));
    assert.equal(new Set(s.map(x=>x.kind)).size,3);
  }
});
test('lab access from mine has a continuous floor and two blocks of headroom',()=>{
  for(let x=25;x<=46;x++){
    const id=y=>computeBlockWithInfo(x,y,-17,getTerrainInfo(x,-17));
    assert.notEqual(id(5),B.AIR);assert.equal(id(6),B.AIR);assert.equal(id(7),B.AIR);
  }
});
test('cup points and ghost playback',()=>{
  let result;
  for(let i=0;i<4;i++)result=cupResult(result,i,[0,1,2,3,4,5,6,7]);
  assert.equal(result.won,true);assert.equal(result.points[0],48);
  assert.deepEqual(ghostFrame([[0,1,1,1,0],[1,3,1,1,0]],.5),[2,1,1,0]);
});
test('actual controllers finish each event once and only after the correct gate',()=>{
  globalThis.matchMedia=()=>({matches:true});
  globalThis.localStorage=storage();
  const elements={},resultCard={scrollTop:25};
  globalThis.Path2D=class {};
  const canvas={fillRect(){},scale(){},beginPath(){},arc(){},fill(){},stroke(){},moveTo(){},lineTo(){},closePath(){},createLinearGradient:()=>({addColorStop(){}})};
  globalThis.document={createElement:()=>({getContext:()=>canvas}),getElementById:id=>elements[id]??={style:{setProperty(){}},classList:{add(){},remove(){}},dataset:{},setAttribute(){},querySelector:selector=>id==="race-result-modal"&&selector===".br-modal-card"?resultCard:null,replaceChildren(...nodes){this.children=nodes;}}};
  const payouts=[];
  const ctrl=createRacingController({scene:new THREE.Scene(),groundY:()=>20,audio:{},spawnParticle(){},awardCredits:(n,e)=>payouts.push(e),showPrompt(){}});
  const car={spec:{id:'test',nitroCap:1,topSpeed:60},pos:new THREE.Vector3(),mesh:new THREE.Group(),name:'test'};
  const tick=dt=>ctrl.update(dt,0,car,false);
  function driveGate(gate,samples){
    const [x,z,y]=gate,center=new THREE.Vector3(x,y,z),n=samples.length;
    const idx=samples.reduce((best,p,i)=>(p.x-x)**2+(p.z-z)**2<
      (samples[best].x-x)**2+(samples[best].z-z)**2?i:best,0);
    const tan=samples[(idx+1)%n].clone().sub(samples[(idx+n-1)%n]).normalize();
    const right=new THREE.Vector3(-tan.z,0,tan.x).normalize();
    const edge=ctrl.track.width/2-3;
    const approaches=[0,edge,-edge,edge*.5,-edge*.5].map(offset=>center.clone().addScaledVector(right,offset));
    const clear=p=>ctrl.bots.every(b=>{
      const dx=b.pos.x-p.x,dz=b.pos.z-p.z;
      const longitudinal=dx*tan.x+dz*tan.z,lateral=dx*right.x+dz*right.z;
      return b.finished||Math.abs(b.pos.y-p.y)>1.6||Math.abs(lateral)>2.6||longitudinal< -7||longitudinal>5;
    });
    let lane=approaches.find(clear);
    for(let i=0;!lane&&i<12;i++){tick(.04);lane=approaches.find(clear);}
    assert.ok(lane,'clear local approach at '+ctrl.track.id+' '+gate.join(','));
    assert.deepEqual(ctrl.nextCheckpoint,gate,'prior gate progress must be intact');
    // Reanchor this short driving sample without sweeping a teleport across the intervening course.
    ctrl.resetToCheckpoint(car);
    car.pos.copy(lane).addScaledVector(tan,-1.45);
    car._splineIdx=idx;
    car.yaw=car.travelYaw=Math.atan2(-tan.x,-tan.z);
    tick(.02);
    assert.deepEqual(ctrl.nextCheckpoint,gate,'staging/reset does not count as crossing');
    car.speed=50;
    ctrl.applyTrackPhysics(car,.06,tan.x*3,tan.z*3,false);
    tick(.06);
    assert.notDeepEqual(ctrl.nextCheckpoint,gate,'bounded forward drive should cross the actual gate');
  }
  for(const [event,index] of [...Object.keys(formats).filter(name=>name!==OBSTACLE_FORMAT).map(name=>[name,name==='Touge'?4:name==='Hyperloop'?5:0]),['Time Attack',0],['Grand Prix',1],['Grand Prix',2],['Grand Prix',3]]){
    const startCount=payouts.length;resultCard.scrollTop=25;
    document.getElementById('race-speed').textContent='209';
    ctrl.startRace(index,car,event);
    assert.equal(elements['race-speed'].textContent,'0');
    assert.equal(elements['race-boost'].style.width,'100%');
    tick(3.3);
    const pts=RACE_TRACKS[index].points;
    if(event==='Elimination'){
      // A stationary player must be cut, with no completion credits.
      for(let j=0;j<560&&!ctrl.locked;j++)tick(.04);
      assert.equal(ctrl.locked,true);assert.equal(payouts.length,startCount);
      ctrl.stopRace();continue;
    }
    // Clock time remains real even though this fixture drives the checkpoints directly.
    for(let j=0;j<135;j++)tick(.04);
    if(event==='Drift King'){
      car.travelYaw=car.yaw-.55;car.speed=35;
      const [x,z]=pts[0];
      for(let j=1;j<=130;j++){
        car.pos.set(x-Math.sin(car.yaw)*j*1.4,pts[0][2],z-Math.cos(car.yaw)*j*1.4);tick(.04);
      }
      car.pos.set(x,pts[0][2],z);tick(.04);
    }
    const samples=circuitPoints(ctrl.track,THREE).slice(0,-1);
    for(let lap=0;lap<ctrl.track.laps;lap++){
      const gates=event==='Touge'?pts.slice(1,10):pts.slice(1);
      for(const gate of gates)driveGate(gate,samples);
      if(event!=='Touge'){
        assert.equal(payouts.length,startCount,event);
        driveGate(pts[0],samples);
      }
    }
    tick(.2);
    assert.equal(payouts.length,startCount+1,event);assert.equal(resultCard.scrollTop,0,event);
    ctrl.stopRace();
  }
  // An expired run and late inputs must never pay out or update a record.
  const earned=payouts.length;
  ctrl.startRace(0,car,'Checkpoint Rush');tick(3.3);
  for(let i=0;i<651;i++)tick(.04);
  assert.equal(elements['race-res-pos'].textContent,'TIME UP');
  assert.equal(elements['race-res-time'].textContent,'26.00s');
  ctrl.resetToCheckpoint(car);tick(1);
  assert.equal(payouts.length,earned);
  ctrl.stopRace();
  ctrl.startRace(4,car,'Touge');tick(3.3);
  for(let i=0;i<2300&&!ctrl.locked;i++)tick(.04);
  assert.equal(elements['race-res-pos'].textContent,'RIVAL WON');
  assert.equal(payouts.length,earned);
  ctrl.stopRace();
});

test('the real Signature controller earns one effect per course and keeps Classic ghosts untouched',()=>{
  globalThis.matchMedia=()=>({matches:true});
  globalThis.localStorage=storage();
  globalThis.Path2D=class {};
  const elements={};
  const canvas={fillText(){},fillRect(){},scale(){},beginPath(){},arc(){},fill(){},stroke(){},moveTo(){},lineTo(){},closePath(){},createLinearGradient:()=>({addColorStop(){}})};
  globalThis.document={createElement:()=>({getContext:()=>canvas}),getElementById:id=>elements[id]??={
    style:{setProperty(){}},classList:{add(){},remove(){}},dataset:{},setAttribute(){},querySelector(){return null;}
  }};
  const scene=new THREE.Scene(),payouts=[];
  const ctrl=createRacingController({scene,groundY:()=>20,audio:{},spawnParticle(){},awardCredits:(n,e)=>payouts.push(e),showPrompt(){}});
  const spec=Object.freeze({id:'aventador',topSpeed:88,nitroCap:1.4}),car={spec,pos:new THREE.Vector3(),mesh:new THREE.Group(),name:'Test Aventador'};
  const tick=dt=>ctrl.update(dt,0,car,false);
  for(const [i,track] of RACE_TRACKS.entries()){
    const courseKey=raceRecordCourse(track);
    const legacyCourse=track.worldId?track.id+'@lava-1':track.id;
    const classicKey=ghostRecordKey(legacyCourse,car.spec.id),oldSignature=ghostRecordKey(legacyCourse,car.spec.id,'signature');
    const legacy=JSON.stringify([[0,1,1,1,0],[8,2,2,2,0]]);
    localStorage.setItem(classicKey,legacy);localStorage.setItem(oldSignature,legacy);
    ctrl.startRace(i,car,'Time Attack','signature');
    const sigKey=ghostRecordKey(hazardRecordCourse(courseKey,ctrl.courseHazards),car.spec.id,'signature');
    assert.notEqual(sigKey,oldSignature,track.id);
    assert.equal(localStorage.getItem(sigKey),null,track.id);
    assert.equal(ctrl.rules,'signature',track.id);
    assert.equal(ctrl.driveSpec.topSpeed,63.4,track.id);
    assert.equal(car.spec.topSpeed,88,track.id);
    assert.ok(scene.getObjectByName('Signature road diamond'),track.id);
    const samples=circuitPoints(track,THREE).slice(0,-1);
    const gateIndex=TRACK_SIGNATURES[track.id].gate;
    const sampleGate=j=>{
      const [x,z,y]=track.points[j],p=new THREE.Vector3(x,y,z);
      let best=0,d=Infinity;
      for(const [i,s] of samples.entries()){
        const dist=(s.x-x)**2+(s.z-z)**2;
        if(dist<d){d=dist;best=i;}
      }
      const n=samples.length;
      const tan=samples[(best+1)%n].clone().sub(samples[(best+n-1)%n]).normalize();
      return {p,tan,right:new THREE.Vector3(-tan.z,0,tan.x).normalize(),yaw:Math.atan2(-tan.x,-tan.z),idx:best};
    };
    tick(3.3);
    for(let j=0;j<135;j++)tick(.04);
    for(let j=1;j<=track.points.length;j++){
      const k=j%track.points.length,g=sampleGate(k);
      const lane=track.id==='lantern_market'?marketShiftLane(k):shiftLane(k,track.points.length,track.width,i);
      const center=(track.worldId?cinderShiftLane(k,lane):lane)?.center??0;
      car.yaw=car.travelYaw=g.yaw;car.speed=32;car._splineIdx=g.idx;
      car.pos.copy(g.p).addScaledVector(g.right,center).addScaledVector(g.tan,-2.5);
      tick(.24);
      car.pos.copy(g.p).addScaledVector(g.right,center).addScaledVector(g.tan,2.5);
      tick(.24);
      if(j===gateIndex){
        assert.equal(ctrl.signatureState.trackReady,true,track.id);
        assert.equal(ctrl.activateShift(car),true,track.id);
        assert.equal(ctrl.signatureState.active,TRACK_SIGNATURES[track.id].name,track.id);
        assert.equal(ctrl.activateShift(car),false,track.id);
      }
    }
    assert.equal(ctrl.locked,true,track.id);
    assert.equal(payouts.at(-1).discipline,'Time Attack (Signature)',track.id);
    assert.ok(localStorage.getItem(sigKey),track.id);
    assert.equal(localStorage.getItem(classicKey),legacy,track.id);
    assert.equal(localStorage.getItem(oldSignature),legacy,track.id);
    ctrl.stopRace();
    assert.equal(ctrl.rules,'classic',track.id);
    assert.equal(ctrl.driveSpec,null,track.id);
    assert.equal(scene.getObjectByName('Signature road diamond'),undefined,track.id);
  }
  ctrl.startRace(4,car,'Touge','signature');
  assert.equal(ctrl.rules,'classic','unsupported formats stay Classic');
  assert.equal(ctrl.signatureState,null);
  ctrl.stopRace();
});

test('the Racing controller owns one course FX pool and clears it on settings, reset and stop',()=>{
  let reduce=false,appReduce=false,low=false;
  globalThis.matchMedia=query=>({get matches(){return query.includes('reduced-motion')&&reduce;}});
  globalThis.localStorage=storage();
  globalThis.Path2D=class {};
  const canvas={fillText(){},fillRect(){},scale(){},beginPath(){},arc(){},fill(){},stroke(){},moveTo(){},lineTo(){},closePath(){},createLinearGradient:()=>({addColorStop(){}})};
  const elements={};
  globalThis.document={createElement:()=>({getContext:()=>canvas}),getElementById:id=>elements[id]??={
    style:{setProperty(){}},classList:{add(){},remove(){}},dataset:{},setAttribute(){},querySelector(){return null;}
  }};
  const scene=new THREE.Scene();
  const ctrl=createRacingController({scene,groundY:()=>20,audio:{},spawnParticle(){},showPrompt(){},lowGraphics:()=>low,reduceMotion:()=>appReduce});
  const car={spec:{id:'porsche911',topSpeed:60,nitroCap:1.2},pos:new THREE.Vector3(),mesh:new THREE.Group(),name:'test'};
  ctrl.startRace(0,car,'Time Attack');
  ctrl.update(3.3,0,car,false);
  const fx=()=>scene.getObjectByName('Race course wheel FX');
  const run=()=>{for(let frame=0;frame<12;frame++)ctrl.update(.04,0,car,false);};
  assert.equal(fx(),undefined);
  run();assert.ok(fx()?.visible&&fx().count>0);
  const existing=fx(),geometry=existing.geometry,material=existing.material;
  appReduce=true;run();assert.equal(ctrl.reducedMotion,true);
  assert.equal(fx().visible,false);assert.equal(fx().count,0);
  appReduce=false;run();assert.equal(ctrl.reducedMotion,false);
  assert.equal(fx().visible,true);assert.equal(fx(),existing);
  assert.equal(fx().geometry,geometry);assert.equal(fx().material,material);
  low=true;run();assert.equal(fx().visible,false);
  low=false;run();assert.equal(fx().visible,true);
  reduce=true;run();assert.equal(ctrl.reducedMotion,true);assert.equal(fx().visible,false);
  reduce=false;run();assert.equal(ctrl.reducedMotion,false);assert.equal(fx().visible,true);
  ctrl.resetToCheckpoint(car);assert.equal(fx().visible,false);
  ctrl.stopRace();assert.equal(fx(),undefined);
});

test('Cinder applies reversible traction loss to visible tire contact, with no damage or checkpoint movement',()=>{
  globalThis.matchMedia=()=>({matches:true});
  globalThis.localStorage=storage();
  globalThis.Path2D=class {};
  const canvas={fillText(){},fillRect(){},scale(){},beginPath(){},arc(){},fill(){},stroke(){},moveTo(){},lineTo(){},closePath(){},createLinearGradient:()=>({addColorStop(){}})};
  const ui={};
  globalThis.document={createElement:()=>({getContext:()=>canvas}),getElementById:id=>ui[id]??={
    style:{setProperty(){}},classList:{add(){},remove(){}},dataset:{},setAttribute(){},querySelector(){return null;}
  }};
  const scene=new THREE.Scene(),payouts=[];
  const ctrl=createRacingController({scene,groundY:()=>20,audio:{},spawnParticle(){},awardCredits:(n,e)=>payouts.push([n,e]),showPrompt(){}});
  const car={spec:{id:'aventador',topSpeed:88,nitroCap:1.4},pos:new THREE.Vector3(),mesh:new THREE.Group(),name:'Test Aventador',hp:380};
  const idx=RACE_TRACKS.findIndex(track=>track.id==='caldera_coast');
  assert.equal(ctrl.startRace(idx,car,'Championship','signature'),false);
  ctrl.startRace(idx,car,'Time Attack','signature');
  const track=ctrl.track,points=track.points;
  assert.equal(ctrl.isVolcanic,true);
  ctrl.update(3.3,0,car,false);
  assert.equal(ui['race-goal'].dataset.heat,'dry');
  assert.doesNotMatch(ui['race-goal'].textContent,/HP|LAVA/);
  for(const [x,z,y] of points.slice(1,9)){car.pos.set(x,y,z);ctrl.update(.2,0,car,false);}
  const nextGate=ctrl.nextCheckpoint;
  assert.deepEqual(nextGate,points[9]);
  car.yaw=Math.PI;car.airVy=0;car.pos.set(153,46,0);car._splineIdx=-1;
  car.speed=40;
  ctrl.applyTrackPhysics(car,.05,0,.25,false);
  assert.equal(car.speed,40);
  assert.equal(ctrl.cinder.hot,false);
  car.pos.set(160.45,car.pos.y,0);
  for(let i=0;i<6;i++)ctrl.applyTrackPhysics(car,.05,0,.3,false);
  assert.ok(car.speed<13);
  assert.ok(car.pos.x<161&&car.pos.x>160.02);
  assert.equal(ctrl.cinder.hot,true);
  assert.equal(ui['race-goal'].dataset.heat,'hot');
  assert.match(ui['race-goal'].textContent,/^LAVA · SLOWDOWN$/);
  assert.equal(car.hp,380);
  assert.equal(ctrl.nextCheckpoint,nextGate);
  car.airVy=8;car.pos.y+=2;car.speed=35;
  ctrl.applyTrackPhysics(car,.05,0,.35,false);
  assert.equal(car.speed,35);
  assert.equal(ctrl.cinder.hot,false);
  car.airVy=0;
  car.pos.set(162.6,car.pos.y,0);
  for(let n=0;n<240;n++)ctrl.applyTrackPhysics(car,.05,0,0,false);
  assert.equal(car.hp,380);
  assert.equal(ctrl.cinder.hot,true);
  assert.ok(Math.hypot(car.pos.x-162.6,car.pos.z)<.17);
  assert.equal(ctrl.nextCheckpoint,nextGate);
  assert.equal(payouts.length,0);
  car.pos.set(153,car.pos.y,0);car.speed=32;
  ctrl.applyTrackPhysics(car,.05,0,.3,false);
  assert.equal(car.speed,32);
  assert.equal(ctrl.cinder.hot,false);
  assert.equal(ui['race-goal'].dataset.heat,'dry');
  assert.doesNotMatch(ui['race-goal'].textContent,/LAVA|HP/);
  ctrl.stopRace();
  assert.equal(ctrl.cinder,null);
  assert.equal(ui['race-goal'].dataset.heat,undefined);
  ctrl.startRace(idx,car,'Grand Prix','classic');
  assert.equal(ctrl.cinder.hot,false);
  assert.equal(ctrl.rules,'classic');
  assert.ok(ctrl.bots.length>0&&ctrl.bots.every(b=>b.lava?.hot===false));
  assert.equal(new Set(ctrl.bots.map(b=>b.lava)).size,ctrl.bots.length);
  ctrl.stopRace();
});
