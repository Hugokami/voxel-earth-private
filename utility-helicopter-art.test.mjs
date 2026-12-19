import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as T from 'three';
import {createUtilityHelicopterArt} from './js/utility-helicopter-art.js';

test('Rotor H6 is eight compact meshes and remains within the original utility-heli envelope',()=>{
  const {body}=createUtilityHelicopterArt(),meshes=[];
  body.traverse(node=>{
    assert.ok(!node.isLight);
    if(node.isMesh)meshes.push(node);
  });
  const triangles=meshes.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);
  const bytes=meshes.reduce((n,m)=>n+Object.values(m.geometry.attributes).reduce((sum,a)=>sum+a.array.byteLength,
    m.geometry.index?.array.byteLength??0),0);
  assert.equal(meshes.length,8);
  assert.equal(meshes.filter(m=>m.castShadow).length,3);
  assert.ok(triangles<=4400&&bytes<=278224);
  const bounds=new T.Box3().setFromObject(body,true);
  assert.ok(bounds.min.y>=.04&&bounds.min.y<=.08&&bounds.max.y<=3.07);
  assert.ok(bounds.min.x>=-4.71&&bounds.max.x<=4.71);
  assert.ok(bounds.min.z>=-4.76&&bounds.max.z<=6.45&&bounds.max.z>=6);
  const gear=body.getObjectByName('Rotor H6 skids and metal');
  for(const x of [-1.1,1.1]){
    const probe=new T.Raycaster(new T.Vector3(x,-.15,-1.5),new T.Vector3(0,1,0));
    const runner=probe.intersectObject(gear)[0];
    assert.ok(runner&&runner.point.y>.045&&runner.point.y<.11,'each curved skid meets the existing ground height');
  }
});

test('visible panes face forward and to both sides with actual openings instead of overlays buried behind solid paint',()=>{
  const {body}=createUtilityHelicopterArt();
  body.updateMatrixWorld(true);
  const glass=body.getObjectByName('Rotor H6 glazing'),shell=body.getObjectByName('Rotor H6 painted shell');
  assert.equal(glass.material.transparent,true);
  assert.equal(glass.material.depthWrite,false);
  for(const [origin,dir] of [
    [[.30,1.73,-3.6],[0,0,1]],[[-.30,1.73,-3.6],[0,0,1]],[[3,1.60,.29],[-1,0,0]],[[-3,1.60,.29],[1,0,0]]
  ]){
    const ray=new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...dir));
    const hit=ray.intersectObject(glass)[0],paint=ray.intersectObject(shell)[0];
    assert.ok(hit&&(!paint||hit.distance<paint.distance),'opening visible from '+origin.join(','));
  }
  const paintColors=new Set();
  const color=shell.geometry.attributes.color;
  for(let i=0;i<color.count;i++)paintColors.add([color.getX(i),color.getY(i),color.getZ(i)].join('/'));
  assert.ok(paintColors.size>=4,'red finish, side stripe, shaded cut lines and dark belly are all in one draw');
});

test('native constructor retains model and independent rotor handles, location, yaw and flight ownership',()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const from=main.indexOf('function createHeli()'),to=main.indexOf('// --- 7D.',from);
  assert.ok(from>=0&&to>from);
  const scene=new T.Scene();
  const h=runInNewContext(main.slice(from,to)+'\ncreateHeli()',{THREE:T,scene,createUtilityHelicopterArt});
  assert.equal(h.type,'heli');
  assert.equal(h.mesh.parent,scene);
  assert.equal(h.body.parent,h.mesh);
  assert.equal(h.pos,h.mesh.position);
  assert.deepEqual(h.pos.toArray(),[-15,21.02,0]);
  assert.deepEqual(h.spawn.toArray(),[-15,21.02,0]);
  assert.equal(h.yaw,-Math.PI*.5);
  assert.equal(h.spawnYaw,h.yaw);
  assert.equal(h.rotorRpm,.55);
  assert.deepEqual(h.mainRotor.position.toArray(),[0,2.72,-.05]);
  assert.deepEqual(h.tailRotor.position.toArray(),[.24,2.18,5.72]);
  const sweep=h.body.getObjectByName('Rotor H6 rotor sweep');
  assert.equal(sweep.parent,h.mainRotor);
  assert.equal(h.body.getObjectByName('Rotor H6 tail blades').parent,h.tailRotor);
  assert.equal(h.blurDiscMat,sweep.material);
  assert.equal(sweep.material.forceSinglePass,true);
  assert.equal(sweep.material.depthWrite,false);
  assert.equal(sweep.material.map.image.width,96);
  assert.equal(sweep.material.map.image.height,96);
  assert.equal(sweep.material.map.image.data[3],0,'cleared corners prevent a square blur silhouette');
  const update=main.slice(main.indexOf('function updateHeli('),main.indexOf('function updateBoat('));
  assert.match(update,/h\.mainRotor\.rotation\.y\s*\+=/);
  assert.match(update,/h\.tailRotor\.rotation\.x\s*\+=/);
  assert.match(update,/h\.blurDiscMat\.opacity\s*=/);
});
