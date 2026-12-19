import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {B,districtBlocks} from './js/world.js';
import {circuitPoints} from './js/circuit-bed.js';
import {brChaseFraction} from './js/br-car-support.js';
import {buildVolcanicPack} from './bench/build-volcanic-island.mjs';
import {
  VOLCANIC_RACING_WORLD as WORLD,VOLCANIC_TRACK as TRACK,
  VOLCANIC_TUNNEL as TUBE,VOLCANIC_LAVA as LAVA,
  volcanicHazardAt,volcanicRecovery,volcanicTunnelAt,volcanicRaceUsesPrefab
} from './js/volcanic-racing-world.js';

const compressed=readFileSync(new URL(WORLD.packUrl,import.meta.url)),raw=gunzipSync(compressed);
const x0=raw.readInt32LE(4),z0=raw.readInt32LE(8),cw=raw.readUInt32LE(12),cd=raw.readUInt32LE(16);
const chunks=new Map();
let end=24;
for(let z=0;z<cd;z++)for(let x=0;x<cw;x++){
  const height=raw.readUInt16LE(end);end+=2;
  const cells=raw.subarray(end,end+height*256);end+=height*256;
  chunks.set((x0+x)+','+(z0+z),{height,cells});
}
const block=(x,y,z)=>{
  x=Math.floor(x);z=Math.floor(z);y=Math.floor(y);
  const c=chunks.get((x>>4)+','+(z>>4));
  return c?.cells[(x&15)+16*(z&15)+y*256]??0;
};
const solid=(x,y,z)=>![B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES].includes(block(x,y,z));
const named=name=>39+districtBlocks.indexOf(name);
const points=circuitPoints(TRACK,T);
const ring=points.slice(0,-1);
const basis=i=>{
  const t=ring[(i+1)%ring.length].clone().sub(ring[(i+ring.length-1)%ring.length]).normalize();
  return new T.Vector3(-t.z,0,t.x).normalize();
};
const sampleZ=z=>{
  const i=ring.findIndex((p,i)=>i>0&&p.x>150&&p.z>=z&&ring[i-1].z<z);
  const a=ring[i-1],b=ring[i],t=(z-a.z)/(b.z-a.z);
  return new T.Vector3().lerpVectors(a,b,t);
};

test('original prefit island uses the shipped voxel format, bounded size and exact revision guard',()=>{
  assert.equal(raw.readUInt32LE(0),0x5856434d);
  assert.equal(x0,-WORLD.halfX/16);assert.equal(z0,-WORLD.halfZ/16);
  assert.equal(cw,WORLD.halfX/8);assert.equal(cd,WORLD.halfZ/8);
  assert.equal(end,raw.length);
  assert.ok(compressed.length<350_000&&raw.length<8_000_000);
  assert.ok([...chunks.values()].every(c=>c.height>WORLD.waterY&&c.height<=WORLD.maxY+1));
  assert.ok(volcanicRaceUsesPrefab({...WORLD},{...TRACK}));
  assert.equal(volcanicRaceUsesPrefab({...WORLD,id:'mountain_offroad'},TRACK),false);
  assert.equal(volcanicRaceUsesPrefab({...WORLD,packUrl:'assets/other.bin.gz'},TRACK),false);
  assert.equal(volcanicRaceUsesPrefab(WORLD,{...TRACK,id:'apex_gp'}),false);
  assert.equal(volcanicRaceUsesPrefab(WORLD,{...TRACK,mechanicsRevision:'old'}),false);
  assert.equal(volcanicRaceUsesPrefab(WORLD,{...TRACK,points:TRACK.points.map(([x,z,y],i)=>[x-(i===3?1:0),z,y])}),false);
  assert.equal(Buffer.compare(raw,buildVolcanicPack()),0,'regeneration must reproduce the shipped pack');

  const counts={water:0,sand:0,palm:0,jungle:0};
  for(const {cells} of chunks.values())for(const id of cells){
    if(id===B.WATER)counts.water++;
    else if(id===B.SAND)counts.sand++;
    else if(id===B.BIRCH_LOG)counts.palm++;
    else if(id===B.OAK_LEAVES)counts.jungle++;
  }
  assert.ok(counts.water>100_000&&counts.sand>40_000&&counts.palm>190&&counts.jungle>3000,JSON.stringify(counts));
  for(const [x,z] of [[-210,-196],[215,197],[-212,191],[212,-188]])assert.equal(block(x,WORLD.waterY,z),B.WATER);
});

