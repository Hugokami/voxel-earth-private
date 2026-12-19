import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {BR_WEAPONS,buildDetailedWeaponMesh,RARITIES} from './js/gunplay-models.js';
import {lootRenderer} from './js/loot-renderer.js';
import {makeBrPickupArt,pickupShape} from './js/br-pickup-art.js';

const items=[
  [{kind:'ammo',ammo:'556'},'ammo'],
  [{kind:'attachment',attId:'scope_2x'},'optic'],
  [{kind:'attachment',attId:'vert_grip'},'fitting'],
  [{kind:'armor',sub:'helmet',tier:2},'helmet'],
  [{kind:'armor',sub:'vest',tier:3},'plate'],
  [{kind:'armor',sub:'backpack',tier:2},'backpack'],
  [{kind:'med',medId:'first_aid'},'medical'],
  [{kind:'med',medId:'bandage'},'bandage'],
  [{kind:'med',medId:'energy_drink'},'drink'],
  [{kind:'throwable',throwId:'smoke'},'utility'],
  [{kind:'jetpack'},'jetpack'],
  [{isDeathbox:true},'deathbox'],
  [{kind:'weapon',isCrate:true,isSupply:true,weaponId:'awp'},'supply']
];
const meshes=g=>{const out=[];g.traverse(node=>{if(node.isMesh)out.push(node);});return out;};
const tris=o=>(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3;

test('every existing loot category has distinct grounded art with a compact opaque tier plaque',()=>{
  const art=makeBrPickupArt(),geometries=new Set();
  for(const [raw,kind] of items){
    const item=Object.freeze({...raw,y:20,id:7,qty:2});
    assert.equal(pickupShape(item),kind);
    const group=art.make(item,135,20,19),draws=meshes(group);
    const box=new T.Box3().setFromObject(group),size=box.getSize(new T.Vector3());
    assert.equal(group.userData.pickupShape,kind);
    assert.equal(group.position.x,135);assert.equal(group.position.z,19);
    assert.ok(box.min.y>=19.997&&box.min.y<=20.075,[kind,box.min.y]);
    assert.ok(size.y<=.90&&size.x<=1.54&&size.z<=1.54,[kind,size.toArray()]);
    const badge=group.getObjectByName('Compact loot rarity plaque');
    assert.ok(badge.geometry.boundingBox&&badge.geometry.boundingBox.getSize(new T.Vector3()).y<.020);
    assert.ok(draws.every(o=>!o.material.transparent&&!o.castShadow&&!o.receiveShadow));
    assert.ok(draws.reduce((n,m)=>n+tris(m),0)<560,kind);
    const body=group.getObjectByName(kind+' shell');
    assert.ok(body.geometry.getAttribute('color').count===body.geometry.getAttribute('position').count);
    geometries.add(body.geometry);
  }
  assert.equal(geometries.size,items.length);
  art.clear();
});

test('loose gun and master supply drop use the actual matching stock equipment shell, with shared geometry',()=>{
  const art=makeBrPickupArt();
  for(const weaponId of Object.keys(BR_WEAPONS)){
    const source=buildDetailedWeaponMesh(weaponId),g1=art.make({kind:'weapon',weaponId,rarity:'rare'},0,20,0);
    const model=g1.getObjectByName('Stock field pickup exterior');
    const g2=art.make({kind:'weapon',weaponId,rarity:'epic'},4,20,4);
    const a=meshes(source),b=meshes(model),c=meshes(g2.getObjectByName(model.name)),bounds=new T.Box3().setFromObject(g1);
    assert.equal(g1.userData.weaponId,weaponId);
    assert.equal(model.userData.visualWeaponId,weaponId);
    assert.equal(a.length,b.length);
    for(let i=0;i<a.length;i++){
      assert.equal(b[i].geometry,c[i].geometry,'rarity never allocates another gun model');
      assert.deepEqual(a[i].geometry.getAttribute('position').array,b[i].geometry.getAttribute('position').array);
      assert.deepEqual(a[i].geometry.index?.array,b[i].geometry.index?.array);
      a[i].geometry.dispose(); // Production GLTF/field materials are globally shared.
    }
    assert.ok(bounds.min.y>=19.997&&bounds.max.y<=20.49);
    assert.ok(meshes(g1).reduce((n,m)=>n+tris(m),0)<=360,weaponId);
    assert.equal(g1.getObjectByName('Compact loot rarity plaque').userData.pickupTint,RARITIES.rare.hex);
  }
  const supply=art.make({kind:'weapon',weaponId:'awp',isSupply:true,rarity:'mythic'},0,20,0);
  assert.equal(supply.userData.weaponId,'awp');
  assert.equal(supply.getObjectByName('Stock field pickup exterior').userData.visualWeaponId,'awp');
  assert.equal(supply.getObjectByName('Compact loot rarity plaque').material.color.getHex(),RARITIES.mythic.hex);
  art.clear();
});

test('mixed rarity plaques remain one instance batch; removing a pickup keeps remaining colors and releases owned resources',()=>{
  const scene=new T.Scene(),art=makeBrPickupArt(),renderer=lootRenderer(scene);
  const items=['common','rare','mythic'].map((rarity,i)=>({
    mesh:art.make({kind:'ammo',rarity},i+130,20,10)
  }));
  const itemIds=items.map(i=>i.mesh.uuid),resource=items[0].mesh.getObjectByName('ammo shell').geometry;
  let disposed=0;
  resource.addEventListener('dispose',()=>disposed++);
  for(const i of items){
    i.mesh.visible=false;
    renderer.register(i);renderer.show(i,true);
  }
  renderer.flush();
  assert.equal(scene.children.length,3,'shared body, caption backing and tinted caption');
  const badge=scene.children.find(m=>m.instanceColor),c=new T.Color();
  for(let i=0;i<items.length;i++){
    badge.getColorAt(i,c);
    assert.equal(c.getHex(),RARITIES[['common','rare','mythic'][i]].hex);
  }
  renderer.show(items[1],false);renderer.flush();
  assert.equal(badge.count,2);
  badge.getColorAt(1,c);assert.equal(c.getHex(),RARITIES.mythic.hex);
  const matrix=new T.Matrix4(),pos=new T.Vector3();badge.getMatrixAt(1,matrix);pos.setFromMatrixPosition(matrix);
  assert.ok(pos.x>131.7&&pos.x<132.4,'color stays with the copied remaining matrix');
  assert.deepEqual(items.map(i=>i.mesh.uuid),itemIds);
  renderer.clear();assert.equal(scene.children.length,0);
  art.clear();art.clear();assert.equal(disposed,1);
  const after=art.make({kind:'ammo'},135,20,10);
  assert.notEqual(after.getObjectByName('ammo shell').geometry,resource);
  art.clear();
});
