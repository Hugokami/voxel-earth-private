import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import * as rules from './js/arena-rules.js';
import {createCarArenaMap,carArenaCanDrive,carArenaOuterPose,CAR_ARENA_OUTER_LENGTH} from './js/car-arena-map.js';
import {createCarArenaController,arenaDriveSpec,arenaMotion} from './js/car-arena-mode.js';

const map=createCarArenaMap();
function fixture(mapSpec=map){
  const scene=new T.Scene(),updates=[],results=[],spawns=[],downs=[];
  const raceCar={pos:new T.Vector3(),mesh:new T.Group(),hp:380,nitroFlames:{visible:false},nitroLight:{intensity:0},
    spec:Object.freeze({topSpeed:68,accel:32,steerRate:2.8,nitroCap:1.3})};
  const released=[];
  const ctrl=createCarArenaController({scene,rules,map:mapSpec,createRival:()=>new T.Group(),releaseRival:model=>released.push(model.name),onUpdate:x=>updates.push(x),onFinish:x=>results.push(x),
    onPlayerSpawn:p=>spawns.push(p.spawnRevision),onPlayerDown:()=>downs.push(true)});
  return {scene,ctrl,car:raceCar,updates,results,spawns,downs,released};
}
const step=(c,seconds)=>{for(let i=0;i<Math.ceil(seconds/.04);i++)c.tick(.04);};
function placePlayer(ctrl,car,x,z,yaw=0){
  const p=ctrl.player;
  Object.assign(p,{x,z,yaw});
  car.yaw=car.travelYaw=yaw;car.pos.set(x,map.driveY+.025,z);
}

test('real rules and packed-map adapter start one player and five safe drivers and clean up the scene',()=>{
  const {scene,ctrl,car,updates,released}=fixture();
  assert.equal(ctrl.start(car,'invalid'),false);
  assert.equal(ctrl.start(car,'arc'),false,'old kit is not a displayed match choice');
  assert.equal(ctrl.start(car,'foam'),true);
  assert.equal(ctrl.rivals.length,5);
  assert.equal(ctrl.match.actors.length,6);
  const poses=new Set(ctrl.match.actors.map(a=>a.x+','+a.z));
  assert.equal(poses.size,6);
  assert.ok(ctrl.match.actors.every(a=>carArenaCanDrive(a.x,a.z,1.65)));
  assert.equal(ctrl.player.kit,'foam');
  assert.deepEqual(ctrl.rivals.map(rival=>rival.kit),['pulse','foam','pulse','foam','pulse']);
  assert.deepEqual([ctrl.player.x,ctrl.player.z],[map.spawnSlots[0].x,map.spawnSlots[0].z]);
  assert.equal(updates.at(-1).secondsLeft,180);
  assert.equal(updates.at(-1).shielded,true);
  assert.equal(ctrl.activate(),false);
  const group=scene.getObjectByName('Afterglow Arena vehicles and feedback');
  assert.equal(group.children.filter(node=>node.name.startsWith('rival-')).length,5);
  const start=ctrl.rivals.map(a=>[a.x,a.z]);
  ctrl.setPaused(true);
  step(ctrl,2);
  assert.equal(ctrl.match.elapsed,0);
  assert.equal(ctrl.activate(),false);
  ctrl.setPaused(false);
  step(ctrl,11);
  assert.ok(ctrl.rivals.filter((a,i)=>Math.hypot(a.x-start[i][0],a.z-start[i][1])>22).length>=4);
  assert.ok(ctrl.match.actors.every(a=>carArenaCanDrive(a.x,a.z,1.65)));
  assert.equal(updates.at(-1).secondsLeft<170,true);
  ctrl.stop();
  assert.equal(scene.getObjectByName(group.name),undefined);
  assert.deepEqual(released,['rival-1','rival-2','rival-3','rival-4','rival-5']);
  assert.equal(ctrl.active,false);
  assert.equal(car.mesh.visible,true);
  assert.equal(car.hp,380,'shared Battle Royale health is independent');
});
test('arena movement sweeps a car separation and slides safely inside the packed road',()=>{
  const actor={x:-40,z:0,yaw:-Math.PI/2,active:true};
  const other={x:-33,z:0,yaw:Math.PI/2,active:true};
  const result=arenaMotion(map,actor,{x:-27,z:0},[actor,other]);
  assert.equal(result.blocked,true);
  assert.ok(result.x<other.x);
  const stop=arenaMotion(map,actor,{x:-40,z:-31},[actor,other]);
  assert.equal(stop.blocked,true);
  assert.ok(carArenaCanDrive(stop.x,stop.z,1.65));
  const car={...actor,x:-35,z:0};
  const departure=arenaMotion(map,car,{x:-37,z:0},[car,other]);
  assert.equal(departure.blocked,false,'existing contact must allow a clean departure');
  const base=Object.freeze({topSpeed:80,accel:30,steerRate:2.7,url:'car.glb'});
  const tune=arenaDriveSpec(base);
  assert.equal(base.topSpeed,80);
  assert.ok(tune.topSpeed<base.topSpeed&&tune.topSpeed>=22);
  assert.equal(tune.url,base.url);
});

