import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createCreativeBlastFx} from './js/creative-blast-fx.js';

test('Creative blasts use one visual batch, replace excess bursts and expire',()=>{
  const scene=new THREE.Scene(),fx=createCreativeBlastFx(scene);
  const batch=scene.children[0];
  assert.equal(batch.visible,false);
  for(let i=0;i<42;i++)fx.show(i,20,11,5.2);
  fx.tick(.20);
  fx.tick(.19);
  assert.ok(batch.count>=150&&batch.count<=4*48);
  assert.equal(scene.children.length,1);
  const a=new THREE.Matrix4(),p=new THREE.Vector3();
  for(let i=0;i<batch.count;i++){
    batch.getMatrixAt(i,a);p.setFromMatrixPosition(a);
    assert.ok(p.x>31 && p.x<48);
  }
  fx.tick(2);fx.tick(0);
  assert.equal(batch.count,0);
  assert.equal(batch.visible,false);
});

test('Performance mode lowers work and reduced motion uses a fixed outline',()=>{
  const scene=new THREE.Scene(),fx=createCreativeBlastFx(scene),batch=scene.children[0];
  const a=new THREE.Matrix4(),b=new THREE.Matrix4();
  fx.show(2,4,6,3.2,{low:true});
  fx.tick(.2);fx.tick(0);
  assert.ok(batch.count<=25);
  fx.reset();fx.show(2,4,6,3.2,{reduced:true});
  fx.tick(.2);batch.getMatrixAt(0,a);
  fx.tick(.15);batch.getMatrixAt(0,b);
  assert.equal(batch.count,12);
  assert.deepEqual(a.elements,b.elements);
});
