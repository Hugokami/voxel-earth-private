import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {buildCreativeViewGlove} from './js/creative-view-gloves.js';
import {buildCyberViewHand} from './js/cyber-robot.js';
import {BR_WEAPONS,buildDetailedWeaponMesh} from './js/gunplay-models.js';

test('two distinct fitted Creative gloves share one colored material and a small indexed budget',()=>{
  const right=buildCreativeViewGlove(),left=buildCreativeViewGlove(true);
  assert.equal(right.name,'Creative trigger glove');
  assert.equal(left.name,'Creative support glove');
  assert.equal(right.material,left.material);
  assert.equal(right.material.vertexColors,true);
  for(const m of [right,left]){
    assert.equal(m.isMesh,true);
    assert.equal(m.children.length,0);
    const g=m.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal'),c=g.getAttribute('color');
    assert.ok(g.index.count/3<=720&&g.index.count/3>450);
    assert.equal(g.groups.length,0);
    assert.equal(g.morphAttributes.position,undefined);
    assert.equal(p.count,n.count);
    assert.equal(p.count,c.count);
    assert.ok(new Set(Array.from({length:c.count},(_,i)=>[c.getX(i),c.getY(i),c.getZ(i)].join(','))).size>=10);
    const b=g.boundingBox;
    assert.ok(b.min.x>-.09&&b.max.x<.09);
    assert.ok(b.min.y>-.31&&b.max.y<.06);
    assert.ok(b.min.z>-.12&&b.max.z<.31);
    const a=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3();
    for(let i=0;i<g.index.count;i+=3){
      a.fromBufferAttribute(p,g.index.getX(i));
      ab.fromBufferAttribute(p,g.index.getX(i+1)).sub(a);
      ac.fromBufferAttribute(p,g.index.getX(i+2)).sub(a);
      assert.ok(ab.cross(ac).lengthSq()>1e-14,m.name+' degenerate triangle');
    }
  }
  assert.notDeepEqual(right.geometry.attributes.position.array,left.geometry.attributes.position.array);
});

function cameraPose(aspect,mode,buildGlove=buildCreativeViewGlove){
  const ads=mode==='ads',reach=mode==='gesture'?1:0,aiming=ads||mode==='steady';
  const sway=mode==='moving'?.035:0,recoil=mode==='moving'?.09:0;
  const c=new T.PerspectiveCamera(ads?46:aspect<1?76:68,aspect,.12,2600);
  const item=new T.Group(),right=buildGlove(),left=buildGlove(true);
  const offset=ads?.36:aiming?.11:0;
  item.position.set(.36-offset+sway*.5,-.28+(ads?.19:offset*.35)-sway*.36,-.64+recoil*.65);
  right.position.copy(item.position);
  right.position.y-=.08+reach*.13;right.position.z+=.09;
  left.position.copy(item.position);
  left.position.x-=.045+reach*.19;left.position.y-=.076+reach*.23;
  left.position.z-=.155-reach*.26;left.rotation.y=-.8;
  item.rotation.set(recoil*1.2,aiming?.06:0,-.65*reach);
  item.position.y-=reach*.16;item.position.x-=reach*.11;
  c.add(item,right,left);c.updateMatrixWorld(true);
  return {c,item,right,left};
}

test('new glove surfaces stay below the aiming ray and never cross the camera plane',()=>{
  const ray=new T.Raycaster(),cursor=new T.Vector2();
  for(const aspect of [1280/720,812/375,390/844])for(const mode of ['idle','steady','moving','ads','gesture']){
    const {c,right,left}=cameraPose(aspect,mode);
    for(const mesh of [right,left]){
      const view=new T.Box3().setFromObject(mesh);
      assert.ok(view.max.z<-c.near,mode+' glove crosses near plane');
      assert.ok(view.max.y<-.10,mode+' glove enters the upper half of view');
    }
    ray.setFromCamera(cursor,c);
    assert.deepEqual(ray.intersectObjects([right,left]),[],mode+' obstructs the center aiming ray');
  }
});

test('BR gloves stay matte and outside the aiming ray on both hands through actual sleeve poses',()=>{
  const right=buildCyberViewHand(),left=buildCyberViewHand(true);
  assert.equal(right.children.length,2);
  assert.equal(left.children.length,2);
  assert.equal(right.children[0].material,left.children[0].material);
  assert.ok(right.children[0].material.isMeshStandardMaterial);
  assert.notDeepEqual(right.children[0].geometry.attributes.position.array,left.children[0].geometry.attributes.position.array);
  const ray=new T.Raycaster(),cursor=new T.Vector2();
  for(const aspect of [1280/720,812/375,390/844])for(const mode of ['idle','steady','moving','ads','gesture']){
    const {c,right,left}=cameraPose(aspect,mode,buildCyberViewHand);
    for(const glove of [right,left]){
      const view=new T.Box3().setFromObject(glove);
      assert.ok(view.max.z<-c.near,mode+' BR glove crosses near plane');
    }
    ray.setFromCamera(cursor,c);
    assert.deepEqual(ray.intersectObjects([right,left],true),[],mode+' BR glove crosses center aim');
  }
});

test('the supported Creative preview set keeps its front profile free of new glove obstruction',()=>{
  const cameraRay=new T.Raycaster();
  const tip=new T.Vector3(),center=new T.Vector3();
  let cases=0;
  for(const spec of Object.values(BR_WEAPONS))for(const mode of ['idle','moving','ads','gesture']){
    const {c,item,right,left}=cameraPose(812/375,mode);
    const model=buildDetailedWeaponMesh(spec.id,{scope:'red_dot',grip:'vert_grip',mag:'ext_mag'});
    item.add(model);c.updateMatrixWorld(true);
    // Use the existing visual effect point, or the high tip of the fictional
    // blade art. The local attachment transform and model are not edited.
    tip.fromArray(model.userData.tip??[0,.82,-.027]);
    model.localToWorld(tip);
    const length=tip.length();
    cameraRay.set(center,tip.normalize());
    cameraRay.far=length-.005;
    assert.deepEqual(cameraRay.intersectObjects([right,left]),[],spec.id+' '+mode+' glove crosses visible effect point');
    cases++;
  }
  assert.ok(cases>=52);
});

test('runtime still mounts the glove and Cyber skin in the original separate cosmetic wrist slots',()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  assert.match(main,/buildCreativeViewGlove\(hand===supportHand\);[\s\S]{0,180}buildCyberViewHand\(hand===supportHand\);explorer.visible=false;[\s\S]{0,110}hand.add\(standard,explorer\)/);
  assert.match(main,/standard.visible=!on;explorer.visible=on/);
  assert.match(main,/sleeves.visible=Boolean\(activeCtrl&&handWeaponSlot.visible\)/);
  assert.match(main,/wrist.position.copy\(handWeaponSlot.position\)/);
  assert.match(main,/supportHand.position.copy\(handWeaponSlot.position\)/);
  assert.match(main,/creativeSandbox.scoped && document.body.classList.contains\('sniper-scoped'\)/);
  assert.match(main,/handGroup.visible = state.mode === 'foot' && state.camFirstPerson && !riding/);
  assert.match(main,/const model=\(state.camFirstPerson\?handWeaponSlot:steve.weaponSlot\).children\[0\]/);
});