test('traveling FIRE, real hit feedback, safe respawn and once-only result in the controller',()=>{
  // Isolate the drive placement for deterministic collision timing; use the actual packed-map wall queries.
  const {scene,ctrl,car,updates,results,spawns,downs}=fixture({...map,aiNodes:[]});
  ctrl.start(car,'pulse');
  const p=ctrl.player,rival=ctrl.rivals[0];
  rules.stepArena(ctrl.match,3);
  for(const a of ctrl.rivals)a.powerCooldown=20;
  placePlayer(ctrl,car,-9,0,-Math.PI/2);
  Object.assign(rival,{x:2,z:0,yaw:Math.PI/2,shield:0,health:65});
  assert.equal(ctrl.fire(),true);
  assert.equal(rival.health,65,'launch never deals invisible instant damage');
  assert.equal(ctrl.match.effects.length,1);
  assert.equal(ctrl.fire(),false);
  assert.equal(updates.at(-1).actionReady,false);
  assert.ok(updates.at(-1).cooldownSeconds>0);
  ctrl.tick(.04);
  assert.ok(scene.getObjectByName('Arena power trails')?.visible);
  assert.equal(rival.health,65,'shot has real travel time');
  ctrl.setPaused(true);
  const time=ctrl.match.elapsed,shotX=ctrl.match.effects[0].x;
  step(ctrl,.5);
  assert.equal(ctrl.match.elapsed,time);
  assert.equal(ctrl.match.effects[0].x,shotX);
  assert.equal(scene.getObjectByName('Arena power trails')?.visible,false);
  ctrl.setPaused(false);
  step(ctrl,.5);
  assert.equal(rival.health,40);
  assert.ok(rival.x>2,'hit displacement is applied through authored motion');
  assert.deepEqual(updates.at(-1).feedback,{kind:'confirmed',direction:null,amount:25,disabled:false});

  p.health=18;rival.powerCooldown=0;
  assert.equal(ctrl.fire(rival.id),true);
  assert.equal(p.health,18);
  step(ctrl,.5);
  assert.equal(ctrl.locked,true);
  assert.equal(ctrl.movePlayer(1,0),false);
  assert.equal(car.mesh.visible,false);
  assert.equal(downs.length,1);
  assert.equal(rival.score,1);
  assert.deepEqual(updates.at(-1).feedback,{kind:'incoming',direction:'front',amount:18,disabled:true});
  step(ctrl,2.4);
  assert.equal(ctrl.locked,false);
  assert.equal(car.mesh.visible,true);
  assert.equal(p.health,100);
  assert.deepEqual(spawns,[1,2]);
  assert.equal(car.hp,380);
  assert.equal(car.pos.y,map.driveY+.025);
  assert.ok(carArenaCanDrive(car.pos.x,car.pos.z,1.65));
  assert.equal(updates.at(-1).shielded,true);
  assert.equal(updates.at(-1).feedback,null);

  rules.stepArena(ctrl.match,2);
  placePlayer(ctrl,car,-8,0,-Math.PI/2);
  Object.assign(rival,{x:2,z:0,shield:0,health:20,active:true});
  p.score=ctrl.match.targetScore-1;
  p.powerCooldown=0;
  assert.equal(ctrl.fire(),true);
  assert.equal(results.length,0,'result waits for the real hit');
  step(ctrl,.5);
  assert.deepEqual(results,[{points:6,leaderPoints:1,won:true,tie:false,reason:'target',completed:true}]);
  assert.equal(ctrl.fire(),false);
  step(ctrl,2);
  assert.equal(results.length,1);
  ctrl.stop();
  ctrl.start(car,'foam');
  assert.equal(ctrl.player.score,0);
  assert.equal(ctrl.player.kit,'foam');
  assert.equal(ctrl.match.elapsed,0);
  ctrl.stop();
});

