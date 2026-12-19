import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,BoxGeometry,Group,Mesh,MeshPhysicalMaterial,PointLight,Scene,SpotLight,Vector3} from 'three';
import {createBRVehicleManager,createBrDriverLights} from './js/br-vehicles.js';

const fleet=[{name:'Retro',nitroCap:1.1},{name:'Kite',nitroCap:1.4}];
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(loadCarGLB){
  const scene=new Scene(),mesh=new Group(),body=new Group(),fallback=new Group();
  const modelNode=new Group(),old=new Mesh(new BoxGeometry(),new MeshPhysicalMaterial({color:0x9944dd}));
  modelNode.add(old);fallback.visible=false;
  body.add(fallback,modelNode);mesh.add(body);scene.add(mesh);
  mesh.visible=false;
  const wheels=[new Group()];
  const driver={mesh,body,fallback,modelNode,wheels,pos:mesh.position,spec:fleet[0],nitro:.6,name:'Garage'};
  const manager=createBRVehicleManager({scene,carFleet:fleet,groundY:()=>20,loadCarGLB});
  const spots={carSpots:[[1,2,.25],[40,42,-.8]]};
  manager.spawnParkedCars(spots);
  const tick=focus=>manager.tickEffects(0,()=>{},focus);
  return {manager,scene,driver,spots,tick,old,wheels};
}

function detail(){
  const model=new Group(), glass=new MeshPhysicalMaterial({color:0x95aabe,transmission:.85});
  const wheel=new Mesh(new BoxGeometry(1,2,3),glass);wheel.name='wheel_fl';model.add(wheel);
  return {model,wheel,glass};
}

test('BR boarding moves the exact parked detail/body, preserving drive state and geometry at the native pose',()=>{
  const {manager,driver,tick}=fixture();
  const v=manager.vehicles[1],{model,wheel,glass}=detail();
  manager.warmParkedDetail(1,model);
  tick(v.pos);assert.equal(model.visible,true);
  const tinted=wheel.material;
  assert.notEqual(tinted,glass);assert.equal(tinted.transmission,0);assert.equal(glass.transmission,.85);
  const before=new Box3().setFromObject(model);
  v.hp=260;
  assert.equal(manager.takeParkedCar(driver,v),true);
  assert.equal(driver.brVisual,model);
  assert.equal(model.parent,driver.body);
  assert.equal(wheel.material,tinted);
  assert.deepEqual(driver.wheels,[wheel]);
  assert.equal(driver.modelNode.visible,false);
  assert.equal(driver.fallback.visible,false);
  assert.equal(driver.mesh.visible,true);
  assert.equal(v.mesh.visible,false);
  assert.equal(v.destroyed,true);
  assert.equal(driver.spec,fleet[1]);
  assert.equal(driver.name,'Kite');
  assert.equal(driver.nitro,1.4);
  assert.deepEqual(driver.pos.toArray(),[40,20.04,42]);
  assert.notEqual(driver.pos,v.pos);
  assert.deepEqual([driver.hp,driver.maxHp,driver.yaw,driver.travelYaw,driver.speed,driver.destroyed],[260,380,-.8,-.8,0,false]);
  assert.ok(new Box3().setFromObject(model).min.distanceTo(before.min)<1e-7);
  assert.ok(new Box3().setFromObject(model).max.distanceTo(before.max)<1e-7);
  assert.equal(manager.takeParkedCar(driver,v),false,'cannot claim twice');
});

