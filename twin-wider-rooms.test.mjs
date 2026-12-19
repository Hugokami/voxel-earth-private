import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {B} from './js/world.js';
import {furnish} from './js/room-details.js';
import {doorway} from './js/room-layout.js';
import {
  METROPOLIS_INTERIOR_SITES as sites,METROPOLIS_TWIN_LIFT,twinSpireClearBay,twinSpireOpenLanding,
  getMetropolisInteriorTerrain as terrain,getMetropolisInteriorBlock as voxel
} from './js/metropolis-building-interiors.js';

const twin=sites[0], radius=.28, height=1.72;
const nonSolid=new Set([B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES,B.TORCH,B.RAIL,B.BOOST_RAIL,B.BRAKE_RAIL]);
function reader(shaft=true){
  const cache=new Map();
  const info=(x,z)=>{
    const k=x+','+z;
    if(!cache.has(k))cache.set(k,terrain(x,z,shaft));
    return cache.get(k);
  };
  return (x,y,z)=>voxel(x,y,z,info(x,z),info);
}
function corners(x,z,check){
  for(let zz=Math.floor(z-radius);zz<=Math.floor(z+radius);zz++)
    for(let xx=Math.floor(x-radius);xx<=Math.floor(x+radius);xx++)
      if(check(xx,zz))return true;
  return false;
}
function fits(read,x,y,z){
  return !corners(x,z,(xx,zz)=>{
    for(let k=Math.floor(y+.05);k<=Math.floor(y+.05+height);k++)
      if(!nonSolid.has(read(xx,k,zz)))return true;
    return false;
  });
}
const grounded=(read,x,y,z)=>corners(x,z,(xx,zz)=>!nonSolid.has(read(xx,y-1,zz)));
function stand(read,x,y,z){return grounded(read,x,y,z)&&fits(read,x,y,z);}

// Sample movement with the production .28 half-width/1.72 height and .05
// clearance. Walk both up and down with off-center approaches, allowing the
// normal one-voxel step but rejecting stacked steps, overhead or unsupported exits.
function trip(read,x,y,z,targets){
  assert.ok(stand(read,x,y,z),[x,y,z].join(','));
  for(const [gx,gz] of targets){
    const x0=x,z0=z,count=Math.ceil(Math.hypot(gx-x,gz-z)/.09);
    for(let i=1;i<=count;i++){
      const u=x0+(gx-x0)*i/count,w=z0+(gz-z0)*i/count;
      if(!fits(read,u,y,w)){
        assert.ok(grounded(read,x,y,z)&&fits(read,u,y+1,w),['step sweep',x,y,z,'to',u,w].join(' '));
        y++;
      }else if(!grounded(read,u,y,w)){
        assert.ok(stand(read,u,y-1,w),['descent support',x,y,z,'to',u,w].join(' '));
        y--;
      }
      x=u;z=w;
    }
  }
  assert.ok(stand(read,x,y,z));
  return y;
}

test('wide South rooms and the two-lane Skybridge entrance fit a full standing player',()=>{
  const read=reader();
  // The new full-width room row at z27 retains both center and off-center stance.
  // West original shell and lift threshold at z29 are deliberately unchanged.
  for(const y of twin.feet)for(const row of [27,28]){
    for(const [x0,x1] of [[19,22],[29,32]])for(let x=x0;x<=x1;x++)
      for(const bias of [-.18,0,.18])
        assert.ok(stand(read,x+.5+bias,y,row+.5),['standing room',x,y,row,bias].join(' '));
  }
  for(const y of twin.feet)for(let x=29;x<=32;x++)for(let z=29;z<=30;z++)
    assert.ok(stand(read,x+.5,y,z+.5));
  for(const z of [26.5,27.5]){
    for(let x=21.5;x<=30.5;x+=.1)assert.ok(stand(read,x,109,z),['Skybridge',x,z].join(' '));
  }
});

