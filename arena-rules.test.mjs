import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_MAX_HEALTH,ARENA_TARGET_SCORE,ARENA_DURATION,ARENA_RESPAWN_SECONDS,ARENA_SHIELD_SECONDS,
  ARENA_SPAWN_CLEARANCE,ARENA_SLOT_SPACING,ARENA_MAX_EFFECTS,ARENA_POWER_KITS,ARENA_GUARD_SECONDS,
  createArenaMatch,stepArena,useArenaShot,useArenaPower,drainArenaEvents,disableArenaVehicle,grantArenaGuard,snapshotArena
} from './js/arena-rules.js';

const slots=[
  {x:0,z:0,yaw:0},{x:12,z:0,yaw:1},{x:24,z:0,yaw:2},{x:0,z:12,yaw:3},
  {x:12,z:12,yaw:4},{x:24,z:12,yaw:5},{x:0,z:24,yaw:6},{x:12,z:24,yaw:7}
];
const roster=[{id:'player',kit:'pulse'},{id:'one',kit:'arc'},{id:'two',kit:'foam'},
  {id:'three',kit:'pulse'},{id:'four',kit:'arc'},{id:'five',kit:'foam'}];
const actor=(m,id)=>m.actors.find(entry=>entry.id===id);
const at=(m,id,x,z,yaw=0)=>Object.assign(actor(m,id),{x,z,yaw});
const newMatch=options=>createArenaMatch({roster,spawnSlots:slots,...options});
function ready(options){
  const m=newMatch(options);
  stepArena(m,ARENA_SHIELD_SECONDS);
  m.actors.forEach((a,i)=>at(m,a.id,60+i*7,50));
  return m;
}
const hits=m=>drainArenaEvents(m).filter(e=>e.type==='hit');

test('a fresh match starts six independent cars with valid slots and detached diagnostics',()=>{
  const m=newMatch({seed:23});
  assert.equal(m.actors.length,6);
  assert.equal(m.targetScore,ARENA_TARGET_SCORE);
  assert.equal(m.duration,ARENA_DURATION);
  assert.equal(m.winner,null);
  assert.equal(new Set(m.actors.map(a=>a.x+':'+a.z)).size,6);
  for(const a of m.actors)assert.ok(a.active&&a.health===ARENA_MAX_HEALTH&&a.shield===ARENA_SHIELD_SECONDS&&a.spawnRevision===1);
  const snap=snapshotArena(m);
  assert.deepEqual(snap,snapshotArena(newMatch({seed:23})));
  snap.actors[0].score=90;snap.actors[0].health=12;
  assert.equal(m.actors[0].score,0);assert.equal(m.actors[0].health,ARENA_MAX_HEALTH);
  assert.throws(()=>newMatch({roster:[roster[0],roster[0]]}),/unique IDs/);
  assert.throws(()=>newMatch({roster:[roster[0],{id:'b',kit:'not-arcade'}]}),/known exclusive kit/);
  assert.throws(()=>newMatch({spawnSlots:slots.slice(0,3)}),/valid authored slot/);
  assert.throws(()=>newMatch({spawnSlots:[...slots.slice(0,7),{x:ARENA_SLOT_SPACING-.1,z:0,yaw:0}]}),/safely separated/);
  assert.throws(()=>newMatch({duration:Infinity}),/positive round limit/);
});