test('simulated time can end a no-score draw without a finish line or an extra activation',()=>{
  const {ctrl,car,results}=fixture();
  ctrl.start(car,'foam');
  ctrl.match.elapsed=ctrl.match.duration-.025;
  ctrl.tick(.04);
  assert.equal(ctrl.ended,true);
  assert.deepEqual(results,[{points:0,leaderPoints:0,won:false,tie:true,reason:'time',completed:true}]);
  assert.equal(ctrl.activate(),false);
  ctrl.stop();
});

test('five opponents naturally use the road and earn points without a player fixture',()=>{
  const {ctrl,car}=fixture();
  ctrl.start(car,'pulse');
  step(ctrl,65);
  assert.ok(ctrl.rivals.some(a=>a.score>0),'opponents must interact, not just loop in formation');
  assert.ok(ctrl.match.actors.some(a=>a.spawnRevision>1));
  assert.ok(ctrl.match.actors.every(a=>carArenaCanDrive(a.x,a.z,1.65)));
  ctrl.stop();
});
test('real Arena pads apply only within a match, update availability, and reset on rematch',()=>{
  const {ctrl,car,updates}=fixture({...map,aiNodes:[]});
  ctrl.start(car,'pulse');
  const p=ctrl.player;
  const repair=ctrl.pickups.find(a=>a.kind==='repair');
  const guard=ctrl.pickups.find(a=>a.kind==='guard');
  const charge=ctrl.pickups.find(a=>a.kind==='charge');
  assert.ok([repair,guard,charge].every(pad=>pad.active));
  rules.stepArena(ctrl.match,2);
  p.health=68;placePlayer(ctrl,car,repair.x,repair.z);ctrl.tick(.04);
  assert.equal(p.health,92);
  assert.equal(repair.active,false);
  assert.deepEqual(updates.at(-1).feedback,{kind:'pickup',pickup:'repair'});
  placePlayer(ctrl,car,guard.x,guard.z);ctrl.tick(.04);
  assert.equal(p.guard,3);
  assert.equal(updates.at(-1).guardSeconds,3);
  assert.equal(guard.active,false);
  p.powerCooldown=1;
  placePlayer(ctrl,car,charge.x,charge.z);ctrl.tick(.04);
  assert.ok(p.powerCooldown<.45&&p.powerCooldown>0);
  assert.equal(charge.active,false);
  ctrl.stop();
  assert.equal(ctrl.pickups,null);
  ctrl.start(car,'foam');
  assert.ok(ctrl.pickups.every(pad=>pad.active));
  assert.equal(ctrl.player.guard,0);
  assert.equal(ctrl.player.health,100);
  assert.equal(car.hp,380);
  ctrl.stop();
});
test('Arena combat clarity shows ready lane and real rival windup, clears on cooldown, cover, and pause',()=>{
  let covered=false;
  const mapSpec={...map,aiNodes:[],powerBlocked:()=>covered};
  const {scene,ctrl,car,updates}=fixture(mapSpec);
  ctrl.start(car,'pulse');
  const lane=()=>scene.getObjectByName('Arena forward lane');
  const warning=()=>scene.getObjectByName('Arena rival windup');
  assert.equal(lane().visible,false,'spawn protection hides Fire lane');
  placePlayer(ctrl,car,-30,0,0);
  ctrl.player.shield=0;
  const [rival,...others]=ctrl.rivals;
  Object.assign(rival,{x:-40,z:0,yaw:-Math.PI/2,shield:0});
  for(const actor of others)Object.assign(actor,{active:false,respawn:30});
  for(let i=0;i<12&&!updates.at(-1).threatWarning;i++)ctrl.tick(.02);
  assert.equal(updates.at(-1).threatWarning,true);
  assert.equal(warning().count,1);
  assert.equal(ctrl.match.effects.length,0,'warning precedes existing launch');
  assert.equal(lane().visible,true);
  assert.equal(lane().rotation.y,car.yaw);
  ctrl.setPaused(true);
  assert.equal(warning().visible,false);
  assert.equal(updates.at(-1).threatWarning,false);
  assert.equal(lane().visible,false);
  ctrl.setPaused(false);
  covered=true;ctrl.tick(.02);
  assert.equal(warning().visible,false,'lost line of sight cancels windup warning');
  assert.equal(lane().visible,false,'near cover removes blocked centerline');
  covered=false;
  assert.equal(ctrl.fire(),true);
  assert.equal(lane().visible,false,'accepted Fire immediately hides the lane while cooling down');
  assert.equal(updates.at(-1).actionReady,false);
  ctrl.stop();
  assert.equal(lane(),undefined);
  assert.equal(warning(),undefined);
});

