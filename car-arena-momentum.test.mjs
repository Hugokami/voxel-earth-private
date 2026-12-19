import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENA_MOMENTUM_GATES as gates,ARENA_MOMENTUM_BURST as burst,
  ARENA_MOMENTUM_COOLDOWN as cooldown,ARENA_MOMENTUM_WINDOW as windowSeconds,createArenaMomentumGates} from './js/car-arena-momentum.js';
import {CAR_ARENA_AI_NODES,CAR_ARENA_SPAWNS,carArenaFloorAt,CAR_ARENA_FLOOR_Y} from './js/car-arena-map.js';
import {ARENA_PICKUP_PADS,ARENA_PICKUP_RADIUS} from './js/car-arena-pickups.js';

const actor=(id='player',x=70,z=-25.5)=>({id,x,z,active:true,health:73,shield:0,spawnRevision:1,
  score:2,powerCooldown:.4,guard:.9,yaw:.2});
function drive(state,a,x,z,peer=null){
  const out=[],ox=a.x,oz=a.z,n=Math.max(1,Math.ceil(Math.hypot(x-ox,z-oz)/2.4));
  for(let i=1;i<=n;i++){
    a.x=ox+(x-ox)*i/n;a.z=oz+(z-oz)*i/n;
    assert.equal(carArenaFloorAt(a.x,a.z),CAR_ARENA_FLOOR_Y,'test actually follows driveable lanes');
    if(peer){peer.x=-a.x;peer.z=-a.z;assert.equal(carArenaFloorAt(peer.x,peer.z),CAR_ARENA_FLOOR_Y);}
    out.push(...state.step(peer?[a,peer]:[a],.08));
  }
  return out;
}
function wait(state,roster,seconds){
  const out=[];
  for(let t=0;t<seconds;t+=.10)out.push(...state.step(roster,.10));
  return out;
}
function west(state,a,peer=null){
  return [[70,0],[-70,0],[-70,20.5],[-70,25.5]].flatMap(([x,z])=>drive(state,a,x,z,peer));
}
function east(state,a){
  return [[-70,0],[70,0],[70,-20.5],[70,-25.5]].flatMap(([x,z])=>drive(state,a,x,z));
}

test('mirrored marks occupy supported freight lanes away from actual spawns and power-up pads',()=>{
  const [a,b]=gates;
  assert.equal(a.x,-b.x);assert.equal(a.z,-b.z);
  assert.equal(a.halfWidth,b.halfWidth);assert.equal(a.halfDepth,b.halfDepth);
  for(const g of gates){
    for(const x of [-g.halfWidth,0,g.halfWidth])for(const z of [-g.halfDepth,0,g.halfDepth]){
      assert.equal(carArenaFloorAt(g.x+x,g.z+z),CAR_ARENA_FLOOR_Y);
    }
    for(const p of CAR_ARENA_SPAWNS)assert.ok(Math.hypot(p.x-g.x,p.z-g.z)>12,p.id);
    for(const p of ARENA_PICKUP_PADS)assert.ok(Math.hypot(p.x-g.x,p.z-g.z)>ARENA_PICKUP_RADIUS+g.halfWidth+2,p.id);
    assert.ok(CAR_ARENA_AI_NODES.some(p=>p.lane==='freight'&&Math.abs(p.x-g.x)<.1&&Math.abs(p.z-g.z)<8),
      'native rival route reaches each mark without new pathfinding');
  }
});

