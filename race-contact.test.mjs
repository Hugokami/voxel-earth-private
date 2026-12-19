import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,Scene,Vector3} from './assets/three-r160/build/three.module.js';
import {pinRaceContactToGate,resolveRaceContacts,stageRaceBody} from './js/race-contact.js';
import {gateFraction,setupRace} from './js/race-events.js';
import {createRacingController} from './js/racing-mode.js';
import {applyRivalContactOffset,scoreRivalMotion} from './js/race-rivals.js';

const drive=(start,end=start,yaw=-Math.PI/2,y=0)=>stageRaceBody({},{
  pos:{x:end[0],y:zHeight(end,y),z:end[1]},yaw
},{x:start[0],y:zHeight(start,y),z:start[1]});
const zHeight=(xz,fallback)=>xz[2]??fallback;
const road=(x=0)=>({pos:{x,z:0},tan:{x:1,z:0},right:{x:0,z:1}});
const TRAVEL=.05;

test('nose-to-tail sweep catches a driver which would pass entirely through a slower car',()=>{
  const rear=drive([-8,0],[8,0]),front=drive([0,0],[1,0]);
  resolveRaceContacts([rear,front],TRAVEL);
  assert.ok(rear.x<front.x-4.15,'whole tail extends beyond its center');
  assert.equal(front.driveX,1,'leading driver is not launched forward');
  assert.ok(rear.loss>0&&rear.loss<=9);
  assert.equal(front.loss,0);
});

test('glancing same-direction side touches retain forward speed and the driving line',()=>{
  const left=drive([0,-1.21],[2,-.8]),right=drive([0,1.21],[2,1.21]);
  resolveRaceContacts([left,right],TRAVEL);
  assert.ok(right.z-left.z>=2.07);
  assert.ok(left.loss>0&&left.loss<4);
  assert.ok(left.x>1.95&&right.x>1.95);
  assert.equal(right.loss,0);
  const clear=[drive([0,-1.2],[3,-1.2]),drive([0,1.2],[3,1.2])];
  resolveRaceContacts(clear,TRAVEL);
  assert.deepEqual(clear.map(b=>[b.x,b.z,b.loss]),[[3,-1.2,0],[3,1.2,0]]);
});

test('opposite high-speed cars do not tunnel, and bridges/air separation are not contact',()=>{
  const a=drive([-7,0],[7,0]),b=drive([7,0],[-7,0],Math.PI/2);
  resolveRaceContacts([a,b],TRAVEL);
  assert.ok(a.x<-.5&&b.x>.5);
  assert.ok(a.loss>0&&b.loss>0);
  const elevated=[drive([-7,0],[7,0],-Math.PI/2,3),drive([7,0],[-7,0],Math.PI/2)];
  resolveRaceContacts(elevated,TRAVEL);
  assert.deepEqual(elevated.map(t=>[t.x,t.loss]),[[7,0],[-7,0]]);
});

test('full grid is deterministic, bounded, and does not kick already separating cars',()=>{
  const run=()=>{
    const all=Array.from({length:8},()=>drive([0,0]));
    resolveRaceContacts(all,TRAVEL);
    assert.ok(all.every(b=>Number.isFinite(b.x+b.z)&&Math.hypot(b.x,b.z)<=.280001&&b.loss===0));
    assert.ok(all.some(b=>Math.hypot(b.x,b.z)>.05),'coincident centers still get a stable separation');
    return all.map(b=>[b.x,b.z,b.loss]);
  };
  assert.deepEqual(run(),run());
  const escaping=[drive([0,-.85],[0,-2]),drive([0,.85],[0,2])];
  resolveRaceContacts(escaping,TRAVEL);
  assert.deepEqual(escaping.map(b=>[b.z,b.loss]),[[-2,0],[2,0]]);
  const normalGrid=Array.from({length:8},(_,i)=>drive([Math.floor(i/2)*6.5,(i%2?1:-1)*3]));
  resolveRaceContacts(normalGrid,TRAVEL);
  assert.ok(normalGrid.every(b=>b.loss===0&&b.push===0));
});

test('depenetration is not a crossing; clear driven gates and ordinary gate width still count',()=>{
  const gate=road(),before={x:-.5,z:0};
  const body={driveX:-.06,driveZ:0,x:.08,z:0};
  pinRaceContactToGate(body,gate);
  assert.ok(body.x<0);
  assert.equal(gateFraction(before,{x:body.driveX,z:body.driveZ},gate,14),null);
  const driven={driveX:.05,driveZ:0,x:-.08,z:0};
  pinRaceContactToGate(driven,gate);
  assert.ok(driven.x>0);
  assert.ok(gateFraction(before,{x:driven.driveX,z:driven.driveZ},gate,14)>.8);
  assert.equal(gateFraction({x:-.5,z:8.1},{x:.5,z:8.1},gate,14),null);
});

