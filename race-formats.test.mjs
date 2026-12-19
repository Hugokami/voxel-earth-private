import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MOUNTAIN_TRACKS} from './js/custom-maps.js';
import {circuitPoints} from './js/circuit-bed.js';
import {setupRace,cupRound,cupResult,validGhost,ghostFrame,driftPoints,serviceTires,gateCrossing} from './js/race-events.js';
import {advanceRival,prepareCourse,sectorScore} from './js/race-rivals.js';
import {shiftLane} from './js/track-rewards.js';
import {MARKET_TRACK,marketShiftLane} from './js/market-racing.js';
import {career} from './js/career.js';

test('only forward passes within the arch advance a checkpoint',()=>{
  const gate={pos:{x:10,z:0},tan:{x:1,z:0},right:{x:0,z:1}};
  const pass=(a,b,z)=>gateCrossing({x:a,z},{x:b,z},gate,22);
  assert.ok(pass(5,30,10));
  assert.ok(!pass(11,9,0)&&!pass(8,9,0)&&!pass(9,11,15)&&!pass(10,11,0));
});
test('drift requires real progress on the ground, not simulated speed alone',()=>{
  const c={speed:35,yaw:.55,travelYaw:0,pos:{x:0,z:0}};
  const points=z=>driftPoints(c,{x:0,z:-1},{x:0,z},.03);
  assert.equal(points(0),0);assert.equal(points(-1),0);
  assert.ok(points(1)>0);c.airVy=4;assert.equal(points(1),0);
});
test('endurance service uses the HUD speed threshold and pit location',()=>{
  assert.equal(serviceTires(.4,75/3.6,true),false);
  assert.equal(serviceTires(.4,74/3.6,true),true);
  assert.equal(serviceTires(.4,0,false),false);
});
test('ghost playback ignores malformed saves and crosses the yaw seam smoothly',()=>{
  const tape=[[0,1,2,3,3.12],[1,4,5,6,-3.12]];
  assert.ok(validGhost(tape));assert.ok(Math.abs(ghostFrame(tape,.5)[3])>3);
  for(const t of [null,[1],[tape[0],tape[0]],[tape[0],null],[[0,1,2,3,4],[1,2,3,4,NaN]]])assert.equal(validGhost(t),false);
});
test('cup begins cleanly after round four and title credits include milestones once',()=>{
  const order=[0,1,2,3,4,5,6,7];
  let cup;for(let i=0;i<4;i++)cup=cupResult(cup,i,order);
  assert.equal(cup.won,true);assert.equal(cup.points[0],48);
  assert.equal(cupResult(cup,0,order).points[0],12);
  assert.equal(cupRound({next:2}),0);
  const db=new Map(),service=career({getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)});
  for(let i=1;i<=10;i++){
    const result=service.award(0,{mode:'race',receipt:'cup-test-round-'+i,finished:true,time:60,rank:1,cup:i===10,track:'Alpine',discipline:'Championship',car:'A'});
    assert.equal(result.total,1250+(i===2?250:i===10?1750:0));
  }
  assert.equal(service.load().credits,14500);assert.equal(service.load().career.cups,1);
});
for(const [index,track] of [...MOUNTAIN_TRACKS,MARKET_TRACK].entries())test(track.name+' rival stays on the road, earns Shift and completes five laps',()=>{
  const pts=circuitPoints(track,T).slice(0,-1);
  const samples=pts.map((pos,idx)=>{
    const tan=pts[(idx+1)%360].clone().sub(pts[(idx+359)%360]).normalize();
    return {pos,tan,idx,right:new T.Vector3(-tan.z,0,tan.x).normalize(),yaw:Math.atan2(-tan.x,-tan.z)};
  });
  const course=prepareCourse(samples);
  const gates=track.points.map(([x,z,y],i)=>{
    const pos=new T.Vector3(x,y,z);
    const near=samples.reduce((a,b)=>pos.distanceToSquared(a.pos)<pos.distanceToSquared(b.pos)?a:b);
    return {...near,pos,shiftLane:track===MARKET_TRACK?marketShiftLane(i):shiftLane(i,track.points.length,track.width,index)};
  });
  const bot={pos:pts[0].clone(),mesh:new T.Group(),splineIdx:0,lane:0,laneOffset:2,segment:0,wear:0,shift:{charge:0,time:0,uses:0},air:0,airVy:0,lap:0,cp:1,topSpeed:55,speed:0,nitro:1,spec:{nitroCap:1,topSpeed:55},pickups:0};
  const event=setupRace(track,'Endurance');
  assert.ok(sectorScore(course,gates,{pos:pts.at(-1)},0,1,359)<0);
  for(let i=0;i<15000&&bot.lap<5;i++){
    advanceRival(bot,course,gates,[bot],event,.04,bot.score||0,track.width);
    assert.ok(Number.isFinite(bot.score)&&Math.abs(bot.lane)<track.width/2);
  }
  assert.equal(bot.lap,5);assert.ok(bot.shift.uses>0);
});

