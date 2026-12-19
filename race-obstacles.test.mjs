import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {circuitPoints} from './js/circuit-bed.js';
import {MARKET_TRACK,marketLine} from './js/market-racing.js';
import {raceCourseSupportsFormat} from './js/cinder-racing.js';
import {formats,setupRace} from './js/race-events.js';
import {ghostRecordKey,paceKey,supportsSignatureRacing} from './js/race-pace.js';
import {createRacingController,RACE_TRACKS} from './js/racing-mode.js';
import {OBSTACLE_FORMAT,OBSTACLE_SPEED_FACTOR,planObstacles,newObstacleRun,obstacleCrossing,touchObstacle,
  obstacleClean,obstacleTime,obstacleBestKey} from './js/race-obstacles.js';
import {hazardRecordCourse} from './js/race-course-hazards.js';
import {buildObstacleArt} from './js/race-obstacle-art.js';

const points=circuitPoints(MARKET_TRACK,T).slice(0,-1),total=points.length;
const samples=points.map((pos,idx)=>{
  const tan=points[(idx+1)%total].clone().sub(points[(idx+total-1)%total]).normalize();
  return {pos,idx,tan,right:new T.Vector3(-tan.z,0,tan.x).normalize(),yaw:Math.atan2(-tan.x,-tan.z)};
});
const sum=samples=>samples.reduce((a,b)=>a+b,0);
const gates=MARKET_TRACK.points.map(([x,z,y])=>{
  const pos=new T.Vector3(x,y,z);
  return {...samples.reduce((a,b)=>a.pos.distanceToSquared(pos)<b.pos.distanceToSquared(pos)?a:b),pos};
});
const marketIndex=RACE_TRACKS.findIndex(t=>t.id===MARKET_TRACK.id);
const sections=planObstacles(MARKET_TRACK,samples);
const point=(section,along,lateral=0)=>section.sample.pos.clone()
  .addScaledVector(section.sample.tan,along).addScaledVector(section.sample.right,section.middle+lateral);

test('only Market offers the optional one-lap solo practice, with three readable open bypasses',()=>{
  assert.match(formats[OBSTACLE_FORMAT],/No CR payout/);
  assert.deepEqual(RACE_TRACKS.filter(t=>raceCourseSupportsFormat(t,OBSTACLE_FORMAT)).map(t=>t.id),[MARKET_TRACK.id]);
  assert.deepEqual([setupRace(MARKET_TRACK,OBSTACLE_FORMAT).solo,setupRace(MARKET_TRACK,OBSTACLE_FORMAT).grid,
    setupRace(MARKET_TRACK,OBSTACLE_FORMAT).laps],[true,1,1]);
  assert.ok(!supportsSignatureRacing(OBSTACLE_FORMAT));
  assert.equal(paceKey(MARKET_TRACK.id,'car',OBSTACLE_FORMAT,0,'dash'),null);
  const line=marketLine(gates),rails=MARKET_TRACK.width/2-1.45;
  assert.deepEqual(sections.map(s=>s.side),[1,-1,1]);
  for(const s of sections){
    assert.ok(s.index<line.brake||s.index>line.last+3);
    assert.ok(s.warning<line.brake||s.warning>line.last+3);
    const distances=gates.map(g=>Math.abs(s.index-g.idx)).map(n=>Math.min(n,total-n));
    assert.ok(Math.min(...distances)>=12);
    const lead=sum(points.slice(s.warning,s.index).map((p,i)=>p.distanceTo(points[s.warning+i+1])));
    assert.ok(lead>=83&&lead<=103,'first cue more than 80 m ahead');
    assert.ok(rails-Math.abs(s.middle)-s.halfAcross>2.8,'cones kept off the physical rails');
    const remaining=rails+Math.abs(s.middle)-s.halfAcross-1.1;
    assert.ok(remaining>=15,'clear practical bypass including the contact padding');
    const a=point(s,-16,-s.side*14),b=point(s,16,-s.side*14);
    assert.equal(obstacleCrossing(s,a.x,a.z,b.x,b.z),false);
  }
  assert.deepEqual(planObstacles(RACE_TRACKS[0],samples),[]);
});

