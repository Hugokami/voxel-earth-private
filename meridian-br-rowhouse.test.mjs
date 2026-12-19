import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {B} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {fleetSites} from './js/fleet-sites.js';
import {reshapeCompounds} from './js/footprints.js';
import {prepareBrDrivingRoads,prepareBrServiceRoad,MERIDIAN_LOOP} from './js/br-service-road.js';
import {withMeridianEast,prepareMeridianEast,QUAY_CURB} from './js/br-meridian-east.js';
import {withBrEntryways,prepareBrEntryways,isBrEntrywayDoor} from './js/br-entryways.js';
import {prepareMeridianDoors} from './js/meridian-doors.js';
import {brCarSupport,packedCarFloor} from './js/br-car-support.js';
import {BR_MERIDIAN_ROWHOUSE_PILOT,withBrMeridianRowhouse,applyBrMeridianRowhouse,
  appliedBrMeridianRowhouse,appliedBrMeridianHouses,sameBrMeridianRowhouse,meridianRowhouseLanding} from './js/meridian-br-rowhouse.js';
import {BR_MERIDIAN_HOUSE_SURVEYS} from './js/meridian-br-housing.js';
import {MERIDIAN_HOUSE_KITS,orientMeridianHouse} from './js/meridian-house-kit.js';

const source=BR_MAPS.find(m=>m.id==='cheminecraft'),base=()=>withBrEntryways(
  withMeridianEast({...source,...fleetSites[source.id],brFacade:true}));
const voxels=gunzipSync(readFileSync(new URL(source.packUrl,import.meta.url)));
function active(map){
  const bytes=Buffer.from(voxels),chunks=new Map();
  const x0=bytes.readInt32LE(4),z0=bytes.readInt32LE(8),w=bytes.readUInt32LE(12),d=bytes.readUInt32LE(16);
  let i=24;
  for(let z=0;z<d;z++)for(let x=0;x<w;x++){
    const h=bytes.readUInt16LE(i);i+=2;
    chunks.set((x+x0)+','+(z+z0),{height:h,data:bytes.subarray(i,i+h*256)});i+=h*256;
  }
  reshapeCompounds(chunks,map,B);
  prepareBrServiceRoad(chunks,map,B);
  prepareBrDrivingRoads(chunks,map,B);
  assert.ok(prepareMeridianEast(chunks,map,B));
  map.brOpenEntries=prepareBrEntryways(chunks,map,B);
  assert.equal(prepareMeridianDoors(chunks,map),10);
  return chunks;
}
const stock=base(),original=active(stock),pilot=withBrMeridianRowhouse(stock,true,{remaining:false});
const prepared=applyBrMeridianRowhouse(original,pilot);
function read(p,x,y,z){
  const col=p.get((x>>4)+','+(z>>4));
  return !col||y>=col.height?B.AIR:col.data[(x&15)+16*(z&15)+256*y];
}
function floor(p,x,z,ref=321){
  const wx=Math.floor(x),wz=Math.floor(z),c=p.get((wx>>4)+','+(wz>>4));
  return c?packedCarFloor(c.data,(wx&15)+16*(wz&15),ref,B):0;
}

test('enabled BR rollout still requires one local capability and is limited to one real chunk',()=>{
  assert.equal(BR_MERIDIAN_ROWHOUSE_PILOT,true);
  assert.equal(withBrMeridianRowhouse(stock),stock);
  assert.equal(withBrMeridianRowhouse({...stock,creativeApron:{kind:'packed'}},true).creativeApron.kind,'packed');
  assert.strictEqual(applyBrMeridianRowhouse(original,stock),original);
  assert.equal(appliedBrMeridianRowhouse(pilot),true);
  assert.deepEqual([...prepared].filter(([k,c])=>c!==original.get(k)).map(([k])=>k),['11,4']);
  let delta=0;
  for(let x=183;x<192;x++)for(let z=66;z<79;z++)for(let y=19;y<=32;y++)
    if(read(original,x,y,z)!==read(prepared,x,y,z))delta++;
  assert.equal(delta,789);
  assert.equal(read(original,187,19,100),QUAY_CURB);
  assert.equal(read(prepared,187,19,100),QUAY_CURB);
  assert.equal(read(prepared,180,19,101),B.ASPHALT);
  assert.deepEqual(pilot.brOpenEntries.slice(0,2),stock.brOpenEntries);
  assert.equal(pilot.brOpenEntries.length,3);
  assert.ok(isBrEntrywayDoor(pilot,{x:187,y:20,z:78.5,width:2,ax:1}));
  const next=withBrMeridianRowhouse(stock,true,{remaining:false});
  assert.equal(appliedBrMeridianRowhouse(next),false);
  assert.equal(sameBrMeridianRowhouse(pilot,next),true);
  assert.equal(appliedBrMeridianRowhouse(next),true);
  assert.equal(sameBrMeridianRowhouse(pilot,stock),false);
});

