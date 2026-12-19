import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {BR_WEAPONS,buildDetailedWeaponMesh} from './js/gunplay-models.js';
import {LONG_FIELD_ART,sculptLongFieldShell} from './js/long-field-art.js';

const full={scope:'scope_8x',muzzle:'suppressor',mag:'ext_mag',grip:'vert_grip'};
// Project-local match to b5ac802. These are renderer budget and envelope
// snapshots, not functional part dimensions.
const stock={
  m416:[254,348,-.04835,.04835,-.201572,.083,.35252],
  akm:[270,364,-.04895,.04895,-.201572,.083,.35252],
  scar_l:[258,352,-.04986,.04986,-.201572,.083,.35252],
  awp:[320,388,-.0485,.0485,-.201572,.13962,.35252],
  kar98:[304,372,-.04025,.04025,-.201572,.13644,.35252],
  mini14:[278,372,-.04025,.04025,-.201572,.083,.35252],
  m870:[286,380,-.05536,.05536,-.201572,.08302,.35252],
  s12k:[290,384,-.05845,.05845,-.201572,.08404,.35252],
  m249:[256,348,-.062055,.06466,-.189493,.083,.35252]
};
const close=(observed,expected,what)=>assert.ok(Math.abs(observed-expected)<.00002,what+' '+observed+' expected '+expected);

test('nine curved long field shells keep exact existing field/Armory pose, extents and triangle budgets',()=>{
  assert.deepEqual(Object.keys(LONG_FIELD_ART),Object.keys(stock));
  for(const [id,values] of Object.entries(stock))for(const [i,options] of [[0,{}],[1,full]]){
    const [bare,total,left,right,bottom,top,back]=values;
    const model=buildDetailedWeaponMesh(id,options);
    assert.equal(model.children.length,2);
    assert.equal(model.children.reduce((n,m)=>n+m.geometry.index.count/3,0),i?total:bare,id);
    const b=new Box3().setFromObject(model,true);
    const slender=['sniper','dmr'].includes(BR_WEAPONS[id].cat);
    const front=-.06-(slender?.44:.36)*.5-(slender?.56:.38)*.92;
    assert.deepEqual(model.userData.visualMuzzle,[0,.032,front-(i?.2185:.023)],id);
    for(const [a,v,label] of [[b.min.x,left,'left'],[b.max.x,right,'right'],
      [b.max.z,back,'back'],[b.min.z,front-(i?.214:.02),'front'],
      [b.min.y,bottom-(i?.05:0),'base'],[b.max.y,i?.13962:top,'top']])close(a,v,id+' '+label);
  }
});

test('the fictional shells and face plates have real chamfered volume with outward faces, not just paint',()=>{
  const signatures=new Set();
  const base=new Vector3(),a=new Vector3(),b=new Vector3(),edgeA=new Vector3(),edgeB=new Vector3(),normal=new Vector3();
  function check(g){
    assert.equal(g.index.count/3,32);
    assert.equal(g.attributes.position.count,g.attributes.color.count);
    const p=g.attributes.position,q=g.index;
    for(let i=0;i<q.count;i+=3){
      base.fromBufferAttribute(p,q.getX(i));
      a.fromBufferAttribute(p,q.getX(i+1));b.fromBufferAttribute(p,q.getX(i+2));
      edgeA.subVectors(a,base);edgeB.subVectors(b,base);normal.crossVectors(edgeA,edgeB).normalize();
      const side=Math.abs(normal.z)<.995;
      if(side){
        const mid=base.clone().add(a).add(b).multiplyScalar(1/3);
        assert.ok(normal.x*mid.x+normal.y*mid.y>.10,'outward side/chamfer');
      }else assert.ok(normal.z*base.z>0,'outward capped ends');
    }
    const colors=g.attributes.color.array;
    assert.ok(colors.every(c=>c>=0&&c<=1));
    assert.ok(new Set([...colors].map(c=>Math.round(c*100))).size>12,'layered, baked appearance');
    signatures.add([...p.array].map(x=>Math.round(x*1e4)).join());
    g.dispose();
  }
  for(const design of Object.values(LONG_FIELD_ART)){
    check(sculptLongFieldShell(design));
    check(sculptLongFieldShell(design,true));
  }
  assert.equal(signatures.size,18,'each main and swept shell stands on its own geometry');
});

test('the visible side contour stays joined across the old decorative casing gap',()=>{
  const toward=new Vector3(-1,0,0);
  for(const id of Object.keys(LONG_FIELD_ART)){
    const model=buildDetailedWeaponMesh(id),shell=model.children[0];
    const core=['sniper','dmr'].includes(BR_WEAPONS[id].cat)?.44:.36;
    const seam=-.06-core*.5;
    model.updateMatrixWorld(true);
    for(let z=seam-.043;z<seam+.02;z+=.004){
      const eye=new Vector3(.20,.03,z);
      assert.ok(new Raycaster(eye,toward).intersectObject(shell).length,id+' '+z);
    }
  }
});

test('standard and extended field props keep the lower ornament visibly joined on both sides',()=>{
  // This grid sampled the alpha gap visible in the stock Armory AWP shot.
  for(const id of Object.keys(LONG_FIELD_ART))for(const options of [{},full]){
    const model=buildDetailedWeaponMesh(id,options),shell=model.children[0];
    model.updateMatrixWorld(true);
    for(const side of [-1,1]){
      const toward=new Vector3(-side,0,0);
      for(const z of [-.099,-.094,-.089,-.084,-.079])
        for(let y=-.064;y<-.028;y+=.004){
          const eye=new Vector3(side*.20,y,z);
          assert.ok(new Raycaster(eye,toward).intersectObject(shell).length,[id,side,y,z].join());
        }
    }
  }
});
