import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fireShift,SHIFT_SECONDS,SHIFT_TOP_SPEED,SHIFT_KICK_SPEED} from './js/track-rewards.js';
import {paceKey,ghostRecordKey,careerRaceDiscipline} from './js/race-pace.js';
import {pixelDashFlash} from './js/race-art.js';

test('Pixel Dash kicks velocity immediately and never changes position, facing, steering or checkpoint',()=>{
  const shift={charge:2,time:0,uses:0}, car={speed:27,yaw:.7,steer:.34,cp:2,pos:{x:2,y:9,z:3},spec:{topSpeed:53}};
  assert.equal(fireShift(shift,car),true);
  assert.equal(car.speed,27+SHIFT_KICK_SPEED);
  assert.deepEqual([car.pos,car.yaw,car.steer,car.cp],[{x:2,y:9,z:3},.7,.34,2]);
  assert.deepEqual(shift,{charge:0,time:SHIFT_SECONDS,uses:1});
  assert.equal(fireShift(shift,car),false);
});

test('Pixel Dash honors top speed, does not slow an already faster car, and respects blocking',()=>{
  for(const [start,expected] of [[51,50*SHIFT_TOP_SPEED],[78,78]]){
    const shift={charge:2,time:0,uses:0},car={speed:start,topSpeed:50};
    assert.equal(fireShift(shift,car,true),false);
    assert.equal(car.speed,start);
    assert.equal(fireShift(shift,car),true);
    assert.equal(car.speed,expected);
  }
  for(const car of [{speed:34,braking:true},{speed:34,airVy:.5},{speed:11},{speed:Infinity}]){
    assert.equal(fireShift({charge:2,time:0,uses:0},car),false);
  }
});

test('Dash lap references, ghosts and career times do not replace older Classic or Signature keys',()=>{
  for(const key of [rule=>paceKey('Cinder','kart','Time Attack',0,rule),rule=>ghostRecordKey('Cinder','kart',rule),rule=>careerRaceDiscipline('Time Attack',rule)]){
    const keys=['classic','signature','dash'].map(key);
    assert.ok(keys.every(Boolean));
    assert.equal(new Set(keys).size,3);
  }
});

test('Dash art is two prebatched, low, open-center bands that hide when energy is disabled',()=>{
  const parent=new T.Group(),draw=pixelDashFlash(parent),car={pos:{x:12,y:5,z:-3},yaw:.65,speed:33};
  const [rails,halo]=parent.children;
  assert.deepEqual(parent.children.map(m=>[m.name,m.isInstancedMesh,m.count,m.visible]),[
    ['Pixel Dash launch pixels',true,18,false],['Pixel Dash ground halo',true,20,false]
  ]);
  assert.equal(rails.geometry,halo.geometry);
  assert.equal((rails.count+halo.count)*rails.geometry.index.count/3,456);
  const matrix=new T.Matrix4(),color=new T.Color();
  for(const batch of parent.children){
    const colors=new Set();
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);
      batch.getColorAt(i,color);
      colors.add(color.getHex());
      const e=matrix.elements;
      assert.ok(e.every(Number.isFinite));
      const halfWidth=(Math.abs(e[0])+Math.abs(e[8]))*.5;
      assert.ok(Math.abs(e[12])-halfWidth>=1.30,'no band covers the forward sightline');
      assert.ok(e[13]-Math.abs(e[5])*.5>.12);
      assert.ok(e[13]+Math.abs(e[5])*.5<(batch===halo?.28:.85));
    }
    assert.ok(colors.size>=3);
    assert.equal(batch.material.depthWrite,false);
    assert.equal(batch.material.toneMapped,false);
  }
  const versions=parent.children.map(m=>[m.instanceMatrix.version,m.instanceColor.version]);
  draw(car,1);
  for(const batch of parent.children){
    assert.equal(batch.visible,true);
    assert.equal(batch.rotation.y,car.yaw);
    assert.deepEqual(batch.position.toArray(),[12,5,-3]);
    assert.ok(batch.material.opacity>.8);
  }
  const firstSize=halo.scale.x,firstOpacity=halo.material.opacity;
  draw(car,.47);
  assert.ok(halo.scale.x>firstSize&&halo.material.opacity<firstOpacity);
  assert.equal(car.speed,33);
  assert.deepEqual(car.pos,{x:12,y:5,z:-3});
  assert.deepEqual(parent.children.map(m=>[m.instanceMatrix.version,m.instanceColor.version]),versions);
  for(const energy of [0,-1,NaN,Infinity]){
    draw(car,energy);
    assert.ok(parent.children.every(m=>!m.visible));
  }
});
