import test from 'node:test';
import assert from 'node:assert/strict';
import {forwardChunks,chunkDetail,streamPriority} from './js/chunk-streaming.js';
test('a missing stretch ahead outranks cosmetic rebuilds and distant shoulders',()=>{
  for(const angle of [0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.75]){
    const route=forwardChunks(-2,4,angle,78,12);
    for(let n=1;n<=9;n++){
      const x=Math.floor(-2/16-Math.sin(angle)*n),z=Math.floor(4/16-Math.cos(angle)*n);
      const cell=route.get(x+','+z);
      assert.ok(streamPriority(cell,false,n*n)<-500);
      assert.ok(streamPriority(cell,true,n*n)>-500);
    }
  }
});

test('the fastest car prioritizes its path beyond the normal render radius',()=>{
  const north=forwardChunks(2.5,-100,0,78,12);
  assert.ok(north.get('0,-18').score<north.get('1,-18').score);
  assert.ok(north.has('0,-25'));
  assert.ok(!north.has('0,-2'));
  const south=forwardChunks(2.5,-100,Math.PI,78,12);
  assert.ok(south.has('0,10'));
  assert.ok(!south.has('0,-25'));
});

test('flying keeps the existing detail thresholds as distant chunks approach',()=>{
  assert.deepEqual(chunkDetail(197,true),{lodFar:true,lodCoarse:true});
  assert.deepEqual(chunkDetail(196,true),{lodFar:true,lodCoarse:false});
  assert.deepEqual(chunkDetail(64,true),{lodFar:false,lodCoarse:false});
  assert.deepEqual(chunkDetail(144,false),{lodFar:false,lodCoarse:false});
});