test('swept contact reads at pace, ignores non-ground and neighboring heights, and never stacks',()=>{
  const run=newObstacleRun(sections);
  const row=sections[0],a=point(row,-13),b=point(row,13);
  assert.ok(obstacleCrossing(row,a.x,a.z,b.x,b.z),'a long update crosses the thin row');
  assert.ok(obstacleCrossing(row,b.x,b.z,a.x,a.z),'backwards clip follows the same road geometry');
  assert.equal(obstacleCrossing(row,a.x,a.z,a.x,a.z),false);
  assert.equal(obstacleCrossing(row,NaN,a.z,b.x,b.z),false);
  assert.equal(touchObstacle(run,a.x,a.z,b.x,row.sample.pos.y,b.z,false),false);
  assert.equal(touchObstacle(run,a.x,a.z,b.x,row.sample.pos.y+4,b.z,true),false);
  assert.equal(touchObstacle(run,a.x,a.z,b.x,row.sample.pos.y,b.z,true),true);
  assert.equal(touchObstacle(run,b.x,b.z,a.x,row.sample.pos.y,a.z,true),false);
  assert.equal(run.hits,1);
  assert.equal(obstacleClean(run),false);
  assert.ok(obstacleClean(newObstacleRun(sections)));
  assert.equal(obstacleClean({...newObstacleRun(sections),reset:true}),false);
});

test('static cone and pavement art uses two shared, bounded batches with no extra lights or shadow passes',()=>{
  const group=new T.Group();
  buildObstacleArt([],group,T);assert.equal(group.children.length,0);
  buildObstacleArt(sections,group,T);
  assert.deepEqual(group.children.map(m=>[m.name,m.count]),[
    ['Obstacle Run cones',18],['Obstacle Run signs and arrows',57]
  ]);
  let triangles=0;
  for(const m of group.children){
    assert.ok(m.isInstancedMesh&&m.material.isMeshBasicMaterial&&!m.castShadow&&m.boundingSphere.radius>0);
    triangles+=m.geometry.index.count/3*m.count;
  }
  assert.ok(triangles<4100);
  const marks=group.children[1],m=new T.Matrix4();
  for(const [j,s] of sections.entries()){
    const tips=(index,side)=>{marks.getMatrixAt(index,m);return new T.Vector3(side*.5,0,0).applyMatrix4(m);};
    const top=j*19+2,bottom=j*19+3;
    const toward=tips(top,-s.side).distanceTo(tips(bottom,-s.side));
    const back=tips(top,s.side).distanceTo(tips(bottom,s.side));
    assert.ok(toward<back*.2,'painted arrow points to the actual open lane');
  }
});

