import test from 'node:test';
import assert from 'node:assert/strict';
import {B} from './js/world.js';
import {LIGHTWORKS_SITE as site,lightworksColumn,lightworksBlock,
  lightworksClearBay,lightworksOpenPortal} from './js/metropolis-lightworks.js';

const get=(x,y,z,freight=false)=>lightworksBlock(x,y,z,lightworksColumn(x,z,freight))??B.AIR;
const at=(x,z)=>[x+.5,z+.5];
function bodyClear(x,y,z,offX=0,offZ=0){
  for(const dx of [-.28,.28])for(const dz of [-.28,.28])for(const h of [.05,1.71])
    if(get(Math.floor(x+offX+dx),Math.floor(y+h),Math.floor(z+offZ+dz))!==B.AIR)return false;
  return true;
}
function stands(x,y,z){
  return get(Math.floor(x),y-1,Math.floor(z))!==B.AIR&&bodyClear(x,y,z);
}
function walk(){
  const queue=[[97,18,19]],seen=new Set(['97,18,19']);
  for(let i=0;i<queue.length;i++){
    const [x,y,z]=queue[i];
    for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]])for(const ny of [y,y+1,y-1]){
      const a=x+dx,b=z+dz,k=[a,ny,b].join();
      if(seen.has(k)||!stands(...[a+.5,ny,b+.5]))continue;
      const clear=[.25,.5,.75].every(t=>bodyClear(x+.5,Math.max(y,ny),z+.5,t*dx,t*dz));
      if(clear){seen.add(k);queue.push([a,ny,b]);}
    }
  }
  return seen;
}

test('a .56m wide standing body can enter from the boardwalk and walk to every stop with the freight sealed',()=>{
  const seen=walk();
  for(const pose of [[100,18,19],[100,18,27],[110,18,28],[110,18,31],[114,18,34],
    [104,21,36],[104,25,40],[125,25,42],[120,28,49],[120,33,44],[125,33,42],[110,33,38]]){
    assert.ok(seen.has(pose.join()),'reached '+pose);
  }
  for(const [x,y,z] of [[125,25,44],[125,33,44],[131,33,38]])assert.equal(seen.has([x,y,z].join()),false);
  for(const [x,y,z] of [[105,20,35],[120,29,48]])assert.ok(stands(...[x+.5,y,z+.5]));
});

test('guarded shaft opens only at the three designated headings and preserves outside solids',()=>{
  const door=site.freight.thresholdZ;
  for(const y0 of site.floors){
    assert.ok(stands(...[site.freight.access.x,y0,site.freight.access.z]));
    for(let y=y0;y<y0+3;y++){
      for(const x of [124,125,126]){
        assert.equal(get(x,y,door),B.STEEL);
        assert.equal(get(x,y,door,true),B.AIR);
      }
      assert.equal(get(123,y,door,true),B.STEEL);
      assert.equal(get(127,y,45,true),B.STEEL);
      assert.equal(get(125,y,47,true),B.STEEL);
    }
  }
  assert.equal(get(125,24,45),B.STEEL);
  assert.equal(get(125,24,45,true),B.AIR);
  assert.equal(get(125,32,45),B.STEEL);
  assert.equal(get(125,32,45,true),B.AIR);
  assert.equal(lightworksOpenPortal({x:110.5,y:18,z:30.5,ax:1,width:5}),true);
  assert.equal(lightworksOpenPortal({x:125.5,y:18,z:43.5,ax:1,width:3}),false);
});

test('glass remains sparse and actual, all shipping overlays fit only the planned waterfront footprint',()=>{
  let pane=0,lamp=0;
  for(let z=14;z<=80;z++)for(let x=70;x<=139;x++){
    const tag=lightworksColumn(x,z);
    if(!tag)continue;
    assert.ok(x>=97&&x<=130&&z>=18&&z<=55||x>=87&&x<=88&&z>=19&&z<=20);
    for(let y=0;y<=68;y++){
      const b=lightworksBlock(x,y,z,tag);
      if(b===B.GLOWSTONE)lamp++;
      if(b===B.GLASS){
        pane++;
        const xSide=x===102||x===130;
        assert.ok(xSide||z===30||z===55);
        const n=xSide?(x===102?-1:1):(z===30?-1:1);
        assert.equal(get(x+xSide*n,y,z+(!xSide)*n),B.AIR);
      }
      if(y>=40)assert.equal(b,null);
    }
  }
  assert.ok(pane>=60&&pane<=125,pane+' glass voxels');
  assert.ok(lamp>=10&&lamp<=17,lamp+' warm lamps');
  assert.ok(lightworksClearBay({x:109,y:25,z:39}));
  assert.ok(!lightworksClearBay({x:25,y:26,z:28}),'the existing city room is not touched');
});
