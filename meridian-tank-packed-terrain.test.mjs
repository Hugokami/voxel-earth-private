import test from 'node:test';
import assert from 'node:assert/strict';
import {B} from './js/world.js';
import {brMapContains} from './js/br-meridian-east.js';
import {MERIDIAN_TANK_FIXTURE as poses,loadMeridianTankTerrain} from './bench/meridian-tank-terrain-fixture.mjs';

function dryFootprint({floor,read}, x,y,z,yaw,depth=1.25){
  for(const t of [-1.25,0,1.25])for(const u of [-depth,0,depth]){
    const a=x+t*Math.cos(yaw)-u*Math.sin(yaw);
    const b=z-t*Math.sin(yaw)-u*Math.cos(yaw);
    assert.equal(floor(a,b,y),y,'solid support across the tank footprint');
    for(const dy of [0,1,2])assert.equal(read(a,y+dy,b),B.AIR,'dry standing headroom');
  }
}
const br=loadMeridianTankTerrain(),creative=loadMeridianTankTerrain(true);

test('native Meridian BR and Creative share a clear, broad one-block shoulder, not a wall or a gap',()=>{
  const {x,y,z,yaw,landing}=poses.shoulder;
  for(const terrain of [br,creative]){
    dryFootprint(terrain,x,y,z,yaw);
    dryFootprint(terrain,...landing,yaw);
    dryFootprint(terrain,landing[0]-1,landing[1],landing[2],yaw,2.05);
    assert.deepEqual(Array.from({length:9},(_,i)=>terrain.floor(x-.5*i,z,y)),[20,20,20,20,20,20,21,21,21]);
    assert.equal(terrain.read(-85.5,21,z),B.AIR);
  }
  assert.equal(br.read(x,y-1,z),B.ASPHALT);
  assert.equal(creative.read(x,y-1,z),B.GRASS,'Creative retains its unpainted original terrain');
});

test('natural northward BR drop has a dry landing two blocks below the lane; no assumed Creative road fill',()=>{
  const {x,y,z,yaw,landing}=poses.descent;
  dryFootprint(br,x,y,z,yaw);
  dryFootprint(br,x,y,z+1,yaw,2.05);
  dryFootprint(br,...landing,yaw,2.05);
  assert.deepEqual(Array.from({length:9},(_,i)=>br.floor(x,z-.5*i,y)),[20,20,20,20,18,18,18,18,18]);
  assert.equal(br.read(landing[0],landing[1]-1,landing[2]),B.DIRT);
  assert.equal(creative.floor(x,z,y),18,'the authored BR road lift is not in Creative');
});

test('three authentic recoverable BR poses have dry tank footprints but the Quay void is not recoverable',()=>{
  for(const pose of poses.anchors)dryFootprint(br,...pose,2.05);
  const {x,y,z}=poses.voidPoint;
  assert.equal(brMapContains(br.map,x,z),false);
  assert.equal(br.floor(x,z,y),null);
  assert.equal(br.read(x,y-1,z),B.AIR);
  assert.equal(br.floor(x,z,y-9),null,'having fallen does not create usable ground');
  assert.equal(br.floor(304.5,106.5,33),null,'a higher search does not create terrain either');
});
