import test from 'node:test';
import assert from 'node:assert/strict';
import {createPassengerElevator} from './js/passenger-elevator.js';

const shaft={x:21.5,z:29.5};
const stop=(id,y,label)=>({id,y,label,call:{x:23.5,z:29.5},exit:{x:23.75,z:29.5,yaw:Math.PI/2}});
const authored=[stop('bridge',109,'Skybridge'),stop('G',21,'Lobby'),stop(4,45,'Gallery')];
const seat=(y)=>({...shaft,y});
function rig(overrides={}){
  const obstructed=new Set(),doorway=new Set();
  const elevator=createPassengerElevator({shaft,stops:authored,landingClear:floor=>!obstructed.has(floor.id),
    doorwayClear:floor=>!doorway.has(floor.id),...overrides});
  const floor=id=>elevator.floors.find(f=>f.id===String(id));
  return {elevator,obstructed,doorway,floor};
}
function advance(e,condition,delta=.04){
  for(let i=0;i<6000;i++){
    const s=e.snapshot();
    if(condition(s))return s;
    e.tick(delta);
  }
  assert.fail('Elevator did not reach the expected state: '+JSON.stringify(e.snapshot()));
}
function lobby(r){
  const e=r.elevator;
  assert.equal(e.call('G',r.floor('G').call),true);
  advance(e,s=>s.phase==='open');
  assert.equal(e.board(seat(21)),true);
  return e;
}

test('authored feet-height order and locally aligned call and boarding are strict',()=>{
  const r=rig(),e=r.elevator;
  assert.deepEqual(e.floors.map(f=>f.id),['G','4','bridge']);
  assert.equal(e.snapshot().currentFloor,'G');
  assert.equal(e.call('G',{...r.floor('G').call,x:28}),false);
  assert.equal(e.call('G',{...r.floor('G').call,y:45}),false);
  assert.equal(e.call('NOPE',r.floor('G').call),false);
  assert.equal(e.select('bridge'),false,'a hall call is not an inside selection');
  assert.equal(e.call('G',r.floor('G').call),true);
  e.tick(.25);
  assert.equal(e.board(seat(21)),false,'will not attach a passenger through a partially open door');
  advance(e,s=>s.phase==='open');
  assert.equal(e.board(r.floor('G').call),false,'call panel is outside physical cabin');
  assert.equal(e.board(seat(22)),false,'not while on the mezzanine/jumping beyond tolerance');
  assert.equal(e.board(seat(21)),true);
  assert.equal(e.board(seat(21)),false,'single rider');
  assert.equal(e.call('bridge',r.floor('bridge').call),false,'outside call cannot remotely reroute a passenger');
});

test('travels through intermediate floors with zero aperture and stops exactly at the selected platform',()=>{
  const r=rig(),e=lobby(r);
  assert.equal(e.select('bridge'),true);
  const closing=e.snapshot();
  assert.equal(closing.phase,'closing');assert.equal(closing.y,21);
  let lastY=21,passedGallery=false;
  const open=advance(e,s=>{
    if(s.phase==='closing')assert.equal(s.y,21);
    if(s.phase==='moving'){
      assert.equal(s.door,0);assert.equal(s.currentFloor,null);assert.equal(s.hallDoorFloor,null);
      assert.ok(s.y>=lastY&&s.y<109);
      assert.equal(e.exit(),null);assert.equal(e.select(4),false);
      assert.equal(s.riderPose.y,s.y);
      if(s.y>45)passedGallery=true;
    }
    assert.ok(s.y<=109);lastY=s.y;
    return s.phase==='open';
  },.031);
  assert.equal(passedGallery,true);
  assert.equal(open.currentFloor,'bridge');assert.equal(open.hallDoorFloor,'bridge');
  assert.equal(open.y,109);assert.equal(open.door,1);
  assert.deepEqual(e.exit(),{floorId:'bridge',x:23.75,y:109,z:29.5,yaw:Math.PI/2});
  assert.equal(e.snapshot().riding,false);assert.equal(e.exit(),null);
});

