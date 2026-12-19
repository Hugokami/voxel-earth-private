import test from 'node:test';
import assert from 'node:assert/strict';
import {atlas} from './js/atlas.js';
test('named pins, visited sectors and recent arrivals are bounded and survive a world copy',()=>{
  const book=atlas({pin:{x:0,z:0,name:'legacy'}});
  assert.equal(book.pin.name,'legacy');
  book.toggle();book.visit(-1,-1);
  assert.equal(book.visible(-95,-95),true);
  assert.equal(book.visible(0,0),false);
  for(let i=0;i<64;i++){
    const p=book.add({x:i,z:i},'Spot '+i);
    assert.ok(book.arrive(p));
    assert.equal(book.arrive(p),false);
  }
  assert.throws(()=>book.add({x:-1,z:-1},'One more'));
  const copy=atlas(JSON.parse(JSON.stringify(book.serialize())));
  assert.equal(copy.pins.length,64);
  assert.equal(copy.recent.length,8);
  assert.equal(copy.recent[0].name,'Spot 63');
  assert.equal(copy.visible(-95,-95),true);
  assert.equal(copy.visible(0,0),false);
  assert.ok(copy.remove(copy.pins[0]));
  assert.equal(book.pins.length,64);
  assert.throws(()=>copy.add({x:0,z:0},'spot 1'));
  assert.equal(atlas({pin:{x:null,z:10}}).pin,null);
});
