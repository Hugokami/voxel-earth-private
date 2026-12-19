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
  appliedBrMeridianRowhouse,sameBrMeridianRowhouse,meridianRowhouseLanding} from './js/meridian-br-rowhouse.js';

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
const stock=base(),original=active(stock),pilot=withBrMeridianRowhouse(stock,true);
const prepared=applyBrMeridianRowhouse(original,pilot);
function read(p,x,y,z){
  const col=p.get((x>>4)+','+(z>>4));
  return !col||y>=col.height?B.AIR:col.data[(x&15)+16*(z&15)+256*y];
}
function floor(p,x,z,ref=321){
  const wx=Math.floor(x),wz=Math.floor(z),c=p.get((wx>>4)+','+(wz>>4));
  return c?packedCarFloor(c.data,(wx&15)+16*(wz&15),ref,B):0;
}

test('Rowhouse BR pilot is disabled at release and preparation is opt-in and limited to one real chunk',()=>{
  assert.equal(BR_MERIDIAN_ROWHOUSE_PILOT,false);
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
  const next=withBrMeridianRowhouse(stock,true);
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
  const map=withBrMeridianRowhouse(stock,true);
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