test('Pulse is visible immediately but scores only on contact and never targets behind',()=>{
  const m=newMatch();
  at(m,'player',0,0);
  at(m,'one',0,-9);
  at(m,'two',0,3.35);
  assert.equal(useArenaShot(m,'player'),null);
  assert.equal(actor(m,'player').powerCooldown,0);
  stepArena(m,ARENA_SHIELD_SECONDS);
  const fire=useArenaPower(m,'player');
  const [launch]=drainArenaEvents(m);
  assert.equal(launch.type,'launch');
  assert.equal(launch.effectId,fire.effectId);
  assert.deepEqual(fire.hits,[]);
  assert.equal(actor(m,'one').health,100);
  assert.equal(m.effects[0].sourceZ,0);
  assert.equal(useArenaShot(m,'player'),null);
  const copy=snapshotArena(m);
  copy.effects[0].z=50;
  assert.equal(m.effects[0].z,0);
  stepArena(m,.08);
  assert.ok(m.effects[0].z<0);
  assert.equal(actor(m,'one').health,100);
  at(m,'player',1,0,Math.PI);
  stepArena(m,.32);
  const [hit]=hits(m);
  assert.equal(hit.effectId,fire.effectId);
  assert.equal(hit.targetId,'one');
  assert.equal(hit.energy,ARENA_POWER_KITS.pulse.energy);
  assert.ok(hit.pushZ<0&&Math.hypot(hit.pushX,hit.pushZ)<=1);
  assert.equal(actor(m,'two').health,100);
  assert.equal(actor(m,'one').health,75);
  assert.deepEqual(m.effects,[]);
});

test('moving aside is a miss; covered targets are blocked and cooldown still applies',()=>{
  const m=ready();
  at(m,'player',0,0);
  at(m,'one',0,-9);
  const shot=useArenaShot(m,'player');
  stepArena(m,.08);
  at(m,'one',6,-9);
  stepArena(m,.68);
  assert.equal(actor(m,'one').health,100);
  const output=drainArenaEvents(m);
  assert.deepEqual(output.map(e=>e.type),['launch','expire']);
  assert.ok(output.every(e=>e.effectId===shot.effectId));
  assert.equal(useArenaShot(m,'player'),null);
  stepArena(m,ARENA_POWER_KITS.pulse.cooldown);
  at(m,'one',0,-9);
  const wall=useArenaShot(m,'player');
  let attempts=0;
  stepArena(m,.40,{blocked:(a,b)=>{
    attempts++;
    assert.equal(useArenaShot(m,'player'),null);
    assert.equal(disableArenaVehicle(m,'one','player'),false);
    assert.deepEqual(stepArena(m,1),[]);
    return Math.min(a.z,b.z)<=-4&&Math.max(a.z,b.z)>=-4;
  }});
  assert.ok(attempts>0);
  const impact=drainArenaEvents(m).find(e=>e.type==='blocked');
  assert.equal(impact.effectId,wall.effectId);
  assert.equal(impact.reason,'wall');
  assert.ok(Math.abs(impact.z+4)<.02);
  assert.equal(actor(m,'one').health,100);
  assert.equal(actor(m,'player').score,0);
  assert.equal(m.effects.length,0);
});

test('Foam has a broad slower footprint and brief drag that never stacks or locks actions',()=>{
  const p=ready();
  at(p,'player',0,0);at(p,'three',2.2,-6);
  useArenaShot(p,'player');stepArena(p,.6);
  assert.equal(hits(p).length,0,'narrow Pulse misses the edge target');
  assert.ok(ARENA_POWER_KITS.foam.speed<ARENA_POWER_KITS.pulse.speed);
  assert.ok(ARENA_POWER_KITS.foam.cooldown>ARENA_POWER_KITS.pulse.cooldown);
  const m=ready();
  at(m,'two',0,0);at(m,'three',2.2,-6);
  useArenaShot(m,'two');
  stepArena(m,.5);
  const target=actor(m,'three');
  const [hit]=hits(m);
  assert.equal(hit.targetId,'three');
  assert.equal(hit.energy,30);
  assert.ok(target.slow>0&&target.health===70&&target.active);
  assert.ok(useArenaShot(m,'three'),'drag does not lock firing');
  at(m,'two',35,0);at(m,'five',0,0);
  useArenaShot(m,'five');
  const left=target.slow;
  stepArena(m,.42);
  assert.equal(hits(m).filter(e=>e.targetId==='three').length,1);
  assert.ok(target.slow<left&&target.slow>0,'no second drag timer reset');
  assert.equal(target.health,40);
  stepArena(m,1);
  assert.equal(target.slow,0);
});

