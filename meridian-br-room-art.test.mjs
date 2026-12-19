import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from './assets/three-r160/build/three.module.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BR_MAPS} from './js/custom-maps.js';
import {fleetSites} from './js/fleet-sites.js';
import {B} from './js/world.js';
import {compounds,reshapeCompounds} from './js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';
import {withBrEntryways,prepareBrEntryways} from './js/br-entryways.js';
import {withMeridianEast,prepareMeridianEast} from './js/br-meridian-east.js';
import {prepareMeridianDoors} from './js/meridian-doors.js';
import {withBrMeridianRowhouse,applyBrMeridianRowhouse,appliedBrMeridianHouses} from './js/meridian-br-rowhouse.js';
import {withMeridianCityRoads,applyMeridianCityRoads} from './js/meridian-br-city-roads.js';
import {meridianBrRoomPaint,meridianBrCeilingFixtures} from './js/meridian-br-room-art.js';
import {furnish} from './js/room-details.js';

const source=BR_MAPS.find(m=>m.id==='cheminecraft');
const map=withBrMeridianRowhouse(withMeridianCityRoads(withBrEntryways(withMeridianEast({...source,...fleetSites[source.id],brFacade:true}))),true);
const bytes=gunzipSync(readFileSync(new URL(source.packUrl,import.meta.url))), stock=new Map();
const cx=bytes.readInt32LE(4),cz=bytes.readInt32LE(8),cw=bytes.readUInt32LE(12),cd=bytes.readUInt32LE(16);
let off=24;
for(let z=0;z<cd;z++)for(let x=0;x<cw;x++){
  const height=bytes.readUInt16LE(off);off+=2;
  stock.set((cx+x)+','+(cz+z),{height,data:bytes.subarray(off,off+height*256)});off+=height*256;
}
reshapeCompounds(stock,map,B);prepareBrServiceRoad(stock,map,B);prepareBrDrivingRoads(stock,map,B);
assert.ok(prepareMeridianEast(stock,map,B));map.brOpenEntries=prepareBrEntryways(stock,map,B);
assert.equal(prepareMeridianDoors(stock,map),10);
const pack=applyMeridianCityRoads(applyBrMeridianRowhouse(stock,map),map,B),sites=compounds(map),plots=appliedBrMeridianHouses(map);
const read=(x,y,z)=>pack.get((x>>4)+','+(z>>4))?.data[(x&15)+(z&15)*16+y*256]??B.AIR;
const point=([x,y,z])=>({x,y,z});
const paint=meridianBrRoomPaint(map,sites,plots);

test('native named Meridian buildings and active BR-only houses receive distinct bounded room palettes',()=>{
  assert.equal(sites.length,5);
  assert.equal(plots.length,4);
  const all=[...sites.map(s=>[s.cx,s.floor+1,s.cz]),...plots.map(p=>[p.x0+4,p.floor,p.z0+4]),
    [-58,22,11],[49,22,11],[85,22,11],[-122,25,-15],[251,21,112]];
  const accents=new Set();
  for(const coords of all){
    const p=point(coords),swatch=paint(p);
    assert.equal(swatch?.length,4,coords.join());
    assert.equal(paint(p),swatch,'reuses immutable palette for the same site');
    accents.add(swatch[2]);
  }
  assert.equal(accents.size,all.length);
  for(const coords of [[-240,21,-159],[187,18,85],[187,84,85],[129,20,130],[0,22,65]])
    assert.equal(paint(point(coords)),null,coords.join());
  for(const other of [BR_MAPS[0],source,{...map,packUrl:'save.pack'},{...map,brFacade:false},
    {...map,brEntrywaysRevision:0},{...map,circuit:{}},{...map,creativeApron:{kind:'packed'}}])
    assert.equal(meridianBrRoomPaint(other,sites,plots)(point([187,20,85])),null);
});

