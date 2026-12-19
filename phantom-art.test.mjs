import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {files} from './bench/runtime.mjs';
const asset='/assets/models/car_phantom.glb';
const bytes=readFileSync(new URL('.'+asset,import.meta.url));
const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
const names=['WheelFrontL','WheelFrontR','WheelRearL','WheelRearR'];
const load=()=>new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
function normalized(scene){
  const pivot=new T.Group();pivot.add(scene);pivot.updateMatrixWorld(true);
  const before=new T.Box3().setFromObject(scene,true),size=before.getSize(new T.Vector3());
  pivot.scale.setScalar(4.9/Math.max(size.x,size.z));pivot.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(pivot,true),center=b.getCenter(new T.Vector3());
  pivot.position.set(-center.x,-b.min.y+.02,-center.z);pivot.updateMatrixWorld(true);
  return pivot;
}

test('Phantom is an in-budget, texture-free licensed Tevy LOD1 that the vendored loader decodes',async()=>{
  assert.equal(doc.asset.version,'2.0');
  assert.match(doc.asset.copyright,/Tevy, CC0 1\.0/);
  assert.equal(doc.extras.source,'https://tevy.dev/models/supercar/v2/lod1.glb');
  assert.equal(doc.extras.sourceSHA256,'7c43eb11cbd921c9c23b6767c0b0d94f7084dff76680479bec94c7cb0bde5dd9');
  assert.ok(bytes.length<1000000);
  assert.equal(files.get(asset).size,bytes.length);
  assert.equal(doc.images,undefined);
  assert.equal(doc.textures,undefined);
  assert.deepEqual(doc.extensionsRequired,['KHR_mesh_quantization']);
  assert.equal(doc.buffers[0].uri,undefined);
  const {scene}=await load(),materials=new Set();
  let triangle=0,draws=0;
  scene.traverse(o=>{
    if(!o.isMesh)return;
    draws++;triangle+=o.geometry.index.count/3;
    assert.ok(o.geometry.attributes.normal.count===o.geometry.attributes.position.count);
    assert.equal(o.geometry.attributes.normal.normalized,true);
    assert.equal(o.material.transmission??0,0);
    materials.add(o.material.name);
  });
  assert.equal(triangle,44632);
  assert.ok(draws<=30,draws);
  for(const name of ['Phantom_ObsidianSatin','Phantom_SmokedGlass','Phantom_CockpitUpholstery','Phantom_SatinAlloyRims'])
    assert.ok(materials.has(name),name);
});

test('the smooth replacement keeps grounded and independent Garage/road wheel pivots',async()=>{
  const {scene}=await load(),pivot=normalized(scene);
  const wheels=names.map(name=>scene.getObjectByName(name));
  const [fl,fr,rl,rr]=wheels;
  for(const w of wheels){
    assert.ok(w?.isObject3D&&w.children.length>=2);
    assert.ok(Math.abs(new T.Box3().setFromObject(w,true).min.y-.02)<.002,w.name);
    assert.deepEqual(w.rotation.toArray().slice(0,3),[0,0,0]);
  }
  assert.ok(fl.position.x<0&&fr.position.x>0&&rl.position.x<0&&rr.position.x>0);
  assert.ok(fl.position.z<0&&fr.position.z<0&&rl.position.z>0&&rr.position.z>0);
  fl.rotateY(.35);fl.rotateX(.2);
  assert.deepEqual(rr.rotation.toArray().slice(0,3),[0,0,0]);
  const world=new T.Box3().setFromObject(pivot,true);
  const size=world.getSize(new T.Vector3());
  assert.ok(Math.abs(size.z-4.9)<.001&&size.x<2.55&&size.y<1.3);
  assert.equal(doc.extras.front,'-Z');
  let frontLamp;
  scene.traverse(o=>{if(o.material?.name==='Phantom_IceLamps')frontLamp=o;});
  assert.ok(frontLamp&&new T.Box3().setFromObject(frontLamp,true).max.z<-1.40);
});