test('compatibility Arc has a bounded visible front wave and never tags the same car twice',()=>{
  const m=ready();
  at(m,'one',0,0);at(m,'player',0,-3);at(m,'three',3,-3);
  at(m,'four',0,3);at(m,'five',0,-7);
  const shot=useArenaShot(m,'one');
  stepArena(m,.18);
  assert.equal(hits(m).length,0);
  assert.ok(Math.abs(m.effects[0].radius-13*.18)<1e-8);
  assert.equal(m.effects[0].id,shot.effectId);
  stepArena(m,.7);
  assert.deepEqual(hits(m).map(e=>e.targetId),['player','three']);
  assert.equal(actor(m,'four').health,100);
  assert.equal(actor(m,'five').health,100);
  assert.equal(m.effects.length,0);
});

test('a shield safely absorbs contact and old effects end when their source loses that life',()=>{
  const m=ready();
  at(m,'player',0,0);at(m,'one',0,-6);
  actor(m,'one').shield=1;
  useArenaShot(m,'player');
  stepArena(m,.3);
  const blocked=drainArenaEvents(m).find(e=>e.type==='blocked');
  assert.equal(blocked.reason,'shield');
  assert.equal(blocked.targetId,'one');
  assert.equal(actor(m,'one').health,100);
  stepArena(m,1);
  const old=useArenaShot(m,'player');
  assert.equal(disableArenaVehicle(m,'player'),true);
  stepArena(m,.4);
  assert.ok(drainArenaEvents(m).some(e=>e.type==='expire'&&e.effectId===old.effectId));
  assert.equal(actor(m,'one').health,100);
});

test('disabled cars score once, quickly respawn at clear slots and cannot fire with spawn shield',()=>{
  const m=ready();
  assert.equal(disableArenaVehicle(m,'one','player'),true);
  assert.equal(disableArenaVehicle(m,'one','player'),false);
  assert.equal(actor(m,'player').score,1);
  assert.equal(actor(m,'one').respawn,ARENA_RESPAWN_SECONDS);
  assert.equal(useArenaShot(m,'one'),null);
  m.actors.filter(entry=>entry.active).forEach((entry,i)=>{entry.x=slots[i].x;entry.z=slots[i].z;entry.yaw=slots[i].yaw;});
  assert.deepEqual(stepArena(m,ARENA_RESPAWN_SECONDS-.01),[]);
  assert.deepEqual(stepArena(m,.01),['one']);
  const returned=actor(m,'one');
  assert.ok(returned.active&&returned.health===ARENA_MAX_HEALTH&&returned.spawnRevision===2&&returned.respawn===0);
  for(const driver of m.actors.filter(a=>a.id!=='one'))
    assert.ok(Math.hypot(returned.x-driver.x,returned.z-driver.z)>=ARENA_SPAWN_CLEARANCE);
  assert.equal(returned.shield,ARENA_SHIELD_SECONDS);
  assert.equal(useArenaShot(m,'one'),null);
  assert.equal(disableArenaVehicle(m,'one','player'),false);
  stepArena(m,ARENA_SHIELD_SECONDS);
  assert.equal(returned.shield,0);
  assert.equal(disableArenaVehicle(m,'one'),true);
  assert.equal(actor(m,'player').score,1,'environmental reset grants no bonus point');
});

