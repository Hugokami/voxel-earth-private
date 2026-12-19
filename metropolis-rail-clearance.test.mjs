import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {B,CHUNK,computeBlockWithInfo,getTerrainInfo,RAIL_STATIONS,NS_RAIL_STATIONS} from './js/world.js';
import {getMetropolisInteriorTerrain as terrain,getMetropolisInteriorBlock as block} from './js/metropolis-building-interiors.js';
import {METRO_COASTAL_BED_Y as bedY,METRO_LOOP_LENGTH,metroLoopPose,metroLoopStops,metroCoastalStraightTrack} from './js/metropolis-loop.js';
import {metroStations,safeMetroPlatform,atMetroPlatform} from './js/metropolis-rail.js';
import {makeMetropolisLoopArt} from './js/metropolis-loop-art.js';

const rails=new Set([B.RAIL,B.BOOST_RAIL,B.BRAKE_RAIL]);
const isAir=id=>id===B.AIR||rails.has(id);
const solid=id=>!isAir(id)&&id!==B.WATER;
const getBefore=(x,y,z)=>computeBlockWithInfo(x,y,z,getTerrainInfo(x,z));
const reader=(before=false)=>{
  const cache=new Map(),info=before?getTerrainInfo:terrain,read=before?computeBlockWithInfo:block;
  return (x,y,z)=>{
    const key=x+','+z;
    if(!cache.has(key))cache.set(key,info(x,z));
    return read(x,y,z,cache.get(key),info);
  };
};

// Conservative swept OBB full-coach envelope, including both tapered noses.
// A .36m margin covers the half-sample displacement at <.5m spacing even
// for the furthest tip rotating around the authored 18m curve radius.
const shell=[[0,2.72,1.18]];
for(const side of [-1,1])for(const [x,half,width] of [[3.2,.50,1.13],[4.2,.50,1.07],[5.19,.51,.94],[6.15,.48,.73],[6.94,.40,.46]])
  shell.push([side*x,half,width]);
function sweptCoachClearance(poses,y0){
  const read=reader(),seen=new Set();
  for(const {x,z,dx,dz} of poses){
    for(const [forward,hl0,hw0] of shell){
      const ox=x+dx*forward,oz=z+dz*forward,hl=hl0+.36,hw=hw0+.36;
      const bx=Math.abs(dx)*hl+Math.abs(dz)*hw,bz=Math.abs(dz)*hl+Math.abs(dx)*hw;
      const voxelAxis=(Math.abs(dx)+Math.abs(dz))/2;
      for(let ix=Math.floor(ox-bx);ix<=Math.floor(ox+bx);ix++)for(let iz=Math.floor(oz-bz);iz<=Math.floor(oz+bz);iz++){
        const qx=ix+.5-ox,qz=iz+.5-oz;
        if(Math.abs(qx*dx+qz*dz)>hl+voxelAxis||Math.abs(-qx*dz+qz*dx)>hw+voxelAxis)continue;
        const k=ix+','+iz;
        if(seen.has(k))continue;seen.add(k);
        for(let h=0;h<=3;h++)assert.ok(isAir(read(ix,y0+h,iz)),'blocked coach at '+[ix,y0+h,iz].join(','));
      }
    }
  }
  return seen.size;
}

test('full Coastal coaches and both Sky Line lanes clear the actual upper surfaces and roofs',()=>{
  assert.equal(getBefore(466,20,99),B.GRASS,'reported East campus clipping is real');
  assert.equal(getBefore(-504,20,88),B.ASPHALT,'reported West terminal crosses road grade');
  assert.equal(getBefore(0,20,81),B.ASPHALT,'straight coastal line crosses raised street grade');
  assert.equal(block(466,20,99),B.GRASS,'campus landscaping stays intact below raised loop');
  assert.equal(block(-504,20,88),B.ASPHALT,'existing West road remains intact');
  function* coast(){for(let s=0;s<METRO_LOOP_LENGTH;s+=.47)yield metroLoopPose(s);}
  function* sky(){for(const x of [81.5,88.5])for(let z=-410;z<=410;z+=.47)yield {x,z,dx:0,dz:1};}
  assert.ok(sweptCoachClearance(coast(),bedY)>6000);
  assert.ok(sweptCoachClearance(sky(),27)>3000);
});

