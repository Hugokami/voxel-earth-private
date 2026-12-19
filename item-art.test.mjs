import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Color} from 'three';
import {buildWeaponMesh} from './js/item-art.js';
import {buildWeaponMesh as inventoryWeaponMesh} from './js/weapons.js';

const forms={
  sword_short:{pose:[-.55,-.36,.28],length:[.66,.69],axis:'y',accent:0xd9f0e8,budget:2700},
  sword_wood:{pose:[-.55,-.36,.28],length:[.66,.69],axis:'y',accent:0xf2bd77,budget:2700},
  sword_diamond:{pose:[-.48,-.43,.17],length:[.90,.94],axis:'y',accent:0x94fff0,budget:3250},
  bow_minecraft:{pose:[-.45,-.34,.18],length:[.83,.87],axis:'y',accent:0xffcf7e,budget:4100},
  rifle_m4:{pose:[.075,.29,-.085],length:[.94,1.0],axis:'z',accent:0x30edda,budget:2600},
  sniper_awp:{pose:[.075,.29,-.085],length:[1.24,1.30],axis:'z',accent:0xb68cff,budget:2600},
  shotgun_tac:{pose:[.075,.29,-.085],length:[.86,.91],axis:'z',accent:0xffa44c,budget:2600},
  rpg_launcher:{pose:[.075,.29,-.085],length:[1.00,1.05],axis:'z',accent:0xd1f379,budget:2650}
};
const hashGeometry=g=>{
  const sha=createHash('sha256');
  for(const key of ['position','color','normal'])sha.update(new Uint8Array(g.getAttribute(key).array.buffer));
  return sha.digest('hex');
};

test('inventory and Train use one cached, differently colored stylized surface per item',()=>{
  assert.equal(inventoryWeaponMesh,buildWeaponMesh);
  const fingerprints=new Set();
  for(const [id,{pose,length:[lo,hi],axis,accent,budget}] of Object.entries(forms)){
    const a=buildWeaponMesh(id),b=buildWeaponMesh(id);
    assert.notEqual(a,b);
    assert.equal(a.name,id);
    assert.equal(a.isMesh,true);
    assert.equal(a.children.length,0);
    assert.equal(a.geometry,b.geometry);
    assert.equal(a.material,b.material);
    assert.equal(a.material.vertexColors,true);
    assert.deepEqual(a.position.toArray(),[0,0,0]);
    assert.ok(a.rotation.toArray().slice(0,3).every((angle,i)=>Math.abs(angle-pose[i])<1e-12),id+' hand pose');
    assert.deepEqual(a.scale.toArray(),[1,1,1]);
    const g=a.geometry;
    assert.equal(g.index,null);
    const p=g.getAttribute('position'),normal=g.getAttribute('normal'),tint=g.getAttribute('color');
    assert.equal(p.count,normal.count);
    assert.equal(p.count,tint.count);
    assert.equal(p.count%3,0);
    assert.ok(p.count<=budget,id+' triangle budget');
    assert.ok(p.array.every(Number.isFinite));
    const palette=new Set();
    for(let i=0;i<p.count;i++){
      assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<.0001,id+' degenerate normal');
      palette.add([tint.getX(i),tint.getY(i),tint.getZ(i)].map(v=>v.toFixed(4)).join(','));
    }
    assert.ok(palette.size>=5,id+' palette');
    assert.ok(palette.has(new Color(accent).toArray().map(v=>v.toFixed(4)).join(',')),id+' accent');
    g.computeBoundingBox();
    const span=g.boundingBox.max[axis]-g.boundingBox.min[axis];
    assert.ok(span>=lo&&span<=hi,id+' original handheld envelope');
    fingerprints.add(hashGeometry(g));
    a.scale.setScalar(.68);
    assert.deepEqual(b.scale.toArray(),[1,1,1]);
  }
  assert.equal(fingerprints.size,Object.keys(forms).length);
});

test('the four legacy sci-fi casings are distinct silhouettes with fewer summed vertices',()=>{
  const ids=['rifle_m4','sniper_awp','shotgun_tac','rpg_launcher'];
  const geometries=ids.map(id=>buildWeaponMesh(id).geometry);
  for(const g of geometries)g.computeBoundingBox();
  const widths=geometries.map(g=>g.boundingBox.max.x-g.boundingBox.min.x);
  const lengths=geometries.map(g=>g.boundingBox.max.z-g.boundingBox.min.z);
  assert.ok(widths[0]<widths[2]&&widths[2]<widths[3]);
  assert.ok(lengths[1]>lengths[3]&&lengths[0]>lengths[2]);
  assert.ok(geometries.reduce((sum,g)=>sum+g.getAttribute('position').count,0)<12000);
});

test('legacy tools and consumables preserve their existing complete surface buffers',()=>{
  const before={
    pickaxe_stone:'43545f8230bfd3456a3ecb9ab5187d712a22623f3e4ab89d6aed0801491377ba',
    pickaxe_diamond:'77b789f05e15104aac1019a2b6ffb98e403f4c24ff20507efbad156b29bcfecd',
    redstone_wrench:'b727033134f633eac0cfd853bdc05cffeff09760eb358fe43cc5a858d1c29bf3',
    golden_apple:'3480ab1115038ef4b4184d7c4d1d9755ed6c27fed37fad5e89be59716148522e',
    ender_pearl:'db558645cad6de2e588461581082240fbd005aa048050bfd5ed4d9d3357de327'
  };
  for(const [id,expected] of Object.entries(before))assert.equal(hashGeometry(buildWeaponMesh(id).geometry),expected,id);
});
