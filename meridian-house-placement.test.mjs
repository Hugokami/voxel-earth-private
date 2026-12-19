import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {B,CHUNK} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {reshapeCompounds} from './js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';
import {withMeridianEast,prepareMeridianEast} from './js/br-meridian-east.js';
import {withBrEntryways,prepareBrEntryways,isBrEntrywayDoor} from './js/br-entryways.js';
import {prepareMeridianDoors} from './js/meridian-doors.js';
import {creativeExpandedConfig,createCreativeApron} from './js/creative-expanded-terrain.js';
import {edgeColumns} from './js/architecture.js';
import {doorway} from './js/room-layout.js';
import {sameCreativeMeridianShop,withCreativeMeridianShop,applyCreativeMeridianShop} from './js/meridian-shop-world.js';
import {
  MERIDIAN_HOUSE_SURVEY_REVISION as revision,MERIDIAN_HOUSE_SURVEY,prepareMeridianHousePlacements,
  createMeridianHousePlacementAdapter
} from './js/meridian-house-placement.js';

const meridian=BR_MAPS.find(m=>m.id==='cheminecraft');
const site={id:'synthetic-row',kit:'rowhouse',x:-210,y:19,z:-72,turn:0,revision,
  roadPath:[[-206,-73],[-206,-74],[-206,-75]]};
const opts={mode:'creative',enabled:true,siteIds:[site.id]};
const key=(x,z)=>Math.floor(x/CHUNK)+','+Math.floor(z/CHUNK);
const index=(x,y,z)=>(x&15)+(z&15)*CHUNK+y*256;
const makeGround=(varSite=site)=>{
  const chunks=new Map();
  const x0=Math.floor(varSite.x/16),z0=Math.floor(varSite.z/16);
  for(let cx=x0-1;cx<=x0+2;cx++)for(let cz=z0-1;cz<=z0+2;cz++){
    const data=new Uint8Array(20*256);
    data.fill(B.STONE,0,19*256);
    data.fill(B.GRASS,19*256);
    chunks.set(cx+','+cz,{height:20,data});
  }
  const [rx,rz]=varSite.roadPath.at(-1);
  chunks.get(key(rx,rz)).data[index(rx,19,rz)]=B.ASPHALT;
  return chunks;
};
function read(chunks,x,y,z){
  const c=chunks.get(key(x,z));
  return y<c.height?c.data[index(x,y,z)]:B.AIR;
}
function write(chunks,x,y,z,block){
  const k=key(x,z),source=chunks.get(k);
  const height=Math.max(source.height,y+1),data=new Uint8Array(height*256);
  data.set(source.data);data[index(x,y,z)]=block;
  chunks.set(k,{height,data});
}
const prepare=createMeridianHousePlacementAdapter([site]);

test('stock Creative, BR, mismatched packs and unknown unproven requests keep original references and bytes',()=>{
  const chunks=makeGround(),snapshot=new Map([...chunks].map(([k,v])=>[k,v.data.slice()]));
  for(const result of [
    prepareMeridianHousePlacements(chunks,meridian,opts),
    prepare(chunks,meridian,{...opts,enabled:false}),
    prepare(chunks,meridian,{...opts,mode:'battle-royale'}),
    prepare(chunks,{...meridian,brEntrywaysRevision:1},opts),
    prepare(chunks,{...meridian,id:'oldvale'},opts),
    prepare(chunks,{...meridian,packUrl:'other.glb'},opts),
    prepare(chunks,meridian,{...opts,siteIds:[site.id,'not-surveyed']}),
  ]){
    assert.equal(result.chunks,chunks);
    assert.deepEqual(result.portals,[]);
    assert.deepEqual(result.placed,[]);
  }
  for(const [k,v] of chunks)assert.deepEqual(v.data,snapshot.get(k));
});

