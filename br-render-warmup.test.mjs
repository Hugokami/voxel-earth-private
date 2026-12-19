import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Group,InstancedMesh,Mesh,MeshPhysicalMaterial,MeshStandardMaterial,PerspectiveCamera,Scene,SkinnedMesh,Color} from 'three';
import {activateBehindLoader,createBrLaunchGate,eastQuayWarmTargets,optionalWarmModel,quayWarmCarIndex,warmEastQuayFrame} from './js/br-render-warmup.js';

test('graphics warms after match assets attach and before revealing input, including failure',()=>{
  const order=[];
  activateBehindLoader(()=>order.push('start'),()=>{order.push('warm');throw Error('test');},
    ()=>order.push('reveal'),e=>order.push(e.message));
  assert.deepEqual(order,['start','warm','test','reveal']);
});

test('concurrent rematches are rejected through reveal; a stale release cannot open another launch',()=>{
  const gate=createBrLaunchGate();
  assert.equal(gate.pending,false);
  const first=gate.acquire();
  assert.equal(gate.pending,true);assert.equal(gate.acquire(),null);
  first();
  const next=gate.acquire();first();
  assert.equal(gate.pending,true);assert.equal(gate.acquire(),null);
  next();assert.equal(gate.pending,false);
});

test('only the Meridian road car is optionally preloaded; refused/slow loads unblock',async()=>{
  const map={eastDistrict:{},carSpots:[[0,0],[155.5,105.5],[156,106]]};
  assert.equal(quayWarmCarIndex(map),1);
  assert.equal(quayWarmCarIndex({...map,eastDistrict:null}),-1);
  let late=0;
  assert.equal(await optionalWarmModel(()=>new Promise(()=>{}),5,()=>late++),null);
  assert.equal(late,1);
  assert.equal(await optionalWarmModel(()=>Promise.reject(Error('offline')),500),null);
  const model={};
  assert.equal(await optionalWarmModel(()=>Promise.resolve(model),500),model);
});

test('warm targets retain real particle-free car materials, SkinnedMesh data, and fitting instances',()=>{
  const geometry=new BoxGeometry(),head=new SkinnedMesh(geometry,new MeshPhysicalMaterial());
  head.name='Head mesh';head.material.name='Mil_Suit_R5_Head';head.visible=false;
  const eyeGroup=new Group(),eye=new Mesh(geometry,head.material);
  eyeGroup.name="Mil_R5_Eye";eyeGroup.add(eye);
  const bot=new Group();bot.visible=false;bot.add(head,eyeGroup);
  const glass=new MeshPhysicalMaterial({transparent:true,transmission:0});glass.name='glass';
  const silver=new MeshPhysicalMaterial();silver.name='silver';
  const wrong=new Mesh(geometry,silver),preferred=new Mesh(geometry,silver);preferred.name='boot009_0';
  const window=new Mesh(geometry,glass);
  const car=new Group();car.visible=false;car.add(wrong,preferred,window);
  const fittings=new InstancedMesh(geometry,new MeshStandardMaterial(),8);
  fittings.count=0;fittings.receiveShadow=true;fittings.setColorAt(0,new Color());
  assert.deepEqual(eastQuayWarmTargets([bot],car,fittings),[head,eye,preferred,window,fittings]);
});

function harness(){
  const scene=new Scene(), camera=new PerspectiveCamera();
  camera.position.set(10,23,31);
  const world=[10,23,31];
  const pass={scene,camera,renderToScreen:true};
  const hdr={},other={},screen={},renderer={
    shadowMap:{needsUpdate:true},autoClear:true,
    clearColor:new Color(0x123456),clearAlpha:.37,
    getClearColor(color){return color.copy(this.clearColor);},getClearAlpha(){return this.clearAlpha;},
    setClearColor(color,alpha){this.clearColor.set(color);this.clearAlpha=alpha;},
    target:screen,getRenderTarget(){return this.target;},getActiveCubeFace:()=>2,getActiveMipmapLevel:()=>3,
    setRenderTarget(target,face,mip){this.target=target;this.restored=[face,mip];},
    getContext:()=>({isContextLost:()=>false}),
  };
  const fitting=new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial(),8);
  fitting.count=0;fitting.setColorAt(0,new Color());fitting.receiveShadow=true;
  const original=new Mesh(new BoxGeometry(),new MeshStandardMaterial());
  original.visible=false;scene.add(original,fitting);
  return {scene,camera,world,pass,hdr,other,screen,renderer,fitting,original};
}

test('HDR/loading scope restores the live camera, render buffers, flags and scene even if GPU draw fails',()=>{
  const h=harness();
  const {scene,camera,world,pass,hdr,other,screen,renderer,fitting,original}=h;
  const composer={passes:[pass],readBuffer:hdr,writeBuffer:other,render(time){
    assert.equal(time,0);
    assert.notEqual(pass.camera,camera);
    assert.deepEqual(camera.position.toArray(),world);
    assert.ok(!renderer.shadowMap.needsUpdate);
    const warm=scene.getObjectByName('East Quay render warmup');
    assert.ok(warm);
    const [copy,instance]=warm.children;
    assert.equal(copy.material,original.material);
    assert.equal(copy.frustumCulled,false);
    assert.ok(copy.visible&&!original.visible);
    assert.equal(instance.geometry,fitting.geometry);
    assert.ok(instance.isInstancedMesh&&instance.instanceColor&&instance.receiveShadow);
    assert.equal(instance.count,1);assert.equal(fitting.count,0);
    this.readBuffer=other;this.writeBuffer=hdr;pass.renderToScreen=false;
    renderer.autoClear=false;renderer.target=hdr;renderer.setClearColor(0x000000,0);
    throw Error('GPU fixture');
  }};
  assert.throws(()=>warmEastQuayFrame({renderer,scene,camera,composer,targets:[original,fitting]}),/GPU fixture/);
  assert.equal(scene.children.length,2);assert.equal(pass.camera,camera);assert.equal(pass.renderToScreen,true);
  assert.equal(renderer.target,screen);assert.deepEqual(renderer.restored,[2,3]);
  assert.ok(renderer.autoClear&&renderer.shadowMap.needsUpdate);
  assert.equal(renderer.clearColor.getHex(),0x123456);assert.equal(renderer.clearAlpha,.37);
  assert.equal(composer.readBuffer,hdr);assert.equal(composer.writeBuffer,other);
  assert.deepEqual(camera.position.toArray(),world);
});

test('renderer-only route draws using a detached camera and leaves the source untouched',()=>{
  const {scene,camera,renderer,original}=harness();
  renderer.render=(warmScene,view)=>{
    assert.equal(warmScene,scene);assert.notEqual(view,camera);
    assert.ok(scene.getObjectByName('East Quay render warmup'));
  };
  assert.equal(warmEastQuayFrame({renderer,scene,camera,targets:[original]}),true);
  assert.ok(!scene.getObjectByName('East Quay render warmup')&&!original.visible);
});
