import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {firePixelBlink,planPixelBlink} from './js/pixel-blink.js';
import {pixelBlinkArt} from './js/pixel-blink-art.js';
import {paceKey,ghostRecordKey,careerRaceDiscipline} from './js/race-pace.js';

const tan={x:0,z:1},right={x:-1,z:0};
const samples=Array.from({length:61},(_,i)=>({idx:i,pos:{x:0,y:0,z:i},tan,right}));
const nearest=(x,z)=>samples[Math.min(60,Math.max(0,Math.round(z)))];
function fixture(x=0,yaw=Math.PI){
  return {car:{pos:{x,y:.06,z:20},speed:26,yaw,travelYaw:yaw,steer:.18},samples,nearest,width:22};
}
const charge=()=>({charge:1,time:0,uses:0});
test('blink is a real same-call 9m displacement without speed or steering mutation',()=>{
 const p=fixture(),shift=charge(),plan=planPixelBlink(p);
 assert.equal(plan.distance,9);
 assert.equal(firePixelBlink(shift,p.car,false,plan),true);
 assert.equal(p.car.pos.z,29);
 assert.deepEqual([p.car.speed,p.car.yaw,p.car.travelYaw,p.car.steer],[26,Math.PI,Math.PI,.18]);
 assert.equal(shift.uses,1);
 assert.equal(firePixelBlink(shift,p.car,false,plan),false);
});
test('boundaries, rival bodies, cones, hazards and scoring planes shorten or cancel a blink',()=>{
 const gate={pos:{x:0,y:0,z:24},tan,right};
 assert.equal(planPixelBlink({...fixture(),gates:[gate]}).distance,3.5);
 const close={pos:{x:0,y:0,z:20.7},tan,right};
 const state=charge(),blocked={...fixture(),gates:[close]};
 assert.equal(planPixelBlink(blocked),null);
 assert.equal(firePixelBlink(state,blocked.car,false,null),false);
 assert.deepEqual(state,charge());
 assert.equal(planPixelBlink({...fixture(),rivals:[{pos:{x:0,y:0,z:24}}]}),null);
 assert.equal(planPixelBlink({...fixture(),hazard:(_,z)=>z>22}).distance,2);
 assert.equal(planPixelBlink({...fixture(),obstacles:[{x:0,z:23,halfAcross:3,halfDepth:1,sample:{pos:{y:0},tan,right}}]}),null);
 assert.equal(planPixelBlink(fixture(9,Math.PI+.38)),null);
 assert.equal(planPixelBlink(fixture(0,0)),null);
});
test('blink saves never overwrite dash, classic or Signature records',()=>{
 for(const key of [r=>paceKey('track','car','Time Attack',0,r),r=>ghostRecordKey('track','car',r),r=>careerRaceDiscipline('Time Attack',r)]){
  const keys=['classic','dash','signature','blink'].map(key);assert.equal(new Set(keys).size,4);
 }
});
test('one mesh has two separate endpoints; low halves particles and reduced-motion callers can suppress',()=>{
 const root=new T.Group();let low=false;const art=pixelBlinkArt(root,()=>low);
 const fx=root.children[0];assert.equal(fx.visible,false);
 art.trigger(planPixelBlink(fixture()),0);art.update(1);
 assert.equal(fx.count,32);assert.ok(fx.visible);
 const a=new T.Matrix4(),b=new T.Matrix4();fx.getMatrixAt(0,a);fx.getMatrixAt(16,b);
 assert.ok(Math.abs(a.elements[14]-b.elements[14])>7);
 low=true;art.update(.9);assert.equal(fx.count,16);
 art.update(0);assert.equal(fx.visible,false);
});
