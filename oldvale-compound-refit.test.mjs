import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {applyOldvaleCompoundRefit,oldvaleRoomFinishes} from './js/oldvale-compound-refit.js';
import {buildChunkGeometry} from './js/mesher.js';import {contourBorder} from './js/landscape-mesh.js';import {furnish} from './js/room-details.js';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {BR_MAPS} from './js/custom-maps.js';import {B} from './js/world.js';import {fleetSites} from './js/fleet-sites.js';import {compounds,reshapeCompounds} from './js/footprints.js';import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';import {withBrEntryways,prepareBrEntryways,brEntrywayCell} from './js/br-entryways.js';import {doorway} from './js/room-layout.js';
const cfg=BR_MAPS.find(x=>x.id==='oldvale'),map=withBrEntryways({...cfg,...fleetSites[cfg.id],brFacade:true});
const data=gunzipSync(readFileSync(new URL(map.packUrl,import.meta.url))),chunks=new Map();
const x0=data.readInt32LE(4),z0=data.readInt32LE(8),w=data.readUInt32LE(12),h=data.readUInt32LE(16);let off=24;
for(let z=0;z<h;z++)for(let x=0;x<w;x++){const height=data.readUInt16LE(off);off+=2;chunks.set((x+x0)+','+(z+z0),{height,data:data.subarray(off,off+height*256)});off+=height*256;}
reshapeCompounds(chunks,map,B);prepareBrServiceRoad(chunks,map,B);prepareBrDrivingRoads(chunks,map,B);map.brOpenEntries=prepareBrEntryways(chunks,map,B);
const read=(x,y,z)=>chunks.get((x>>4)+','+(z>>4))?.data?.[(x&15)+16*(z&15)+256*y]??B.AIR;

const beforeBytes=new Map([...chunks].map(([key,c])=>[key,Buffer.from(c.data)]));
const after=applyOldvaleCompoundRefit(chunks,map),sites=compounds(map);
const repaint=(x,y,z)=>after.get((x>>4)+','+(z>>4))?.data[(x&15)+16*(z&15)+256*y]??B.AIR;
const allowed=new Set([B.BRICK,B.STEEL,B.COPPER,B.CONCRETE,B.LIMESTONE,B.MARBLE_TRIM,B.SIDEWALK,B.OAK_LOG]);
test('all five authored Oldvale compounds gain different scenery finishes without moving cover, panes, loot or doors',()=>{
  assert.equal(sites.length,5);
  const picked=oldvaleRoomFinishes(map);
  assert.equal(new Set(sites.map(s=>picked({x:s.cx,y:s.floor+1,z:s.cz}).join())).size,5);
  const stats=new Map(sites.map(s=>[s.name,0])),changed=[];
  for(const [k,chunk] of chunks){
    assert.ok(beforeBytes.get(k).equals(Buffer.from(chunk.data)),'read-only source '+k);
    const painted=after.get(k);
    if(painted===chunk)continue;
    changed.push(k);assert.equal(painted.height,chunk.height);
    const [cx,cz]=k.split(',').map(Number);
    for(let i=0;i<chunk.data.length;i++)if(painted.data[i]!==chunk.data[i]){
      const old=chunk.data[i],neo=painted.data[i],x=cx*16+(i&15),y=i>>8,z=cz*16+((i>>4)&15);
      assert.ok(allowed.has(old)&&allowed.has(neo),'non-air, non-glass, solid palette only '+[x,y,z,old,neo]);
      const site=sites.find(s=>Math.abs(s.cx-x)<=s.hx&&Math.abs(s.cz-z)<=s.hz);
      assert.ok(site);stats.set(site.name,stats.get(site.name)+1);
      assert.ok(!map.interiorLootSpots.some(([lx,lz,ly])=>Math.abs(lx-x)<=1&&Math.abs(lz-z)<=1&&Math.abs(Math.floor(ly)-y)<=2));
    }
  }
  assert.equal(changed.length,22);
  assert.deepEqual([...stats.values()],[111,75,111,106,114]);
  assert.ok(applyOldvaleCompoundRefit(after,map)===after,'same warm bytes require no second edit');
  let distinct=0;
  for(const {cx,cz,hx,hz,floor} of sites)for(const sign of [-1,1])for(const [x,z,a,b] of [[cx-2,cz+sign*hz,1,0],[cx+sign*hx,cz-1,0,1]]){
    const d=doorway(x,floor+1,z,a,b,read);
    assert.deepEqual(doorway(x,floor+1,z,a,b,repaint),d);
    if(d)distinct++;
  }
  assert.equal(distinct,19);
  for(const item of map.interiorLootSpots){
    const [x,z,y]=item;const floor=Math.floor(y);
    assert.deepEqual([repaint(x,floor-1,z),repaint(x,floor,z),repaint(x,floor+1,z)],
      [read(x,floor-1,z),read(x,floor,z),read(x,floor+1,z)],item);
  }
  for(const cfg of [null,{...map,brFacade:false},{...map,brEntrywaysRevision:0},{...map,id:'cheminecraft'},{...map,creativeApron:{}},{...map,circuit:{}}]){
    assert.equal(oldvaleRoomFinishes(cfg),null);
    assert.equal(applyOldvaleCompoundRefit(chunks,cfg),chunks);
  }
});
test('actual mesher retains stock see-through panes and bounds opaque geometry cost at both BR tiers',()=>{
  let solid0=0,solid1=0;
  for(const [k,a] of chunks){
    const b=after.get(k);
    if(a===b)continue;
    const [x,z]=k.split(',').map(Number);
    const make=(chunk,lookup,where,far=false)=>buildChunkGeometry(x,z,chunk.data,chunk.height,where,far,false,new Map(),
      'oldvale',contourBorder(x,z,key=>lookup.get(key)?.data),2);
    for(const far of [false,true]){
      const q=make(a,chunks,read,far),r=make(b,after,repaint,far);
      assert.deepEqual(r.panes,q.panes,'same actual transparent pixel coverage '+k);
      assert.deepEqual(r.paneNormals,q.paneNormals,'same physically correct pane axis '+k);
      assert.deepEqual(r.lPos,q.lPos,'no added light geometry '+k);
      solid0+=q.ind.length;solid1+=r.ind.length;
      assert.ok(r.ind.length<=q.ind.length*1.12+60,[k,far,q.ind.length,r.ind.length]);
    }
  }
  assert.ok(solid1<solid0*1.025,[solid0,solid1]);
});
test('Oldvale palettes change real interior colors, with the same instances and sheltered cover',()=>{
  const near={x:132.5,y:23.02,z:142.5};
  function state(cfg,lookup){
    const scene=new T.Scene(),rooms=furnish(scene,lookup,()=>null);
    const fits=scene.getObjectByName('Interior fittings');
    for(let n=0;n<9;n++){rooms.update(near,cfg,true,.06,true);rooms.physics.tick(near,true,.06);}
    const visible=fits.children.map(m=>[m.count,Array.from(m.instanceMatrix.array.slice(0,m.count*16))]);
    const colors=fits.children.map(m=>Array.from(m.instanceColor.array.slice(0,m.count*3)));
    return {visible,colors};
  }
  const raw=state({...map,brFacade:false},read),finished=state(map,repaint);
  assert.ok(raw.visible.some(([count])=>count>0));
  assert.deepEqual(finished.visible,raw.visible,'paint only; same actual prop shape and placement');
  assert.notDeepEqual(finished.colors,raw.colors,'mounted Oldvale art uses its new palette');
});