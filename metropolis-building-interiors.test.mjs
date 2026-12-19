import assert from 'node:assert/strict';
import test from 'node:test';
import {B,CITY_HEIGHT,getTerrainInfo,computeBlockWithInfo} from './js/world.js';
import {
  METROPOLIS_INTERIOR_SITES as sites,METROPOLIS_TWIN_LIFT,
  getMetropolisInteriorTerrain as terrain,getMetropolisInteriorBlock as block
} from './js/metropolis-building-interiors.js';

const salt=new Set([B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES,B.TORCH,B.RAIL,B.BOOST_RAIL,B.BRAKE_RAIL]);
const walkAir=id=>salt.has(id)&&id!==B.WATER;
const adjacent=[[1,0],[-1,0],[0,1],[0,-1]];
const twin=sites[0];
function reader(shaft=false){
  const found=new Map();
  function info(x,z){
    const key=x+','+z;
    if(!found.has(key))found.set(key,terrain(x,z,shaft));
    return found.get(key);
  }
  return (x,y,z)=>block(x,y,z,info(x,z),info);
}
function findReachable(s,entrance,world){
  const walkable=(x,y,z)=>!salt.has(world(x,y-1,z))&&walkAir(world(x,y,z))&&walkAir(world(x,y+1,z));
  assert.ok(walkable(...entrance),s.name+' has a real street approach');
  const reached=new Set([entrance.join(',')]),q=[entrance];
  for(let i=0;i<q.length;i++){
    const [x,y,z]=q[i];
    for(const [dx,dz] of adjacent)for(const dy of [0,-1,1]){
      const nx=x+dx,ny=y+dy,nz=z+dz;
      if(nx<s.x-1||nx>s.x+18||nz<s.z-1||nz>s.z+18||ny<21||ny>s.roof+1)continue;
      if(dy===1&&!walkAir(world(x,y+2,z))||dy===-1&&!walkAir(world(nx,ny+2,nz)))continue;
      const key=[nx,ny,nz].join(',');
      if(!reached.has(key)&&walkable(nx,ny,nz)){reached.add(key);q.push([nx,ny,nz]);}
    }
  }
  return reached;
}

test('real street doors, walkable stairs and authentic skybridge reach every Twin Spires floor',()=>{
  const world=reader();
  const west=findReachable(twin,[16,21,25],world);
  for(const y of twin.feet){
    assert.ok(west.has([21,y,28].join(',')),'west elevator landing near reachable staircase on '+y);
    assert.ok(west.has([30,y,28].join(',')),'east staircase reached through the building on '+y);
  }
  for(let lx=6;lx<=11;lx++){
    assert.ok(west.has([17+lx,109,25].join(',')),'continuous authentic skybridge');
    assert.equal(world(17+lx,108,25),computeBlockWithInfo(17+lx,108,25,getTerrainInfo(17+lx,25)));
  }
  const east=findReachable(twin,[35,21,25],world);
  assert.ok(east.has([21,175,28].join(',')),'reverse wing access to the crown');
  assert.equal(west.has([21,178,25].join(',')),false,'sealed roof not claimed as a landing');
});

test('both smaller street houses have a path up their own three interior floors and roof staircase',()=>{
  const world=reader();
  for(const s of sites.slice(1)){
    const reached=findReachable(s,[s.x-1,21,s.z+8],world);
    for(const y of s.feet)assert.ok(reached.has([s.x+7,y,s.z+11].join(',')),s.name+' reaches feet '+y);
  }
});

test('preserves stock foundations, public street, palace/rail surroundings and original exterior masks',()=>{
  const world=reader();
  const getOld=(x,y,z)=>computeBlockWithInfo(x,y,z,getTerrainInfo(x,z));
  for(const site of sites)for(let x=site.x-1;x<=site.x+18;x++)for(let z=site.z-1;z<=site.z+18;z++){
    const q=terrain(x,z).metropolisInterior;
    for(let y=17;y<=site.roof+1;y++){
      const bridgeDoor=site===twin&&x>=23&&x<=28&&z>=24&&z<=27&&y>=109&&y<=112;
      if(y<=20||y>site.roof||(site===twin&&y===site.roof)||!bridgeDoor&&q?.mask!==1)
        assert.equal(world(x,y,z),getOld(x,y,z),[x,y,z].join(','));
    }
  }
  for(const [x,z] of [[84,84],[548,26],[-476,35],[86,19],[-492,-424]]){
    assert.equal(terrain(x,z).metropolisInterior,undefined);
    for(let y=0;y<48;y++)assert.equal(world(x,y,z),getOld(x,y,z));
  }
});

test('default geometry has no open elevator shaft; only explicit opt-in opens the real two-by-two volume',()=>{
  const normal=reader(),open=reader(true);
  const {shaft,stops}=METROPOLIS_TWIN_LIFT;
  assert.equal(stops.length,27);
  for(const {y,call,exit} of stops){
    for(const read of [normal,open]){
      for(const {x,z} of [call,exit]){
        assert.ok(!salt.has(read(Math.floor(x),y-1,Math.floor(z))));
        assert.ok(walkAir(read(Math.floor(x),y,Math.floor(z))));
        assert.ok(walkAir(read(Math.floor(x),y+1,Math.floor(z))));
      }
    }
    for(let x=shaft.minX;x<shaft.maxX;x++)for(let z=shaft.minZ;z<shaft.maxZ;z++){
      assert.ok(!salt.has(normal(x,y-1,z)),'stable floor by default');
      if(y>=26)assert.equal(open(x,y-1,z),B.AIR,'opt-in shaft continuous between stops');
      assert.equal(open(x,y,z),B.AIR);
      assert.equal(open(x,y+1,z),B.AIR);
    }
    for(let x=shaft.minX;x<shaft.maxX;x++)for(let dy=0;dy<=1;dy++)
      assert.equal(open(x,y+dy,shaft.thresholdZ),B.AIR,'opens toward the level, safe hall');
  }
  assert.equal(open(20,27,32),B.DARK_GLASS,'shaft back wall keeps player inside cabin');
  assert.equal(open(20,177,30),normal(20,177,30),'roof unchanged under either state');
  assert.ok(walkAir(open(28,CITY_HEIGHT-1,34)));
});