test('straight ballast supports both lines and street crossings stay fully drivable at grade',()=>{
  const read=reader(),before=reader(true);
  for(let x=-499;x<425;x++)for(const z of [80,81,82,87,88,89]){
    assert.equal(solid(read(x,bedY-1,z)),true,'continuous real voxel bed');
    assert.equal(read(x,bedY,z),metroCoastalStraightTrack(x,z)==='rail'?B.BOOST_RAIL:B.AIR);
    if(before(x,bedY-1,z)===B.ASPHALT)assert.equal(read(x,bedY-1,z),B.ASPHALT,'never remove asphalt');
  }
  for(const x of [-257,0,257])for(let z=78;z<=95;z++){
    assert.equal(solid(read(x,bedY-1,z)),true,'wheel footprint crosses without a rail trench');
    assert.ok(isAir(read(x,bedY,z))||z===95,'only thin passable rails above crossing');
  }
});

test('raised curve ballast hides ground without floating rails; piers still terminate in real ground',()=>{
  const read=reader();
  function highest(x,z){
    x=Math.floor(x);z=Math.floor(z);
    for(let y=20;y>0;y--)if(solid(read(x,y,z)))return y+1;
    return 0;
  }
  const art=makeMetropolisLoopArt(highest);
  for(const side of art.children){
    for(const part of side.children.filter(x=>['Continuous ballast deck','Continuous rail'].includes(x.name))){
      part.geometry.computeBoundingBox();
      const h=part.geometry.boundingBox.max.y;
      assert.ok(Math.abs(h-(bedY+(part.name==='Continuous rail'?.09:.015)))<.00001);
      if(part.name==='Continuous rail')assert.ok(Math.abs(metroLoopPose(0).y-.02-h)<.011,'wheels follow the actual rail head');
    }
    const piers=side.getObjectByName('Grounded support piers');
    assert.ok(piers.count>0);
    const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3();
    for(let i=0;i<piers.count;i++){
      piers.getMatrixAt(i,m);m.decompose(p,q,s);
      assert.ok(p.y-s.y/2<highest(p.x,p.z),'pier extends into real support');
      assert.ok(p.y+s.y/2>bedY+.015-.56,'pier reaches raised ballast deck');
    }
  }
});

test('all platform positions and safe exits stay unchanged; Coastal rider and rail levels align',()=>{
  const before=reader(true),after=reader();
  const stations=metroStations(RAIL_STATIONS,NS_RAIL_STATIONS),loop=metroLoopStops(stations);
  for(const station of stations){
    const pose=read=>safeMetroPlatform(station,(x,y,z)=>solid(read(x,y,z)),(x,y,z)=>read(x,y,z)===B.AIR);
    assert.deepEqual(pose(after),pose(before));
    assert.ok(pose(after)&&atMetroPlatform(station,pose(after)));
    if(station.axis==='z')continue;
    const stop=loop.find(s=>s.id===station.id),train=metroLoopPose(stop.distance);
    assert.ok(Math.abs(train.x-station.along)<.00001);
    assert.ok(Math.abs(train.y+.08-pose(after).y)<.15,'actual passenger anchor stays at boarding grade');
    assert.ok(Math.abs(train.y+1.58-(pose(after).y+1.62))<.02,'player eye does not jump vertically when boarding');
    assert.ok(Math.abs(train.y+.42-pose(after).y)<.48,'coach floor within a step of platform pad');
  }
});

test('Quick Metro worker and CPU use the same new ballast/rail; ordinary and saved worlds retain stock rail',async()=>{
  const previous=globalThis.self,replies=[];
  globalThis.self={postMessage:reply=>replies.push(reply)};
  try{
    await import('./js/chunk-worker.js');
    function build(cx,cz,opts={}){
      self.onmessage({data:{type:'build',cx,cz,lodFar:false,lodCoarse:false,...opts}});
      return replies.shift();
    }
    const voxel=(out,x,y,z)=>out.data[x-out.cx*CHUNK+(z-out.cz*CHUNK)*CHUNK+y*256];
    for(const [cx,cz,x,z] of [[0,5,0,80],[14,5,232,87]]){
      const stock=build(cx,cz),quick=build(cx,cz,{creativeOpen:true}),saved={template:'Metropolis',seed:9};
      for(const y of [19,20,21,22]){
        assert.equal(voxel(stock,x,y,z),getBefore(x,y,z));
        assert.equal(voxel(quick,x,y,z),block(x,y,z));
      }
      assert.deepEqual(build(cx,cz,{creativeOpen:true,...saved}).data,build(cx,cz,saved).data);
      assert.notDeepEqual(stock.data,quick.data);
    }
  }finally{globalThis.self=previous;}
});