test('explicit opt-in copies only touched source chunks, keeps street and old strata, and reports real open doors',()=>{
  const chunks=makeGround(),snapshot=new Map([...chunks].map(([k,v])=>[k,v.data.slice()]));
  const result=prepare(chunks,meridian,opts);
  assert.equal(result.reason,null);
  assert.notEqual(result.chunks,chunks);
  assert.deepEqual(result.placed,[{id:site.id,kit:'rowhouse',x:site.x,y:site.y,z:site.z,width:9,depth:13}]);
  assert.equal(result.portals.length,1);
  const [door]=result.portals;
  assert.equal(door.id,'meridian-kit/synthetic-row/0');
  assert.equal(door.behavior,'open');
  assert.deepEqual(door.cells,[[-206,20,-72],[-205,20,-72]]);
  assert.equal(read(result.chunks,-206,20,-72),B.AIR);
  assert.notEqual(read(result.chunks,-210,20,-70),B.AIR);
  assert.equal(read(result.chunks,-206,19,-75),B.ASPHALT);
  assert.equal(read(result.chunks,-210,18,-70),B.STONE);
  let changed=0;
  for(const [k,v] of chunks){
    assert.deepEqual(v.data,snapshot.get(k));
    if(result.chunks.get(k)!==v)changed++;
  }
  assert.ok(changed>0&&changed<chunks.size);
});

test('stale approach, missing support, traffic surface and overlap abort the whole batch',()=>{
  for(const [x,y,z,tile] of [
    [-206,19,-75,B.GRASS], // fails final road terrain
    [-206,20,-74,B.BRICK], // two-metre approach strip
    [-208,18,-69,B.AIR],   // floating thin top instead of real backing
    [-210,19,-65,B.ASPHALT], // a road under the planned house
    [-209,20,-69,B.CURTAIN_GLASS], // existing elevation/solid
  ]){
    const chunks=makeGround();
    write(chunks,x,y,z,tile);
    const r=prepare(chunks,meridian,opts);
    assert.ok(r.reason,JSON.stringify([x,y,z,tile]));
    assert.equal(r.chunks,chunks);
  }
  const chunks=makeGround();
  const overlap={...site,id:'stale-neighbour'};
  const r=createMeridianHousePlacementAdapter([site,overlap])(chunks,meridian,{...opts,siteIds:[site.id,overlap.id]});
  assert.equal(r.reason,'protected cell');
  assert.equal(r.chunks,chunks);
});

test('authoritative BR landmarks and loot are protected even if candidate map omits its metadata',()=>{
  const [cx,cz]=meridian.lootZones[0];
  const nearby={...site,id:'bad-loot-lot',x:cx,z:cz,roadPath:[[cx+4,cz-1],[cx+4,cz-2]]};
  const chunks=makeGround(nearby);
  const result=createMeridianHousePlacementAdapter([nearby])(chunks,
    {id:meridian.id,packUrl:meridian.packUrl},{...opts,siteIds:[nearby.id]});
  assert.equal(result.reason,'protected cell');
  assert.equal(result.chunks,chunks);
});

function readMeridianPack(){
  const bytes=gunzipSync(readFileSync(new URL('./assets/br_cheminecraft.bin.gz',import.meta.url)));
  assert.equal(bytes.readUInt32LE(0),0x5856434D);
  const chunks=new Map(),x0=bytes.readInt32LE(4),z0=bytes.readInt32LE(8);
  const width=bytes.readUInt32LE(12),depth=bytes.readUInt32LE(16);
  for(let z=0,o=24;z<depth;z++)for(let x=0;x<width;x++){
    const height=bytes.readUInt16LE(o);o+=2;
    chunks.set((x0+x)+','+(z0+z),{height,data:Uint8Array.from(bytes.subarray(o,o+height*256))});
    o+=height*256;
  }
  return chunks;
}

