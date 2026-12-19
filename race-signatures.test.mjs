import test from 'node:test';
import assert from 'node:assert/strict';
import {MOUNTAIN_TRACKS} from './js/custom-maps.js';
import {MARKET_TRACK,marketShiftLane} from './js/market-racing.js';
import {VOLCANIC_TRACK} from './js/volcanic-racing-world.js';
import {shiftLane} from './js/track-rewards.js';
import {SIGNATURE_CARS,TRACK_SIGNATURES,carSignature,signatureDriveSpec,createSignatureState,earnSignature,signatureAvailable,fireSignature,tickSignature,beginSignatureLap,resetSignature} from './js/race-signatures.js';

const green={speed:20,yaw:0,braking:false,boosting:false,airVy:0};
const lane={center:4,halfWidth:2};
const gate={signatureLane:true,shiftLane:lane,pos:{x:0,z:0},right:{x:1,z:0},yaw:0};
const regular={...gate,signatureLane:false};
const before={x:4,z:3},after={x:4,z:-3};
const earn=(s,g=gate,c=green)=>earnSignature(s,g,before,after,.5,c);

test('all eight tracks have different perks at legitimate marked gates',()=>{
  const courses=[...MOUNTAIN_TRACKS,MARKET_TRACK,VOLCANIC_TRACK];
  assert.equal(Object.keys(TRACK_SIGNATURES).length,8);
  assert.equal(new Set(Object.values(TRACK_SIGNATURES).map(m=>m.name)).size,8);
  for(const [index,course] of courses.entries()){
    const s=TRACK_SIGNATURES[course.id];
    assert.ok(s?.gate>0&&s.gate<course.points.length,course.id);
    const marked=course===MARKET_TRACK?marketShiftLane(s.gate):shiftLane(s.gate,course.points.length,course.width,index);
    assert.ok(marked&&Math.abs(marked.center)+marked.halfWidth<course.width/2-1.4,course.id);
    assert.ok(s.seconds>=.85&&s.seconds<=1.25,course.id);
  }
});

test('all five cars trade strengths near the same budget without modifying the shared spec',()=>{
 const keys=['ferrari458','porsche911','mclaren','aventador','conceptx'];
 assert.deepEqual(Object.keys(SIGNATURE_CARS),keys);
 assert.equal(new Set(keys.map(id=>carSignature(id).ability.name)).size,5);
 for(const id of keys){
   const classic=Object.freeze({id,topSpeed:100,nitroCap:9,asset:'unchanged'});
   const tune=signatureDriveSpec(classic);
   assert.equal(classic.topSpeed,100);
   assert.equal(tune.id,id);
   assert.equal(tune.asset,'unchanged');
   const balance=.4*tune.topSpeed/62+.32*tune.accel/30+.28*tune.steerRate/2.65;
   assert.ok(Math.abs(balance-1)<.016,id+' '+balance);
   assert.equal(tune.nitroCap,1.3);
 }
 assert.notDeepEqual(carSignature('porsche911').tune,carSignature('aventador').tune);
 assert.ok(carSignature('porsche911').tune.steerRate>carSignature('aventador').tune.steerRate);
 assert.ok(carSignature('porsche911').tune.topSpeed<carSignature('aventador').tune.topSpeed);
});

test('the clean marked gate arms one course perk even if its meter is already full',()=>{
 for(const id of Object.keys(TRACK_SIGNATURES)){
   const s=createSignatureState(id,'porsche911');
   assert.equal(earn(s,regular),'charge');
   assert.equal(earn(s,regular),'charge');
   assert.equal(earn(s),'course');
   assert.equal(earn(s),null);
   assert.equal(s.charge,2);
   assert.equal(fireSignature(s,green),TRACK_SIGNATURES[id]);
   assert.equal(s.trackReady,false);
   assert.equal(s.spentTrack,true);
   assert.equal(fireSignature(s,green),null);
   assert.equal(s.uses,1);
   tickSignature(s,2);
   assert.equal(earn(s,regular),'charge');
   assert.equal(earn(s,regular),'charge');
   assert.equal(fireSignature(s,green),carSignature('porsche911').ability);
   beginSignatureLap(s);
   assert.equal(earn(s),'course');
 }
});

test('bad alignment, braking, air and off-line passes do not charge; no ability can stack',()=>{
 const s=createSignatureState('lantern_market','mclaren');
 for(const state of [{...green,speed:13},{...green,braking:true},{...green,airVy:1},{...green,yaw:Math.PI}]){
   assert.equal(earn(s,gate,state),null);
 }
 assert.equal(earnSignature(s,gate,{x:-9,z:3},{x:-9,z:-3},.5,green),null);
 assert.equal(earnSignature(s,gate,before,after,null,green),null);
 assert.equal(s.charge,0);
 earn(s);earn(s,regular);
 assert.equal(signatureAvailable(s,{...green,boosting:true}),false);
 assert.equal(signatureAvailable(s,green,true),false);
 assert.ok(fireSignature(s,green));
 earn(s,regular);earn(s,regular);
 tickSignature(s,s.active.seconds+.05);
 assert.equal(s.active,null);
 assert.equal(signatureAvailable(s,green),false);
 tickSignature(s,.55);
 assert.equal(signatureAvailable(s,green),true);
 assert.ok(fireSignature(s,green));
 tickSignature(s,.04,true);
 assert.equal(s.active,null);
 resetSignature(s);
 assert.deepEqual([s.charge,s.trackReady,s.spentTrack,s.uses],[0,false,true,2]);
 assert.equal(earn(s),'charge','reset does not award a second course perk in this lap');
 beginSignatureLap(s);
 assert.equal(earn(s),'course');
});

test('session modes and different cars never share a live token or mutable profile',()=>{
 assert.equal(createSignatureState('missing','conceptx'),null);
 const a=createSignatureState('aurora','conceptx'),b=createSignatureState('aurora','porsche911');
 earn(a);earn(a,regular);fireSignature(a,green);
 assert.equal(b.charge,0);
 assert.equal(b.uses,0);
 assert.equal(b.active,null);
 assert.equal(b.trackReady,false);
 assert.notEqual(a.car,b.car);
 assert.ok(Object.isFrozen(a.course.effect));
});
