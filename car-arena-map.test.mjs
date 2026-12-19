import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {B,districtBlocks} from './js/world.js';
import {buildAfterglowPack} from './bench/build-afterglow-arena.mjs';
import {
  CAR_ARENA_WORLD as WORLD,CAR_ARENA_BOUNDS as BOUNDS,CAR_ARENA_FLOOR_Y as FLOOR,
  CAR_ARENA_OUTER_LENGTH as LENGTH,CAR_ARENA_SPAWNS as SPAWNS,CAR_ARENA_OCCLUDERS as OBJECTS,
  CAR_ARENA_AI_NODES as AI,carArenaOuterPose,carArenaPavementAt,carArenaSurfaceAt,carArenaCanDrive,
  carArenaFloorAt,carArenaPowerBlocked,carArenaResolveDrive,createCarArenaMap
} from './js/car-arena-map.js';

const compressed=readFileSync(new URL(WORLD.packUrl,import.meta.url)),raw=gunzipSync(compressed);
const x0=raw.readInt32LE(4),z0=raw.readInt32LE(8),cw=raw.readUInt32LE(12),cd=raw.readUInt32LE(16);
const chunks=new Map();
let cursor=24;
for(let z=0;z<cd;z++)for(let x=0;x<cw;x++){
  const h=raw.readUInt16LE(cursor);cursor+=2;
  const data=raw.subarray(cursor,cursor+h*256);cursor+=h*256;
  chunks.set((x+x0)+','+(z+z0),{h,data});
}
function block(x,y,z){
  x=Math.floor(x);y=Math.floor(y);z=Math.floor(z);
  const c=chunks.get((x>>4)+','+(z>>4));
  return c?.data[(x&15)+16*(z&15)+y*256]??B.AIR;
}
const named=s=>39+districtBlocks.indexOf(s);
const pavement=new Set([B.ASPHALT,B.NEON_CYAN,B.NEON_GOLD,named('DEEPSLATE'),named('BLACKSTONE'),
  named('DARK PRISMARINE'),named('WARPED PLANK')]);

test('the compact reproducible world pack has a flat clear deck and different route accents',()=>{
  assert.equal(raw.readUInt32LE(0),0x5856434d);
  assert.deepEqual([x0,z0,cw,cd],[-6,-5,12,10]);
  assert.equal(cursor,raw.length);
  assert.ok(compressed.length<20000&&raw.length<1_100_000);
  assert.equal(Buffer.compare(raw,buildAfterglowPack()),0);
  assert.equal(WORLD.waterY,0);
  const accents=new Set();
  let freight=0,teal=0;
  for(let z=BOUNDS.minZ;z<BOUNDS.maxZ;z++)for(let x=BOUNDS.minX;x<BOUNDS.maxX;x++){
    const surface=carArenaSurfaceAt(x+.5,z+.5);
    if(!surface)continue;
    if(surface==='freight')freight++;else teal++;
    assert.equal(carArenaFloorAt(x+.5,z+.5,0),FLOOR);
    assert.ok(pavement.has(block(x,FLOOR-1,z)),[x,z]);
    accents.add(block(x,FLOOR-1,z));
    for(let y=FLOOR;y<FLOOR+27;y++)
      assert.equal(block(x,y,z),B.AIR,'obstructed deck '+[x,y,z]);
  }
  assert.ok(freight>6000&&teal>4000,{freight,teal});
  assert.ok(accents.has(B.NEON_GOLD)&&accents.has(B.NEON_CYAN));
  assert.equal(block(0,53,0),named('DEEPSLATE'),'teal gantry roof is present above its wide drive-through');
});

test('outer turns are bounded and all six equally spaced spawn/respawn points have clear exits',()=>{
  assert.equal(SPAWNS.length,6);
  assert.ok(LENGTH>470&&LENGTH<480);
  const wrap=carArenaOuterPose(-5.7),end=carArenaOuterPose(LENGTH-5.7);
  assert.ok(Math.hypot(wrap.x-end.x,wrap.z-end.z)<1e-8);assert.equal(wrap.yaw,end.yaw);
  for(let at=0;at<LENGTH;at+=.8){
    const p=carArenaOuterPose(at),q=carArenaOuterPose(at+.8);
    assert.ok(Math.abs(Math.hypot(p.dx,p.dz)-1)<1e-8);
    assert.ok(Math.abs(p.dx+Math.sin(p.yaw))<1e-8&&Math.abs(p.dz+Math.cos(p.yaw))<1e-8);
    assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>.79);
    for(const s of [-5.5,0,5.5])assert.ok(carArenaCanDrive(p.x+p.dz*s,p.z-p.dx*s),JSON.stringify(p));
  }
  for(const [i,p] of SPAWNS.entries()){
    assert.equal(p.y,FLOOR);
    assert.ok(Math.abs(p.arc-LENGTH*i/6)<1e-7);
    assert.equal(carArenaFloorAt(p.x,p.z,3),FLOOR);
    assert.equal(carArenaFloorAt(p.x+p.dx*5,p.z+p.dz*5,2),FLOOR);
    assert.equal(block(p.x,FLOOR,p.z),B.AIR);
  }
});