test('actual packed Shop pilot applies only after the existing Creative road preparation, within its exact lot',()=>{
  assert.equal(MERIDIAN_HOUSE_SURVEY.length,1);
  const pilot=MERIDIAN_HOUSE_SURVEY[0],chunks=readMeridianPack();
  assert.deepEqual([pilot.id,pilot.x,pilot.y,pilot.z,pilot.turn],['glass-verge-shop',181,19,83,2]);
  const allowed={mode:'creative',enabled:true,siteIds:[pilot.id]};
  const raw=prepareMeridianHousePlacements(chunks,meridian,allowed);
  assert.equal(raw.reason,'surveyed road access missing');
  assert.equal(raw.chunks,chunks);
  reshapeCompounds(chunks,meridian,B);
  assert.ok(prepareBrServiceRoad(chunks,meridian,B)?.road);
  assert.ok(prepareBrDrivingRoads(chunks,meridian,B).length);
  assert.equal(prepareMeridianHousePlacements(chunks,meridian,{...allowed,mode:'battle-royale'}).chunks,chunks);
  assert.equal(prepareMeridianHousePlacements(chunks,meridian,{mode:'creative',siteIds:[pilot.id]}).chunks,chunks);
  const result=prepareMeridianHousePlacements(chunks,meridian,allowed);
  assert.equal(result.reason,null);
  assert.equal(result.placed.length,1);
  assert.deepEqual(result.portals.map(p=>p.cells),[[[187,20,97],[186,20,97]],[[187,20,83],[186,20,83]]]);
  let changed=0;
  for(const [k,v] of chunks){
    const clone=result.chunks.get(k);
    if(clone===v)continue;
    changed++;
    assert.notEqual(clone.data,v.data);
    const [cx,cz]=k.split(',').map(Number);
    for(let i=0;i<clone.data.length;i++)if(clone.data[i]!==(v.data[i]??B.AIR)){
      const x=cx*16+(i&15),z=cz*16+((i>>4)&15),y=i>>8;
      assert.ok(x>=181&&x<=193&&z>=83&&z<=97&&y>=19&&y<=35,[x,y,z]);
    }
  }
  assert.equal(changed,4);
  for(const [x,z] of [...pilot.roadPath,...pilot.secondaryRoadPaths[0]])
    for(let y=18;y<=22;y++)assert.equal(read(result.chunks,x,y,z),read(chunks,x,y,z));
});

function nativeMeridianPack(map){
  const chunks=readMeridianPack();
  reshapeCompounds(chunks,map,B);
  prepareBrServiceRoad(chunks,map,B);
  prepareBrDrivingRoads(chunks,map,B);
  if(map.eastDistrict)assert.ok(prepareMeridianEast(chunks,map,B));
  if(map.brEntrywaysRevision)map.brOpenEntries=prepareBrEntryways(chunks,map,B);
  prepareMeridianDoors(chunks,map);
  return chunks;
}