test('rival lane and segment retain a contact correction for the next update',()=>{
  const samples=[
    {length:5,distance:0,tan:new Vector3(1,0,0),right:new Vector3(0,0,1),pos:new Vector3()},
    {length:5,distance:5,tan:new Vector3(1,0,0),right:new Vector3(0,0,1),pos:new Vector3(5,0,0)}
  ];
  const course={samples,length:10};
  const bot={splineIdx:1,segment:.2,lane:4.8,pos:new Vector3(4.8,0,5),cp:1,lap:0,shift:{}};
  applyRivalContactOffset(bot,course,-.4,.6,14);
  assert.equal(bot.splineIdx,0);
  assert.ok(Math.abs(bot.segment-4.8)<.001);
  assert.equal(bot.lane,5);
  const gates=[{...road(0),distance:0},{...road(5),distance:5}];
  scoreRivalMotion(bot,course,gates,{format:"Grand Prix"},14,{x:4.5,z:5},{x:4.9,z:5});
  assert.equal(bot.cp,1,'rendered correction alone cannot earn a gate');
  scoreRivalMotion(bot,course,gates,{format:"Grand Prix"},14,{x:4.9,z:5},{x:5.2,z:5});
  assert.equal(bot.cp,0);
});

test('time attack ghosts, checkpoint rush and practice formats never join a contact field',()=>{
  const source=readFileSync(new URL('./js/racing-mode.js',import.meta.url),'utf8');
  for(const format of ['Time Attack','Checkpoint Rush','Drift King']){
    const event=setupRace({laps:3},format);
    assert.equal(event.solo,true);
    assert.equal(event.grid,1);
  }
  assert.equal(setupRace({laps:3},'Grand Prix').grid,8);
  assert.match(source,/function moveRaceField[\s\S]*?if\(event\.solo\|\|!bots\.length\)return playerCar\.pos;/);
  assert.match(source,/for\(const b of bots\)[\s\S]*?stageRaceBody\(body,b,b\.lastPosition\)/);
  assert.doesNotMatch(source,/stageRaceBody\([^,]+,ghost,/);
  assert.match(source,/gateFraction\(previous,drivenTo,gate,track\.width\)/);
});


test('the real Grand Prix controller gets the pack moving and brakes a swept rear-end hit',()=>{
  globalThis.matchMedia=()=>({matches:false});
  globalThis.localStorage={getItem:()=>null,setItem(){}};
  const ui={},canvas={fillRect(){},fillText(){},createLinearGradient:()=>({addColorStop(){}})};
  globalThis.document={createElement:()=>({getContext:()=>canvas}),getElementById:id=>ui[id]??={
    dataset:{},style:{setProperty(){}},setAttribute(){},classList:{remove(){},add(){}},querySelector(){return null;}
  }};
  let bumps=0;
  const scene=new Scene();
  const controller=createRacingController({scene,groundY:()=>20,
    audio:{playBump(){bumps++;}},spawnParticle(){},showPrompt(){}});
  const player={spec:{id:'court',topSpeed:52,nitroCap:1},pos:new Vector3(),mesh:new Group(),name:'court'};
  controller.startRace(0,player,'Grand Prix');
  assert.equal(controller.bots.length,7);
  controller.update(3.5,0,player,false);
  const grid=controller.bots.map(b=>b.pos.clone());
  for(let i=0;i<240;i++)controller.update(1/60,i/60,player,false);
  assert.ok(controller.bots.every((b,i)=>b.pos.distanceTo(grid[i])>30),JSON.stringify(controller.bots.map((b,i)=>[b.id,b.pos.distanceTo(grid[i]),b.speed,b.splineIdx,b.lane])));
  const b=controller.bots[3];
  for(const rival of controller.bots)if(rival!==b)rival.finished=true;
  b.speed=7;b.topSpeed=12;b.shift.charge=b.shift.time=0;
  controller.resetToCheckpoint(player);
  const fwd=new Vector3(-Math.sin(b.yaw),0,-Math.cos(b.yaw));
  player.pos.copy(b.pos).addScaledVector(fwd,-5.4);
  player._splineIdx=b.splineIdx;
  player.yaw=player.travelYaw=b.yaw;
  player.speed=43;
  controller.update(.01,0,player,false);
  const before=bumps;
  controller.applyTrackPhysics(player,.05,fwd.x*3.6,fwd.z*3.6,false);
  controller.update(.05,0,player,false);
  assert.ok(player.speed<42,'the actual car loses closing speed on contact');
  assert.ok(b.pos.clone().sub(player.pos).dot(fwd)>3.95,'the rear car does not clip through the rival');
  assert.equal(bumps,before+1);
  controller.stopRace();
});
