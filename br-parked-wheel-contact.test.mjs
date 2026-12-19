import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './assets/three-r160/examples/jsm/libs/meshopt_decoder.module.js';
import {createBRVehicleManager} from './js/br-vehicles.js';

const src=fs.readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
const normalizer=src.slice(src.indexOf('function normalizeGLBModel('),src.indexOf('function disposeObject3D('));
const build=code=>Function('THREE',code+'return normalizeGLBModel;')(THREE);
const normalize=build(normalizer),legacy=build(normalizer.replace('-contactY + 0.02','-b2.min.y + 0.02'));
const url=new URL('./assets/models/mclaren_p1.glb',import.meta.url);
async function assetGeometry(){
  const a=fs.readFileSync(url),j=JSON.parse(a.toString('utf8',20,20+a.readUInt32LE(12)));
  // Node has no browser image decoder; discard only texture references in
  // this fixture. The checked-in GLB, scene, Meshopt payload and positions
  // remain the exact shipped model.
  const ext='EXT_texture_webp';
  delete j.images;delete j.textures;delete j.samplers;
  j.extensionsRequired=j.extensionsRequired.filter(i=>i!==ext);
  j.extensionsUsed=j.extensionsUsed.filter(i=>i!==ext);
  function trim(x){if(!x||typeof x!=='object')return;for(const k of Object.keys(x)){if(k.endsWith('Texture'))delete x[k];else trim(x[k]);}}
  trim(j.materials);
  const binary=a.subarray(20+a.readUInt32LE(12)),json=Buffer.from(JSON.stringify(j)),pad=(4-json.length%4)%4;
  const header=Buffer.from(a.subarray(0,20));header.writeUInt32LE(20+json.length+pad+binary.length,8);header.writeUInt32LE(json.length+pad,12);
  const bytes=Buffer.concat([header,json,Buffer.alloc(pad,32),binary]);
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  return gltf.scene;
}
const tyre=car=>{car.updateWorldMatrix(true,true);return new THREE.Box3().setFromObject(car.getObjectByName('Tyre_RF_2_Tyre_0'),true);};
test('the exact Garage McLaren P1 keeps original XZ and lands its real treads',async()=>{
  const original=await assetGeometry(),old=legacy(original.clone(true),4.6,Math.PI),next=normalize(original,4.6,Math.PI);
  const a=tyre(old),b=tyre(next);
  assert.ok(a.min.y>1.08,'true baseline defect, not a guessed terrain change');
  assert.ok(Math.abs(b.min.y-.02)<.00001);
  const roof=new THREE.Box3().setFromObject(next,true);
  assert.ok(Math.abs(roof.min.y-b.min.y)<.002,'no body protrusion underneath contact plane');
  for(const coord of ['x','z'])for(const k of ['min','max'])assert.equal(a[k][coord],b[k][coord]);
});
test('real BR parked handoff preserves a grounded art plane at the exact carrier pose',async()=>{
  const m=normalize(await assetGeometry(),4.6,Math.PI),scene=new THREE.Scene();
  const manager=createBRVehicleManager({scene,carFleet:[{name:'McLaren P1'}],groundY:()=>20});
  manager.spawnParkedCars({carSpots:[[139.5,20.5,Math.PI/2]]});
  const car=manager.vehicles[0];
  const pose=car.pos.toArray(),yaw=car.yaw;
  assert.equal(manager.warmParkedDetail(0,m),m);
  manager.tickEffects(.016,()=>{},car.pos);
  assert.equal(car.detail.visible,true);assert.equal(car.shell.visible,false);
  assert.ok(Math.abs(tyre(car.mesh).min.y-20.06)<.00001);
  assert.deepEqual(car.pos.toArray(),pose);assert.equal(car.yaw,yaw);
  assert.equal(car.hp,380);assert.equal(car.maxHp,380);
  const mesh=new THREE.Group(),body=new THREE.Group(),fallback=new THREE.Group();
  mesh.add(body);body.add(fallback);scene.add(mesh);
  const driver={mesh,body,fallback,pos:mesh.position,wheels:[]};
  assert.equal(manager.takeParkedCar(driver,car),true);
  assert.equal(driver.brVisual,m);
  assert.ok(Math.abs(tyre(mesh).min.y-20.06)<.00001);
  assert.deepEqual(driver.pos.toArray(),pose);

});
test('unrelated assets retain the old normalization',()=>{
  function body(){const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.BoxGeometry(2,1,4)));return g;}
  for(const yaw of [0,Math.PI/2,Math.PI]){
    const a=new THREE.Box3().setFromObject(legacy(body(),4.6,yaw),true);
    const b=new THREE.Box3().setFromObject(normalize(body(),4.6,yaw),true);
    assert.ok(a.equals(b));
  }
});
