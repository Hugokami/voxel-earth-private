import test from 'node:test';
import assert from 'node:assert/strict';
import {B} from './js/world.js';
import {blueprint,decodeBlueprint,selectionLinks,mergeWindows,relocated} from './js/blueprints.js';
import {paste} from './js/build-tools.js';

const clip={size:[3,1,1],cells:[
  [0,0,0,B.TRANSIT],[1,0,0,B.PISTON,0,{dirIdx:0,delay:1,pitch:6,timer:8}],[2,0,0,B.TRANSIT]
],links:[[0,0,0,0],[2,0,0,1]]};
const file=data=>new Blob([JSON.stringify(data)]);
test('paired blueprint file round trips without transient machine state or world coordinates',async()=>{
  const data=await blueprint('Bridge',clip);
  const copy=await decodeBlueprint(file(data));
  assert.deepEqual(copy,data);
  assert.equal(copy.cells[1][5].timer,0);
  assert.equal(paste(copy,[0,1,0],1,true).output[1][2],5);
  assert.deepEqual(relocated(copy,[0,1,0],1,true),[
    {x:0,y:1,z:2,angle:3*Math.PI/2},{x:0,y:1,z:0,angle:Math.PI}
  ]);
  await assert.rejects(decodeBlueprint(file({...data,name:'Tampered'})),/checksum/);
  await assert.rejects(decodeBlueprint(file({...data,blocks:[]})),/checksum/);
});
test('reject malformed or oversized blueprints and split links',async()=>{
  for(const bad of [{size:[120001,1,1]},{links:[]},{cells:[...clip.cells,clip.cells[0]]},
    {cells:clip.cells.map(c=>[...c.slice(0,3),999])},{cells:clip.cells.map(()=>clip.cells[0])}]){
    await assert.rejects(blueprint('Bad',{...clip,...bad}));
  }
  await assert.rejects(decodeBlueprint({size:26*1024*1024}),/exceeds/);
  const windows=relocated(clip,[-3,4,9],0,false);
  assert.deepEqual(selectionLinks(clip,[-3,4,9],windows),clip.links);
  assert.throws(()=>selectionLinks(clip,[-3,4,9],windows.slice(1)));
  assert.throws(()=>mergeWindows(windows,[],windows));
  const unpaired={x:10,y:1,z:10,angle:0};
  const moved=relocated(clip,[4,5,6],2,false);
  assert.deepEqual(mergeWindows([...windows,unpaired],windows,moved),[...moved,unpaired]);
});