test('the full racing line has real packed support, clearance and a controlled climb/descent',()=>{
  let maxGrade=0,meters=0,min=Infinity,max=-Infinity;
  for(let i=0;i<ring.length;i++){
    const p=ring[i],b=points[i+1],run=Math.hypot(p.x-b.x,p.z-b.z);
    maxGrade=Math.max(maxGrade,Math.abs(p.y-b.y)/run);meters+=run;
    min=Math.min(min,p.y);max=Math.max(max,p.y);
    for(const side of [-8.4,0,8.4]){
      const pos=p.clone().addScaledVector(basis(i),side);
      assert.ok(Math.abs(pos.x)<WORLD.halfX-20&&Math.abs(pos.z)<WORLD.halfZ-20,JSON.stringify(pos));
      const floor=Math.floor(pos.y);
      assert.ok([floor-1,floor-2].some(y=>solid(pos.x,y,pos.z)),'missing road support '+JSON.stringify(pos));
      for(let h=floor+1;h<=floor+8;h++)assert.equal(block(pos.x,h,pos.z),B.AIR,'road obstructed '+JSON.stringify(pos));
    }
  }
  assert.ok(maxGrade<.18&&maxGrade>.09,JSON.stringify({maxGrade}));
  assert.ok(meters>880&&meters<1200&&max-min>27,JSON.stringify({meters,min,max}));
  for(const [x,z] of TRACK.points)assert.equal(volcanicHazardAt(x,z),null,'checkpoint must start dry');
});

test('the basalt tube stays enclosed over an open lane and connects both real portals',()=>{
  const floor=Math.floor(TUBE.deckY),z0=TUBE.centerZ-TUBE.halfOpening,z1=TUBE.centerZ+TUBE.halfOpening;
  for(let x=TUBE.minX;x<TUBE.maxX;x++){
    for(let z=z0;z<z1;z++){
      assert.ok([B.ASPHALT,named('DEEPSLATE')].includes(block(x,floor-1,z)));
      for(let y=floor;y<TUBE.roofY;y++)assert.equal(block(x,y,z),B.AIR);
      assert.ok(solid(x,TUBE.roofY,z),'open roof in tube');
    }
    for(const side of [z0-1,z1])for(let y=floor;y<=TUBE.roofY;y++)assert.ok(solid(x,y,side));
  }
  for(const [start,direction] of [[TUBE.minX,-1],[TUBE.maxX,1]]){
    for(let s=1;s<=7;s++)for(const side of [-9,0,9]){
      assert.equal(block(start+s*direction,floor+2,TUBE.centerZ+side),B.AIR,'blocked tunnel mouth');
      assert.equal(block(start+s*direction,TUBE.roofY,TUBE.centerZ+side),B.AIR,'roof extends through outside transition');
    }
  }
  assert.equal(volcanicTunnelAt(TUBE.maxX+28,TUBE.centerZ),TUBE);
  assert.equal(volcanicTunnelAt(TUBE.maxX+35,TUBE.centerZ),null);
  const eye={x:0,y:TUBE.deckY+1.5,z:TUBE.centerZ},defaultChase={x:11.5,y:TUBE.deckY+4.93,z:TUBE.centerZ};
  assert.equal(brChaseFraction(eye,defaultChase,solid),1);
  for(const desired of [{x:10,y:TUBE.deckY+28,z:TUBE.centerZ},{x:5,y:TUBE.deckY+7,z:TUBE.centerZ+22}]){
    const t=brChaseFraction(eye,desired,solid);
    assert.ok(t>0&&t<.95);
    assert.equal(solid(eye.x+(desired.x-eye.x)*t,eye.y+(desired.y-eye.y)*t,eye.z+(desired.z-eye.z)*t),false);
  }
});

test('the lava ribbon is reachable without sacrificing a broad dry racing line or safe escape',()=>{
  assert.equal(volcanicHazardAt(NaN,0),null);
  assert.equal(volcanicRecovery(NaN),null);
  assert.equal(volcanicHazardAt(LAVA.minX,LAVA.maxZ),null);
  assert.equal(volcanicHazardAt(LAVA.maxX,0),null);
  for(const z of [-18.5,-12,0,12,21.5]){
    const on=sampleZ(z),half=TRACK.width/2-1.45;
    assert.ok(Math.abs(on.x-156)<.15,JSON.stringify(on));
    assert.ok(on.x+half>LAVA.minX+3&&LAVA.minX-(on.x-half)>13);
    assert.equal(volcanicHazardAt(LAVA.minX+.5,z),LAVA);
    const magmaY=Math.floor(on.y-.12)-1;
    assert.ok([magmaY,magmaY-1,magmaY+1].some(y=>block(163,y,z)===B.MAGMA));
    assert.ok([magmaY,magmaY-1,magmaY-2].some(y=>[B.MAGMA,B.NETHERRACK,B.NEON_GOLD].includes(block(172,y,z))));
    const safe=volcanicRecovery(z);
    assert.equal(safe.z,z);assert.equal(safe.x,LAVA.escapeX);
    assert.equal(volcanicHazardAt(safe.x,safe.z),null);
    assert.ok([magmaY,magmaY-1,magmaY+1].some(y=>block(safe.x,y,z)===B.ASPHALT));
  }
});