test('actual rivals warn and hit the real player spawn without a parked target fixture',()=>{
  const {ctrl,car,updates}=fixture();
  ctrl.start(car,'pulse');
  let warned=false,damaged=false;
  for(let i=0;i<375;i++){
    ctrl.tick(.04);
    warned ||= updates.at(-1).threatWarning;
    if(ctrl.player.health<100){
      damaged=true;
      assert.equal(updates.at(-1).feedback?.kind,'incoming');
      break;
    }
  }
  assert.equal(warned,true);
  assert.equal(damaged,true);
  assert.equal(car.hp,380);
  ctrl.stop();
});
test('physical Fire sources repeat only at normal cadence and stop on release and pause',()=>{
  const {ctrl,car}=fixture({...map,aiNodes:[]});
  ctrl.start(car,'pulse');
  assert.equal(ctrl.setFireHeld(true,'keyboard'),false,'held during spawn shielding');
  step(ctrl,1.36);
  assert.equal(ctrl.match.effectSequence,2,'valid once spawn shielding ended');
  assert.equal(ctrl.setFireHeld(true,'pointer'),false);
  ctrl.setFireHeld(false,'keyboard');
  step(ctrl,.92);
  assert.equal(ctrl.match.effectSequence,2);
  step(ctrl,.08);
  assert.equal(ctrl.match.effectSequence,3,'separate pointer stays held and observes regular cooldown');
  ctrl.setFireHeld(false,'pointer');
  step(ctrl,1.3);
  assert.equal(ctrl.match.effectSequence,3,'releasing final source stops all repeats');
  ctrl.setFireHeld(true,'pointer');
  assert.equal(ctrl.match.effectSequence,4);
  ctrl.setPaused(true);
  step(ctrl,1.3);
  ctrl.setPaused(false);
  step(ctrl,1.3);
  assert.equal(ctrl.match.effectSequence,4,'resume never inherits the pre-pause hold');
  ctrl.stop();
});
test('touching full Repair explains why it stays and ready Quick Charge primes',()=>{
  const {ctrl,car,updates}=fixture({...map,aiNodes:[]});
  ctrl.start(car,'pulse');
  rules.stepArena(ctrl.match,2);
  const repair=ctrl.pickups.find(p=>p.kind==='repair'),charge=ctrl.pickups.find(p=>p.kind==='charge');
  placePlayer(ctrl,car,repair.x,repair.z);
  ctrl.tick(.04);
  assert.deepEqual(updates.at(-1).feedback,{kind:'pad',pickup:'repair'});
  assert.equal(repair.active,true);
  placePlayer(ctrl,car,charge.x,charge.z);
  ctrl.tick(.04);
  assert.equal(charge.active,false);
  assert.equal(updates.at(-1).chargePrimed,true);
  ctrl.stop();
});