test('sustained real hits lock the match on the sixth disable and never double-award a point',()=>{
  const m=ready({roster:roster.slice(0,2)});
  for(let score=1;score<=ARENA_TARGET_SCORE;score++){
    for(let hit=1;hit<=4;hit++){
      at(m,'player',0,0);at(m,'one',0,-6);
      assert.ok(useArenaShot(m,'player'));
      stepArena(m,.35);
      const [impact]=hits(m);
      assert.ok(impact,'visible collision resolves before the next Fire');
      assert.equal(impact.disabled,hit===4);
      if(hit<4)stepArena(m,ARENA_POWER_KITS.pulse.cooldown);
    }
    assert.equal(actor(m,'player').score,score);
    assert.equal(disableArenaVehicle(m,'one','player'),false);
    if(score<ARENA_TARGET_SCORE)stepArena(m,ARENA_RESPAWN_SECONDS+ARENA_SHIELD_SECONDS+.1);
  }
  assert.equal(m.phase,'finished');
  assert.equal(m.winner,'player');
  assert.equal(m.resultReason,'target');
  assert.ok(m.elapsed<ARENA_DURATION);
  const terminal=snapshotArena(m);
  assert.deepEqual(terminal.effects,[]);
  assert.deepEqual(stepArena(m,100),[]);
  assert.equal(useArenaShot(m,'player'),null);
  assert.deepEqual(snapshotArena(m),terminal);
});

test('presentation is bounded when not consumed and static hit outcomes hold across update rates',()=>{
  const spam=ready();
  at(spam,'player',0,0);
  for(let i=0;i<135;i++){
    assert.ok(useArenaShot(spam,'player'));
    assert.ok(spam.effects.length<=ARENA_MAX_EFFECTS);
    stepArena(spam,1);
  }
  assert.equal(drainArenaEvents(spam).length,96);
  assert.equal(drainArenaEvents(spam).length,0);
  for(const hz of [20,30,60,144]){
    const m=ready();
    at(m,'player',0,0);at(m,'one',0,-10);
    useArenaShot(m,'player');
    for(let i=0;i<hz;i++)stepArena(m,1/hz);
    assert.equal(hits(m).length,1);
    assert.equal(actor(m,'one').health,75);
    assert.equal(m.effects.length,0);
  }
});

test('expired tied rounds draw, unique leaders win, and a reset never advances past simulated expiry',()=>{
  const tie=newMatch();
  stepArena(tie,ARENA_DURATION+5);
  assert.equal(tie.elapsed,ARENA_DURATION);
  assert.equal(tie.phase,'finished');assert.equal(tie.winner,null);assert.equal(tie.resultReason,'time');
  const m=ready({duration:3});
  disableArenaVehicle(m,'two','one');
  stepArena(m,NaN);stepArena(m,-1);
  assert.equal(m.elapsed,ARENA_SHIELD_SECONDS);
  assert.deepEqual(stepArena(m,10),[]);
  assert.equal(m.winner,'one');
  assert.equal(m.elapsed,3);
  assert.equal(actor(m,'two').active,false);
  assert.equal(disableArenaVehicle(m,'one','player'),false);
});

test('Guard is a bounded pickup window with no additive stacking or spawn shield mutation',()=>{
  const m=ready(),car=actor(m,'three');
  assert.equal(car.guard,0);
  assert.equal(grantArenaGuard(m,'unknown',3),false);
  for(const n of [NaN,Infinity,0,-2])assert.equal(grantArenaGuard(m,car.id,n),false);
  assert.equal(grantArenaGuard(m,car.id,ARENA_GUARD_SECONDS*20),true);
  assert.equal(car.guard,ARENA_GUARD_SECONDS);
  assert.equal(car.shield,0);
  assert.equal(grantArenaGuard(m,car.id,ARENA_GUARD_SECONDS),false);
  stepArena(m,1.25);
  assert.equal(car.guard,ARENA_GUARD_SECONDS-1.25);
  assert.equal(grantArenaGuard(m,car.id,.5),false);
  assert.equal(grantArenaGuard(m,car.id,ARENA_GUARD_SECONDS),true);
  assert.equal(car.guard,ARENA_GUARD_SECONDS);
  const copy=snapshotArena(m);
  copy.actors.find(a=>a.id===car.id).guard=0;
  assert.equal(car.guard,ARENA_GUARD_SECONDS);
  stepArena(m,ARENA_GUARD_SECONDS);
  assert.equal(car.guard,0);
});