test('teal lane and cross-link paths are connected, car-width, and avoid blocked yards',()=>{
  for(const z of [-58,-36,-21,0,21,36,58])for(const x of [-24,24]){
    assert.equal(carArenaSurfaceAt(x,z),'teal');
    for(const offset of [-4,0,4])assert.ok(carArenaCanDrive(x+offset,z));
  }
  for(let x=-70;x<=70;x+=2)assert.ok(carArenaCanDrive(x,0));
  assert.equal(carArenaSurfaceAt(0,25),null,'line-of-sight island must not look like a legal shortcut');
  const visited=new Set([AI[0].id]),pending=[AI[0].id];
  while(pending.length){
    const p=AI[pending.shift()];
    for(const i of p.neighbors){
      assert.ok(AI[i].neighbors.includes(p.id));
      for(let s=0;s<=1;s+=.125){
        const q=AI[i];
        assert.ok(carArenaCanDrive(p.x+(q.x-p.x)*s,p.z+(q.z-p.z)*s),[p.id,i,s]);
      }
      if(!visited.has(i)){visited.add(i);pending.push(i);}
    }
  }
  assert.equal(visited.size,AI.length);
  const roles=new Set(AI.map(p=>p.lane));
  assert.deepEqual([...roles].sort(),['east-teal','freight','gantry','west-teal']);
});

test('drive sweeps do not cross solid yard islands or the map edge',()=>{
  const map=createCarArenaMap();
  assert.equal(map.world,WORLD);assert.equal(map.bounds,BOUNDS);
  assert.equal(map.driveY,FLOOR);assert.deepEqual(map.spawnSlots,SPAWNS);assert.deepEqual(map.aiNodes,AI);
  assert.deepEqual(carArenaResolveDrive({x:-7,z:0},{x:9,z:0}),{x:9,z:0,blocked:false});
  assert.deepEqual(carArenaResolveDrive({x:24,z:-35},{x:24,z:-35}),{x:24,z:-35,blocked:false});
  const unsafe=[
    [{x:-24,z:-30},{x:24,z:-30}],
    [{x:24,z:-58},{x:24,z:-120}],
    [{x:0,z:0},{x:0,z:47}]
  ];
  for(const [a,b] of unsafe){
    const p=map.resolveDrive(a,b,1.4);
    assert.ok(p.blocked&&carArenaCanDrive(p.x,p.z,1.4));
    assert.ok(Math.hypot(p.x-b.x,p.z-b.z)>3);
  }
  const reset=carArenaResolveDrive({x:133,z:13},{x:135,z:14});
  assert.ok(reset.blocked&&carArenaCanDrive(reset.x,reset.z));
  for(const q of [{x:97,z:0},{x:0,z:-81},{x:NaN,z:4}])assert.equal(carArenaPavementAt(q.x,q.z),null);
});

test('sight blockers are the real packed buildings; both express lanes and gantry remain open',()=>{
  for(const v of OBJECTS){
    const x=(v.minX+v.maxX)/2,z=(v.minZ+v.maxZ)/2,y=(v.minY+v.maxY)/2;
    assert.notEqual(block(x,y,z),B.AIR,v.id);
    if(v.minY===FLOOR)assert.equal(carArenaCanDrive(x,z,0),false,v.id);
  }
  const clear=[[[24,-54],[24,54]],[[-24,-54],[-24,54]],[[-68,0],[68,0]]],
    occluded=[[[-24,-30],[24,-30]],[[-24,29],[24,29]],[[0,-58],[0,58]]];
  for(const [list,expected] of [[clear,false],[occluded,true]])for(const [[ax,az],[bx,bz]] of list){
    const a={x:ax,z:az},b={x:bx,z:bz},y=FLOOR+1.5;
    let physical=false;
    for(let t=0;t<=1;t+=.005)if(block(ax+(bx-ax)*t,y,az+(bz-az)*t)!==B.AIR){physical=true;break;}
    assert.equal(physical,expected);
    assert.equal(carArenaPowerBlocked(a,b),expected);
  }
  assert.equal(carArenaPowerBlocked({x:-12,y:55,z:0},{x:12,y:55,z:0}),true,'elevated line hits real gantry beam');
});
