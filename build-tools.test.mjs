import test from 'node:test';
import assert from 'node:assert/strict';
import {bounds,cells,transformFacing,paste,history} from './js/build-tools.js';
import {B} from './js/world.js';
test('inclusive bounds, negative axes, size limits and reversed lines',()=>{
  const box=bounds([1,3,-1],[-1,1,-3]);
  assert.equal(box.volume,27);
  assert.equal([...cells(box,'Hollow')].length,26);
  assert.equal([...cells(box,'Sphere')].length,19);
  assert.deepEqual([...cells(box,'Line',[true,false,true])],[[2,0,2],[1,1,1],[0,2,0]]);
  assert.throws(()=>bounds([1,0,1],[2,3,4]));
  assert.throws(()=>bounds([1,1,1],[1000,100,1000]));
  assert.equal([...cells(bounds([0,1,0],[99,10,99]))].length,100000);
});
test('rotations move directional metadata and keep vertical axes intact',()=>{
  const clip={size:[2,1,3],cells:[[0,0,0,B.PISTON,0,{dirIdx:0}],[1,0,2,B.AIR]]};
  const result=paste(clip,[-3,320,4],1);
  assert.deepEqual(result.box.size,[3,1,2]);
  assert.deepEqual(result.output,[['-1,320,4',B.PISTON,4,{dirIdx:4}]]);
  assert.equal(transformFacing(2,3,true),2);
  assert.equal(transformFacing(0,0,true),1);
  assert.equal(paste(clip,[0,4,4],0,true,true).output.length,2);
  assert.throws(()=>paste(clip,[0,321,4]));
});
test('history invalidates redo after new edits and evicts oldest within budget',()=>{
  const h=history(200),entry=id=>({edits:[['0,1,0',id]],windows:[]});
  for(let i=1;i<=3;i++)h.add(entry(i));
  let applied=[];
  const apply=e=>{applied.push(e.edits[0][1]);return entry(0);};
  h.replay(false,apply);h.replay(false,apply);
  assert.equal(h.replay(false,apply),false);
  assert.deepEqual(applied,[3,2]);
  h.replay(true,apply);h.add(entry(4));
  assert.equal(h.replay(true,apply),false);
});
