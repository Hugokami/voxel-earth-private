import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {circuitPoints} from './js/circuit-bed.js';
import {MARKET_TRACK,MARKET_ENTRY,MARKET_APEX,MARKET_EXIT,marketShiftLane,marketLine,sectorName} from './js/market-racing.js';
import {paceKey,finishSplits,validSplits,biggestSectorLoss,ghostRecordKey} from './js/race-pace.js';
import {gateFraction,setupRace} from './js/race-events.js';
import {earnShift,fireShift} from './js/track-rewards.js';
import {AudioEngine} from './js/audio.js';
import {createRacingController,RACE_TRACKS} from './js/racing-mode.js';
import {raceSlideIntent,raceCoastDrag,steerRaceCar} from './js/race-drift.js';

const track=MARKET_TRACK,pts=circuitPoints(track,T).slice(0,-1);
const samples=pts.map((pos,i)=>{
  const tan=pts[(i+1)%pts.length].clone().sub(pts[(i+pts.length-1)%pts.length]).normalize();
  return {pos,tan,right:new T.Vector3(-tan.z,0,tan.x).normalize(),yaw:Math.atan2(-tan.x,-tan.z),idx:i};
});
const gates=track.points.map(([x,z,y])=>{
  const pos=new T.Vector3(x,y,z);
  return {...samples.reduce((a,b)=>pos.distanceToSquared(a.pos)<pos.distanceToSquared(b.pos)?a:b),pos};
});

test('both market lines stay inside the rails and cross the same gates, and the inside route is shorter',()=>{
  const line=marketLine(gates);
  assert.ok(line.first>0&&line.last<360);
  assert.ok(line.insideHalf*2>2.05&&line.insideHalf<line.outsideHalf);
  let inside=0,outside=0,previous,passed={inside:[],outside:[]};
  for(let i=line.first;i<=line.last;i++){
    const sample=samples[i],offset=line.offset(i);
    const pair={};
    for(const [kind,half] of [['inside',line.insideHalf],['outside',line.outsideHalf]]){
      assert.ok(Math.abs(offset[kind])+half<track.width/2-1.45);
      pair[kind]=sample.pos.clone().addScaledVector(sample.right,offset[kind]);
      if(previous){
        for(let cp=MARKET_ENTRY;cp<=MARKET_EXIT;cp++){
          if(gateFraction(previous[kind],pair[kind],gates[cp],track.width)!=null)passed[kind].push(cp);
        }
      }
    }
    if(previous){
      inside+=pair.inside.distanceTo(previous.inside);
      outside+=pair.outside.distanceTo(previous.outside);
    }
    previous=pair;
  }
  assert.deepEqual(passed.inside,[MARKET_ENTRY,MARKET_APEX,MARKET_EXIT]);
  assert.deepEqual(passed.outside,passed.inside);
  assert.ok(outside-inside>16,`${inside} vs ${outside}`);
});
test('charge is placed at the inside exit, after the market apex',()=>{
  assert.equal(marketShiftLane(MARKET_APEX),null);
  const lane=marketShiftLane(MARKET_EXIT),gate=gates[MARKET_EXIT];
  assert.equal(lane.signature,true);
  assert.equal(marketShiftLane(0),null);
  const at=k=>gate.pos.clone().addScaledVector(gate.right,k);
  const car={speed:22,yaw:gate.yaw,braking:false,airVy:0};
  const shift={charge:1,time:0,uses:0};
  function cross(k){return earnShift(shift,lane,at(k).addScaledVector(gate.tan,-2),at(k).addScaledVector(gate.tan,2),gate,.5,car);}
  assert.equal(cross(-4),false);
  assert.equal(cross(lane.center),true);
  assert.equal(fireShift(shift,car),true);
  assert.equal(sectorName(track.id,MARKET_EXIT),'Lantern exit');
});
test('pace records preserve format, car, course and standing/flying comparability',()=>{
  const key=(format,lap)=>paceKey(track.id,'carA',format,lap);
  assert.notEqual(key('Grand Prix',0),key('Grand Prix',1));
  assert.equal(key('Grand Prix',1),key('Grand Prix',2));
  assert.notEqual(key('Grand Prix',1),key('Time Attack',0));
  assert.equal(key('Touge',0),null);
  assert.notEqual(key('Grand Prix',0),paceKey('other','carA','Grand Prix',0));
  assert.notEqual(key('Grand Prix',0),paceKey(track.id,'carB','Grand Prix',0));
  assert.equal(ghostRecordKey(track.id,'carA'),'ve_ghost_1_lantern_market_carA');
  assert.equal(setupRace(track,'Time Attack').laps,1);
});
test('split coaching reports the largest sector loss, not the largest cumulative delta',()=>{
  const reference=finishSplits([21,4,9,13],4), current=finishSplits([24,5,8,16],4);
  assert.deepEqual(reference,[4,9,13,21]);
  assert.deepEqual(biggestSectorLoss(current,reference),{sector:3,seconds:4});
  assert.deepEqual(biggestSectorLoss([3,7,10,14],reference),{sector:0,seconds:0});
  assert.equal(biggestSectorLoss(current,null),null);
  for(const corrupt of [[],[0,1,2,3],[4,10,6,14],Array(4),[1,2,3,Infinity]])assert.equal(validSplits(corrupt,4),false);
  assert.equal(finishSplits([6,2,,5],4),null);
});