test('a cold BR car boards immediately on its own shell; replaced loan and rematch release only owned resources',()=>{
  const {manager,driver,spots,tick,old,wheels}=fixture();
  const v=manager.vehicles[0],second=manager.vehicles[1],{model,wheel,glass}=detail();
  manager.warmParkedDetail(1,model);
  const owned=wheel.material;
  let tintDisposals=0,sharedDisposals=0,shellDisposals=0;
  owned.addEventListener('dispose',()=>tintDisposals++);
  glass.addEventListener('dispose',()=>sharedDisposals++);
  wheel.geometry.addEventListener('dispose',()=>sharedDisposals++);
  v.shell.children[0].geometry.addEventListener('dispose',()=>shellDisposals++);
  assert.equal(manager.takeParkedCar(driver,v),true);
  assert.equal(driver.brVisual,v.shell);
  assert.equal(driver.wheels.length,4);
  tick(second.pos);
  assert.equal(manager.takeParkedCar(driver,second),true);
  assert.equal(driver.brVisual,model);
  assert.equal(v.shell.parent,v.mesh);
  const originalGarage=old.material;
  manager.scorch(driver);
  assert.notEqual(wheel.material,owned);
  assert.equal(old.material,originalGarage,'damage must not scorch hidden Garage paint');
  manager.spawnParkedCars(spots);
  assert.ok(!driver.brVisual);
  assert.equal(driver.wheels,wheels);
  assert.equal(driver.name,'Garage');
  assert.equal(driver.modelNode.visible,true);
  assert.equal(driver.fallback.visible,false);
  assert.equal(tintDisposals,1);
  assert.equal(sharedDisposals,0);
  assert.equal(shellDisposals,1);
  assert.ok(manager.vehicles.every(car=>car.mesh.parent&&!car.destroyed));
  manager.clear();manager.clear();
  assert.equal(tintDisposals,1);
});

test('a request in flight cannot replace a boarded shell or install detail into a later match',async()=>{
  let complete,pending;
  const {manager,driver,spots,tick}=fixture((_,needed)=>{pending=needed;return new Promise(resolve=>{complete=resolve;});});
  const v=manager.vehicles[0];
  tick(v.pos);await flush();
  assert.equal(pending(),true);
  assert.equal(manager.takeParkedCar(driver,v),true);
  assert.equal(pending(),false);
  const late=detail().model;
  complete(late);await flush();
  assert.equal(late.parent,null);assert.equal(driver.brVisual,v.shell);
  tick(manager.vehicles[1].pos);await flush();assert.equal(pending(),true);
  manager.spawnParkedCars(spots);
  assert.equal(pending(),false);
  complete(late);await flush();
  assert.equal(late.parent,null);
  assert.ok(manager.vehicles.every(v=>!v.detail));
});

test('BR prewarmed lights stay in the same visible set on foot and in a car, with their original mount transforms',()=>{
  const {manager,scene,driver}=fixture();
  const headSpot=new SpotLight(0xfff4d6,28),nitroLight=new PointLight(0xbbccdd,10);
  headSpot.position.set(0,.9,-2.2);headSpot.target.position.set(0,.1,-22);
  nitroLight.position.set(0,.45,2.7);
  driver.mesh.add(headSpot,headSpot.target);
  driver.body.add(nitroLight);
  const getLights=()=>{const a=[];scene.traverseVisible(o=>{if(o.isLight)a.push(o);});return a;};
  assert.equal(getLights().length,0);
  const lights=createBrDriverLights(scene,Object.assign(driver,{headSpot,nitroLight}));
  lights.prepare(true);lights.prepare(true);
  const before=getLights();
  assert.equal(new Set(before).size,2);
  assert.deepEqual([headSpot.intensity,nitroLight.intensity],[0,0]);
  manager.takeParkedCar(driver,manager.vehicles[0]);
  driver.mesh.rotation.y=.7;driver.body.rotation.set(.03,0,-.06);
  driver.mesh.updateWorldMatrix(true,true);
  const aref=driver.mesh.localToWorld(headSpot.position.clone());
  const bref=driver.body.localToWorld(nitroLight.position.clone());
  headSpot.intensity=28;nitroLight.intensity=10;
  lights.sync();
  assert.deepEqual(getLights(),before);
  assert.ok(aref.distanceTo(headSpot.getWorldPosition(new Vector3()))<1e-7);
  assert.ok(bref.distanceTo(nitroLight.getWorldPosition(new Vector3()))<1e-7);
  assert.deepEqual([headSpot.intensity,nitroLight.intensity],[28,10]);
  lights.setEnabled(false);lights.sync();assert.equal(getLights().length,0,'Performance tier omits both');
  lights.setEnabled(true);assert.deepEqual(getLights(),before);
  manager.clear();lights.sync();
  assert.deepEqual([headSpot.intensity,nitroLight.intensity],[0,0]);
  assert.deepEqual(getLights(),before);
  lights.release();lights.release();
  assert.equal(headSpot.parent,driver.mesh);assert.equal(headSpot.target.parent,driver.mesh);
  assert.equal(nitroLight.parent,driver.body);assert.equal(scene.getObjectByName('BR driver lights'),undefined);
  assert.equal(headSpot.visible,true);assert.equal(nitroLight.visible,true);
});
