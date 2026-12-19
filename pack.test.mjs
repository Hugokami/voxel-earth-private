import test from 'node:test';
import assert from 'node:assert/strict';
import {layout,move} from './js/pack.js';

test('saved slot counts never grant supplies even after a death or trade',()=>{
  const raw={slots:[{key:'wood',qty:64},{key:'wood',qty:999},{key:'unknown',qty:3}]};
  const p=layout(new Map([['wood',5]]),raw);
  assert.deepEqual(p.slots.filter(Boolean),[{key:'wood',qty:5}]);
  assert.equal(layout(new Map(),p).slots.filter(Boolean).length,0);
  assert.ok(move(p,0,26,true));
  assert.equal(p.slots[26].qty,2);
  assert.equal(p.slots[0].qty,3);
  const reload=layout(new Map([['wood',5]]),p);
  assert.deepEqual(reload,p);
  assert.ok(move(reload,26,0));
  assert.equal(reload.slots[0].qty,5);
  assert.equal(move(reload,26,0),false);
});

test('overflow is bounded by item types and reclaimed when space opens',()=>{
  const stock=new Map([['coal',64*27],['copper',Number.MAX_SAFE_INTEGER]]);
  const p=layout(stock);
  assert.equal(p.overflow.length,1);
  assert.equal(p.overflow[0].qty,Number.MAX_SAFE_INTEGER);
  stock.set('coal',64*26);
  const next=layout(stock,p);
  assert.equal(next.slots[26].key,'copper');
  assert.equal(next.overflow[0].qty,Number.MAX_SAFE_INTEGER-64);
  assert.equal(move(next,26,0,true),false);
  assert.ok(move(next,26,0));
  assert.equal(next.slots[0].key,'copper');
});
