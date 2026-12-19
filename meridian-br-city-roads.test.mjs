import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {B} from './js/world.js';
import {BR_MAPS} from './js/custom-maps.js';
import {fleetSites} from './js/fleet-sites.js';
import {reshapeCompounds} from './js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './js/br-service-road.js';
import {withMeridianEast,prepareMeridianEast,QUAY_CURB} from './js/br-meridian-east.js';
import {withBrEntryways,prepareBrEntryways} from './js/br-entryways.js';
import {prepareMeridianDoors} from './js/meridian-doors.js';
import {BR_MERIDIAN_ROWHOUSE_PILOT,withBrMeridianRowhouse,applyBrMeridianRowhouse,appliedBrMeridianHouses} from './js/meridian-br-rowhouse.js';
import {brCarSupport} from './js/br-car-support.js';
import {MERIDIAN_BR_CITY_STREETS,withMeridianCityRoads,applyMeridianCityRoads,sameMeridianCityRoads,appliedMeridianCityRoads}
  from './js/meridian-br-city-roads.js';

const city=BR_MAPS.find(m=>m.id==='cheminecraft');
const raw=gunzipSync(readFileSync(new URL(city.packUrl,import.meta.url)));
const config=()=>withBrMeridianRowhouse(withBrEntryways(withMeridianEast({...city,...fleetSites[city.id],brFacade:true})),BR_MERIDIAN_ROWHOUSE_PILOT);
const base=config();
const packed=compose(base),stockHash=digest(packed);
const selected=withMeridianCityRoads(base),candidate=applyMeridianCityRoads(packed,selected,B);
const pavement=new Set([B.ASPHALT,B.ROAD_WHITE,B.ROAD_YELLOW,B.CROSSWALK,B.BIKE_LANE,QUAY_CURB]);

function compose(map){
  const bytes=Buffer.from(raw),chunks=new Map();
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
  return applyBrMeridianRowhouse(chunks,map);
}
function digest(chunks){
  const h=createHash('sha256');
  for(const [key,col] of chunks)h.update(key).update(col.data);
  return h.digest('hex');
}
function block(chunks,x,y,z){
  const c=chunks.get((x>>4)+','+(z>>4));
  return c?.data[(x&15)+16*(z&15)+256*y]??B.AIR;
}
function highest(chunks,x,z){
  const c=chunks.get((x>>4)+','+(z>>4));
  let y=c?.height??0;
  while(y&&block(chunks,x,y-1,z)===B.AIR)y--;
  return y;
}
function line([x,z],[u,v]){
  const xx=Math.sign(u-x),zz=Math.sign(v-z),pts=[[x,z]];
  while(x!==u||z!==v){x+=xx;z+=zz;pts.push([x,z]);}
  return pts;
}
function surface(chunks,x,z){
  const h=highest(chunks,x,z);
  return [h,block(chunks,x,h-1,z)];
}