test('player and rival get identical optional terrain-local motion; no score, weapons, health or orientation changes',()=>{
  const s=createArenaMomentumGates(),a=actor(),b=actor('rival',-70,25.5);
  const combat=o=>[o.health,o.score,o.powerCooldown,o.guard,o.yaw];
  const before=[combat(a),combat(b)];
  assert.deepEqual(s.step([a,b],.08),[]);
  const first=drive(s,a,70,-20.5,b);
  assert.deepEqual(first,[
    {type:'armed',actorId:'player',gateId:'east',nextGateId:'west'},
    {type:'armed',actorId:'rival',gateId:'west',nextGateId:'east'}
  ]);
  assert.equal(s.boostScale(a.id),1);
  assert.deepEqual(s.cue(a.id),{gateId:'west',text:'Next: West gate',flash:false});
  const awards=west(s,a,b);
  assert.deepEqual(awards,[
    {type:'momentum',actorId:'player',gateId:'west',nextGateId:null},
    {type:'momentum',actorId:'rival',gateId:'east',nextGateId:null}
  ]);
  const strength=s.boostScale(a.id);
  assert.ok(strength>1&&strength<=1.10);
  assert.equal(s.boostScale(b.id),strength);
  assert.equal(s.cue(a.id).flash,true);
  assert.equal(s.cue(a.id,{reducedMotion:true}).flash,false);
  assert.equal(s.boostScale(a.id),strength,'reduced motion does not change competitive effect');
  assert.deepEqual([combat(a),combat(b)],before);
  wait(s,[a,b],burst+.1);
  assert.equal(s.boostScale(a.id),1);assert.equal(s.cue(a.id),null);
  s.reset();assert.equal(s.boostScale(b.id),1);
});

test('same gate cannot pay or extend the timeout; cooldown prevents even alternating immediately',()=>{
  const s=createArenaMomentumGates(),a=actor();s.step([a],.08);
  assert.equal(drive(s,a,70,-20.5)[0].type,'armed');
  assert.deepEqual(drive(s,a,70,-25.5),[]);
  wait(s,[a],windowSeconds-.8);
  assert.deepEqual(drive(s,a,70,-20.5),[],'retag inside the original window does not reset it');
  const westAfterExpiry=west(s,a);
  assert.equal(westAfterExpiry.length,1);
  assert.equal(westAfterExpiry[0].type,'armed');
  assert.equal(s.boostScale(a.id),1);
  assert.equal(east(s,a)[0].type,'momentum');
  assert.deepEqual(west(s,a),[],'different gate is suppressed during shared cooldown');
  assert.equal(s.boostScale(a.id),1);
  wait(s,[a],cooldown);
  assert.equal(east(s,a)[0].type,'armed');
});

test('first/spawn-in-zone, lateral touch, respawn, shield, teleport, and inactive frames cannot collect a burst',()=>{
  const s=createArenaMomentumGates(),a=actor('p',70,-23.2);
  assert.deepEqual(s.step([a],.08),[]);
  assert.deepEqual(drive(s,a,70,-22.4),[],'born in gate does not count');
  assert.deepEqual(drive(s,a,74.8,-22.4),[]);
  assert.deepEqual(drive(s,a,70,-23.2),[],'side entry never armed');
  assert.deepEqual(drive(s,a,70,-25.5),[],'must leave and approach normally');
  assert.equal(drive(s,a,70,-20.5)[0].type,'armed');
  a.spawnRevision++;a.x=-70;a.z=22.7;
  assert.deepEqual(s.step([a],.08),[],'new spawn clears old sequence');
  assert.equal(s.cue(a.id),null);
  assert.deepEqual(drive(s,a,-70,24.5),[]);
  a.shield=1;
  assert.deepEqual(drive(s,a,-70,21),[]);assert.equal(s.cue(a.id),null);
  a.shield=0;s.step([a],.08);
  assert.equal(drive(s,a,-70,25.5)[0].type,'armed');
  a.x=70;a.z=-24.5;
  assert.deepEqual(s.step([a],.08),[],'manual correction is not crossed movement');
  assert.equal(s.cue(a.id),null);
  a.active=false;
  assert.deepEqual(s.step([a],.08),[]);assert.equal(s.boostScale(a.id),1);
  s.step([],1);
  assert.equal(s.cue(a.id),null);
});

