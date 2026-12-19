import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Raycaster,Vector3} from 'three';
import {buildDetailedWeaponMesh} from './js/gunplay-models.js';

const ids=['glock18','mp5','vector','rpg'];
const variants=[{}, {muzzle:'suppressor',mag:'ext_mag',grip:'vert_grip',scope:'scope_8x'}];
function surface(model){
  model.updateMatrixWorld(true);
  return model.getObjectByName('Ceramic shell');
}
function profile(mesh){
  const pass=new Raycaster(new Vector3(),new Vector3(-1,0,0),0,.7);
  const covered=[];
  for(let y=-.20;y<=.14;y+=.009)for(let z=-.45;z<=.31;z+=.009){
    pass.ray.origin.set(.27,y,z);
    covered.push(pass.intersectObject(mesh).length!==0);
  }
  return covered;
}

test('all four refreshed fantasy props have angled molded surfaces and retain the field batching budget',()=>{
  for(const id of ids)for(const options of variants){
    const model=buildDetailedWeaponMesh(id,options);
    const shell=surface(model),signal=model.getObjectByName('Signal panels');
    assert.equal(model.children.length,2);
    assert.ok(shell.castShadow&&!signal.castShadow);
    const mix= shell.geometry.attributes.normal;
    let bevels=0;
    for(let i=0;i<mix.count;i++){
      if([mix.getX(i),mix.getY(i),mix.getZ(i)].filter(n=>Math.abs(n)>.14).length>1)bevels++;
    }
    assert.ok(bevels>=42,id+' continuous angled lofts and not just flat decals');
    const triangleCount=model.children.reduce((n,o)=>n+o.geometry.index.count/3,0);
    assert.ok(triangleCount<400,id+' contains '+triangleCount+' triangles');
    const box=new Box3().setFromObject(model,true);
    assert.ok(Math.abs(box.min.z-model.userData.visualMuzzle[2])<.015,id+' original ornamental effect anchor still fits the shell');
    assert.equal(model.userData.visualWeaponId,id);
  }
});

test('the two compact exteriors are distinguishable as pure silhouettes without paint or lighting',()=>{
  const a=profile(surface(buildDetailedWeaponMesh('mp5')));
  const b=profile(surface(buildDetailedWeaponMesh('vector')));
  const common=a.filter((covered,i)=>covered&&b[i]).length,union=a.filter((covered,i)=>covered||b[i]).length;
  assert.ok(common>0&&common/union<.89,'same-scale outlines differ by at least 11% of covered view, not just colors');
});
