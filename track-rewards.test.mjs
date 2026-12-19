import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {pixelTrail} from './js/race-art.js';
import {MOUNTAIN_TRACKS} from './js/custom-maps.js';
import {gateFraction} from './js/race-events.js';
import {projectedSample,shiftLane,earnShift,fireShift,SHIFT_SECONDS} from './js/track-rewards.js';

test('road surface is continuous across nearest sample changes',()=>{
 const s=[[0,0,0],[10,4,0],[12,5,4],[-2,0,8]].map(([x,y,z],idx)=>({idx,pos:{x,y,z}}));
 assert.equal(projectedSample(s,s[0],5,0).y,2);
 assert.equal(projectedSample(s,s[1],5,0).y,2);
});

test('six circuits have exactly three marked lanes, separated from the rails and finish',()=>{
 for(const [index,track] of MOUNTAIN_TRACKS.entries()){
   const gates=track.points.map((_,i)=>shiftLane(i,track.points.length,track.width,index));
   const lanes=gates.filter(Boolean);
   assert.equal(lanes.length,3);
   assert.equal(gates[0],null);
   assert.ok(lanes.every(p=>Math.abs(p.center)+p.halfWidth<track.width/2-1.45));
   assert.equal(Math.sign(lanes[0].center),-Math.sign(lanes[1].center));
 }
 assert.equal(Array.from({length:10},(_,i)=>shiftLane(i,10,24,0)).filter(Boolean).length,3);
});

const gate = {pos:{x:0,z:0},tan:{x:0,z:-1},right:{x:1,z:0},yaw:0};
const lane = {center:4,halfWidth:3};
const car = {yaw:0,speed:26};
const move = (x=4,start=10,end=-8)=>[{x,z:start},{x,z:end}];
const charge = (shift,driver=car,leg=move())=>earnShift(shift,lane,...leg,gate,gateFraction(...leg,gate,24),driver);
test('Shift only charges on fast forward crossings within the selected lane',()=>{
 const state={charge:0,time:0,uses:0};
 assert.equal(charge(state,car,move(-4)),false);
 assert.equal(charge(state,car,move(4,-10,8)),false);
 assert.equal(charge(state,{...car,yaw:Math.PI}),false);
 assert.equal(charge(state,{...car,speed:13}),false);
 assert.equal(charge(state,{...car,braking:true}),false);
 assert.equal(charge(state,{...car,airVy:4}),false);
 assert.equal(charge(state),true);assert.equal(state.charge,1);
 assert.equal(fireShift(state,car),false);
 assert.equal(charge(state),true);assert.equal(state.charge,2);
 assert.equal(charge(state),false);
});

test('Pixel Shift consumes full charge once, cannot fire when braking or blocked, and never moves the driver',()=>{
 const state={charge:2,time:0,uses:0};
 const driver={...car,pos:{x:6,y:10,z:9}};
 assert.equal(fireShift(state,driver,true),false);
 assert.equal(fireShift(state,{...driver,braking:true}),false);
 assert.equal(fireShift(state,driver),true);
 assert.deepEqual(state,{charge:0,time:SHIFT_SECONDS,uses:1});
 assert.deepEqual(driver.pos,{x:6,y:10,z:9});
 assert.equal(fireShift(state,driver),false);
});


test('the wallet trail color is cosmetic, accepts only RGB hex and keeps the default',()=>{
  const savedDocument=globalThis.document,savedStyle=globalThis.getComputedStyle;
  try{
    globalThis.document={body:{}};
    for(const [css,hex] of [['  #67dfd5 ',0x67dfd5],['bad',0xffca89],['',0xffca89]]){
      globalThis.getComputedStyle=()=>({getPropertyValue:name=>name==='--pixel-trail'?css:''});
      const root=new T.Group();
      pixelTrail(root);
      assert.equal(root.children[0].material.color.getHex(),hex);
      assert.equal(root.children[0].count,9);
      assert.equal(root.children[0].visible,false);
    }
  }finally{
    globalThis.document=savedDocument;
    globalThis.getComputedStyle=savedStyle;
  }
});
