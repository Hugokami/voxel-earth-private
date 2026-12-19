import assert from 'node:assert/strict';
import test from 'node:test';
import {CAR_ARENA_FLOOR_Y,CAR_ARENA_SPAWNS,carArenaFloorAt,carArenaPowerBlocked} from './js/car-arena-map.js';
import {ARENA_PICKUP_KINDS,ARENA_PICKUP_PADS,ARENA_PICKUP_RADIUS,applyArenaPickup,createArenaPickups,stepArenaPickups} from './js/car-arena-pickups.js';

const car=(id,where,stats={})=>({id,x:where.x,z:where.z,active:true,health:70,maxHealth:100,shield:0,powerCooldown:1.5,...stats});
const elapsed=(pads,actors,dt)=>stepArenaPickups(pads,actors,dt,applyArenaPickup);
test('each kind has mirrored road centers away from spawn and closed scenery',()=>{
  assert.equal(ARENA_PICKUP_PADS.length,6);
  assert.equal(new Set(ARENA_PICKUP_PADS.map(p=>p.id)).size,6);
  for(const p of ARENA_PICKUP_PADS){
    assert.equal(carArenaFloorAt(p.x,p.z,ARENA_PICKUP_RADIUS+.95),CAR_ARENA_FLOOR_Y);
    assert.equal(carArenaPowerBlocked(p,p),false);
    assert.ok(CAR_ARENA_SPAWNS.every(s=>Math.hypot(s.x-p.x,s.z-p.z)>25));
    assert.equal(ARENA_PICKUP_PADS.filter(q=>q.kind===p.kind).length,2);
    assert.ok(ARENA_PICKUP_PADS.some(q=>p!==q&&q.kind===p.kind&&q.x===-p.x&&q.z===-p.z));
  }
});
test('closer rival beats player fairly, spawn-protected and inactive cars cannot claim',()=>{
  const pads=createArenaPickups(),p=pads[0];
  const player=car('player',p,{x:p.x+1.1}),rival=car('rival-1',p,{x:p.x+.4});
  const protectedCar=car('rival-2',p,{shield:.5});
  const inactive=car('rival-3',p,{active:false});
  assert.deepEqual(elapsed(pads,[player,rival,protectedCar,inactive],.1),
    [{padId:p.id,kind:'repair',actorId:'rival-1',x:p.x,z:p.z}]);
  assert.equal(rival.health,94);
  assert.equal(player.health,70);
  assert.equal(protectedCar.health,70);
  assert.equal(inactive.health,70);
  assert.equal(p.active,false);
  assert.equal(p.remaining,22);
  assert.deepEqual(elapsed(pads,[player,rival],.1),[]);
});
test('an ineffective contender does not spend the pad; respawn and ties do not double-credit',()=>{
  const pads=createArenaPickups(),p=pads[0];
  const player=car('player',p,{health:100}),rival=car('rival-1',p);
  assert.equal(elapsed(pads,[rival,player],.05)[0].actorId,'rival-1');
  player.health=rival.health=45;
  assert.deepEqual(elapsed(pads,[player,rival],21.75),[]);
  assert.equal(elapsed(pads,[player,rival],.25).length,1);
  assert.equal(p.remaining,ARENA_PICKUP_KINDS.repair.respawn);
  assert.deepEqual(elapsed(pads,[],Infinity),[]);
  assert.equal(p.remaining,22);
  assert.equal(createArenaPickups()[0].active,true,'rematch gets fresh pads');
});
test('Repair clamps; Quick Charge primes one shorter reload without bypassing the floor or reviving',()=>{
  const a=car('player',ARENA_PICKUP_PADS[0],{health:97,powerCooldown:.65});
  assert.equal(applyArenaPickup('repair',a),true);
  assert.equal(a.health,100);
  assert.equal(applyArenaPickup('repair',a),false);
  assert.equal(applyArenaPickup('charge',a),true);
  assert.equal(a.powerCooldown,.35);
  // At the ready end, collect once for the next reload, not another current cut.
  assert.equal(applyArenaPickup('charge',a),true);
  assert.equal(a.chargePrimed,true);
  assert.equal(applyArenaPickup('charge',a),false);
  assert.equal(a.powerCooldown,.35);
  a.chargePrimed=false;
  a.powerCooldown=3;
  assert.equal(applyArenaPickup('charge',a),true);
  assert.equal(a.powerCooldown,2.2);
  a.health=0;
  assert.equal(applyArenaPickup('repair',a),false);
  assert.equal(a.health,0);
});
test('Guard uses a separate rules grant, never writes spawn shield or consumes without effect',()=>{
  const pads=createArenaPickups(),p=pads.find(p=>p.kind==='guard');
  const actor=car('player',p);
  assert.deepEqual(elapsed(pads,[actor],.05),[]);
  assert.equal(p.active,true);
  const apply=(kind,actor)=>applyArenaPickup(kind,actor,(a,seconds)=>{
    if(a.pickupGuard>0)return false;
    a.pickupGuard=seconds;return true;
  });
  assert.equal(stepArenaPickups(pads,[actor],.05,apply).length,1);
  assert.equal(actor.pickupGuard,3);
  assert.equal(actor.shield,0);
  assert.equal(apply('guard',actor),false);
});
