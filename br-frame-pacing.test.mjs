import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrFrameBudget,createBrPressBuffer} from './js/br-frame-pacing.js';

test('Battle Royale reduces scene pixels only under sustained load and keeps a floor',()=>{
  const budget=createBrFrameBudget();
  for(let i=0;i<32;i++)budget.observe(16.7);
  assert.equal(budget.scale,1);
  for(let i=0;i<13;i++)budget.observe(40);
  assert.equal(budget.scale,.86);
  for(let i=0;i<80;i++)budget.observe(40);
  assert.equal(budget.scale,.64);
  assert.equal(budget.reset(),true);
  assert.equal(budget.scale,1);
  assert.equal(budget.reset(),false);
});

test('Browser suspension does not lower resolution and recovery waits for a stable period',()=>{
  const budget=createBrFrameBudget();
  for(let i=0;i<4;i++)budget.observe(100);
  budget.observe(700);
  for(let i=0;i<30;i++)budget.observe(16.7);
  assert.equal(budget.scale,1);
  for(let i=0;i<13;i++)budget.observe(40);
  assert.equal(budget.scale,.86);
  for(let i=0;i<100;i++)budget.observe(16.7);
  assert.equal(budget.scale,.86);
  for(let i=0;i<220;i++)budget.observe(16.7);
  assert.equal(budget.scale,1);
});

test('Fire press is immediate when ready; one late tap waits without bypassing cooldown',()=>{
  const queue=createBrPressBuffer(),slot={};
  let fired=0;
  const fire=()=>fired++;
  queue.press(10,slot,0,fire);
  assert.equal(fired,1);
  queue.press(50,slot,.09,fire);
  queue.press(60,slot,.08,fire);
  queue.tick(80,slot,.05,fire);
  assert.equal(fired,1);
  queue.tick(140,slot,0,fire);
  queue.tick(141,slot,0,fire);
  assert.equal(fired,2);
});

test('Expired, early, paused, reloading, and switched-weapon taps do not fire later',()=>{
  const queue=createBrPressBuffer(),slot={},other={};
  const fire=()=>assert.fail('stale input fired');
  queue.press(0,slot,.15,fire);queue.tick(100,slot,0,fire);
  queue.press(0,slot,.08,fire);queue.tick(141,slot,0,fire);
  queue.press(0,slot,.08,fire);queue.tick(120,other,0,fire);
  queue.press(0,slot,.08,fire);queue.tick(90,slot,Infinity,fire);queue.tick(120,slot,0,fire);
  queue.press(0,slot,.08,fire);queue.clear();queue.tick(120,slot,0,fire);
});