test('Guard reduces actual incoming damage, still fires and preserves ordinary hit feedback and push',()=>{
  const m=ready();
  const car=at(m,'three',0,-6);
  at(m,'player',0,0);
  assert.equal(grantArenaGuard(m,car.id,3),true);
  const outgoing=useArenaShot(m,car.id);
  assert.ok(outgoing,'the pickup does not lock firing');
  const shot=useArenaShot(m,'player');
  stepArena(m,.4);
  const incoming=hits(m).find(e=>e.effectId===shot.effectId);
  assert.equal(incoming.targetId,car.id);
  assert.equal(incoming.guarded,true);
  assert.equal(incoming.energy,18);
  assert.ok(incoming.pushZ<0);
  assert.equal(car.health,82);
  assert.equal(m.actors[0].score,0);
  stepArena(m,3);
  assert.equal(car.guard,0);
  useArenaShot(m,'player');
  stepArena(m,.4);
  const expired=hits(m).find(e=>e.targetId===car.id);
  assert.equal(expired.guarded,undefined);
  assert.equal(expired.energy,25);
  assert.equal(car.health,57);
});

test('spawn shield still blocks before Guard, and Guard clears at disable and does not follow a respawn',()=>{
  const m=ready(),car=at(m,'three',0,-6);
  at(m,'player',0,0);
  car.shield=.5;
  assert.equal(grantArenaGuard(m,car.id,3),true);
  assert.equal(car.shield,.5);
  assert.equal(useArenaShot(m,car.id),null);
  useArenaShot(m,'player');
  stepArena(m,.4);
  const events=drainArenaEvents(m);
  assert.equal(events.find(e=>e.type==='blocked').reason,'shield');
  assert.equal(events.some(e=>e.type==='hit'),false);
  assert.equal(car.health,ARENA_MAX_HEALTH);
  assert.equal(disableArenaVehicle(m,car.id),true);
  assert.equal(car.guard,0);
  assert.equal(grantArenaGuard(m,car.id,3),false);
  assert.ok(stepArena(m,ARENA_RESPAWN_SECONDS).includes(car.id));
  assert.equal(car.shield,ARENA_SHIELD_SECONDS);
  assert.equal(car.guard,0);
  stepArena(m,ARENA_DURATION);
  assert.equal(grantArenaGuard(m,car.id,3),false);
});

test('Guard and spawn shield use packet contact time, not the time of the frame that contains it',()=>{
  function run(protection,left,frames){
    const m=ready(),p=at(m,'one',0,-2.2,Math.PI/2);
    const attacker=at(m,'player',0,0);
    p.health=25;
    p[protection]=left;
    assert.ok(useArenaShot(m,attacker.id));
    for(const dt of frames)stepArena(m,dt);
    const event=drainArenaEvents(m).at(-1);
    return {health:p.health,score:attacker.score,kind:event.type,energy:event.energy,
      guarded:event.guarded,disabled:event.disabled,pushZ:event.pushZ,reason:event.reason};
  }
  const hitAt=(2.2-1.35-ARENA_POWER_KITS.pulse.radius)/ARENA_POWER_KITS.pulse.speed;
  const damage={health:0,score:1,kind:'hit',energy:25,guarded:undefined,disabled:true,pushZ:0,reason:undefined};
  for(const frames of [[.04],[.014,.026],[.004,.008,.028]]){
    assert.deepEqual(run('guard',.02,frames),{health:7,score:0,kind:'hit',energy:18,
      guarded:true,disabled:false,pushZ:-1,reason:undefined});
    assert.deepEqual(run('shield',.02,frames),{health:25,score:0,kind:'blocked',energy:undefined,
      guarded:undefined,disabled:undefined,pushZ:undefined,reason:'shield'});
    for(const kind of ['guard','shield']){
      assert.deepEqual(run(kind,hitAt,frames),damage,'expiry exactly at contact does not block');
      assert.deepEqual(run(kind,hitAt-.001,frames),damage,'no protection after expiry');
      assert.equal(run(kind,hitAt+.001,frames).score,0,'protection still applies immediately before expiry');
    }
  }
});