test('Meridian roads add pavement without changing original roads, walls, doors, props, shoreline or map markers',()=>{
  const audit=appliedMeridianCityRoads(selected);
  assert.deepEqual(audit,{revision:1,streets:18,surveyedColumns:20017,painted:19692,filled:541,chunks:189});
  assert.equal(candidate.size,packed.size);
  assert.equal(digest(packed),stockHash);
  for(const key of packed.keys())assert.ok(candidate.has(key));
  for(const field of ['pois','lootZones','brOpenEntries','eastDistrict'])assert.strictEqual(base[field],selected[field]);
  // The road wrapper runs before first composition. Confirm this actual
  // signed house metadata was already present on the independently composed stock.
  assert.equal(appliedBrMeridianHouses(base).length,4);
  assert.deepEqual(surface(packed,135,20),[20,B.GRASS]);
  assert.ok(pavement.has(surface(candidate,135,20)[1]));
  assert.equal(block(candidate,208,20,96),block(packed,208,20,96));
  assert.equal(block(candidate,303,20,132),block(packed,303,20,132));
  const writes=new Set([B.ASPHALT,B.ROAD_YELLOW,B.ROAD_WHITE,B.STONE]);
  const unchanged=new Set([B.ASPHALT,B.ROAD_YELLOW,B.ROAD_WHITE,B.CROSSWALK,B.BIKE_LANE,QUAY_CURB,B.WATER]);
  let edits=0,raised=0,surfaces=0,extra=0;
  for(const [key,next] of candidate){
    const before=packed.get(key);
    if(before===next)continue;
    assert.equal(next.height,before.height);
    const changed=new Set();
    next.data.forEach((value,i)=>{
      if(value===before.data[i])return;
      edits++;changed.add(i&255);
      assert.ok(i>=17*256&&i<21*256,'never touch any overhanging/upper/lower terrain '+key);
      assert.ok(writes.has(value)&&!unchanged.has(before.data[i]),'never erase a prop, wall, old decorative road or water');
    });
    const [cx,cz]=key.split(',').map(Number);
    for(const i of changed){
      const x=cx*16+(i&15),z=cz*16+(i>>4),delta=highest(candidate,x,z)-highest(packed,x,z);
      assert.ok(delta>=0&&delta<=2);
      raised+=delta;extra+=Math.max(0,delta-1);surfaces++;
    }
  }
  assert.equal(surfaces,audit.painted);
  assert.equal(raised,audit.filled);
  assert.equal(edits,surfaces+extra);
});

test('all surveyed streets are a connected dry driveable network with ordinary grades and meet existing Quay and Quartz',()=>{
  const planned=new Set();
  for(const {name,width,turns} of MERIDIAN_BR_CITY_STREETS)for(let i=1;i<turns.length;i++){
    const horizontal=turns[i][0]!==turns[i-1][0];
    for(const [x,z] of line(turns[i-1],turns[i])){
      let previous;
      for(let v=-Math.floor((width-1)/2);v<=Math.floor(width/2);v++){
        const X=x+(horizontal?0:v),Z=z+(horizontal?v:0),[h,id]=surface(candidate,X,Z);
        assert.ok(pavement.has(id)&&h>=19&&h<=21&&(!previous||Math.abs(h-previous)<=1),name+' actual support '+X+','+Z);
        assert.equal(block(candidate,X,h,Z),B.AIR);
        assert.equal(block(candidate,X,h+1,Z),B.AIR);
        assert.equal(block(candidate,X,h+2,Z),B.AIR);
        planned.add(X+','+Z);
        previous=h;
      }
    }
  }
  const start='135,20',seen=new Set([start]),queue=[start];
  for(let i=0;i<queue.length;i++){
    const [x,z]=queue[i].split(',').map(Number);
    for(const [u,v] of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){
      const key=u+','+v;
      if(!planned.has(key)||seen.has(key))continue;
      assert.ok(Math.abs(highest(candidate,x,z)-highest(candidate,u,v))<=1);
      seen.add(key);queue.push(key);
    }
  }
  assert.equal(seen.size,planned.size);
  assert.equal(planned.size,appliedMeridianCityRoads(selected).surveyedColumns);
  const realFloor=(x,z)=>highest(candidate,Math.floor(x),Math.floor(z));
  for(const pos of [[135.5,20.5],[157.5,92.5],[-184.5,92.5],[-35.5,-76.5],[-78.5,-15.5],[156.5,105.5],[235.5,104.5],[-30.5,-19.5]]){
    const h=realFloor(...pos);assert.ok(brCarSupport(selected,...pos,h+.05,realFloor),'real steering support '+pos);
    assert.ok(pavement.has(block(candidate,Math.floor(pos[0]),h-1,Math.floor(pos[1]))),'paved join '+pos);
  }
  // These leave the authored overlay and remain continuous on the original packed avenues.
  for(const [first,last] of [[[157,105],[242,105]],[[-40,-19],[91,-19]]])
    for(const [x,z] of line(first,last))assert.ok(pavement.has(surface(candidate,x,z)[1]),'original road seam '+x+','+z);
});