test('Market road is substantially wider and its checkpoint uses the additional lateral space',()=>{
  assert.equal(track.width,33);
  const gate=gates[MARKET_APEX],near=gate.pos.clone().addScaledVector(gate.right,14);
  const from=near.clone().addScaledVector(gate.tan,-2),to=near.clone().addScaledVector(gate.tan,2);
  assert.equal(gateFraction(from,to,gate,24),null);
  assert.ok(Math.abs(gateFraction(from,to,gate,track.width)-.5)<1e-9);
});
test('Racing handbrake breaks away only while steering and moving, and keeps slide speed',()=>{
  assert.equal(raceSlideIntent(26,.45,true,false,false,false),true);
  assert.equal(raceSlideIntent(26,.08,true,false,false,false),false);
  assert.equal(raceSlideIntent(26,.45,true,false,true,false),false);
  assert.equal(raceSlideIntent(-26,.45,true,false,false,false),false);
  assert.equal(raceSlideIntent(8,.13,true,false,false,true),true);
  assert.ok(.7<Math.exp(-raceCoastDrag(true,true,false)*.5));
  assert.ok(Math.exp(-raceCoastDrag(true,false,false)*.5)<.3);
});
test('Race drift is bounded and smoothly recovers on countersteer or release',()=>{
  const car={yaw:0,travelYaw:0,steer:.39};
  const gap=c=>Math.abs(Math.atan2(Math.sin(c.yaw-c.travelYaw),Math.cos(c.yaw-c.travelYaw)));
  for(let i=0;i<30;i++){car.yaw+=.022;steerRaceCar(car,true,true,1,1/60);}
  assert.ok(gap(car)>.25&&gap(car)<.68);
  const former=gap(car),hold={...car},counter={...car,steer:-.39};
  for(let i=0;i<8;i++){
    hold.yaw+=.022;steerRaceCar(hold,true,true,1,1/60);
    counter.yaw-=.022;steerRaceCar(counter,true,true,1,1/60);
  }
  assert.ok(gap(counter)<former*.4&&gap(counter)<gap(hold));
  steerRaceCar(car,false,false,1,1/60);
  assert.ok(gap(car)>0&&gap(car)<former);
  for(let i=0;i<20;i++)steerRaceCar(car,false,false,1,1/60);
  assert.ok(gap(car)<.01);
});


test('the Market brake board leads turn-in by a useful distance',()=>{
  const line=marketLine(gates);
  const distance=pts.slice(line.brake+1,gates[MARKET_ENTRY].idx+1)
    .reduce((sum,point,i)=>sum+point.distanceTo(pts[line.brake+i]),0);
  assert.ok(line.brake>gates[1].idx&&line.brake<line.first);
  assert.ok(distance>=65&&distance<=100,`Early cue lead: ${distance.toFixed(1)} m`);
});

test('Market exit chime uses the effects bus, respects mix and mute, and does not wake paused audio',()=>{
  const engine=new AudioEngine(),nodes=[],effects={};
  engine.buses.effects=effects;
  engine.ctx={state:'running',currentTime:3,
    createOscillator:()=>({frequency:{setValueAtTime(hz,t){nodes.push(['tone',hz,t]);}},connect(){},start(){},stop(){}}),
    createGain:()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(volume){assert.ok(volume<.05);},exponentialRampToValueAtTime(){}},
      connect(bus){assert.equal(bus,effects);}})};
  engine.muted=true;engine.playMarketExitCue();assert.equal(nodes.length,0);
  engine.muted=false;
  for(const key of ['master','effects']){
    engine.mix[key]=0;engine.playMarketExitCue();assert.equal(nodes.length,0);engine.mix[key]=100;
  }
  engine.ctx.state='suspended';engine.playMarketExitCue();assert.equal(nodes.length,0);
  engine.ctx.state='running';engine.playMarketExitCue();
  assert.deepEqual(nodes.map(e=>e[1]),[546,728]);
  assert.ok(nodes[1][2]>nodes[0][2]);
});

