import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createWearableJetpack,createJetpackPickupGeometry} from './js/jetpack-art.js';
import {makeBrPickupArt} from './js/br-pickup-art.js';

const tris=geometry=>geometry.index.count/3;
const close=(got,want,tolerance=.005)=>assert.ok(Math.abs(got-want)<tolerance,[got,want]);
const colorCount=geometry=>{
  const seen=new Set(),c=geometry.getAttribute('color');
  for(let n=0;n<c.count;n++)seen.add([c.getX(n),c.getY(n),c.getZ(n)].join(','));
  return seen.size;
};
test('wearable original mount and both independently toggleable flame pivots are exactly preserved',()=>{
  const {jetpack,jetFlames}=createWearableJetpack();
  assert.deepEqual(jetpack.position.toArray(),[0,.24,.085]);
  assert.equal(jetpack.visible,false);
  assert.equal(jetFlames.length,2);
  const torso=new T.Group();torso.add(jetpack);
  for(const [i,flame] of jetFlames.entries()){
    assert.equal(flame.parent,jetpack);assert.equal(flame.visible,false);
    assert.deepEqual(flame.position.toArray(),[(i?1:-1)*.13,-.36,.20]);
    assert.equal(flame.rotation.x,Math.PI);
  }
  jetFlames[0].visible=true;
  assert.equal(jetFlames[1].visible,false);
  assert.deepEqual(jetpack.children.map(n=>n.type),['Mesh','Mesh','Mesh','Mesh']);
});
test('rounded twin packs and inset color project on the visible back without lights or extra casing draws',()=>{
  const {jetpack}=createWearableJetpack();
  const [body,signal]=jetpack.children;
  assert.ok(tris(body.geometry)<970&&tris(signal.geometry)<=60);
  assert.ok(colorCount(body.geometry)===7&&colorCount(signal.geometry)===2);
  assert.equal(body.material.transparent,false);assert.equal(signal.material.transparent,false);
  const bounds=body.geometry.boundingBox.getSize(new T.Vector3());
  assert.ok(bounds.x>.43&&bounds.x<.52&&bounds.y<.5&&bounds.z<.28,bounds.toArray());
  const look=(x,y)=>new T.Raycaster(new T.Vector3(x,y,1),new T.Vector3(0,0,-1));
  // At the upper silhouette, a real gap separates two curved pod shoulders.
  assert.ok(look(-.13,.235).intersectObject(body).length);
  assert.ok(look(.13,.235).intersectObject(body).length);
  assert.equal(look(0,.235).intersectObject(body).length,0);
  // Both cool inlays extend visibly beyond their opaque sockets.
  for(const x of [-.13,.13]){
    const ray=look(x,.118),mark=ray.intersectObject(signal)[0],item=ray.intersectObject(body)[0];
    assert.ok(mark&&item&&mark.distance<item.distance,[x,mark?.distance,item?.distance]);
  }
});
test('ground kit keeps the same split silhouette, one cached body draw and existing rarity plaque',()=>{
  const art=makeBrPickupArt(),item=Object.freeze({kind:'jetpack',rarity:'mythic',qty:1});
  const a=art.make(item,3,20,8),b=art.make(item,5,20,8);
  const body=a.getObjectByName('jetpack shell');
  assert.equal(body.geometry,b.getObjectByName('jetpack shell').geometry);
  assert.equal(body.material.vertexColors,true);assert.equal(body.castShadow,false);
  assert.ok(a.getObjectByName('Compact loot rarity plaque'));
  assert.equal(a.children.length,3);
  assert.ok(tris(body.geometry)<500&&colorCount(body.geometry)>=5);
  close(body.geometry.boundingBox.min.y,.025);
  const look=(x,y)=>new T.Raycaster(new T.Vector3(x,y,1),new T.Vector3(0,0,-1));
  const detached=new T.Mesh(createJetpackPickupGeometry(),new T.MeshBasicMaterial());
  for(const x of [-.14,.14])assert.ok(look(x,.46).intersectObject(detached).length);
  assert.equal(look(0,.46).intersectObject(detached).length,0);
  detached.geometry.dispose();detached.material.dispose();
  let disposal=0;body.geometry.addEventListener('dispose',()=>disposal++);
  art.clear();art.clear();assert.equal(disposal,1);
});