test('native Creative authority, open portals, and prepared cache reflect what actually installed',()=>{
  const stock=creativeExpandedConfig(meridian),creative=withCreativeMeridianShop(stock),next=withCreativeMeridianShop(stock);
  const br=withBrEntryways(withMeridianEast({...meridian,brFacade:true}));
  assert.equal(withCreativeMeridianShop(meridian),meridian);
  assert.equal(withCreativeMeridianShop(br),br);
  assert.notEqual(creative,stock);
  assert.deepEqual(creative,stock,'authorization is not a property carried through saves');
  const serialized=JSON.parse(JSON.stringify(creative));
  assert.ok(sameCreativeMeridianShop(stock,serialized));
  assert.ok(!sameCreativeMeridianShop(creative,next));

  const chunks=nativeMeridianPack(creative);
  assert.equal(applyCreativeMeridianShop(chunks,serialized),chunks,'a round-tripped config has no authorization');
  assert.equal(applyCreativeMeridianShop(chunks,br),chunks);
  const after=applyCreativeMeridianShop(chunks,creative);
  assert.notEqual(after,chunks);
  assert.ok(sameCreativeMeridianShop(creative,next));
  assert.ok(!sameCreativeMeridianShop(creative,stock));
  assert.ok(!sameCreativeMeridianShop(creative,br));
  assert.ok(!sameCreativeMeridianShop(br,creative));
  const alteredProfile=withCreativeMeridianShop({...stock,borderY:stock.borderY+1});
  assert.ok(!sameCreativeMeridianShop(creative,alteredProfile));
  assert.equal(stock.brOpenEntries,undefined);
  assert.equal(br.brOpenEntries,undefined);
  assert.equal(creative.brOpenEntries.length,2);
  assert.deepEqual(creative.brOpenEntries.map(v=>[v.y,v.x,v.z,v.nx,v.nz,v.width,v.height]),
    [[20,186.5,97,0,1,2,3],[20,186.5,83,0,-1,2,3]]);
  const readDoor=(x,y,z)=>read(after,x,y,z);
  for(const z of [97,83]){
    for(const x of [186,187])for(let y=20;y<=22;y++)for(let d=-1;d<=1;d++)
      assert.equal(readDoor(x,y,z+d),B.AIR,'real clear threshold and approach');
    const detected=doorway(186,20,z,1,0,readDoor);
    if(detected)assert.ok(isBrEntrywayDoor(creative,detected));
    // Stock stone thresholds may skip detection entirely. If a later edit
    // makes a valid leaf here, only this exact authored aperture is excluded.
    const possible={x:187,y:20,z:z+.5,ax:1,az:0,width:2};
    assert.ok(isBrEntrywayDoor(creative,possible));
    assert.ok(!isBrEntrywayDoor(creative,{...possible,z:possible.z+2}));
  }

  const changed=nativeMeridianPack(creative);
  write(changed,190,20,92,B.CURTAIN_GLASS);
  assert.equal(applyCreativeMeridianShop(changed,creative),changed,'unexpected occupied lot leaves composed map intact');
  assert.deepEqual(creative.brOpenEntries,[]);
  assert.ok(!sameCreativeMeridianShop(creative,next),'fallback must not masquerade as a successful Shop cache');
});

test('actual chunk worker sees the surveyed Shop only in Creative, and returns byte-exact native BR after switching',async()=>{
  const creative=withCreativeMeridianShop(creativeExpandedConfig(meridian));
  const br=withBrEntryways(withMeridianEast({...meridian,brFacade:true}));
  const stockCreative=nativeMeridianPack(creative);
  const authored=applyCreativeMeridianShop(stockCreative,creative);
  const stockBr=nativeMeridianPack(br);
  const unchangedBr=applyCreativeMeridianShop(stockBr,br);
  assert.equal(unchangedBr,stockBr);
  const place=[181,21,90];
  assert.notEqual(read(authored,...place),B.AIR);
  assert.equal(read(stockCreative,...place),B.AIR);
  assert.equal(read(stockBr,...place),B.AIR);
  const previous=globalThis.self,posts=[];
  globalThis.self={postMessage:message=>posts.push(message)};
  try{
    await import('./js/chunk-worker.js');
    const send=data=>globalThis.self.onmessage({data});
    const build=(map,pack,cx,cz)=>{
      send({type:'build',cx,cz,lodFar:false,lodCoarse:false,region:map.id,brFacade:map.brFacade,
        imported:pack.get(cx+','+cz).data.slice(),edges:edgeColumns(cx,cz,k=>pack.get(k)?.data)});
      const r=posts.shift();
      assert.equal(r.type,'built');
      assert.ok(r.geo.pos.length>0);
      return r.data;
    };
    send({type:'customMap',active:true,borderY:creative.borderY,waterY:creative.waterY,borderBlock:creative.borderBlock});
    send({type:'creativeApron',apron:createCreativeApron(creative,stockCreative)});
    for(const k of ['11,5','12,5','11,6','12,6']){
      const [cx,cz]=k.split(',').map(Number);
      assert.deepEqual(build(creative,authored,cx,cz),authored.get(k).data);
    }
    send({type:'customMap',active:true,borderY:br.borderY,waterY:br.waterY,borderBlock:br.borderBlock});
    for(const k of ['11,5','12,5','11,6','12,6']){
      const [cx,cz]=k.split(',').map(Number);
      assert.deepEqual(build(br,unchangedBr,cx,cz),stockBr.get(k).data);
    }
    assert.ok(br.brOpenEntries.every(e=>!e.id.startsWith('meridian-kit/')));
  }finally{globalThis.self=previous;}
});