test('fan crossing uses its own contact time when an Arena protection timer expires',()=>{
  for(const frames of [[.04],[.014,.026]]){
    const m=ready(),attacker=at(m,'one',0,0);
    const screened=at(m,'player',0,-.15),guarded=at(m,'two',0,-.24);
    screened.shield=.02;guarded.guard=.025;
    assert.ok(useArenaShot(m,attacker.id));
    for(const dt of frames)stepArena(m,dt);
    const events=drainArenaEvents(m).slice(1);
    assert.equal(events[0].type,'blocked');
    assert.equal(events[0].targetId,screened.id);
    assert.equal(events[1].guarded,true);
    assert.equal(events[1].targetId,guarded.id);
    assert.equal(events[1].energy,26);
    assert.equal(attacker.score,0);
  }
});

test('angled visible ends count before the chassis center but side misses stay misses',()=>{
  const front=ready(),side=ready();
  for(const m of [front,side])at(m,'player',0,0);
  at(front,'one',0,-6,0);
  at(side,'one',0,-6,Math.PI/2);
  useArenaShot(front,'player');useArenaShot(side,'player');
  stepArena(front,.124);stepArena(side,.124);
  assert.equal(actor(front,'one').health,75);
  assert.equal(actor(side,'one').health,100);
  stepArena(side,.1);
  assert.equal(actor(side,'one').health,75);
  const screened=ready();
  at(screened,'player',0,0);
  at(screened,'one',0,-6,0);
  const wall=(a,b)=>Math.min(a.z,b.z)<=-3&&Math.max(a.z,b.z)>=-3;
  useArenaShot(screened,'player',{blocked:wall});stepArena(screened,.4);
  assert.equal(actor(screened,'one').health,100);
  assert.equal(drainArenaEvents(screened).at(-1).reason,'wall');
});
test('primed Quick Charge is spent on one legal launch and clears on disable',()=>{
  const m=ready(),p=actor(m,'player');
  p.chargePrimed=true;
  p.shield=.1;
  assert.equal(useArenaShot(m,'player'),null);
  assert.equal(p.chargePrimed,true);
  stepArena(m,.1);
  assert.ok(useArenaShot(m,'player'));
  assert.equal(p.powerCooldown,.35);
  assert.equal(p.chargePrimed,false);
  assert.equal(useArenaShot(m,'player'),null);
  stepArena(m,.35);
  assert.ok(useArenaShot(m,'player'));
  assert.equal(p.powerCooldown,ARENA_POWER_KITS.pulse.cooldown);
  p.chargePrimed=true;
  disableArenaVehicle(m,'player');
  stepArena(m,ARENA_RESPAWN_SECONDS);
  assert.equal(p.chargePrimed,false);
});

function expanded(kit){
  return ready({roster:[{id:'player',kit},...roster.slice(1)]});
}
test('Scatter is a short visible front wave with a weaker second hit and no covered or rear hit',()=>{
  const m=expanded('scatter');
  at(m,'player',0,0);
  at(m,'one',0,-3);
  at(m,'two',2.2,-4.6);
  at(m,'three',-2.1,-5);
  at(m,'four',0,4);
  at(m,'five',0,-9);
  const blocked=(a,b)=>a.x>=0&&b.x<0;
  const shot=useArenaShot(m,'player',{blocked});
  assert.equal(actor(m,'one').health,100);
  assert.equal(drainArenaEvents(m)[0].type,'launch');
  stepArena(m,.05);assert.ok(m.effects[0].radius>0);
  stepArena(m,.6);
  const output=hits(m);
  assert.deepEqual(output.map(e=>[e.targetId,e.energy]),[['one',34],['two',17]]);
  assert.ok(output.every(e=>e.effectId===shot.effectId));
  assert.equal(actor(m,'three').health,100);
  assert.equal(actor(m,'four').health,100);
  assert.equal(actor(m,'five').health,100);
  assert.equal(useArenaShot(m,'player'),null);
  const behind=expanded('scatter');
  at(behind,'player',0,0);at(behind,'one',-1,-3);
  useArenaShot(behind,'player',{blocked});stepArena(behind,.6);
  assert.equal(hits(behind).length,0,'no hidden hit through cover even as only target');
});