test('advanced loadout includes readable mixed rivals, live charge UI, and clears charge on Rematch',()=>{
  const {scene,ctrl,car,updates}=fixture({...map,aiNodes:[]});
  assert.equal(ctrl.start(car,'lance'),true);
  assert.deepEqual(ctrl.rivals.map(rival=>rival.kit),['pulse','foam','scatter','lance','pulse']);
  rules.stepArena(ctrl.match,3);
  for(const a of ctrl.rivals)a.powerCooldown=20;
  placePlayer(ctrl,car,-14,0,-Math.PI/2);
  const rival=ctrl.rivals[0];Object.assign(rival,{x:2,z:0,yaw:Math.PI/2,shield:0,health:94});
  assert.equal(ctrl.fire(),true);
  assert.equal(updates.at(-1).charging,true);
  assert.equal(updates.at(-1).actionReady,false);
  step(ctrl,.31);
  assert.equal(rival.health,94);
  assert.equal(scene.getObjectByName('Arena power trails').visible,true);
  ctrl.setPaused(true);
  const left=ctrl.match.effects[0].chargeLeft;
  step(ctrl,.25);
  assert.equal(ctrl.match.effects[0].chargeLeft,left);
  ctrl.setPaused(false);
  step(ctrl,.66);
  assert.equal(rival.health,50);
  assert.equal(updates.at(-1).charging,false);
  assert.equal(updates.at(-1).feedback.kind,'confirmed');
  assert.equal(ctrl.start(car,'scatter'),true);
  assert.equal(ctrl.match.effects.length,0);
  assert.equal(ctrl.player.kit,'scatter');
});

test('road movement through both Momentum gates briefly boosts driving without changing combat',()=>{
  const {scene,ctrl,car,updates}=fixture({...map,aiNodes:[]});
  assert.equal(ctrl.start(car,'scatter'),true);
  rules.stepArena(ctrl.match,2);
  for(const a of ctrl.rivals)Object.assign(a,{active:false,health:0,respawn:90});
  const gate=scene.getObjectByName('Arena Momentum gates');
  assert.ok(gate?.isInstancedMesh&&gate.count===18);
  assert.equal(gate.material.toneMapped,false);
  const east=50+Math.PI*10+15,west=east+CAR_ARENA_OUTER_LENGTH/2;
  const start=carArenaOuterPose(east-3);
  placePlayer(ctrl,car,start.x,start.z,start.yaw);
  ctrl.tick(.04);
  const readScale=()=>ctrl.momentumScale;
  const before=ctrl.player;
  assert.equal(readScale(),1);
  let armed=false,boosted=false;
  for(let d=east-1.8;d<west+3;d+=1.2){
    const q=carArenaOuterPose(d);
    car.yaw=q.yaw;
    assert.equal(ctrl.movePlayer(q.x-ctrl.player.x,q.z-ctrl.player.z),true,'actual authored curve and freight lane');
    ctrl.tick(.05);
    const cue=updates.at(-1).momentumText;
    if(cue==='Next: West gate'){armed=true;assert.equal(readScale(),1);}
    if(cue==='Momentum'){boosted=true;assert.ok(readScale()>1&&readScale()<=1.1);}
  }
  assert.ok(armed&&boosted,'both physical gates reward a real driving route');
  assert.equal(before.health,100);
  assert.equal(before.score,0);
  assert.equal(before.powerCooldown,0);
  assert.equal(ctrl.match.effects.length,0);
  assert.equal(readScale()>1,true);
  const remaining=readScale();ctrl.setPaused(true);step(ctrl,.8);
  assert.equal(readScale(),1);
  ctrl.setPaused(false);assert.equal(readScale(),remaining);
  step(ctrl,1);assert.equal(readScale(),1);
  ctrl.start(car,'pulse');assert.equal(readScale(),1);
  assert.equal(updates.at(-1).momentumText??null,null);
  ctrl.stop();assert.equal(scene.getObjectByName('Arena Momentum gates'),undefined);
});
