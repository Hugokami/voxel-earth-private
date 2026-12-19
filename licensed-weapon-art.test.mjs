import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLicensedDisplayWeapon} from './js/licensed-weapon-art.js';
import {buildDetailedWeaponMesh} from './js/gunplay-models.js';
import {renderedMuzzle} from './js/rendered-muzzle.js';

const pilot='Quaternius display exterior';
const classes=[['m416',3004],['vector',2816]];
test('both licensed exteriors keep stock-scale visible bodies and an authored face-local marker',()=>{
  for(const [id,triangles] of classes){
    const stock=buildDetailedWeaponMesh(id),model=buildLicensedDisplayWeapon(id);
    assert.equal(model.name,pilot);
    assert.equal(model.userData.visualWeaponId,id);
    assert.deepEqual(model.userData.tip,stock.userData.tip);
    const rendered=model.children.filter(x=>x.isMesh);
    assert.equal(rendered.length,1);
    const geom=rendered[0].geometry;
    assert.equal(geom.index.count/3,triangles);
    assert.equal(rendered[0].material.map,null);
    assert.ok(rendered[0].material.vertexColors);
    assert.ok(geom.attributes.normal.normalized&&geom.attributes.color.normalized);
    assert.ok(geom.attributes.normal.count===geom.attributes.position.count);
    const b=geom.boundingBox,size=b.getSize(new THREE.Vector3());
    const old=new THREE.Box3().setFromObject(stock,true).getSize(new THREE.Vector3());
    for(const axis of ['x','y','z'])assert.ok(Math.abs(size[axis]-old[axis])<.037,id+' silhouette extent '+axis);
    const m=model.getObjectByName('VisualMuzzle');
    assert.ok(m&&m.position.z<b.min.z&&b.min.z-m.position.z<.005);
    assert.ok(m.position.y>b.min.y&&m.position.y<b.max.y&&m.position.x>=b.min.x&&m.position.x<=b.max.x);
    assert.ok(geom.attributes.color.array.some((v,i)=>i%3===1&&v>geom.attributes.color.array[i-1]));
  }
});

test('the two player poses share render data but have independent transforms and visual sockets',()=>{
  for(const [id] of classes){
    const a=buildLicensedDisplayWeapon(id),b=buildLicensedDisplayWeapon(id,{scope:'red_dot',grip:'vert_grip'});
    assert.notEqual(a,b);
    assert.equal(a.children[0].geometry,b.children[0].geometry);
    const frame=new THREE.Group();
    frame.position.set(4,6,-12);
    frame.rotation.set(.1,1,.2);
    frame.scale.setScalar(.95);
    frame.add(b);
    assert.deepEqual(a.position.toArray(),[0,0,0]);
    assert.notEqual(a.getObjectByName('VisualMuzzle'),b.getObjectByName('VisualMuzzle'));
    assert.ok(renderedMuzzle(b,new THREE.Vector3(),id).distanceTo(b.localToWorld(new THREE.Vector3(...b.userData.visualMuzzle)))<1e-8);
    assert.equal(renderedMuzzle(b,new THREE.Vector3(),'m249'),null);
    frame.visible=false;
    assert.equal(renderedMuzzle(b,new THREE.Vector3(),id),null);
  }
});

test('non-pilot and explicitly customized models preserve the established exterior and attachments',()=>{
  for(const [id,attachments] of [
    ['akm',{}],['katana',{}],['rpg',{}],['m416',{scope:'scope_4x'}],
    ['m416',{muzzle:'suppressor'}],['vector',{mag:'ext_mag'}],['vector',{grip:'vert_grip'}],
    ['m416',{scope:'red_dot',grip:'vert_grip',muzzle:'suppressor'}]
  ]){
    const want=buildDetailedWeaponMesh(id,attachments),actual=buildLicensedDisplayWeapon(id,attachments);
    assert.notEqual(actual.name,pilot);
    assert.deepEqual(actual.userData,want.userData);
    assert.deepEqual(actual.children.map(o=>[o.name,o.geometry.attributes.position.count]),
      want.children.map(o=>[o.name,o.geometry.attributes.position.count]));
  }
});

test('only Creative held art and Armory opt in, with bounded data and source provenance',()=>{
  const source=file=>readFileSync(new URL(file,import.meta.url),'utf8');
  assert.match(source('./js/creative-sandbox.js'),/return buildLicensedDisplayWeapon\(weaponId, kits\[weaponId\]\?\?defaultAtts\)/);
  assert.match(source('./js/garage-showroom.js'),/const wMesh = buildLicensedDisplayWeapon\(wid, weaponPreviewAttachments\)/);
  for(const unaffected of ['main.js','br-match.js','br-bots.js','item-art.js','car-arena-mode.js'])
    assert.doesNotMatch(source('./js/'+unaffected),/\blicensed-weapon-art\.js\b/);
  const bytes=gzipSync(source('./js/licensed-weapon-visual-data.js')).length;
  assert.ok(bytes<64*1024,'compressed initial static art: '+bytes+' bytes');
  const credit=source('./assets/models/weapon-art-provenance.md');
  assert.match(credit,/Quaternius/);
  assert.match(credit,/creativecommons\.org\/publicdomain\/zero\/1\.0/);
  assert.match(credit,/poly\.pizza\/m\/jEw0ArUz9R/);
  assert.match(credit,/poly\.pizza\/m\/NHYaHnTNIM/);
});
