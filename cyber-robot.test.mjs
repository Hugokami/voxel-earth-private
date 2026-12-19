import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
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
    calls++;triangles+=m.geometry.index.count/3;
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
  assert.ok(stats.calls<=64&&stats.triangles<=12500,JSON.stringify(stats));
  assert.equal(stats.materials,6);
  const bounds=new T.Box3().makeEmpty();
  robot.setVisible(true);
  for(const p of parts)bounds.union(new T.Box3().setFromObject(p));
  const size=bounds.getSize(new T.Vector3());
  assert.ok(size.y>=1.55&&size.y<2.05,JSON.stringify(size));
  assert.ok(size.x<1.2&&size.z<.9,JSON.stringify(size));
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
  assert.ok(stats.calls<=6&&stats.triangles<=1200,JSON.stringify(stats));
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