test('Arc Lance follows the moving car through its warning, exports one launch, then locks direction',()=>{
  const m=expanded('lance');
  at(m,'player',0,0);
  at(m,'one',0,-18);at(m,'two',-18,1,Math.PI/2);
  const shot=useArenaShot(m,'player');
  assert.equal(shot.charging,true);
  assert.deepEqual(drainArenaEvents(m).map(e=>e.type),['charge']);
  assert.equal(useArenaShot(m,'player'),null);
  stepArena(m,.18);
  at(m,'player',2,1,Math.PI/2);stepArena(m,.23);
  const pre=snapshotArena(m).effects[0];
  assert.ok(pre.chargeLeft>0);
  assert.equal(pre.sourceX,2);
  assert.equal(pre.sourceZ,1);
  assert.equal(drainArenaEvents(m).length,0);
  assert.equal(actor(m,'one').health,100);
  assert.equal(actor(m,'two').health,100);
  stepArena(m,.01);
  const [launch]=drainArenaEvents(m);
  assert.equal(launch.type,'launch');
  assert.equal(launch.effectId,shot.effectId);
  assert.equal(launch.yaw,Math.PI/2);
  assert.equal(launch.x,2);
  assert.equal(snapshotArena(m).effects[0]?.chargeLeft,undefined,'charge telemetry ends at launch, not impact');
  at(m,'player',2,2,0);stepArena(m,.7);
  assert.deepEqual(hits(m).map(e=>[e.targetId,e.energy]),[['two',44]]);
  assert.equal(actor(m,'one').health,100);
});

test('Arc Lance cannot fire after losing its car; a wall absorbs it; charge cannot stack',()=>{
  const wall=expanded('lance');at(wall,'player',0,0);at(wall,'one',0,-12);
  useArenaShot(wall,'player');
  stepArena(wall,.91,{blocked:(a,b)=>a.z>=-3&&b.z<=-3});
  assert.deepEqual(drainArenaEvents(wall).map(e=>e.type),['charge','launch','blocked']);
  assert.equal(actor(wall,'one').health,100);
  const m=expanded('lance');at(m,'player',0,0);at(m,'one',0,-5);
  useArenaShot(m,'player');
  actor(m,'player').powerCooldown=0;
  assert.equal(useArenaShot(m,'player'),null,'a fresh cooldown cannot overlap a queued launch');
  assert.equal(disableArenaVehicle(m,'player'),true);
  stepArena(m,.8);
  assert.deepEqual(drainArenaEvents(m).map(e=>e.type),['charge','expire']);
  assert.equal(actor(m,'one').health,100);
});

test('Arc Lance protection windows follow exact contact from the charge boundary at either update partition',()=>{
  const power=ARENA_POWER_KITS.lance;
  const contact=power.windUp+(4-1.35-power.radius)/power.speed;
  for(const protection of ['shield','guard'])for(const offset of [-.004,.004]){
    function simulate(parts){
      const m=expanded('lance');at(m,'player',0,0);at(m,'one',0,-4,Math.PI/2);
      actor(m,'one')[protection]=contact+offset;
      useArenaShot(m,'player');
      for(const span of parts)stepArena(m,span);
      return {health:actor(m,'one').health,events:drainArenaEvents(m).map(e=>[e.type,e.reason,e.energy])};
    }
    const once=simulate([.53]),split=simulate([.36,.061,.062,.047]);
    assert.deepEqual(once,split);
    assert.equal(once.health,offset<0?56:protection==='shield'?100:69);
  }
});
