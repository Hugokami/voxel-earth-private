import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MOUNTAIN_TRACKS} from './js/custom-maps.js';
import {MARKET_TRACK} from './js/market-racing.js';
import {makeRaceCourseFx,raceCourseFxProfile,RACE_COURSE_FX_CAPACITY} from './js/race-course-fx.js';

const ids=[...MOUNTAIN_TRACKS.slice(0,6).map(course=>course.id),MARKET_TRACK.id];
const car={position:new T.Vector3(384,20,480),yaw:0,speed:37,drift:true,dt:1/60};
function run(fx,overrides={},frames=100) {
  for(let i=0;i<frames;i++) fx.update({...car,...overrides});
}

test('each live course has an original immutable palette and silhouette',()=>{
  assert.equal(ids.length,7);
  const specs=ids.map(id=>raceCourseFxProfile(id));
  assert.ok(specs.every(Boolean));
  assert.equal(new Set(specs.map(spec=>JSON.stringify(spec.colors))).size,7);
  assert.equal(new Set(specs.map(spec=>JSON.stringify(spec.size))).size,7);
  for(const spec of specs) {
    assert.ok(Object.isFrozen(spec)&&Object.isFrozen(spec.colors)&&Object.isFrozen(spec.size));
    assert.ok(spec.life<.75&&spec.drift<=15&&spec.colors.length===3);
  }
  const scene=new T.Scene();
  const old=makeRaceCourseFx({scene,courseId:'constructor'});
  run(old);
  old.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(raceCourseFxProfile('not-a-course'),null);
});

test('the layer uses one unlit instanced draw with bounded world-space trail and no rays',()=>{
  const scene=new T.Scene();
  const fx=makeRaceCourseFx({scene,courseId:'harbor_drift'});
  run(fx,{speed:5});
  run(fx,{drift:false});
  assert.equal(scene.children.length,0,'quarry does not spray on straight or low-speed driving');
  run(fx,{braking:true},1000);
  assert.equal(scene.children.length,1);
  const mesh=scene.children[0];
  assert.ok(mesh.isInstancedMesh&&mesh.visible);
  assert.ok(mesh.count>0&&mesh.count<=RACE_COURSE_FX_CAPACITY);
  assert.equal(mesh.instanceMatrix.count,RACE_COURSE_FX_CAPACITY);
  assert.equal(mesh.instanceMatrix.usage,T.DynamicDrawUsage);
  assert.equal(mesh.frustumCulled,false);
  assert.equal(mesh.material.depthWrite,false);
  assert.equal(mesh.material.blending,T.NormalBlending);
  assert.equal(mesh.castShadow,false);
  assert.equal(new T.Raycaster().intersectObject(mesh).length,0);
  const matrix=new T.Matrix4(),point=new T.Vector3();
  mesh.getMatrixAt(0,matrix);
  point.setFromMatrixPosition(matrix);
  assert.ok(point.distanceTo(car.position)<5&&point.z>car.position.z&&point.y>car.position.y);
  assert.deepEqual(car.position.toArray(),[384,20,480]);
  fx.dispose();
});

test('dynamic low graphics, reduced motion, Shift and readability suppress without recreating GPU resources',()=>{
  let low=true,reduce=false;
  const scene=new T.Scene();
  const fx=makeRaceCourseFx({scene,courseId:'lantern_market',lowGraphics:()=>low,reducedMotion:()=>reduce});
  run(fx);
  assert.equal(scene.children.length,0);
  low=false;
  run(fx);
  const mesh=scene.children[0];
  assert.ok(mesh.visible);
  for(const overrides of [{shift:true},{braking:true,drift:false},{readabilityZone:true}]) {
    run(fx,overrides,1);
    assert.equal(mesh.count,0);
    assert.equal(mesh.visible,false);
    run(fx);
    assert.ok(mesh.visible);
    assert.equal(scene.children[0],mesh);
  }
  reduce=true;
  run(fx);
  assert.equal(mesh.count,0);
  assert.equal(scene.children[0],mesh);
  reduce=false;
  run(fx);
  assert.ok(mesh.visible);
  low=true;
  run(fx);
  assert.equal(mesh.count,0);
  fx.dispose();
});

test('teleport and invalid poses clear stale motes; owned resources dispose exactly once',()=>{
  const scene=new T.Scene();
  const fx=makeRaceCourseFx({scene,courseId:'apex_gp'});
  run(fx);
  const mesh=scene.children[0];
  assert.ok(mesh.visible);
  run(fx,{position:new T.Vector3(380,25,600)},1);
  assert.equal(mesh.count,0);
  run(fx);
  assert.ok(mesh.visible);
  run(fx,{yaw:NaN},1);
  assert.equal(mesh.count,0);
  run(fx,{dt:2},1);
  assert.ok(mesh.count<=1);
  const events=[0,0,0];
  [mesh,mesh.geometry,mesh.material].forEach((resource,index)=>resource.addEventListener('dispose',()=>events[index]++));
  fx.dispose();
  fx.dispose();
  run(fx);
  assert.equal(scene.children.length,0);
  assert.deepEqual(events,[1,1,1]);
});
