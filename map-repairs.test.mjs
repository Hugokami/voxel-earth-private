import {roomTile,doorway} from './js/room-layout.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fleetSites} from './js/fleet-sites.js';
import {roadSampler,planFleet} from './js/parking.js';
import {reshapeCompounds} from './js/footprints.js';
import {B} from './js/world.js';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import * as T from './assets/three-r160/build/three.module.js';
import {circuitPoints,fitCircuit} from './js/circuit-bed.js';
import {MARKET_TRACK} from './js/market-racing.js';
import {BR_MAPS,RACING_WORLD,MOUNTAIN_TRACKS} from './js/custom-maps.js';

for(const cfg of [...BR_MAPS,RACING_WORLD])test(cfg.id+' terrain and traversal',async()=>{
  const a=gunzipSync(readFileSync(cfg.packUrl)),m=new Map();
  let o=24;
  for(let z=0;z<a.readInt32LE(16);z++)for(let x=0;x<a.readInt32LE(12);x++){
    const height=a.readUInt16LE(o);o+=2;
    const data=a.subarray(o,o+height*256);o+=height*256;
    m.set([x+a.readInt32LE(4),z+a.readInt32LE(8)].join(),{height,data});
  }
  const get=(x,y,z)=>m.get([x>>4,z>>4].join())?.data[(x&15)+(z&15)*16+y*256]||0;
  if(cfg===RACING_WORLD){
    let roads=0;
    for(const {height,data} of m.values())for(let i=0;i<256;i++){
      let top=height-1;
      while(top>=0&&!data[i+256*top])top--;
      if(![4,55].includes(data[i+top*256]))continue;
      roads++;
      for(let y=top;y>=0;y--)if(!data[i+256*y])assert.fail('road without foundation');
    }
    assert.ok(roads>300000);
    for(const track of [...MOUNTAIN_TRACKS,MARKET_TRACK]){
      const copy=new Map();
      for(const [key,c] of m)copy.set(key,{height:c.height,data:new Uint8Array(c.data)});
      await fitCircuit(copy,track,T);
      const points=circuitPoints(track,T);
      for(let i=0;i<points.length-1;i++){
        const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z;
        const length=Math.hypot(dx,dz);
        for(let j=-track.width/2;j<=track.width/2;j++)for(let step=0;step<5;step++){
          const f=step/5,x=Math.floor(a.x+dx*f-dz*j/length),z=Math.floor(a.z+dz*f+dx*j/length);
          const y=a.y+(b.y-a.y)*f;
          const {data,height}=copy.get((x>>4)+','+(z>>4));
          let h=height;
          while(h>0&&!data[(x&15)+16*(z&15)+(h-1)*256])h--;
          if(h>=y||y-h>2.8)assert.fail(track.id+' bad road clearance at '+[x,y,z]+' terrain '+h);
        }
      }
    }
    return;
  }
  assert.equal(reshapeCompounds(m,cfg,B),5);
  for(const [x,z,h] of cfg.interiorLootSpots){
    const y=Math.floor(h);
    if(cfg.interiorLootSpots.some(a=>a[0]===x&&a[1]===z&&a[2]===h&&a[3]==='weapon'))assert.ok(get(x+1,y-1,z)&&!get(x+1,y,z));
    assert.ok(get(x,y-1,z),'unsupported loot '+[x,z,h]);
    assert.equal(get(x,y,z),0);
    assert.equal(get(x,y+1,z),0);
  }
  for(const [x,z,h,,item] of cfg.interiorLootSpots){
    if(item!=='m416'&&item!=='scar_l')continue;
    const y=Math.floor(h),cells=[];
    const hall=item==='m416',cx=x-(hall?1:4),cz=z-(hall?1:0);
    for(const side of [-1,1]){
      const front=doorway(cx-2,y,cz+side*(hall?9:8),1,0,get);
      const flank=doorway(cx+side*(hall?12:9),y,cz-1,0,1,get);
      assert.equal(front?.width,5);
      assert.equal(flank?.width,3);
    }
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)
      cells.push(...roomTile(x+8*u-4,y,z+8*v-4,get,cfg));
    assert.ok(cells.some(c=>c.walls.some(w=>w.clear)), 'Missing furnishings at '+[x,z]);
    for(const c of cells){
      assert.ok(get(c.x,y-1,c.z)&&get(c.x,y+c.h,c.z));
      assert.equal(get(c.x,y,c.z),0);
      if(Math.abs(c.x-x)<=1&&Math.abs(c.z-z)<=1)assert.ok(c.walls.every(w=>!w.clear));
    }
  }
  const sample=roadSampler(cfg,(x,z)=>{
    for(let y=cfg.maxY+10;y>0;y--)if(get(x,y,z))return [y+1,get(x,y,z)];
    return [0,0];
  });
  const sites=planFleet(cfg,sample);
  assert.equal(sites.carSpots.length,14);
  for(const kind of ['plane','heli'])assert.deepEqual(sites.rareSpawns[kind],fleetSites[cfg.id].rareSpawns[kind]);
});


import {dropRoute} from './js/drop-route.js';
for(const map of BR_MAPS)test(map.id+' transport starts over prepared terrain and stays in bounds',()=>{
  for(let seed=1;seed<=2000;seed++){
    const {start,end,entry,progress}=dropRoute(seed,map);
    for(const [x,y,z] of [start,entry,end]){
      assert.ok(Math.abs(x)<=map.halfX-11);
      assert.ok(Math.abs(z)<=map.halfZ-11);
      assert.ok(y>=map.maxY+46);
    }
    entry.forEach((v,i)=>assert.ok(Math.abs(v-(start[i]+(end[i]-start[i])*progress))<1e-8));
  }
});