test('the Market controller cues only an earned, usable single charge at the signature exit',()=>{
  let appReduce=false,osReduce=false;
  globalThis.matchMedia=query=>({get matches(){return query.includes('reduced-motion')&&osReduce;}});
  globalThis.localStorage={getItem:()=>null,setItem(){}};
  const ui={};
  const canvas={fillRect(){},fillText(){},createLinearGradient:()=>({addColorStop(){}})};
  globalThis.document={createElement:()=>({getContext:()=>canvas}),getElementById:id=>ui[id]??={
    dataset:{},style:{setProperty(){}},setAttribute(){},classList:{remove(){},add(){}},querySelector(){return null;}
  }};
  const prompts=[];let sounds=0;
  const scene=new T.Scene();
  const controller=createRacingController({scene,groundY:()=>20,
    audio:{playMarketExitCue(){sounds++;}},spawnParticle(){},showPrompt:text=>prompts.push(text),reduceMotion:()=>appReduce});
  const player={spec:{id:'court',topSpeed:50,nitroCap:1},pos:new T.Vector3(),mesh:new T.Group(),name:'court'};
  const index=RACE_TRACKS.findIndex(t=>t.id===MARKET_TRACK.id);
  const race=(startCharge,exitCharge,exitBrake)=>{
    controller.startRace(index,player,'Time Attack');
    controller.update(3.5,0,player,false);
    for(let cp=1;cp<=4;cp++){
      const g=gates[cp],center=cp===1&&startCharge||cp===4&&exitCharge?marketShiftLane(cp).center:0;
      player.speed=24;player.braking=cp===4&&exitBrake;player.airVy=0;
      player.yaw=player.travelYaw=g.yaw;player._splineIdx=g.idx;
      player.pos.copy(g.pos).addScaledVector(g.right,center).addScaledVector(g.tan,-2);
      controller.update(.05,0,player,false);
      player.pos.addScaledVector(g.tan,4);
      controller.update(.05,0,player,false);
    }
  };
  for(const args of [[false,false,false],[true,false,false],[false,true,true]]){
    race(...args);assert.equal(sounds,0);
    assert.equal(ui['race-exit-status'].textContent,'');
  }
  race(false,true,false);
  assert.equal(sounds,1);
  assert.ok(ui['race-shift-copy'].textContent.includes('Exit Blink'));
  assert.equal(ui['race-exit-status'].textContent,'Pixel Blink ready at Lantern Exit');
  assert.ok(!prompts.includes('PIXEL BLINK READY'));
  assert.equal(controller.coachesMarketTurn(player),true);
  assert.equal(ui['race-shift-meter'].max,1);
  assert.equal(ui['race-shift-meter'].value,1);
  const safe={pos:player.pos.clone(),yaw:player.yaw,idx:player._splineIdx};
  const blocked=gates[5];
  player.pos.copy(blocked.pos).addScaledVector(blocked.tan,-.7);
  player.yaw=blocked.yaw;player._splineIdx=blocked.idx;
  assert.equal(controller.activateShift(player),false);
  assert.equal(ui['race-shift-meter'].value,1);
  assert.ok(prompts.includes('SHIFT BLOCKED · CHARGE KEPT'));
  player.pos.copy(safe.pos);player.yaw=safe.yaw;player._splineIdx=safe.idx;
  const from=player.pos.clone(),speed=player.speed;
  assert.equal(controller.activateShift(player),true);
  assert.equal(ui['race-exit-status'].textContent,'');
  assert.match(ui['race-shift-copy'].textContent,/^Blink [0-9.]+ m$/);
  assert.ok(Math.hypot(player.pos.x-from.x,player.pos.z-from.z)>=2);
  assert.equal(player.speed,speed);
  assert.equal(controller.activateShift(player),false);
  const blink=scene.getObjectByName('Pixel Blink departure and arrival');
  const trail=scene.getObjectByName('Pixel Shift trail');
  controller.update(.025,0,player,false);
  assert.ok(blink.visible&&!trail.visible,'blink has fixed endpoints, no acceleration trail');
  appReduce=true;
  controller.update(.025,0,player,false);
  assert.ok(!blink.visible,'reduced motion hides the short world burst');
  assert.equal(sounds,1);
  controller.stopRace();
  assert.equal(controller.coachesMarketTurn(player),false);
});
