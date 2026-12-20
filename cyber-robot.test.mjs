import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildCyberRobot,buildCyberViewHand} from './js/cyber-robot.js';
import {dropCameraSeconds,dropCameraMix} from './js/drop-route.js';

function restRig(){
  const data=readFileSync(new URL('./assets/models/operator.glb',import.meta.url));
  const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
  const joints=new Set(doc.skins[0].joints);
  const nodes=doc.nodes.map((n,i)=>{
    const object=joints.has(i)?new T.Bone():new T.Group();
    object.name=n.name??'';
    if(n.translation)object.position.fromArray(n.translation);
    if(n.rotation)object.quaternion.fromArray(n.rotation);
    if(n.scale)object.scale.fromArray(n.scale);
    return object;
  });
  doc.nodes.forEach((n,i)=>{for(const j of n.children??[])nodes[i].add(nodes[j]);});
  const body=new T.Group(),actor=new T.Group();
  actor.rotation.y=Math.PI;actor.scale.setScalar(.98);actor.position.y=-.07;
  actor.add(...doc.scenes[doc.scene].nodes.map(i=>nodes[i]));body.add(actor);
  return {body,actor};
}

function budget(parts){
  let calls=0,triangles=0;
  const materials=new Set();
  for(const part of parts)part.traverse(m=>{
    if(!m.isMesh)return;
    calls++;triangles+=Math.min(m.geometry.index.count,m.geometry.drawRange.count)/3;
    materials.add(m.material);
    const a=m.geometry.attributes.position.array;
    assert.ok(a.every(Number.isFinite));
  });
  return {calls,triangles,materials:materials.size};
}

test('cyber chassis mounts 15 bounded visual pieces on the existing operator rig',()=>{
  const {body,actor}=restRig();
  const robot=buildCyberRobot(body,actor);
  assert.ok(robot);
  const parts=robot.plates;
  assert.equal(parts.length,15);
  assert.ok(parts.every(o=>o.parent.isBone&&!o.visible));
  const stats=budget(parts);
  assert.ok(stats.calls<=16&&stats.triangles<=8400,JSON.stringify(stats));
  assert.equal(stats.materials,3);
  const bounds=new T.Box3().makeEmpty();
  robot.setVisible(true);
  for(const p of parts)bounds.union(new T.Box3().setFromObject(p,true));
  const size=bounds.getSize(new T.Vector3());
  assert.ok(size.y>=1.55&&size.y<2.05,JSON.stringify(size));
  assert.ok(size.x<1.2&&size.z<.9,JSON.stringify(size));
  const stock={min:[-.5202,-.0313,-.1637],max:[.1368,1.7638,.3287]};
  for(const side of ['min','max'])bounds[side].toArray().forEach((n,i)=>
    assert.ok(Math.abs(n-stock[side][i])<(i===1?.057:.080),'bounded visual silhouette around the original operator'));
  const arm=parts.find(o=>o.name.endsWith('LeftForeArm'));
  const previous=arm.getWorldQuaternion(new T.Quaternion());
  arm.parent.rotateZ(.25);
  assert.ok(previous.angleTo(arm.getWorldQuaternion(new T.Quaternion()))>.2);
  robot.setVisible(false);
  assert.ok(parts.every(o=>!o.visible));
});

test('view sleeves are low-cost and the robot refuses incompatible rigs',()=>{
  const body=new T.Group(),actor=new T.Group();body.add(actor);
  assert.equal(buildCyberRobot(body,actor),null);
  const sleeve=buildCyberViewHand(),stats=budget([sleeve]);
  assert.equal(stats.calls,2);
  assert.ok(stats.triangles<=1240,JSON.stringify(stats));
  assert.ok(sleeve.children.every(m=>!m.castShadow&&!m.receiveShadow));
});



test('the plane-to-dive camera blends without changing quick drop or the ground view',()=>{
  const normal=dropCameraSeconds('plane','dive');
  const reduced=dropCameraSeconds('plane','dive',true);
  assert.ok(normal>reduced&&reduced>0);
  assert.ok(dropCameraSeconds('dive','chute')>0);
  assert.equal(dropCameraSeconds('plane','combat'),0);
  assert.equal(dropCameraSeconds('chute','combat'),0);
  assert.equal(dropCameraMix(0,normal),0);
  assert.equal(dropCameraMix(normal,normal),1);
  let last=0;
  for(let age=.04;age<normal+.04;age+=.04){
    const blend=dropCameraMix(age,normal);
    assert.ok(blend>=last&&(blend-last)*39<6);
    last=blend;
  }
  assert.equal(last,1);
});