test('stale perimeter and a protected active loot region each decline the optional pack atomically',()=>{
  const blocked=new Map(original),key=(181>>4)+','+(64>>4),old=blocked.get(key);
  const data=new Uint8Array(Math.max(old.height,21)*256);
  data.set(old.data);data[(181&15)+(64&15)*16+20*256]=B.CHEST;
  blocked.set(key,{...old,height:data.length/256,data});
  const map=withBrMeridianRowhouse(stock,true,{remaining:false});
  assert.strictEqual(applyBrMeridianRowhouse(blocked,map),blocked);
  assert.equal(appliedBrMeridianRowhouse(map),false);
  assert.equal(sameBrMeridianRowhouse(map,withBrMeridianRowhouse(stock,true)),false);
  const occupied=withBrMeridianRowhouse({...stock,lootZones:[[187,72,1,1],...stock.lootZones]},true);
  assert.strictEqual(applyBrMeridianRowhouse(original,occupied),original);
  assert.equal(appliedBrMeridianRowhouse(occupied),false);
});

test('native loot ground, parked vehicle supports and East Service Loop do not change',()=>{
  for(const [x,z,s] of stock.lootZones)for(let u=x-s;u<=x+s+1;u++)for(let v=z-s;v<=z+s;v++)
    assert.equal(floor(prepared,u,v),floor(original,u,v));
  const on=(vox,x,z,y)=>brCarSupport(stock,x,z,y,(a,b,c)=>floor(vox,a,b,c));
  for(const [x,z] of [...stock.carSpots,...Object.values(stock.rareSpawns).map(p=>[p.x,p.z])]){
    const y=floor(original,x,z);
    assert.deepEqual(on(prepared,x,z,y),on(original,x,z,y));
  }
  const {bend,middle,radius,join}=MERIDIAN_LOOP;
  const loop=[
    ...Array.from({length:37},(_,i)=>i*Math.PI/36).map(a=>[bend+radius*Math.sin(a),middle-radius*Math.cos(a)]),
    ...Array.from({length:53},(_,i)=>join+i*.58).flatMap(x=>[[x,middle-radius],[x,middle+radius]])
  ];
  for(const [x,z] of loop){
    const stockSupport=on(original,x,z,20);
    assert.ok(stockSupport);
    assert.deepEqual(on(prepared,x,z,20),stockSupport);
  }
});

// CPU execution uses the production bot motion and an offline visual stand-in.
const {createBRBotSystem}=await import('./js/br-bots.js');
function botSystem(p){
  return createBRBotSystem({scene:new T.Scene(),interior:null,groundY:(x,z,y)=>floor(p,x,z,y),raycastDir:()=>null});
}
function run(map,xx,zz,gx,gz){
  const botSys=botSystem(prepared);
  botSys.spawnMatchBots(1,7,map,false);
  const b=botSys.bots[0];
  b.aboard=b.skydiving=false;b.pos.set(xx,20,zz);b.cellX=b.cellZ=NaN;b.floor=20;
  const center={x:gx,z:gz,r:12},zone={cur:center,next:center},player={x:200,y:20,z:60,alive:false};
  const outside=({cur},x,z)=>Math.hypot(x-cur.x,z-cur.z)>cur.r;
  let prevX=xx,prevZ=zz,maxStep=0,solid=0,entryTime=null;
  for(let i=0;i<900;i++){
    botSys.update(1/60,(i+1)/60,player,zone,[],null,outside,0,1,null);
    const {x,y,z}=b.pos;
    maxStep=Math.max(maxStep,Math.hypot(x-prevX,z-prevZ));prevX=x;prevZ=z;
    for(let u=Math.floor(x-.23);u<=Math.floor(x+.23);u++)
      for(let v=Math.floor(z-.23);v<=Math.floor(z+.23);v++)
        if(read(prepared,u,Math.floor(y),v)||read(prepared,u,Math.floor(y+1.61),v))solid++;
    if(!outside(zone,x,z)){entryTime=(i+1)/60;break;}
  }
  botSys.clear();
  return {entryTime,maxStep,solid,finalX:prevX,finalZ:prevZ};
}
test('actual outside-zone bot detours from four sides without clipping or teleporting',()=>{
  const stalled=run(stock,198.5,72.5,170.5,72.5);
  assert.equal(stalled.entryTime,null);
  assert.ok(stalled.finalX>192&&stalled.finalX<192.1);
  for(const pos of [[198.5,72.5,170.5,72.5],[176.5,72.5,203.5,72.5],
    [187.5,59.5,187.5,92.5],[187.5,85.5,187.5,53.5],[192.25,72.5,170.5,72.5],[187,72.5,204.5,72.5]]){
    const proof=run(pilot,...pos);
    assert.ok(proof.entryTime>3&&proof.entryTime<8,JSON.stringify({pos,proof}));
    assert.ok(proof.maxStep<=.071,JSON.stringify({pos,proof}));
    assert.equal(proof.solid,0,JSON.stringify({pos,proof}));
  }
});

