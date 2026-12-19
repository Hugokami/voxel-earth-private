import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import * as T from 'three';
import {GLTFLoader} from './assets/three-r160/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './assets/three-r160/examples/jsm/libs/meshopt_decoder.module.js';

const specs=[
  ['ferrari',0,21887,8],
  ['porsche911',Math.PI,20118,7],
  ['mclaren_p1',Math.PI,20610,8],
];
const assets=new URL('./assets/models/',import.meta.url);
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function jsonOf(buf){return JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));}

test('stock-derived Arena files load with the shipped Three GLTF decoder, with bounded low-cost opaque parts',async()=>{
  let total=0;
  for(const [id,offset,tris,draws] of specs){
    const source=await readFile(new URL(id+'.glb',assets));
    const bytes=await readFile(new URL('arena/'+id+'.glb',assets));
    const doc=jsonOf(bytes); total+=bytes.length;
    assert.equal(doc.extras.arenaStockSource,'assets/models/'+id+'.glb');
    assert.equal(doc.extras.sourceSha256,createHash('sha256').update(source).digest('hex'));
    assert.equal(doc.extras.triangles,tris);
    assert.equal(doc.extras.primitives,draws);
    assert.equal(doc.images,undefined);
    assert.equal(doc.textures,undefined);
    assert.ok(bytes.length<175000);

    const blob=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
    const {scene}=await loader.parseAsync(blob,'');
    let renderedParts=0,renderedTris=0;
    const names=new Set();
    scene.traverse(mesh=>{
      if(!mesh.isMesh)return;
      renderedParts++;
      renderedTris+=mesh.geometry.index.count/3;
      assert.equal(mesh.material.transparent,false);
      assert.equal(mesh.material.transmission??0,0);
      assert.equal(mesh.material.map,null);
      assert.ok(mesh.geometry.attributes.normal.count>0);
      names.add(mesh.material.name);
    });
    assert.equal(renderedParts,draws);
    assert.equal(renderedTris,tris);
    for(const name of ['arena-paint','arena-glass','arena-tyre'])assert.ok(names.has(name));
    const maxSpan=Math.max(...doc.extras.sourceBounds.max.map((v,i)=>v-doc.extras.sourceBounds.min[i]));
    for(const side of ['min','max'])for(let i=0;i<3;i++){
      assert.ok(Math.abs(doc.extras.sourceBounds[side][i]-doc.extras.derivedBounds[side][i])<maxSpan*.008,id+' keeps original envelope');
    }

    // Match the live garage normalizer's yaw, ground contact, and X/Z center.
    scene.rotation.y=offset;scene.updateMatrixWorld(true);
    const b=new T.Box3().setFromObject(scene,true),size=b.getSize(new T.Vector3());
    const pivot=new T.Group();pivot.add(scene);pivot.scale.setScalar(4.20/Math.max(size.x,size.z));
    pivot.updateMatrixWorld(true);
    const scaled=new T.Box3().setFromObject(pivot,true),mid=scaled.getCenter(new T.Vector3());
    pivot.position.set(-mid.x,-scaled.min.y+.02,-mid.z);pivot.updateMatrixWorld(true);
    const fit=new T.Box3().setFromObject(pivot,true),extent=fit.getSize(new T.Vector3());
    assert.ok(Math.abs(fit.min.y-.02)<.0001);
    assert.ok(Math.abs(fit.max.z+fit.min.z)<.0001);
    assert.ok(Math.abs(fit.max.x+fit.min.x)<.0001);
    assert.ok(extent.x<=2.2&&Math.abs(extent.z-4.20)<.001&&extent.y<1.4);
  }
  assert.ok(total<445000);
});
