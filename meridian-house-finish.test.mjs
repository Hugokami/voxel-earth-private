import assert from 'node:assert/strict';
import test from 'node:test';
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
      assert.equal(cells.includes(B.MERIDIAN_FROST),false,name));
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