test('the real curved windows retain transparent sightlines into the existing cockpit',async()=>{
  const {scene}=await load(),pivot=normalized(scene);
  const panes=[];
  scene.traverse(o=>{
    if(!o.isMesh||o.material.name!=='Phantom_SmokedGlass')return;
    assert.equal(o.material.transparent,true);
    assert.equal(o.material.depthWrite,false);
    assert.ok(o.material.opacity>.24&&o.material.opacity<.36);
    panes.push(o);
  });
  assert.ok(panes.length>=4);
  assert.ok(new Set(panes.map(o=>o.getWorldPosition(new T.Vector3()).toArray().join(','))).size>=4);
  const camera=new T.PerspectiveCamera(32,1280/800,.1,100);
  camera.position.set(5.6,2.62,-6.85);camera.lookAt(0,.46,0);camera.updateMatrixWorld(true);
  const reader=new T.Raycaster(),ndc=new T.Vector2();
  let seen=0;
  for(let x=-.35;x<=.35;x+=.025)for(let y=-.04;y<=.33;y+=.016){
    reader.setFromCamera(ndc.set(x,y),camera);
    const hits=reader.intersectObject(pivot,true);
    if(hits[0]?.object.material.name!=='Phantom_SmokedGlass')continue;
    const behind=hits.find(h=>!h.object.material.transparent);
    if(['Phantom_MatteDash','Phantom_CockpitUpholstery'].includes(behind?.object.material.name))seen++;
  }
  assert.ok(seen>=6,'multiple rays through the actual drawn windshield reach the cockpit');
});

test('the existing wheel-well liners occlude the far front rim through clear glass at elevated Garage angles',async()=>{
  const {scene}=await load(),pivot=normalized(scene);
  const opaque=[],glass=[],liners=[];
  scene.traverse(o=>{
    if(!o.isMesh)return;
    (o.material.transparent?glass:opaque).push(o);
    if(o.material.name==='Phantom_WheelWellLiners')liners.push(o);
  });
  assert.equal(liners.length,1,'only the existing underbody gets its own material batch');
  assert.equal(liners[0].material.side,T.DoubleSide);
  assert.equal(liners[0].material.depthWrite,true);
  assert.equal(liners[0].geometry.index.count/3,1840);
  const camera=new T.PerspectiveCamera(42,1.35,.1,100);
  const reader=new T.Raycaster(),ndc=new T.Vector2(),vertex=new T.Vector3();
  for(const yaw of [-1.8,1.8]){
    const pitch=.64,dist=7.8;
    camera.position.set(Math.sin(yaw)*Math.cos(pitch)*dist,.9+Math.sin(pitch)*dist,Math.cos(yaw)*Math.cos(pitch)*dist);
    camera.lookAt(0,.75,0);camera.updateMatrixWorld(true);
    const far=scene.getObjectByName(yaw<0?'WheelFrontR':'WheelFrontL'),farMeshes=[];
    const screen=new T.Box2();
    far.traverse(o=>{
      if(!o.isMesh)return;
      farMeshes.push(o);
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        vertex.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(camera);
        screen.expandByPoint(ndc.set(vertex.x,vertex.y));
      }
    });
    let sawLiner=0;
    for(let x=1;x<12;x++)for(let y=1;y<12;y++){
      ndc.set(T.MathUtils.lerp(screen.min.x,screen.max.x,x/12),T.MathUtils.lerp(screen.min.y,screen.max.y,y/12));
      reader.setFromCamera(ndc,camera);
      const rim=reader.intersectObjects(farMeshes,false)[0],pane=reader.intersectObjects(glass,false)[0];
      if(!rim||!pane||pane.distance>=rim.distance)continue;
      const hit=reader.intersectObjects(opaque,false)[0];
      assert.ok(hit&&hit.distance<rim.distance,'a clear window must not reveal the far-front wheel inside the cabin');
      if(hit.object===liners[0]&&pane.distance<hit.distance)sawLiner++;
    }
    assert.ok(sawLiner>=20,'exercise the repaired geometry on both sides of the car, not only the opaque hood');
  }
});
