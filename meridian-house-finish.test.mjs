import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from './assets/three-r160/build/three.module.js';
import {readdirSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {B} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {fleetSites} from './js/fleet-sites.js';
import {reshapeCompounds} from './js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';
import {withBrEntryways,prepareBrEntryways} from './js/br-entryways.js';
import {withMeridianEast,prepareMeridianEast} from './js/br-meridian-east.js';
import {prepareMeridianDoors} from './js/meridian-doors.js';
import {prepareBrMeridianHousing} from './js/meridian-br-housing.js';
import {MERIDIAN_HOUSE_SURVEY,prepareMeridianHousePlacements} from './js/meridian-house-placement.js';
import {MERIDIAN_HOUSE_KITS,orientMeridianHouse} from './js/meridian-house-kit.js';
import {buildChunkGeometry} from './js/mesher.js';
import {contourBorder} from './js/landscape-mesh.js';
import {roomTile} from './js/room-layout.js';
import {HOUSE_FROST_TAG,meridianHouseFrostFragment} from './js/meridian-house-finish.js';

const asset=new URL('./assets/',import.meta.url);
function decode(data,visit){
  assert.equal(data.readUInt32LE(0),0x5856434d);
  const [x0,z0]=[data.readInt32LE(4),data.readInt32LE(8)];
  const [w,d]=[data.readUInt32LE(12),data.readUInt32LE(16)];
  let off=24;
  for(let z=0;z<d;z++)for(let x=0;x<w;x++){
    const h=data.readUInt16LE(off);off+=2;
    visit((x+x0)+','+(z+z0),h,data.subarray(off,off+h*256));off+=h*256;
  }
}
test('frost reserves a genuinely unused packed voxel ID and uses no photo or alpha pass',()=>{
  assert.equal(Object.values(B).filter(id=>id===B.MERIDIAN_FROST).length,1);
  for(const name of readdirSync(asset).filter(name=>name.endsWith('.bin.gz')))
    decode(gunzipSync(readFileSync(new URL(name,asset))),(_,__,cells)=>
      assert.equal(cells.includes(B.MERIDIAN_FROST)||cells.includes(B.MERIDIAN_LINTEL),false,name));
  assert.doesNotMatch(meridianHouseFrostFragment,/texture|discard|\.alpha|diffuseColor\.a/);
});
const read=(chunks,x,y,z)=>chunks.get((x>>4)+','+(z>>4))?.data[(x&15)+16*(z&15)+y*256]??B.AIR;
const base=BR_MAPS.find(m=>m.id==='cheminecraft');
function prepared(br){
  const map=br?withBrEntryways(withMeridianEast({...base,...fleetSites[base.id],brFacade:true})):{...base};
  const source=new Map();
  decode(gunzipSync(readFileSync(new URL(base.packUrl,import.meta.url))),(k,h,data)=>source.set(k,{height:h,data}));
  reshapeCompounds(source,map,B);
  prepareBrServiceRoad(source,map,B);prepareBrDrivingRoads(source,map,B);
  if(br){assert.ok(prepareMeridianEast(source,map,B));map.brOpenEntries=prepareBrEntryways(source,map,B);}
  prepareMeridianDoors(source,map);
  const result=br?prepareBrMeridianHousing(source,map,true):prepareMeridianHousePlacements(source,map,
    {mode:'creative',enabled:true,siteIds:MERIDIAN_HOUSE_SURVEY.map(r=>r.id)});
  assert.ok(br?result?.full:result?.reason===null);
  return {map,source,next:result.chunks};
}
const locations=MERIDIAN_HOUSE_SURVEY.map(s=>orientMeridianHouse(
  MERIDIAN_HOUSE_KITS.find(k=>k.id===s.kit),s.x,s.y,s.z,s.turn));
for(const br of [false,true])test((br?'BR':'Creative')+' frost preserves native collision and exact mesh budgets',()=>{
  const {map,source,next}=prepared(br);
  const old=new Map(next),paint=new Map();
  for(const plan of locations){
    const profile=plan.kit.profile;
    const oldId=profile==='courtyard'||profile==='shed'?B.DARK_GLASS:B.CURTAIN_GLASS;
    let n=0;
    for(let x=plan.x;x<plan.x+plan.width;x++)for(let z=plan.z;z<plan.z+plan.depth;z++)
      for(let y=plan.y;y<plan.y+plan.kit.stories*5+4;y++){
        if(read(next,x,y,z)!==B.MERIDIAN_FROST)continue;
        assert.equal(plan.voxel(x,y,z),B.MERIDIAN_FROST);
        const k=(x>>4)+','+(z>>4),chunk=next.get(k);
        if(!paint.has(k))paint.set(k,{...chunk,data:new Uint8Array(chunk.data)});
        paint.get(k).data[(x&15)+16*(z&15)+y*256]=oldId;
        n++;
      }
    assert.ok(n>0);
    for(const y of plan.kit.feet.map(f=>f+plan.y))for(let x=plan.x-2;x<=plan.x+plan.width;x+=8)
      for(let z=plan.z-2;z<=plan.z+plan.depth;z+=8)
        assert.deepEqual(roomTile(x,y,z,(...args)=>read(next,...args),map),
          roomTile(x,y,z,(a,b,c)=>read(paint.has((a>>4)+','+(c>>4))?paint:next,a,b,c),map));
  }
  for(const [k,chunk] of paint)old.set(k,chunk);
  const chunks=[...next].filter(([k,v])=>v!==source.get(k));
  assert.equal(chunks.length,8);
  for(const [far,coarse,relief] of br?[[false,false,2],[false,false,1],[true,true,1]]:
      [[false,false,0],[true,true,0]]){
    let verts=0,tris=0,bytes=0,frost=0;
    for(const [k] of chunks){
      const [x,z]=k.split(',').map(Number);
      function mesh(state){
        const chunk=state.get(k);
        return buildChunkGeometry(x,z,chunk.data,chunk.height,(a,b,c)=>read(state,a,b,c),far,coarse,
          new Map(),map.id,contourBorder(x,z,id=>state.get(id)?.data),relief);
      }
      const before=mesh(old),after=mesh(next);
      for(const key of ['pos','ind','norm','uv','panes','paneNormals','lPos','lNorm','lUv','lOrigin','lInd'])
        if(before[key]||after[key])assert.deepEqual(after[key],before[key],k+' '+key);
      assert.equal(after.surface.byteLength,before.surface.byteLength);
      for(let i=0;i<after.surface.length;i+=4){
        if(after.surface[i+3]===HOUSE_FROST_TAG){frost++;continue;}
        assert.equal(after.surface[i],before.surface[i]);
        assert.equal(after.surface[i+1],before.surface[i+1]);
        assert.equal(after.surface[i+2],before.surface[i+2]);
        assert.equal(after.surface[i+3],before.surface[i+3]);
      }
      verts+=after.pos.length/3;tris+=after.ind.length/3;
      bytes+=Object.values(after).reduce((n,v)=>n+(v?.byteLength??0),0);
    }
    assert.ok(frost>0);
    console.log(JSON.stringify({br,far,coarse,relief,verts,tris,bytes,frost}));
  }
});

// Match the solid render batch with front-face culling, and separately query
// the unchanged whole voxel wall. Test eyes on both sides of the real rear door.
for(const br of [false,true])test((br?'BR':'Creative')+' rear Shop lintel meets its visual wall without shrinking the open door',()=>{
  const {map,next}=prepared(br);
  const old=new Map(next);
  let markerCount=0;
  for(const [k,c] of next)if(c.data.includes(B.MERIDIAN_LINTEL)){
    old.set(k,{...c,data:c.data.map(v=>{
      if(v!==B.MERIDIAN_LINTEL)return v;
      markerCount++;return B.COBBLE;
    })});
  }
  assert.equal(markerCount,6);
  for(let x=184;x<=189;x++)assert.equal(read(next,x,23,83),B.MERIDIAN_LINTEL);
  for(const x of [186,187])for(let y=20;y<=22;y++)assert.equal(read(next,x,y,83),B.AIR);
  const views=[[187,21.62,87.5],[187,21.62,92.5],[186.5,21.62,85.5],[187.5,21.62,85.5],[187,21.62,78.5]];
  function assess(state){
    let bytes=0,tris=0,total=0,missed=0;
    const keys=['11,5','12,5','11,6','12,6'];
    const meshes=keys.map(k=>{
      const c=state.get(k),[x,z]=k.split(',').map(Number);
      const m=buildChunkGeometry(x,z,c.data,c.height,(...p)=>read(state,...p),false,false,new Map(),map.id,
        contourBorder(x,z,id=>state.get(id)?.data),br?2:0);
      bytes+=Object.values(m).reduce((n,v)=>n+(v?.byteLength??0),0);tris+=m.ind.length/3;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(m.pos,3));g.setIndex(new T.BufferAttribute(m.ind,1));
      return new T.Mesh(g,new T.MeshBasicMaterial());
    });
    const r=new T.Raycaster(),dir=new T.Vector3(),q=new T.Vector3();
    for(const camera of views){
      const eye=new T.Vector3(...camera);
      for(let x=186.1;x<187.98;x+=.12)for(let y=22.8;y<24.1;y+=.035){
        dir.set(x,y,83.5).sub(eye);
        const length=dir.length();
        dir.divideScalar(length);
        // Real wall check, ignoring only subvoxel number noise on the edge.
        let solid=false;
        for(let d=0;d<length+.78;d+=.008){
          q.copy(eye).addScaledVector(dir,d);
          if(read(state,Math.floor(q.x),Math.floor(q.y),Math.floor(q.z))){solid=true;break;}
        }
        if(!solid)continue;
        total++;
        r.set(eye,dir);r.far=length+1.1;
        if(!r.intersectObjects(meshes,false).length)missed++;
      }
      const from=new T.Vector3(187,21.62,camera[2]);
      r.set(from,new T.Vector3(0,0,camera[2]>83?-1:1));r.far=Math.abs(camera[2]-83.5)+1;
      assert.equal(r.intersectObjects(meshes,false).length,0,'real main opening remains visually open');
    }
    for(const m of meshes){m.geometry.dispose();m.material.dispose();}
    return {bytes,tris,total,missed};
  }
  const before=assess(old),after=assess(next);
  assert.equal(before.total,2900);
  assert.equal(after.total,before.total,'unchanged voxel rays');
  assert.ok(before.missed>=160);
  assert.ok(after.missed<=1,JSON.stringify({before,after}));
  assert.ok(after.tris-before.tris<=6);
  assert.ok(after.bytes-before.bytes<=456);
  console.log(JSON.stringify({br,lintel:{before,after}}));
});
