import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {files} from './bench/runtime.mjs';

const asset='/assets/models/car_phantom.glb';
const bytes=readFileSync(new URL('.'+asset,import.meta.url));
const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
const wheelNames=['WheelFrontL','WheelFrontR','WheelRearL','WheelRearR'];
const load=()=>new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');

test('Phantom is one small standalone GLB decoded by bundled Three without a codec or images',async()=>{
  assert.equal(bytes.readUInt32LE(0),0x46546c67);
  assert.equal(doc.asset.version,'2.0');
  assert.ok(bytes.length<100000);
  assert.equal(files.get(asset).size,bytes.length);
  assert.equal(doc.buffers.length,1);
  assert.equal(doc.buffers[0].uri,undefined);
  for(const key of ['extensionsRequired','extensionsUsed','textures','images'])assert.equal(doc[key],undefined);
  const {scene}=await load(),names=new Set();
  let triangles=0,draws=0;
  scene.traverse(o=>{
    if(!o.isMesh)return;
    draws++;triangles+=o.geometry.index.count/3;
    assert.ok(o.geometry.attributes.normal.count===o.geometry.attributes.position.count);
    assert.equal(o.material.transparent,false);
    assert.equal(o.material.transmission??0,0);
    names.add(o.material.name);
  });
  assert.ok(triangles>=2500&&triangles<3300);
  assert.ok(draws<=16);
  for(const name of ['Phantom_ObsidianBody','Phantom_SmokedCanopy','Phantom_SpectralViolet','Phantom_TitaniumRim'])
    assert.ok(names.has(name),name);
});

test('Phantom has the right Garage/drive axes, wheel ground contacts and four separate pivots',async()=>{
  const {scene}=await load();
  scene.updateMatrixWorld(true);
  const wheel=wheelNames.map(name=>scene.getObjectByName(name));
  assert.ok(wheel.every(o=>o?.isObject3D&&o.children.length===1));
  const [fl,fr,rl,rr]=wheel;
  assert.ok(fl.position.x<0&&fr.position.x>0&&rl.position.x<0&&rr.position.x>0);
  assert.equal(fl.position.z,fr.position.z);
  assert.equal(rl.position.z,rr.position.z);
  assert.ok(fl.position.z<0&&rl.position.z>0);
  assert.ok(wheel.every(o=>o.rotation.x===0&&o.rotation.y===0&&o.rotation.z===0));
  for(const w of wheel)assert.ok(Math.abs(new T.Box3().setFromObject(w,true).min.y)<1e-4,w.name);

  const raw=new T.Box3().setFromObject(scene,true),size=raw.getSize(new T.Vector3());
  assert.ok(size.z>4.8&&size.z<5.10&&size.x<2.4&&size.y<1.3);
  const pivot=new T.Group();pivot.add(scene);
  pivot.scale.setScalar(4.9/Math.max(size.x,size.z));pivot.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(pivot,true),center=b.getCenter(new T.Vector3());
  pivot.position.set(-center.x,-b.min.y+.02,-center.z);pivot.updateMatrixWorld(true);
  const normalized=new T.Box3().setFromObject(pivot,true);
  assert.ok(Math.abs(normalized.min.y-.02)<.0001);
  assert.ok(Math.abs(normalized.max.z-normalized.min.z-4.90)<.0001);
  assert.equal(doc.extras.front,'-Z');
  let moon=null;
  scene.traverse(o=>{if(o.isMesh&&o.material.name==='Phantom_MoonLamp')moon=o;});
  assert.ok(moon&&new T.Box3().setFromObject(moon,true).max.z< -2,'front lens points −Z');
  const rearBefore=rr.rotation.x;
  fl.rotation.y=.36;fl.children[0].rotateX(1.18);
  assert.equal(rr.rotation.x,rearBefore);
});

test('the model credits the official Quaternius source exactly and preserves its licensed wheel',()=>{
  const donor=JSON.parse(readFileSync(new URL('./bench/phantom-wheel-cc0.json',import.meta.url),'utf8'));
  assert.equal(donor.positions.length,212);
  assert.equal(donor.triangles.length,420);
  assert.equal(donor.sha256,doc.extras.donorSHA256);
  assert.match(doc.extras.donor,/Quaternius.*SportsCar2, CC0 1\.0/);
});
