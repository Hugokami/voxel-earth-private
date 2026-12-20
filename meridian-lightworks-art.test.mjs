import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {createMeridianLightworksArt} from './js/meridian-lightworks-art.js';
import {LIGHTWORKS_SITE,lightworksBlock,lightworksColumn} from './js/metropolis-lightworks.js';
import {B} from './js/world.js';

test('Lightworks has one animated rotor and three bounded draw batches, no additional lamps or shadow work',()=>{
  const a=createMeridianLightworksArt(LIGHTWORKS_SITE),mesh=[];
  a.group.traverse(node=>{
    assert.ok(!node.isLight&&!node.isCamera);
    if(node.isMesh){
      assert.equal(node.castShadow,false);
      assert.equal(node.receiveShadow,false);
      assert.ok(node.geometry.boundingSphere?.radius>0);
      assert.ok(node.geometry.attributes.position.array.every(Number.isFinite));
      mesh.push(node);
    }
  });
  assert.equal(mesh.length,3);
  const triangles=mesh.reduce((sum,n)=>sum+n.geometry.index.count/3,0);
  assert.ok(triangles<=3000,triangles+' authored triangles');
  const rotor=a.group.getObjectByName('Lightworks turbine rotor');
  assert.ok(rotor);
  assert.ok(rotor.geometry.attributes.position.count<800);
  assert.equal(a.group.getObjectByName('Lightworks amber lamps').material.isMeshBasicMaterial,true);
  a.dispose();
});

test('the actual public entry sees an unobstructed centerpiece and leaves its walking lane empty',()=>{
  const a=createMeridianLightworksArt(LIGHTWORKS_SITE),view=new T.Vector3(110.5,19.62,29.1);
  a.group.updateWorldMatrix(true,true);
  const rotor=a.group.getObjectByName('Lightworks turbine rotor');
  const center=rotor.getWorldPosition(new T.Vector3());
  assert.deepEqual(center.toArray(),[116.5,19.98,41.42]);
  const dir=center.clone().sub(view),range=dir.length();dir.normalize();
  const voxel=new T.Vector3();
  for(let t=0;t<range-.3;t+=.06){
    voxel.copy(dir).multiplyScalar(t).add(view).floor();
    const {x,y,z}=voxel;
    const raw=lightworksBlock(x,y,z,lightworksColumn(x,z,false));
    assert.ok(raw===B.AIR||raw===null,[x,y,z,raw].join()+' transverse entry sightline');
  }
  const sight=new T.Raycaster(view,dir,.01,range+1).intersectObject(a.group,true);
  assert.equal(sight[0]?.object,rotor,'visible rotor lies in front of the recessed drum');
  const floorwalk=new T.Raycaster(new T.Vector3(110.5,18.9,28.8),new T.Vector3(0,0,1),.01,5);
  assert.deepEqual(floorwalk.intersectObject(a.group,true),[],'no decorative geometry blocks the public walking lane');
  const box=new T.Box3().setFromObject(rotor,true);
  assert.ok(box.min.x>=112&&box.max.x<=118.8&&box.min.z>=38&&box.max.z<=46);
  assert.ok(box.min.y>=18&&box.max.y<=27);
  a.dispose();
});

test('switch power and near/far transitions are reversible; disposal releases owned meshes exactly once',()=>{
  const a=createMeridianLightworksArt(LIGHTWORKS_SITE),state=a.group.getObjectByName('Lightworks turbine rotor');
  const near={x:110,z:31},middle={x:70,z:7},far={x:-200,z:-160};
  const scene=new T.Scene();scene.add(a.group);
  const amber=a.group.getObjectByName('Lightworks amber lamps').material;
  const color=amber.color.getHex();
  assert.equal(a.update(.016,false,near),true);
  const idle=state.material.emissiveIntensity,z=state.rotation.z;
  assert.equal(a.update(.016,true,near),true);
  assert.notEqual(state.rotation.z,z);
  assert.ok(state.material.emissiveIntensity>idle);
  const moving=state.rotation.z;
  assert.equal(a.update(.016,true,middle),true);
  assert.equal(state.rotation.z,moving,'far enough to skip rotor motion');
  assert.equal(a.update(.016,true,far),false);
  assert.equal(a.group.visible,false);
  assert.equal(state.rotation.z,moving);
  assert.equal(a.update(.016,false,near),true);
  assert.equal(a.group.visible,true);
  assert.equal(state.rotation.z,moving,'switch off stops the decorative rotor, no reset jump');
  assert.equal(state.material.emissiveIntensity,idle);
  assert.equal(amber.color.getHex(),color,'entry markers stay legible with the switch off');
  let done=0;
  a.group.traverse(n=>{
    if(n.isMesh){
      n.geometry.addEventListener('dispose',()=>done++);
      n.material.addEventListener('dispose',()=>done++);
    }
  });
  a.dispose();a.dispose();
  assert.equal(done,6);
  assert.equal(scene.children.length,0);
  assert.equal(a.update(.016,true,near),false);
});

test('the real switch position has a visible console and only its 24 lens vertices change color',()=>{
  const a=createMeridianLightworksArt(LIGHTWORKS_SITE),{x,y,z}=LIGHTWORKS_SITE.switch;
  a.group.updateWorldMatrix(true,true);
  const lamp=a.group.getObjectByName('Lightworks amber lamps'),colors=lamp.geometry.attributes.color;
  const visible=new T.Raycaster(new T.Vector3(x,y+.05,z-1.6),new T.Vector3(0,0,1),.01,2).intersectObject(a.group,true);
  assert.equal(visible[0]?.object,lamp,'status lens is exposed from the nearby real approach');
  assert.ok(lightworksBlock(Math.floor(x),17,Math.floor(z),lightworksColumn(Math.floor(x),Math.floor(z)))!==B.AIR);
  const copy=()=>colors.array.slice();
  a.update(.016,false,{x,z});const idle=copy();
  a.update(.016,true,{x,z});const changed=copy();
  let different=0;
  const points=lamp.geometry.attributes.position;
  for(let i=0;i<colors.count;i++){
    const p=i*3;
    if(idle[p]===changed[p]&&idle[p+1]===changed[p+1]&&idle[p+2]===changed[p+2])continue;
    different++;
    assert.ok(Math.abs(points.getX(i)-x)<.18&&Math.abs(points.getY(i)-y)<.10&&Math.abs(points.getZ(i)-z)<.27);
  }
  assert.equal(different,24);
  a.update(.016,false,{x,z});assert.deepEqual(copy(),idle);
  a.dispose();
});