test('actual controller isolates practice, clears art on exit, and only saves whole clean runs',()=>{
  const store=new Map(),nodes={},prompts=[],paid=[];
  globalThis.matchMedia=()=>({matches:true});
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const ctx={fillRect(){},fillText(){},scale(){},beginPath(){},arc(){},fill(){},stroke(){},
    moveTo(){},lineTo(){},closePath(){},createLinearGradient:()=>({addColorStop(){}})};
  const card={scrollTop:27};
  globalThis.Path2D=class {};
  globalThis.document={createElement:()=>({getContext:()=>ctx}),getElementById:id=>nodes[id]??={
    dataset:{},style:{setProperty(){}},setAttribute(){},classList:{remove(){},add(){}},
    querySelector:s=>id==='race-result-modal'&&s==='.br-modal-card'?card:null
  }};
  const scene=new T.Scene();
  const ctrl=createRacingController({scene,groundY:()=>20,audio:{},spawnParticle(){},
    showPrompt:text=>prompts.push(text),awardCredits:(amount,event)=>paid.push([amount,event])});
  const car={spec:{id:'ferrari458',topSpeed:59,nitroCap:1},pos:new T.Vector3(),mesh:new T.Group(),name:'F458'};
  const ghost=ghostRecordKey(MARKET_TRACK.id,car.spec.id,'dash');
  const blinkGhost=ghostRecordKey(MARKET_TRACK.id,car.spec.id,'blink');
  const blinkPace=paceKey(MARKET_TRACK.id,car.spec.id,'Time Attack',0,'blink');
  const racePace=paceKey(MARKET_TRACK.id,car.spec.id,'Time Attack',0,'dash');
  const best=obstacleBestKey(MARKET_TRACK.id,car.spec.id);
  const baselines=new Map([[ghost,JSON.stringify([[0,1,1,1,0],[60,2,2,2,0]])],
    [blinkGhost,JSON.stringify([[0,3,3,3,0],[55,4,4,4,0]])],
    [blinkPace,JSON.stringify(gates.map((_,i)=>i*3+3))],
    [racePace,JSON.stringify(gates.map((_,i)=>i*3+4))],['ve_challenges_v1',JSON.stringify({credits:4321})]]);
  for(const [k,v] of baselines)store.set(k,v);
  const tick=dt=>ctrl.update(dt,0,car,false);
  const start=()=>{
    ctrl.startRace(marketIndex,car,OBSTACLE_FORMAT,'signature');
    assert.equal(ctrl.rules,'classic');
    assert.equal(ctrl.track.laps,1);
    assert.equal(ctrl.bots.length,0);
    assert.equal(scene.getObjectByName('Personal best ghost'),undefined);
    assert.ok(scene.getObjectByName('Obstacle Run cones'));
    tick(3.4);
  };
  const finish=idle=>{
    tick(idle);
    for(const k of [...gates.keys()].slice(1).concat(0)){
      const g=gates[k];
      car.yaw=car.travelYaw=g.yaw;car._splineIdx=g.idx;
      car.pos.copy(g.pos).addScaledVector(g.tan,-2);
      tick(.06);
      car.pos.addScaledVector(g.tan,4);tick(.06);
    }
    assert.ok(ctrl.locked,'all checkpoint gates reach normal result state');
    assert.equal(nodes['race-best-ghost'].hidden,true);
    assert.equal(nodes['race-res-pos'].textContent,'CLEARED');
    assert.equal(nodes['race-res-credits'].textContent,'Practice · No CR');
    assert.match(nodes['race-res-title'].textContent,/Obstacle Run/);
    assert.equal(card.scrollTop,0);
    assert.deepEqual(paid,[]);
    for(const [k,v] of baselines)assert.equal(store.get(k),v);
  };

  assert.equal(ctrl.startRace(0,car,OBSTACLE_FORMAT),false);
  start();
  const clipped=sections[0],entry=point(clipped,-7);
  const sweep=()=>{
    car.speed=40;car.yaw=car.travelYaw=clipped.sample.yaw;
    car._splineIdx=clipped.index;car.pos.copy(entry);
    ctrl.applyTrackPhysics(car,.03,clipped.sample.tan.x*14,clipped.sample.tan.z*14,false);
    return car.speed;
  };
  assert.ok(Math.abs(sweep()-40*OBSTACLE_SPEED_FACTOR)<1e-6);
  assert.equal(sweep(),40);
  assert.equal(prompts.filter(s=>s.includes('CONE CLIP')).length,1);
  finish(12);
  assert.equal(store.has(best),false);
  assert.match(nodes['race-res-track'].textContent,/1 \/ 3 cone rows clipped/);

  start();ctrl.resetToCheckpoint(car);finish(10);
  assert.equal(store.has(best),false);
  assert.match(nodes['race-res-track'].textContent,/Reset used/);
  start();finish(18);
  const first=JSON.parse(store.get(best));
  assert.ok(obstacleTime(first));
  assert.match(nodes['race-sector-coach'].textContent,/New clean best/);
  start();finish(25);
  assert.equal(JSON.parse(store.get(best)),first);
  start();finish(14);
  assert.ok(JSON.parse(store.get(best))<first);
  assert.deepEqual([...store.keys()].sort(),[...baselines.keys(),best].sort());
  assert.notEqual(obstacleBestKey(MARKET_TRACK.id,'aventador'),best);

  const obstacleMesh=scene.getObjectByName('Obstacle Run cones');
  let disposed=0;
  obstacleMesh.geometry.addEventListener('dispose',()=>disposed++);
  ctrl.stopRace();
  assert.equal(disposed,1);
  assert.equal(scene.getObjectByName('Obstacle Run cones'),undefined);
  // Historical Dash tapes stay on disk, but are not comparable to instant Blink.
  store.delete(blinkGhost);
  ctrl.startRace(marketIndex,car,'Time Attack');
  assert.equal(scene.getObjectByName('Personal best ghost'),undefined);
  assert.equal(store.get(ghost),baselines.get(ghost));
  ctrl.stopRace();
  store.set(blinkGhost,baselines.get(blinkGhost));
  ctrl.startRace(marketIndex,car,'Time Attack');
  assert.equal(scene.getObjectByName('Obstacle Run cones'),undefined);
  assert.equal(scene.getObjectByName('Personal best ghost'),undefined,'legacy Blink is unchanged but not comparable with obstacles');
  assert.ok(scene.getObjectByName('Racing course hazards'));
  const revised=ghostRecordKey(hazardRecordCourse(MARKET_TRACK.id,ctrl.courseHazards),car.spec.id,'blink');
  ctrl.stopRace();
  store.set(revised,baselines.get(blinkGhost));
  ctrl.startRace(marketIndex,car,'Time Attack');
  assert.ok(scene.getObjectByName('Personal best ghost'));
  assert.equal(store.get(blinkGhost),baselines.get(blinkGhost));
  ctrl.stopRace();
});