test('the real operator rig still moves the cosmetic helmet and limbs through stock animation clips',async()=>{
  // Stub invisible legacy textures only. Read the actual GLB skeleton,
  // animation channels, interpolation and playback with vendored r160.
  const saved={self:globalThis.self,Image:globalThis.Image,bitmap:globalThis.createImageBitmap};
  globalThis.self=globalThis;
  globalThis.Image=class{
    constructor(){this.width=1;this.height=1;}
    set src(value){queueMicrotask(()=>this.onload?.());}
  };
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  let decoded;
  try{
    const bytes=readFileSync(new URL('./assets/models/operator.glb',import.meta.url));
    decoded=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  }finally{
    for(const [key,value] of [['self',saved.self],['Image',saved.Image],['createImageBitmap',saved.bitmap]]){
      if(value===undefined)delete globalThis[key];else globalThis[key]=value;
    }
  }
  const actor=decoded.scene,body=new T.Group();
  actor.rotation.y=Math.PI;actor.scale.setScalar(.98);actor.position.y=-.07;body.add(actor);
  const mixer=new T.AnimationMixer(actor);
  function play(name,fraction){
    const clip=decoded.animations.find(a=>a.name===name);
    assert.ok(clip?.tracks.length>=32,name);
    mixer.stopAllAction();mixer.clipAction(clip).reset().play();mixer.setTime(clip.duration*fraction);
    body.updateMatrixWorld(true);
  }
  play('idle',.15/decoded.animations.find(a=>a.name==='idle').duration);
  const robot=buildCyberRobot(body,actor);
  assert.ok(robot);
  robot.setVisible(true);
  const joints=robot.plates.map(m=>m.parent);
  const local=robot.plates.map(m=>[...m.position.toArray(),...m.quaternion.toArray()]);
  const sample=()=>robot.plates.map(m=>m.getWorldQuaternion(new T.Quaternion()));
  play('idle',.25);const standing=sample();
  for(const name of ['aim_idle','run','crouch_walk','jump_loop','reload']){
    play(name,.4);
    assert.ok(sample().some((q,i)=>q.angleTo(standing[i])>.12),name+' changes an actual armor pose');
    for(const [i,p] of robot.plates.entries()){
      assert.equal(p.parent,joints[i]);
      assert.deepEqual([...p.position.toArray(),...p.quaternion.toArray()],local[i]);
      assert.ok(p.getWorldPosition(new T.Vector3()).toArray().every(Number.isFinite));
    }
  }
  robot.setVisible(false);
  assert.ok(robot.plates.every(m=>!m.visible),'mode switch can hide the whole cosmetic chassis');
});

test('Breakwater has one recessed ivory optic under its physical brow',()=>{
  const {body,actor}=restRig();
  const head=buildCyberRobot(body,actor).plates.find(m=>m.name.endsWith('Head'));
  const close=new T.Group();
  close.add(...head.children.map(m=>m.clone()));
  close.updateMatrixWorld();
  function ray(x,y){
    return new T.Raycaster(new T.Vector3(x,y,-1),new T.Vector3(0,0,1)).intersectObject(close,true)[0];
  }
  for(const x of [-.040,-.025,0,.025,.040]){
    const optic=ray(x,.092),brow=ray(x,.128);
    assert.equal(optic?.object.name,'Cyber Breakwater optic');
    assert.equal(brow?.object.name,'Cyber Breakwater shell');
    assert.ok(brow.point.z<optic.point.z-.002,'brow physically caps the optic');
  }
});

test('Breakwater rear ceramic curve remains above the chassis at diagonal perimeter samples',()=>{
  const {body,actor}=restRig();
  const chest=buildCyberRobot(body,actor).plates.find(m=>m.name.endsWith('Spine2'));
  const close=new T.Group();
  close.add(...chest.children.map(m=>m.clone()));
  close.updateMatrixWorld();
  for(const [x,y] of [[-.105,.065],[-.092,-.030],[-.055,-.041],[0,.07],[.080,.092],[.105,.028],[.077,-.016]]){
    const ray=new T.Raycaster(new T.Vector3(x,y,.68),new T.Vector3(0,0,-1));
    const hit=ray.intersectObject(close,true)[0];
    assert.ok(hit,'Rear panel exists at an authored edge sample.');
    const {a,b,c}=hit.face,paint=hit.object.geometry.attributes.color;
    assert.ok(Math.max(paint.getX(a),paint.getX(b),paint.getX(c))>.42,'Rear ceramic stays above shell: '+[x,y]);
  }
});

test('Breakwater keeps matte ceramic readable from either shoulder with an armed ready pose',()=>{
  const {body,actor}=restRig();
  const chest=buildCyberRobot(body,actor).plates.find(m=>m.name.endsWith('Spine2'));
  const close=new T.Group();
  close.add(...chest.children.map(m=>m.clone()));
  close.updateMatrixWorld();
  for(const side of [-1,1])for(const [z,y] of [[-.069,.055],[-.025,.056],[.019,.065],[.054,.078]]){
    const ray=new T.Raycaster(new T.Vector3(side,y,z),new T.Vector3(-side,0,0));
    const hit=ray.intersectObject(close,true)[0];
    assert.ok(hit?.object.material.isMeshStandardMaterial,'Side ceramic is lit, not an emissive overlay.');
    const {a,b,c}=hit.face,paint=hit.object.geometry.attributes.color;
    assert.ok(Math.min(paint.getX(a),paint.getX(b),paint.getX(c))>.50,'Broad ceramic faces the camera: '+[side,z,y]);
    assert.ok(hit.object.material.metalness<=.15,'Ceramic remains matte in world shadow.');
  }
});

test('graphics tiers use the same batched geometry and remove only fine index ranges in Performance',()=>{
  const {body,actor}=restRig(),robot=buildCyberRobot(body,actor),sleeve=buildCyberViewHand();
  const full=budget(robot.plates),view=budget([sleeve]);
  const meshes=robot.plates.flatMap(m=>m.children),references=meshes.map(m=>m.geometry);
  robot.setDetail(false);sleeve.setDetail(false);
  assert.equal(budget(robot.plates).calls,full.calls);
  const low=budget(robot.plates).triangles,lowerSleeve=budget([sleeve]).triangles;
  assert.ok(low<=8100&&low+200<=full.triangles,JSON.stringify({low,high:full.triangles}));
  assert.equal(lowerSleeve,view.triangles);
  assert.ok(lowerSleeve<=1240);
  robot.setDetail(true);sleeve.setDetail(true);
  assert.deepEqual(budget(robot.plates),full);
  assert.deepEqual(budget([sleeve]),view);
  assert.ok(meshes.every((m,i)=>m.geometry===references[i]),'no geometry rebuild or new batches on graphics change');
  const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  assert.match(source,/const suitDetail=graphics.level!==0;\s+steve.setCyberDetail\(suitDetail\);/);
});
