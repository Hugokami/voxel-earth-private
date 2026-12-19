import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {B} from '../js/world.js';
import {BR_MAPS} from '../js/custom-maps.js';
import {fleetSites} from '../js/fleet-sites.js';
import {reshapeCompounds} from '../js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from '../js/br-service-road.js';
import {withMeridianEast,prepareMeridianEast} from '../js/br-meridian-east.js';
import {withBrEntryways,prepareBrEntryways} from '../js/br-entryways.js';
import {BR_MERIDIAN_ROWHOUSE_PILOT,withBrMeridianRowhouse,applyBrMeridianRowhouse} from '../js/meridian-br-rowhouse.js';
import {withMeridianCityRoads,applyMeridianCityRoads} from '../js/meridian-br-city-roads.js';
import {prepareMeridianDoors} from '../js/meridian-doors.js';
import {packedCarFloor} from '../js/br-car-support.js';
import {creativeExpandedConfig,createCreativeApron,creativeApronVoxel,creativeApronColumn} from '../js/creative-expanded-terrain.js';
import {withCreativeMeridianShop,applyCreativeMeridianShop} from '../js/meridian-shop-world.js';

export const MERIDIAN_TANK_FIXTURE=Object.freeze({
  shoulder:{x:-82.5,y:20,z:92.5,yaw:Math.PI/2,landing:[-86.5,21,92.5]},
  descent:{x:-53.5,y:20,z:-17.5,yaw:0,landing:[-53.5,18,-21.5]},
  voidPoint:{x:304.5,y:20,z:106.5,yaw:-Math.PI/2},
  anchors:[[-62.5,20,123.5,0],[-75.5,20,92.5,0],[237.5,20,104.5,-Math.PI/2]],
});

// Match the launcher pack overlays; expose no invented floor for an absent column.
export function loadMeridianTankTerrain(creative=false){
  const raw=BR_MAPS.find(m=>m.id==='cheminecraft');
  const map=creative?withCreativeMeridianShop(creativeExpandedConfig(raw)):
    withBrMeridianRowhouse(withMeridianCityRoads(withBrEntryways(withMeridianEast(
      {...raw,...fleetSites[raw.id],brFacade:true}
    ))),BR_MERIDIAN_ROWHOUSE_PILOT);
  const bytes=gunzipSync(readFileSync(new URL('../'+map.packUrl,import.meta.url)));
  let chunks=new Map(),at=24;
  const x0=bytes.readInt32LE(4),z0=bytes.readInt32LE(8),width=bytes.readUInt32LE(12),depth=bytes.readUInt32LE(16);
  for(let z=0;z<depth;z++)for(let x=0;x<width;x++){
    const height=bytes.readUInt16LE(at);at+=2;
    const data=Uint8Array.from(bytes.subarray(at,at+height*256));at+=height*256;
    chunks.set([x+x0,z+z0].join(),{height,data});
  }
  reshapeCompounds(chunks,map,B);
  prepareBrServiceRoad(chunks,map,B);
  prepareBrDrivingRoads(chunks,map,B);
  if(map.eastDistrict&&!prepareMeridianEast(chunks,map,B))throw Error('Non-composable Meridian extension');
  if(map.brEntrywaysRevision)map.brOpenEntries=prepareBrEntryways(chunks,map,B);
  prepareMeridianDoors(chunks,map);
  const apron=map.creativeApron?createCreativeApron(map,chunks):null;
  chunks=applyMeridianCityRoads(applyBrMeridianRowhouse(applyCreativeMeridianShop(chunks,map),map),map,B);
  const chunk=(x,z)=>chunks.get((Math.floor(x)>>4)+','+(Math.floor(z)>>4));
  const index=(x,z)=>(Math.floor(x)&15)+(Math.floor(z)&15)*16;
  const column=(x,z)=>apron&&creativeApronColumn(apron,Math.floor(x),Math.floor(z));
  const read=(x,y,z)=>{
    const c=chunk(x,z);
    if(c)return c.data[index(x,z)+y*256]??B.AIR;
    const a=column(x,z);
    return a?creativeApronVoxel(a,y):B.AIR;
  };
  const floor=(x,z,y)=>{
    const c=chunk(x,z);
    if(c)return packedCarFloor(c.data,index(x,z),y,B);
    const a=column(x,z);
    return a?Math.min(a.height,Math.floor(y)+3):null;
  };
  return {map,floor,read};
}