test('real Meridian room paint changes instance colors only; count, matrices, doors and collision remain identical',()=>{
  function sample(cfg,p){
    const scene=new T.Scene(),room=furnish(scene,read,()=>null);
    const probe=point(p);
    for(let i=0;i<8;i++){
      room.update(probe,cfg,true,.055,true);
      room.physics.tick(probe,true,.055);
    }
    const batches=scene.getObjectByName('Interior fittings').children.map(m=>({
      count:m.count,matrix:m.instanceMatrix.array.slice(0,m.count*16),colors:m.instanceColor.array.slice(0,m.count*3)
    }));
    const contacts=[];
    for(let x=-2;x<=2;x+=.2)for(let z=-2;z<=2;z+=.2)
      contacts.push(room.physics.blocked(probe.x+x,probe.y,probe.z+z,.28,1.72));
    const action=room.physics.tick(probe,true,.055);
    return {batches,contacts,action};
  }
  for(const p of [[52.4,22.025,9],[-145.5,21.025,-117.5]]){
    const standard=sample({...map,brFacade:false},p),changed=sample(map,p);
    assert.ok(changed.batches.some((b,i)=>b.colors.some((value,j)=>value!==standard.batches[i].colors[j])),p.join());
    assert.deepEqual(changed.batches.map(({count,matrix})=>({count,matrix})),standard.batches.map(({count,matrix})=>({count,matrix})));
    assert.deepEqual(changed.contacts,standard.contacts);
    assert.equal(changed.action,standard.action);
  }
});

test('each approved ground-floor glazing band is a real covered room facing a clear dry outdoor view',()=>{
  const bands=[
    [188,78,0,1,2],[172,83,0,1,2],[175,83,0,1,2],[198,92,-1,0,2],
    [182,96,0,1,3],[189,96,0,1,3]
  ];
  const verified=new Set();
  for(const [minX,minZ,nx,nz,width] of bands)for(let i=0;i<width;i++){
    const x=minX+i*Math.abs(nz),z=minZ+i*Math.abs(nx);
    for(let y=21;y<=22;y++){
      assert.equal(read(x,y,z),B.MERIDIAN_FROST,'window keeps actual original solid voxel');
      for(const d of [-2,-1,1,2])assert.equal(read(x+d*nx,y,z+d*nz),B.AIR,'real room/sky ray');
      verified.add([x,y,z].join());
    }
    for(const d of [-2,-1]){
      assert.equal(read(x+d*nx,20,z+d*nz),B.AIR,'room is standable behind pane');
      assert.ok(read(x+d*nx,19,z+d*nz),'supported feet');
      assert.ok(read(x+d*nx,24,z+d*nz),'room has actual roof/deck');
    }
    for(let y=20;y<=map.maxY;y++)assert.equal(read(x+2*nx,y,z+2*nz),B.AIR,'real outside sky beyond sill/canopy');
  }
  assert.equal(verified.size,28);
});

test('ten tiny ceiling fixtures sit inside all authored occupied levels with no terrain or collision edits',()=>{
  const lights=meridianBrCeilingFixtures(map,plots);
  assert.equal(lights.length,10);
  assert.deepEqual(meridianBrCeilingFixtures({...map,creativeApron:{}},plots),[]);
  assert.deepEqual(meridianBrCeilingFixtures(map,[]),[]);
  for(const {x,z,feet,y,width} of lights){
    assert.ok(read(x,y,z),'mount to real deck or roof '+[x,y,z]);
    assert.ok(read(x,feet-1,z),'real occupied floor '+[x,feet,z]);
    assert.ok(width<1);
    for(let j=feet;j<y;j++)assert.equal(read(x,j,z),B.AIR,'fixture has a visually clear bay '+[x,j,z]);
  }
  const candidates=[{x:187.5,y:20.025,z:93.5},{x:202.5,y:30.025,z:90.5}];
  for(const p of candidates){
    function snapshot(cfg){
      const scene=new T.Scene(),room=furnish(scene,read,()=>null);
      for(let i=0;i<8;i++){
        room.update(p,cfg,true,.055,true);
        room.physics.tick(p,true,.055);
      }
      const batches=scene.getObjectByName('Interior fittings').children;
      const contacts=[];
      for(let x=-2;x<=2;x+=.3)for(let z=-2;z<=2;z+=.3)
        contacts.push(room.physics.blocked(p.x+x,p.y,p.z+z,.28,1.72));
      return {counts:batches.map(m=>m.count),contacts};
    }
    const base=snapshot({...map,brFacade:false}),after=snapshot(map);
    assert.deepEqual(after.contacts,base.contacts);
    for(const [i,count] of after.counts.entries()){
      if(i===1||i===3)assert.ok(count>base.counts[i]&&count-base.counts[i]<=10,'one batched physical piece and one glow per fixture');
      else assert.equal(count,base.counts[i]);
    }
  }
});