test('only original roof-bound bot landings are redirected, after all seeded placements',()=>{
  function roster(vox,map,seed){
    const sys=botSystem(vox);sys.spawnMatchBots(29,seed,map,true);
    const rows=sys.bots.map(b=>[b.id,b.landingX,b.landingY,b.landingZ]);sys.clear();return rows;
  }
  for(const seed of [12,20,38]){
    const a=roster(original,stock,seed),b=roster(prepared,stock,seed),c=roster(prepared,pilot,seed);
    assert.equal(c.length,29);
    let changed=0;
    for(let i=0;i<a.length;i++){
      const [id,x,y,z]=b[i];
      assert.deepEqual([id,x,z],[a[i][0],a[i][1],a[i][3]]);
      if(x<183||x>=192||z<66||z>=79){
        assert.deepEqual(c[i],a[i]);continue;
      }
      assert.ok(y>=30);
      assert.equal(c[i][0],id);
      assert.equal(c[i][2],20);
      assert.equal(floor(prepared,c[i][1],c[i][3]),20);
      assert.ok(Math.hypot(c[i][1]-x,c[i][3]-z)<=7);
      changed++;
    }
    assert.equal(changed,1);
  }
  assert.equal(meridianRowhouseLanding(190,70,32,()=>19),null,'no ground substitution away from surveyed elevation');
});


const district=withBrMeridianRowhouse(stock,true,{remaining:true});
const housing=applyBrMeridianRowhouse(original,district);

test('exact Meridian district installs four surveyed footprints and six passive portals only',()=>{
  const plots=appliedBrMeridianHouses(district);
  assert.deepEqual(plots.map(p=>p.kit),['rowhouse','shop','courtyard','corner']);
  assert.deepEqual(district.brOpenEntries.slice(0,2),stock.brOpenEntries);
  assert.equal(district.brOpenEntries.length,8);
  assert.ok(Object.isFrozen(plots)&&plots.every(p=>Object.isFrozen(p)&&Object.isFrozen(p.openings)));
  assert.deepEqual([...housing].filter(([k,c])=>c!==original.get(k)).map(([k])=>k),
    ['10,4','11,4','10,5','11,5','12,5','13,5','11,6','12,6']);
  const plans=BR_MERIDIAN_HOUSE_SURVEYS.map(s=>orientMeridianHouse(
    MERIDIAN_HOUSE_KITS.find(k=>k.id===s.kit),s.x,s.y,s.z,s.turn));
  const changed=[0,0,0,0];
  for(const [k,after] of housing){
    const before=original.get(k);
    if(before===after)continue;
    const [cx,cz]=k.split(',').map(Number);
    for(let i=0;i<after.data.length;i++){
      const earlier=before.data[i]??B.AIR,now=after.data[i];
      if(earlier===now)continue;
      const x=cx*16+(i&15),z=cz*16+((i>>4)&15),y=i>>8;
      const index=plans.findIndex(p=>p.voxel(x,y,z)===now);
      assert.ok(index>=0,JSON.stringify({x,y,z,earlier,now}));
      assert.ok(y===19||earlier===B.AIR,'native solid above the old ground may not be overwritten');
      changed[index]++;
    }
  }
  assert.equal(changed[0],789);
  assert.equal(changed.reduce((a,b)=>a+b,0),4806);
  for(const plot of plots)for(const opening of plot.openings){
    assert.equal(opening.cells.length,2);
    assert.equal(opening.height,3);
    assert.ok(isBrEntrywayDoor(district,{x:opening.x,y:20,z:opening.z,width:2,ax:Math.abs(opening.nz)}));
    for(const [x,y,z] of opening.cells)for(let h=0;h<3;h++)assert.equal(read(housing,x,y+h,z),B.AIR);
  }
  assert.equal(plots[2].roofAt(171.5,76.5),null,'open-sky court is not a roof');
  assert.equal(plots[3].roofAt(204.5,89.5),38);
  assert.equal(plots[3].perimeter.closed,false);
  assert.deepEqual(plots[3].perimeter.nodes.at(-1),{x:212.5,z:95.5});
  for(let x=208;x<=220;x++)for(let y=18;y<=22;y++)assert.equal(read(housing,x,y,96),read(original,x,y,96));
  assert.equal(read(housing,212,20,96),B.STEEL);
});