test('empty cabin can be called up/down, and a second call cannot steal the chosen target',()=>{
  const r=rig({initialFloor:'bridge'}),e=r.elevator;
  assert.equal(e.call('G',r.floor('G').call),true);
  assert.equal(e.call('G',r.floor('G').call),true,'repeat button is idempotent');
  assert.equal(e.call(4,r.floor(4).call),false);
  const s=advance(e,s=>s.phase==='open');
  assert.equal(s.currentFloor,'G');assert.equal(s.y,21);assert.equal(s.riding,false);
  assert.equal(e.board(seat(21)),true);assert.equal(e.select(4),true);
  assert.equal(advance(e,s=>s.phase==='open').currentFloor,'4');
});

test('an obstruction during closing reverses smoothly without dispatch or crushing',()=>{
  const r=rig(),e=lobby(r);
  assert.equal(e.select(4),true);e.tick(.22);
  const before=e.snapshot();
  assert.ok(before.door<1&&before.door>0);
  r.doorway.add('G');e.tick(.03);
  const after=e.snapshot();
  assert.equal(after.phase,'reopening');assert.equal(after.y,21);
  assert.ok(after.door>before.door&&after.door<1);assert.equal(after.targetFloor,null);
  const safe=advance(e,s=>s.phase==='open');
  assert.equal(safe.currentFloor,'G');assert.equal(safe.riding,true);
  r.doorway.delete('G');assert.equal(e.select(4),true);
  assert.equal(advance(e,s=>s.phase==='open').currentFloor,'4');
});

test('late obstruction seals the unsafe floor, retains the rider, and allows another stop',()=>{
  const r=rig(),e=lobby(r);
  assert.equal(e.select('bridge'),true);
  advance(e,s=>s.phase==='moving');r.obstructed.add('bridge');
  const at=advance(e,s=>s.phase==='closed');
  assert.equal(at.y,109);assert.equal(at.currentFloor,'bridge');assert.equal(at.hallDoorFloor,null);
  assert.equal(at.blockedFloor,'bridge');assert.equal(at.riding,true);assert.equal(e.exit(),null);
  assert.equal(e.select('bridge'),false,'cannot ask to open an obstructed threshold');
  assert.equal(e.select('G'),true,'passenger can choose to return without walking into the shaft');
  assert.equal(advance(e,s=>s.phase==='open').y,21);assert.equal(e.exit().floorId,'G');
});

test('exit rechecks support and headroom after doors open; sensor errors also fail closed',()=>{
  const r=rig({landingClear(floor,purpose){
    if(purpose==='exit'&&floor.id==='4'){
      if(invalid)throw Error('world data unavailable');
      return false;
    }
    return true;
  }});
  let invalid=false;
  const e=lobby(r);e.select(4);advance(e,s=>s.phase==='open');
  assert.equal(e.exit(),null,'fresh geometric veto holds passenger in cab');
  invalid=true;assert.equal(e.exit(),null);
  assert.equal(e.snapshot().riding,true);assert.equal(e.snapshot().blockedFloor,'4');
  assert.equal(e.select('G'),true);
  advance(e,s=>s.phase==='open');assert.equal(e.exit().floorId,'G');
});

test('equivalent frame slices agree and background stalls are bounded',()=>{
  const e=lobby(rig()),f=lobby(rig());
  e.select('bridge');f.select('bridge');
  for(let i=0;i<175;i++)e.tick(.02);
  for(let i=0;i<50;i++)f.tick(.07);
  assert.ok(Math.abs(e.snapshot().y-f.snapshot().y)<1e-8);
  assert.equal(e.snapshot().phase,f.snapshot().phase);
  const before=e.snapshot();e.tick(72);
  assert.ok(e.snapshot().y-before.y<=1.50000001);
  const after=e.snapshot();e.tick(-1);e.tick(Infinity);e.tick(NaN);
  assert.deepEqual(e.snapshot(),after);
});

test('inconsistent authoring rejects duplicate ids, overlapping floors, nonlocal pads and missing sensors',()=>{
  const sensor=()=>true;
  const create=(stops,more={})=>createPassengerElevator({shaft,stops,landingClear:sensor,doorwayClear:sensor,...more});
  assert.throws(()=>create([stop('A',21),stop('A',25)]),/unique/);
  assert.throws(()=>create([stop('A',21),stop('B',22)]),/separated/);
  assert.throws(()=>create([{...stop('A',21),exit:{x:83,z:29.5}},stop('B',27)]),/local/);
  assert.throws(()=>create(authored,{initialFloor:'missing'}),/initial/);
  assert.throws(()=>create(authored,{doorwayClear:null}),/configuration/);
});
