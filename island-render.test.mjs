import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {lootRenderer} from './js/loot-renderer.js';
import {interiorPhysics} from './js/interior-physics.js';
import {compounds} from './js/footprints.js';
import {BR_MAPS} from './js/custom-maps.js';

test('loot batches preserve transforms through growth, pickup, hiding and rematch',()=>{
  const scene=new T.Scene(),pool=lootRenderer(scene),root=new T.Group();
  const part=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
  part.position.y=.3;root.add(part);root.visible=false;
  const items=[];
  for(let i=0;i<24;i++){
    const item={mesh:root.clone()};item.mesh.position.x=i;
    pool.register(item);items.push(item);pool.show(item,true);
    pool.flush();
  }
  assert.equal(scene.children.length,1);
  const mesh=scene.children[0];
  assert.equal(mesh.count,24);
  for(let i=0;i<24;i+=2)pool.show(items[i],false);
  pool.flush();assert.equal(mesh.count,12);
  const matrix=new T.Matrix4(),seen=new Set();
  for(let i=0;i<12;i++){
    mesh.getMatrixAt(i,matrix);seen.add(matrix.elements[12]);
    assert.ok(Math.abs(matrix.elements[13]-.3)<1e-5);
  }
  assert.deepEqual(seen,new Set(Array.from({length:12},(_,i)=>i*2+1)));
  for(const item of items)pool.show(item,false);
  pool.flush();assert.equal(mesh.visible,false);
  pool.show(items[7],true);pool.flush();
  assert.equal(mesh.count,1);pool.clear();assert.equal(scene.children.length,0);
});
test('furniture collision buckets handle negative coordinates and reset',()=>{
 const physics=interiorPhysics(new T.Scene());
 physics.tick(new T.Vector3(),true,.1);
 physics.add(-4,21,0,1,1,1);
 for(const x of [-4.55,-3.45])for(const z of [-.55,.55]){
   assert.ok(physics.blocked(x,21,z,.1,1.72));
   assert.ok(physics.obstructsBot(x,21,z));
 }
 physics.clear();assert.equal(physics.blocked(-4,21,0,.28,1.72),false);
});
test('district signs match ten distinct map markers',()=>{
 const sites=BR_MAPS.flatMap(compounds);
 assert.equal(sites.length,10);
 assert.equal(new Set(sites.map(s=>s.name)).size,10);
 assert.ok(sites.every(s=>s.name!=='Outpost'));
});
