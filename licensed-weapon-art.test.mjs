import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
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
    for(const axis of ['x','y','z']){
      const tolerance=id==='m416'&&axis==='y'?.075:.037; // The rifle's upper plate is intentionally lower for ADS.
      assert.ok(Math.abs(size[axis]-old[axis])<tolerance,id+' silhouette extent '+axis);
    }
    const m=model.getObjectByName('VisualMuzzle');
    assert.ok(m&&m.position.z<b.min.z&&b.min.z-m.position.z<.005);
    assert.ok(m.position.y>b.min.y&&m.position.y<b.max.y&&m.position.x>=b.min.x&&m.position.x<=b.max.x);
    const vertices=geom.attributes.color.array,paints=new Set();
    for(let i=0;i<vertices.length;i+=3)paints.add(vertices.slice(i,i+3).join(','));
    const shown=id==='m416'?[0xc4d9de,0x172d37,0x577980,0x47e3d0]:[0xdcccb4,0x262634,0x716276,0xffa56f];
    const expected=new Set(shown.map(hex=>new THREE.Color(hex).toArray().map(v=>Math.round(v*255)).join(',')));
    assert.deepEqual(paints,expected,id+' four original material regions retain their distinct new colors');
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

test('the M416 actual triangles leave the 18 px ADS crosshair clear at the retained pose',()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  assert.match(main,/const adsPull = isScopedAds \? 0\.36/);
  assert.match(main,/handWeaponSlot\.position\.set\(0\.36 - adsPull[^;]+-0\.28 \+ \(isScopedAds \? 0\.19[^;]+-0\.64/);
  assert.match(main,/handWeaponSlot\.rotation\.x = state\.pitch \* 0\.16/);
  assert.match(html,/#crosshair::before[^}]+width: 18px/);
  const model=buildLicensedDisplayWeapon('m416'),slot=new THREE.Group();
  slot.add(model);
  slot.position.set(0,-.28+.19,-.64);
  slot.rotation.y=.06;
  for(const [width,height] of [[1280,720],[812,375],[390,844]]){
    const aspect=width/height,base=aspect<1?Math.min(76,56/Math.max(aspect,.70)):68;
    const camera=new THREE.PerspectiveCamera(base-22,aspect,.12,2600);
    camera.add(slot);
    const cast=new THREE.Raycaster();
    for(const pitch of [-.35,0,.25]){
      slot.rotation.x=pitch*.16;
      camera.updateMatrixWorld(true);
      for(const x of [-9,-6,-3,0,3,6,9])for(const y of [-9,-6,-3,0,3,6,9]){
        cast.setFromCamera(new THREE.Vector2(2*x/width,2*y/height),camera);
        assert.equal(cast.intersectObject(model,true).length,0,width+'x'+height+' ADS corner '+[x,y,pitch]);
      }
      cast.setFromCamera(new THREE.Vector2(0,-200/height),camera);
      assert.ok(cast.intersectObject(model,true).length>0,'rifle stays visible under the reticle');
    }
  }
});

test('adjusting the M416 crown retains the complete lower grip geometry and does not refit Vector',()=>{
  for(const [id,want,count] of [
    ['m416','db8e1ab5a5979a181b3bb2b9ea2da88b455ade5112b75ce16a6a1f0bb2ac59de',1606],
    ['vector','411319a0ea372fb41e76990a8178eb5d3a5dec26fedef33dec3b90e7ad638a86',2809]
  ]){
    const model=buildLicensedDisplayWeapon(id),pos=model.children[0].geometry.attributes.position;
    const retained=[];
    for(let i=0;i<pos.count;i++)
      if(id==='vector'||pos.getY(i)<=.02)retained.push(pos.getX(i),pos.getY(i),pos.getZ(i));
    assert.equal(retained.length,count*3);
    const bytes=Buffer.alloc(retained.length*4);
    retained.forEach((n,i)=>bytes.writeFloatLE(n,4*i));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),want);
  }
});
