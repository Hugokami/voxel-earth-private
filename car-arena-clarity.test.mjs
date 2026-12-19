import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arenaForwardCue} from './js/car-arena-clarity.js';
test('forward cue follows chassis yaw and stops short of cover without affecting aim state',()=>{
  const p=Object.freeze({x:1,z:2,yaw:0});
  const lane=arenaForwardCue(p,-Math.PI/2,25,()=>false);
  assert.equal(lane.yaw,-Math.PI/2);
  assert.deepEqual(lane.tip,{x:13,z:1.9999999999999993});
  assert.equal(lane.stopped,false);
  const clipped=arenaForwardCue(p,-Math.PI/2,25,(_,end)=>end.x>=8);
  assert.equal(clipped.stopped,true);
  assert.ok(clipped.tip.x<8&&clipped.tip.x>7.7);
  assert.equal(arenaForwardCue(p,0,25,()=>true),null);
  assert.equal(arenaForwardCue(p,0,2,()=>false),null);
  assert.deepEqual(p,{x:1,z:2,yaw:0});
});
