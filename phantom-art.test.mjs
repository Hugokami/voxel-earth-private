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
  assert.ok(bytes.length<200000);
  assert.equal(files.get(asset).size,bytes.length);
  assert.equal(doc.buffers.length,1);
  assert.equal(doc.buffers[0].uri,undefined);
  for(const key of ['extensionsRequired','extensionsUsed','textures','images'])assert.equal(doc[key],undefined);
  const {scene}=await load(),names=new Set();
  let triangles=0,draws=0,blendTriangles=0;
  scene.traverse(o=>{
    if(!o.isMesh)return;
    draws++;triangles+=o.geometry.index.count/3;
    assert.ok(o.geometry.attributes.normal.count===o.geometry.attributes.position.count);
    if(o.material.name==='Phantom_SmokedCanopy'){
      assert.equal(o.material.transparent,true);
      assert.equal(o.material.depthWrite,false);
      assert.equal(o.material.side,T.DoubleSide);
      assert.ok(o.material.opacity>.20&&o.material.opacity<.40);
      blendTriangles+=o.geometry.index.count/3;
    }else assert.equal(o.material.transparent,false);
    assert.equal(o.material.transmission??0,0);
    names.add(o.material.name);
  });
  assert.ok(triangles>=3500&&triangles+blendTriangles<6000);
  assert.ok(draws<=21);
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

test('four smoothly curved smoked panes have independent sorting centers and reveal the real seats',async()=>{
  const {scene}=await load();
  scene.updateMatrixWorld(true);
  const glass=doc.materials.find(m=>m.name==='Phantom_SmokedCanopy');
  assert.equal(glass.alphaMode,'BLEND');
  assert.equal(glass.doubleSided,true);
  const paneNames=['PhantomWindshield','PhantomSideGlassR','PhantomSideGlassL','PhantomRearGlass'];
  const centers=new Set();
  for(const name of paneNames){
    const pane=scene.getObjectByName(name);
    assert.ok(pane?.isMesh,name);
    assert.equal(pane.material.name,'Phantom_SmokedCanopy');
    centers.add(pane.position.toArray().join(','));
    const n=pane.geometry.attributes.normal,v=new Set();
    for(let i=0;i<n.count;i++)v.add([n.getX(i),n.getY(i),n.getZ(i)].map(v=>v.toFixed(2)).join(','));
    assert.ok(v.size>40,name+' should be a smooth curved pane, not one flat panel');
  }
  assert.equal(centers.size,4);
  const camera=new T.PerspectiveCamera(32,1280/800,.1,100);
  camera.position.set(2.75,2.9,-4.2);camera.lookAt(0,.89,-.10);camera.updateMatrixWorld(true);
  const reader=new T.Raycaster(),ndc=new T.Vector2(),visible=new Set();
  for(let x=-.5;x<.5;x+=.022)for(let y=-.37;y<.50;y+=.022){
    reader.setFromCamera(ndc.set(x,y),camera);
    const hits=reader.intersectObject(scene,true);
    if(!paneNames.includes(hits[0]?.object.name))continue;
    const cabin=hits.find(h=>h.object.material?.name!=='Phantom_SmokedCanopy');
    if(cabin?.object.material?.name==='Phantom_OysterUltrasuede')visible.add(cabin.point.x<0?'left':'right');
  }
  assert.equal(visible.size,2,'Sightline through actual glass to both bucket seats');
  let instruments=0;
  scene.traverse(o=>{if(o.material?.name==='Phantom_DashInstruments')instruments++;});
  assert.ok(instruments,'Visible dash and instrument material');
});
