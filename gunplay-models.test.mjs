import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,PerspectiveCamera,Raycaster,Sphere,Vector3} from 'three';
import {armoryOrbitDistance} from './js/garage-showroom.js';
import {BR_WEAPONS,buildDetailedWeaponMesh} from './js/gunplay-models.js';

const previewSlots={scope:'scope_8x',muzzle:'suppressor',mag:'ext_mag',grip:'vert_grip'};
function bounds(model){
  return new Box3().setFromObject(model,true);
}

test('all field gear fits the two-draw, sub-400-triangle visual budget',()=>{
  for(const [id,weapon] of Object.entries(BR_WEAPONS)){
    for(const slots of [{},previewSlots]){
      const model=buildDetailedWeaponMesh(id,slots);
      assert.equal(model.children.length,2,id);
      const size=bounds(model).getSize(new Vector3());
      assert.ok(size.toArray().every(x=>x>0&&x<1.55),id);
      const [shell,signal]=model.children;
      assert.equal(shell.castShadow,true,id);
      assert.equal(signal.castShadow,false,id);
      assert.ok(model.children.reduce((n,m)=>n+m.geometry.index.count/3,0)<400,id);
      for(const {geometry,material} of model.children){
        assert.equal(geometry.attributes.position.count,geometry.attributes.color.count,id);
        assert.ok(geometry.attributes.color.array.every(n=>Number.isFinite(n)&&n>=0&&n<=1),id);
        assert.equal(geometry.groups.length,0,id);
        assert.equal(material.vertexColors,true,id);
      }
      if(weapon.cat!=='melee'){
        const [x,y,z]=model.userData.tip;
        assert.equal(x,0,id);
        assert.ok(y>0&&z<0,id);
        assert.ok(Math.abs(bounds(model).min.z-z)<.045,id);
      }
    }
  }
});

test('contrasting silhouettes and slot-shaped previews are actual geometry changes',()=>{
  const compact=bounds(buildDetailedWeaponMesh('mp5')).getSize(new Vector3());
  const narrow=bounds(buildDetailedWeaponMesh('kar98')).getSize(new Vector3());
  const heavy=bounds(buildDetailedWeaponMesh('m249')).getSize(new Vector3());
  assert.ok(narrow.z>compact.z*1.4);
  assert.ok(heavy.x>narrow.x*1.2);
  const plain=buildDetailedWeaponMesh('m416');
  const withSlots=buildDetailedWeaponMesh('m416',previewSlots);
  assert.ok(bounds(withSlots).min.z<bounds(plain).min.z-.15);
  assert.ok(bounds(withSlots).min.y<bounds(plain).min.y-.03);
  assert.ok(bounds(withSlots).max.y>bounds(plain).max.y+.04);
  assert.ok(withSlots.children[0].geometry.index.count>plain.children[0].geometry.index.count);
});

test('the Armory camera frames all preview geometry throughout desktop and narrow orbits',()=>{
  for(const id of Object.keys(BR_WEAPONS)){
    for(const slots of [{},previewSlots]){
      const model=buildDetailedWeaponMesh(id,slots);
      model.scale.setScalar(4.4);
      model.position.y=1.15;
      const box=bounds(model);
      const {center,radius}=box.getBoundingSphere(new Sphere());
      const corners=[box.min.x,box.max.x].flatMap(x=>[box.min.y,box.max.y]
        .flatMap(y=>[box.min.z,box.max.z].map(z=>new Vector3(x,y,z))));
      for(const aspect of [.55,1.05,1.8]){
        const camera=new PerspectiveCamera(42,aspect,.1,100);
        const distance=armoryOrbitDistance(radius,camera.fov,aspect);
        for(const pitch of [.06,.24,.85])for(let n=0;n<8;n++){
          const yaw=n*Math.PI/4;
          camera.position.copy(center).add(new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance));
          camera.lookAt(center);
          camera.updateMatrixWorld();
          for(const corner of corners){
            const {x,y,z}=corner.clone().project(camera);
            assert.ok(Math.abs(x)<.92&&Math.abs(y)<.92&&Math.abs(z)<1,id+' aspect '+aspect);
          }
        }
      }
    }
  }
});

test('each authored skin has distinct geometry and a visible faceted shell, even with color ignored',()=>{
  const fingerprints=new Set();
  for(const id of Object.keys(BR_WEAPONS)){
    const model=buildDetailedWeaponMesh(id),shell=model.children[0].geometry;
    const {position,normal}=shell.attributes;
    const shape=Array.from(position.array,v=>Math.round(v*10000)).join(',');
    assert.ok(!fingerprints.has(shape),id+' reuses an identical shell');
    fingerprints.add(shape);
    let angled=0;
    for(let i=0;i<normal.count;i++){
      if([normal.getX(i),normal.getY(i),normal.getZ(i)].filter(v=>Math.abs(v)>.14).length>=2)angled++;
    }
    assert.ok(angled>=30,id+' needs real bevel vertices, not only paint');
    assert.deepEqual(model.children.map(piece=>piece.name),['Ceramic shell','Signal panels']);
  }
});

test('fictional visual roots and existing sprite anchors stay at their pre-art poses',()=>{
  for(const [id,spec] of Object.entries(BR_WEAPONS)){
    for(const [slotStyle,preview] of [[{},false],[previewSlots,true]]){
      const model=buildDetailedWeaponMesh(id,slotStyle);
      assert.deepEqual(model.position.toArray(),[0,0,0],id);
      assert.deepEqual(model.scale.toArray(),[1,1,1],id);
      if(spec.cat==='melee'){
        assert.equal(model.userData.tip,undefined,id);
        assert.deepEqual(model.rotation.toArray().slice(0,3),[.18,0,0],id);
        continue;
      }
      assert.deepEqual(model.rotation.toArray().slice(0,3),[0,0,0],id);
      const tag=spec.cat, compact=tag==='smg', slender=tag==='sniper'||tag==='dmr';
      const core=compact?.28:slender?.44:.36,nose=compact?.22:slender?.56:.38;
      const expected=id==='rpg'?[0,.02,-.85]:tag==='pistol'?[0,.032,preview?-.43:-.28]:[0,.032,-.06-core*.5-nose*.92-(preview?.215:.025)];
      assert.deepEqual(model.userData.tip,expected,id);
    }
  }
});

test('rear relief remains open between both authored layers on representative field shells',()=>{
  for(const id of ['m416','akm','scar_l']){
    const model=buildDetailedWeaponMesh(id),shell=model.children[0];
    model.updateMatrixWorld(true);
    const ink=y=>new Raycaster(new Vector3(.20,y,.233),new Vector3(-1,0,0)).intersectObject(shell).length;
    assert.ok(ink(.04)>0&&ink(-.04)>0,id+' has both modeled decorative layers');
    assert.equal(ink(-.003),0,id+' retains visible negative space between layers');
  }
});
