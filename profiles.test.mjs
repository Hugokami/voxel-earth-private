import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ProfileGeometry,Extrusion} from './js/profile-geometry.js';
import {buildChunkGeometry} from './js/mesher.js';
import {B} from './js/world.js';
import {Vector3} from 'three';

for(const Shape of [ProfileGeometry,Extrusion])test(Shape.name+' preserves dimensions and outward winding on every axis',()=>{
 for(const dims of [[1,1,1],[8,.3,.2],[.1,5,.2],[.1,.08,9]]){
  const mesh=new Shape(...dims);
  mesh.computeBoundingBox();
  const size=mesh.boundingBox.getSize(new Vector3()).toArray();
  assert.ok(size.every((d,i)=>Math.abs(d-dims[i])<1e-5));
  assert.equal(mesh.attributes.position.count,mesh.attributes.uv.count);
  const ids=mesh.index.array;
  for(let i=0;i<ids.length;i+=3){
    const [a,b,c]=[0,1,2].map(k=>new Vector3().fromBufferAttribute(mesh.attributes.position,ids[i+k]));
    assert.ok(b.sub(a).cross(c.sub(a)).dot(a)>0);
  }
 }
});
test('detail pass produces valid indexed trim, lighting and terrain',()=>{
 const cells=new Uint8Array(256*10);
 for(const [i,id] of [B.FENCE,B.TORCH,B.LADDER,B.PISTON,B.STONE,B.SAND].entries())cells[256+i+16]=id;
 const g=buildChunkGeometry(0,0,cells,10,null);
 for(const [v,n,ids] of [[g.pos,g.norm,g.ind],[g.lPos,g.lNorm,g.lInd]]){
   assert.equal(v.length,n.length);assert.ok(v.every(Number.isFinite));assert.ok(ids.every(i=>i<v.length/3));
 }
 assert.ok(g.pos.some(v=>!Number.isInteger(v)));
});
