import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildDetailedWeaponMesh} from './js/gunplay-models.js';
import {placeMuzzleTracer,renderedMuzzle,visualLaunchOffset,updateLaunchVisual} from './js/rendered-muzzle.js';

const almost=(p,q)=>assert.ok(p.distanceTo(q)<1e-6,[p.toArray(),q.toArray()].join(' vs '));
test('actual Creative M416 uses the rendered tip under steep aim, ADS/recoil motion and posed hierarchy',()=>{
  for(const suppressor of [false,true]){
    const camera=new T.PerspectiveCamera(68,1.5,.12,2600);
    camera.position.set(31,21.8,-24);camera.rotation.set(-1.12,1.7,0,'YXZ');
    const slot=new T.Group();slot.position.set(.25,-.24,-.65);slot.rotation.set(.16,.07,-.12);
    camera.add(slot);
    const weapon=buildDetailedWeaponMesh('m416',suppressor?{muzzle:'suppressor'}:{});
    slot.add(weapon);
    const tip=renderedMuzzle(weapon,new T.Vector3(),'m416');
    assert.ok(tip);
    const y=slot.position.y;
    const muzzleLocal=weapon.worldToLocal(tip.clone());
    almost(muzzleLocal,new T.Vector3(...weapon.userData.visualMuzzle));
    const bounds=new T.Box3().setFromObject(weapon);
    assert.ok(bounds.clone().expandByScalar(.02).containsPoint(tip));
    const dir=camera.getWorldDirection(new T.Vector3());
    const asphalt=camera.position.clone().addScaledVector(dir,(20-camera.position.y)/dir.y);
    const tracer=new T.Mesh(new T.BoxGeometry(1,1,1));
    assert.ok(placeMuzzleTracer(tracer,tip,asphalt,dir));
    tracer.updateMatrixWorld(true);
    almost(tracer.localToWorld(new T.Vector3(0,0,-.5)),tip);
    almost(tracer.localToWorld(new T.Vector3(0,0,.5)),asphalt);
    slot.position.y=y+.25;slot.rotation.x+=.19;camera.position.z+=1;
    assert.ok(renderedMuzzle(weapon,new T.Vector3(),'m416').distanceTo(tip)>.25);
    almost(tracer.localToWorld(new T.Vector3(0,0,-.5)),tip);
    almost(tracer.localToWorld(new T.Vector3(0,0,.5)),asphalt);
    assert.equal(placeMuzzleTracer(tracer,tip,tip.clone().addScaledVector(dir,-.17),dir),false);
  }
});
test('a posed named muzzle overrides a nominal tip, while stale and hidden weapon mounts produce no streak',()=>{
  const model=new T.Group();model.userData={visualWeaponId:'m416',tip:[0,0,-1]};
  const mount=new T.Group();mount.rotation.y=.4;model.add(mount);
  const mark=new T.Object3D();mark.name='VisualMuzzle';mark.position.z=-.9;mount.add(mark);
  almost(renderedMuzzle(model,new T.Vector3(),'m416'),mark.getWorldPosition(new T.Vector3()));
  assert.equal(renderedMuzzle(model,new T.Vector3(),'vector'),null);
  const parent=new T.Group();parent.visible=false;parent.add(model);
  assert.equal(renderedMuzzle(model,new T.Vector3(),'m416'),null);
});
test('a fictional launcher starts artwork at the muzzle independent of the unchanged collision path',()=>{
  const simulation=new T.Vector3(1,3,2),muzzle=new T.Vector3(2,3.2,1),render=new T.Vector3();
  const original=simulation.clone(),offset=visualLaunchOffset(simulation,muzzle);
  almost(updateLaunchVisual(render,simulation,offset,0),muzzle);
  simulation.z-=2;
  assert.ok(updateLaunchVisual(render,simulation,offset,.032).distanceTo(simulation)>.3);
  almost(updateLaunchVisual(render,simulation,offset,.04),simulation);
  almost(simulation,original.add(new T.Vector3(0,0,-2)));
});
