import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ARENA_COMBAT_FX_BUDGET as budget,arenaHitDirection,createArenaCombatEffects} from './js/car-arena-combat-effects.js';

const player={playerId:'player',playerX:0,playerZ:0,playerYaw:0};
const pulse=Object.freeze({id:1,actorId:'player',kit:'pulse',x:1,z:-5,yaw:0,sourceX:1,sourceZ:0,radius:.44});
const foam=Object.freeze({id:2,actorId:'bot',kit:'foam',x:2,z:3,yaw:Math.PI,sourceX:2,sourceZ:0,radius:.64});
const arc=Object.freeze({id:3,actorId:'bot',kit:'arc',x:2,z:3,yaw:0,sourceX:2,sourceZ:3,radius:6,minDot:.36});
const hit=(overrides={})=>({type:'hit',effectId:99,actorId:'bot',kit:'pulse',x:0,z:0,yaw:0,
  sourceX:12,sourceZ:0,targetId:'player',energy:24,disabled:false,...overrides});
const run=options=>{
  const group=new T.Group();
  const fx=createArenaCombatEffects({group,...options});
  return {group,fx};
};
const matrixAt=(mesh,i)=>{const m=new T.Matrix4();mesh.getMatrixAt(i,m);return m;};
const rgb=(mesh,i)=>{const color=new T.Color();mesh.getColorAt(i,color);return color.getHex();};

test('moving Pulse and Foam are distinct bright shapes at authoritative view positions',()=>{
  const {group,fx}=run();
  assert.equal(group.children.length,2);
  const [ribbons,motes]=group.children;
  assert.ok(group.children.every(mesh=>mesh.isInstancedMesh&&!mesh.visible&&!mesh.castShadow));
  fx.syncFlights(Object.freeze([pulse,foam]),5);
  fx.tick(.02);
  assert.equal(fx.inspect().flights,2);
  assert.equal(fx.inspect().motes,2);
  assert.notEqual(rgb(motes,0),rgb(motes,1));
  assert.equal(matrixAt(motes,0).elements[12],pulse.x);
  assert.equal(matrixAt(motes,0).elements[14],pulse.z);
  assert.ok(Math.abs(matrixAt(motes,1).elements[13]-6.07)<1e-4);
  assert.equal(matrixAt(motes,1).elements[14],foam.z);
  assert.ok(ribbons.visible&&motes.visible);
  fx.syncFlights([],5);
  fx.tick(.02);
  assert.ok(group.children.every(mesh=>!mesh.visible));
  fx.dispose();
});

test('low and reduced motion remove only decoration, not flights or confirmed impacts',()=>{
  let low=false,reduce=false;
  const feedback=[];
  const {group,fx}=run({lowGraphics:()=>low,reducedMotion:()=>reduce,onFeedback:ev=>feedback.push(ev)});
  const batches=group.children.slice();
  fx.syncFlights([pulse,foam],0);
  fx.tick(0);
  const original=fx.inspect();
  low=true;
  fx.tick(0);
  const mobile=fx.inspect();
  assert.ok(mobile.ribbons<original.ribbons);
  assert.equal(mobile.motes,original.motes);
  low=false;reduce=true;
  fx.tick(0);
  assert.equal(fx.inspect().ribbons,mobile.ribbons);
  fx.paintEvent(hit({actorId:'player',targetId:'bot'}),0,player);
  fx.tick(.02);
  assert.equal(fx.inspect().motes,original.motes+1);
  assert.equal(feedback[0].kind,'confirmed');
  assert.equal(feedback[0].direction,null);
  assert.deepEqual(group.children,batches);
  fx.dispose();
});

test('incoming and confirmed feedback are distinct and emitted only on real positive damage',()=>{
  const feedback=[],sounds=[];
  const {fx,group}=run({onFeedback:ev=>feedback.push(ev),playSound:ev=>sounds.push(ev)});
  fx.paintEvent(hit(),0,player);
  fx.tick(0);
  const red=rgb(group.children[1],0);
  assert.deepEqual(feedback[0],{kind:'incoming',direction:'right',amount:24,kit:'pulse',disabled:false,duration:1.05});
  assert.deepEqual(sounds,[{kind:'incoming',kit:'pulse'}]);
  fx.paintEvent(hit({actorId:'player',targetId:'bot',disabled:true,energy:29}),0,player);
  fx.tick(0);
  assert.equal(feedback[1].kind,'confirmed');
  assert.equal(feedback[1].amount,29);
  assert.equal(feedback[1].disabled,true);
  assert.notEqual(rgb(group.children[1],1),red);
  fx.paintEvent(hit({energy:0}),0,player);
  fx.paintEvent(hit({type:'blocked'}),0,player);
  fx.paintEvent(hit({type:'expire'}),0,player);
  fx.paintEvent(hit({actorId:'bot-2',targetId:'bot-4'}),0,player);
  assert.equal(feedback.length,2);
  assert.equal(sounds.length,2);
  fx.dispose();
});

test('bearing is relative to chase heading, with unknown or overlapping source handled cleanly',()=>{
  assert.equal(arenaHitDirection(0,0,0,0,-8),'front');
  assert.equal(arenaHitDirection(0,0,0,0,8),'rear');
  assert.equal(arenaHitDirection(0,0,0,-8,0),'left');
  assert.equal(arenaHitDirection(0,0,Math.PI/2,0,-8),'right');
  assert.equal(arenaHitDirection(1,1,Math.PI,0,1),'right');
  assert.equal(arenaHitDirection(0,0,0,0,0),null);
  assert.equal(arenaHitDirection(0,0,0,null,8),null);
});

test('pool stays within two batches during bursts and clears/disposes without touching other scene nodes',()=>{
  const {group,fx}=run({playSound:()=>{throw Error('Audio unavailable')}});
  const rival=new T.Group();
  group.add(rival);
  const [ribbons,motes]=group.children;
  const dense=Object.freeze(Array.from({length:30},(_,i)=>[pulse,foam,arc][i%3]));
  fx.syncFlights(dense,0);
  for(let i=0;i<40;i++)fx.paintEvent(hit({x:i*.1}),0,player);
  fx.tick(0);
  const stats=fx.inspect();
  assert.ok(stats.flights<=budget.flights);
  assert.ok(stats.cues<=budget.cues);
  assert.ok(stats.ribbons<=budget.ribbons);
  assert.ok(stats.motes<=budget.motes);
  const expected=[ribbons.geometry,ribbons.material,motes.geometry,motes.material];
  let disposed=0;
  for(const resource of expected)resource.addEventListener('dispose',()=>disposed++);
  fx.pause();
  assert.deepEqual(group.children,[ribbons,motes,rival]);
  assert.ok(!ribbons.visible&&!motes.visible);
  fx.tick(.06);
  assert.equal(fx.inspect().motes,0);
  fx.syncFlights([arc],0);
  fx.tick(.01);
  assert.ok(ribbons.visible);
  fx.dispose();
  fx.dispose();
  assert.equal(disposed,4);
  assert.deepEqual(group.children,[rival]);
  assert.equal(fx.inspect().disposed,true);
});