test('full pilot preserves all surveyed door walks and native loot/traffic supports',()=>{
  for(const site of BR_MERIDIAN_HOUSE_SURVEYS)
    for(const roadPath of [site.roadPath,...site.secondaryRoadPaths]){
      for(const [x,z] of roadPath){
        assert.equal(floor(housing,x,z),20);
        for(let y=18;y<=22;y++)assert.equal(read(housing,x,y,z),read(original,x,y,z));
      }
      const [x,z]=roadPath.at(-1);
      assert.equal(read(housing,x,19,z),B.ASPHALT);
    }
  for(const [x,z,s] of stock.lootZones)for(let u=x-s;u<=x+s+1;u++)for(let v=z-s;v<=z+s;v++)
    assert.equal(floor(housing,u,v),floor(original,u,v));
  for(const [x,z,y] of stock.interiorLootSpots)for(let h=Math.floor(y)-1;h<=y+2;h++)
    assert.equal(read(housing,Math.floor(x),h,Math.floor(z)),read(original,Math.floor(x),h,Math.floor(z)));
  const on=(p,x,z,y)=>brCarSupport(stock,x,z,y,(a,b,c)=>floor(p,a,b,c));
  for(const [x,z] of [...stock.carSpots,...Object.values(stock.rareSpawns).map(p=>[p.x,p.z])]){
    const y=floor(original,x,z);
    assert.deepEqual(on(housing,x,z,y),on(original,x,z,y));
  }
  for(const [x,z] of [[169.5,104.5],[180.5,104.5],[187.5,104.5],[194.5,114.5],[192.5,102.5],[202.5,104.5]]){
    assert.ok(on(original,x,z,20));
    assert.deepEqual(on(housing,x,z,20),on(original,x,z,20));
  }
});

function modifiedCell(chunks,x,y,z,id){
  const out=new Map(chunks),key=(x>>4)+','+(z>>4),old=out.get(key);
  const data=new Uint8Array(Math.max(old.height,y+1)*256);data.set(old.data);
  data[(x&15)+(z&15)*16+y*256]=id;
  out.set(key,{...old,data,height:data.length/256});
  return out;
}

test('stale additional sites retain the exact working Rowhouse and never reuse failed full warm cache',()=>{
  const next=withBrMeridianRowhouse(stock,true,{remaining:true});
  assert.ok(sameBrMeridianRowhouse(district,next));
  assert.strictEqual(appliedBrMeridianHouses(next),appliedBrMeridianHouses(district));
  assert.equal(sameBrMeridianRowhouse(district,withBrMeridianRowhouse(stock,true,{remaining:false})),false);
  for(const [x,y,z] of [[186,23,83],[170,23,83],[198,23,88]]){
    const scratched=modifiedCell(original,x,y,z,B.CHEST);
    const full=withBrMeridianRowhouse({...stock,brOpenEntries:district.brOpenEntries},true,{remaining:true});
    const row=withBrMeridianRowhouse(stock,true,{remaining:false});
    const backed=applyBrMeridianRowhouse(scratched,full),rowOnly=applyBrMeridianRowhouse(scratched,row);
    assert.deepEqual(full.brOpenEntries,row.brOpenEntries,'no stale passive threshold or runtime AI metadata');
    assert.deepEqual(appliedBrMeridianHouses(full).map(p=>p.kit),['rowhouse']);
    assert.equal(sameBrMeridianRowhouse(full,withBrMeridianRowhouse(stock,true,{remaining:true})),false);
    assert.equal(read(backed,x,y,z),B.CHEST);
    for(const [k,d] of backed)assert.deepEqual(d.data,rowOnly.get(k).data);
  }
  const damaged=modifiedCell(original,181,19,64,B.ASPHALT);
  const row=withBrMeridianRowhouse(stock,true,{remaining:false});
  assert.strictEqual(applyBrMeridianRowhouse(damaged,row),damaged,'legacy Rowhouse perimeter refuses new unsupported paint');
});