test('both wings keep all 26 stair flights walkable in both directions, including offset turns',()=>{
  const read=reader();
  for(let i=0;i<twin.feet.length-1;i++){
    const base=twin.feet[i],top=twin.feet[i+1],rise=top-base,dir=i%2?-1:1;
    const z0=twin.z+(dir===1?4:9)+.5, z1=z0+dir*(rise-1);
    const lanes=dir===1?[[5,4],[12,13]]:[[2,3],[15,14]];
    for(const [lane,neighbor] of lanes)for(const bias of [-.17,.17]){
      const x0=twin.x+lane+.5+bias,x1=twin.x+neighbor+.5+bias;
      assert.equal(trip(read,x1,base,z0,[[x0,z0],[x0,z1],[x1,z1]]),top);
      assert.equal(trip(read,x1,top,z1,[[x0,z1],[x0,z0],[x1,z0]]),base);
    }
  }
});

test('actual Twin wall fitting keeps circulation clear while ordinary furnishing remains available',()=>{
  const read=reader();
  const make=(keepClear)=>{
    const scene=new T.Scene();
    const room=furnish(scene,read,()=>null,undefined,{reservesFurniture:keepClear});
    const focus={x:31,y:26,z:29.5};
    for(let i=0;i<10;i++)room.update(focus,null,true,.063);
    room.physics.tick(focus,true,.063);
    return room;
  };
  const normal=make(undefined), roomy=make(twinSpireClearBay);
  let defaultSamples=0,clearSamples=0;
  for(let n=293;n<=327;n++){
    const x=n/10;
    assert.ok(stand(read,x,26,29.5));
    defaultSamples+=!normal.physics.blocked(x,26.05,29.5,radius,height,radius)?1:0;
    clearSamples+=!roomy.physics.blocked(x,26.05,29.5,radius,height,radius)?1:0;
  }
  assert.equal(clearSamples,35);
  assert.ok(defaultSamples<=24,'live room furniture must intrude into the sample when the reserve is off');
  assert.equal(twinSpireClearBay({x:20,y:21,z:23}),true);
  assert.equal(twinSpireClearBay({x:20,y:21,z:45}),false,'Market House is unchanged');
  assert.equal(twinSpireClearBay({x:46,y:21,z:23}),false,'Workshop House is unchanged');
  assert.equal(twinSpireClearBay({x:18,y:21,z:23}),false,'no outer-wall decoration change');
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  assert.match(main,/cell=>creativeOpenTerrain&&twinSpireClearBay\(cell\)/);
  assert.deepEqual(METROPOLIS_TWIN_LIFT.shaft.exit,{x:21,z:28.5,yaw:0});
});

test('the east Skybridge common room stays open without deleting either original bridge door',()=>{
  const read=reader();
  const phantom=doorway(29,109,28,1,0,read);
  assert.equal(phantom.id,'29,109,28,1');
  assert.ok(twinSpireOpenLanding(phantom));
  assert.ok(!twinSpireOpenLanding({...phantom,width:2}));
  for(const xx of [23,28]){
    const actual=doorway(xx,109,24,0,1,read);
    assert.ok(actual&&!twinSpireOpenLanding(actual),'keep both actual bridge portals');
  }
  function make(leaveOpen){
    const room=furnish(new T.Scene(),read,()=>null,undefined,{reservesFurniture:twinSpireClearBay,leaveOpen});
    const focus={x:31,y:109,z:29.6};
    for(let i=0;i<10;i++)room.update(focus,null,true,.063);
    room.physics.tick(focus,true,.063);
    return room;
  }
  const inferred=make(undefined),real=make(twinSpireOpenLanding);
  assert.ok(inferred.physics.blocked(31,109.05,28.5,.28,1.72));
  for(let n=293;n<=327;n++){
    const x=n/10;
    assert.ok(stand(read,x,109,28.5));
    assert.ok(!real.physics.blocked(x,109.05,28.5,.28,1.72),x);
  }
});