test('a damaged road column leaves original buildings and roads byte-identical and cannot be warm cached',()=>{
  const old=new Map(packed),x=142,z=20,key=(x>>4)+','+(z>>4),col=old.get(key),data=new Uint8Array(Math.max(21,col.height)*256);
  data.set(col.data);
  data[(x&15)+16*(z&15)+256*20]=B.BRICK;
  old.set(key,{...col,data,height:data.length/256});
  const prior=digest(old),first=withMeridianCityRoads(config()),second=withMeridianCityRoads(config());
  assert.ok(applyMeridianCityRoads(old,first,B)===old,'one unsafe lane declines all pending writes');
  assert.equal(digest(old),prior);
  assert.equal(appliedMeridianCityRoads(first),null);
  assert.equal(sameMeridianCityRoads(first,second),false);
  assert.equal(sameMeridianCityRoads(selected,second),true);
  assert.strictEqual(appliedMeridianCityRoads(second),appliedMeridianCityRoads(selected));
  assert.equal(sameMeridianCityRoads(base,selected),false);
});

test('old map, Creative, user worlds, and Racing do not activate the Meridian BR road overlay',()=>{
  for(const map of [BR_MAPS[0],city,{...selected,creativeApron:{}},{...selected,circuit:{}},
    {...selected,packUrl:'saved-creative-pack'},{...selected,brFacade:false},{...selected,eastDistrict:null}]){
    assert.strictEqual(withMeridianCityRoads(map),map);
    assert.strictEqual(applyMeridianCityRoads(packed,map,B),packed);
  }
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  assert.match(main,/activeBrMap=withMeridianCityRoads\(withBrMeridianRowhouse\(activeBrMap/);
  assert.match(main,/applyMeridianCityRoads\(applyBrMeridianRowhouse\(applyCreativeMeridianShop\(decoded/);
  assert.match(main,/sameMeridianCityRoads\(activeCustomMap,mapCfg\)&&sameBrMeridianRowhouse/);
});

test('authored Meridian fleet bays and tank still have clear physical 25-meter departure lanes after paving',()=>{
  const {carSpots,rareSpawns}=fleetSites.cheminecraft,tank=rareSpawns.tank;
  assert.equal(carSpots.length,14);
  const spots=[...carSpots,[tank.x,tank.z,tank.yaw]];
  const ground=(x,z)=>highest(candidate,Math.floor(x),Math.floor(z));
  for(const [i,[x,z,yaw]] of spots.entries()){
    const label='Meridian parked slot '+i,isTank=i===14,half=isTank?4:2;
    const dx=-Math.sin(yaw),dz=-Math.cos(yaw),h=ground(x,z);
    assert.ok(h>selected.waterY&&h<=22,label);
    if(isTank)assert.equal(h,Math.floor(tank.y),label);
    let previous;
    for(let d=-4;d<=25;d+=.5){
      const cx=x+dx*d,cz=z+dz*d,ht=ground(cx,cz);
      assert.ok(ht>selected.waterY&&ht<=22,label+' centered '+d);
      assert.ok(previous===undefined||Math.abs(ht-previous)<=1,label+' grade '+d);
      previous=ht;
      assert.ok(brCarSupport(selected,cx,cz,ht+.04,ground),label+' physical support');
      for(let lateral=-half;lateral<=half;lateral++){
        const tx=cx-dz*lateral,tz=cz+dx*lateral,y=ground(tx,tz);
        assert.ok(y>selected.waterY&&Math.abs(y-ht)<=1,label+' shoulder '+d+'/'+lateral);
        for(let zUp=0;zUp<3;zUp++)
          assert.equal(block(candidate,Math.floor(tx),y+zUp,Math.floor(tz)),B.AIR,label+' headroom');
      }
      if(d>=0)for(const [j,[ox,oz]] of spots.entries())if(j!==i)
        assert.ok(Math.hypot(cx-ox,cz-oz)>=(isTank||j===14?3:3.8),label+' ahead of '+j);
    }
  }
});
