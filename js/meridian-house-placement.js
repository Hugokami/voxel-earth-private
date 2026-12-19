// Isolated opt-in adapter for surveyed, unoccupied Creative Meridian lots.
// Never called by stock pack loading. BR and all other maps return the input map.
import {B,CHUNK,H} from './world.js';
import {BR_MAPS} from './custom-maps.js';
import {BR_ENTRYWAYS} from './br-entryways.js';
import {QUAY_CURB} from './br-meridian-east.js';
import {MERIDIAN_HOUSE_KITS,orientMeridianHouse,auditMeridianHouseLot} from './meridian-house-kit.js';

const BASE=BR_MAPS.find(m=>m.id==='cheminecraft');
const KITS=new Map(MERIDIAN_HOUSE_KITS.map(k=>[k.id,k]));
const PAVEMENT=new Set([B.ASPHALT,B.ROAD_YELLOW,B.ROAD_WHITE,B.CROSSWALK,B.BIKE_LANE]);
const RESERVED_FLOOR=new Set([...PAVEMENT,B.SIDEWALK,B.RAIL,B.BOOST_RAIL,B.BRAKE_RAIL]);
const GROUND=new Set([B.GRASS,B.DIRT,B.STONE,B.COBBLE,B.SAND,B.SANDSTONE,B.LIMESTONE,B.CONCRETE,B.SNOW,...RESERVED_FLOOR]);
const BACKING=new Set([...GROUND,B.STEEL,B.BRICK]);
const BR_RESERVED_FLOOR=new Set([...RESERVED_FLOOR,QUAY_CURB]);
const BR_GROUND=new Set([...GROUND,QUAY_CURB]);
const BR_BACKING=new Set([...BACKING,QUAY_CURB]);
const STRIDE=CHUNK*CHUNK;

export const MERIDIAN_HOUSE_SURVEY_REVISION=2;
function roadRoute(...points){
  const [first,...rest]=points,out=[Object.freeze(first)];
  let [x,z]=first;
  for(const [nx,nz] of rest){
    const dx=Math.sign(nx-x),dz=Math.sign(nz-z);
    if(dx&&dz)throw Error('Survey routes must follow orthogonal street cells');
    while(x!==nx||z!==nz){x+=dx;z+=dz;out.push(Object.freeze([x,z]));}
  }
  return Object.freeze(out);
}
function surveyed(id,kit,x,z,turn,roadPath,...secondaryRoadPaths){
  return Object.freeze({id,kit,x,y:19,z,turn,revision:MERIDIAN_HOUSE_SURVEY_REVISION,
    roadPath,secondaryRoadPaths:Object.freeze(secondaryRoadPaths)});
}
// Exact surveyed Creative Meridian lots, with every ingress kept on the
// original composed ground and terminating at native paved road.
export const MERIDIAN_HOUSE_SURVEY=Object.freeze([
  surveyed('glass-verge-shop','shop',181,83,2,
    roadRoute([187,98],[187,100]),roadRoute([187,82],[180,82],[180,100])),
  surveyed('glass-verge-row','rowhouse',183,66,2,
    roadRoute([187,79],[180,79],[180,100])),
  surveyed('glass-verge-court','courtyard',164,69,2,
    roadRoute([171,84],[171,100])),
  surveyed('glass-verge-corner','corner',198,83,3,
    roadRoute([197,89],[194,89],[194,102],[192,102]),roadRoute([204,96],[204,102],[192,102]))
]);

function withinStockPack(x,z){
  return x>=-BASE.halfX&&x<BASE.halfX&&z>=-BASE.halfZ&&z<BASE.halfZ;
}
function chunkKey(x,z){
  return Math.floor(x/CHUNK)+','+Math.floor(z/CHUNK);
}
function columnIndex(x,z){return (x&15)+(z&15)*CHUNK;}
function square(x,z,cx,cz,r){return Math.abs(x-cx)<=r&&Math.abs(z-cz)<=r;}
function protectedStockCell(x,z){
  return !withinStockPack(x,z)||
    BASE.lootZones.some(([cx,cz,spread])=>square(x,z,cx,cz,spread+2))||
    BASE.interiorLootSpots.some(([cx,cz])=>square(x,z,cx,cz,3))||
    BASE.pois.some(p=>square(x,z,p.x,p.z,5))||
    BASE.carSpots.some(([cx,cz])=>square(x,z,cx,cz,6))||
    Object.values(BASE.rareSpawns).some(p=>square(x,z,p.x,p.z,10))||
    (BR_ENTRYWAYS[BASE.id]??[]).some(p=>square(x,z,p.x,p.z,6));
}

function terrainReader(chunks,br=false){
  const groundIds=br?BR_GROUND:GROUND,backing=br?BR_BACKING:BACKING;
  const floorCache=new Map();
  function source(x,z){
    const chunk=chunks.get(chunkKey(x,z));
    return chunk?.data instanceof Uint8Array&&Number.isInteger(chunk.height)&&chunk.height>0&&
      chunk.height<=H&&chunk.data.length===chunk.height*STRIDE?chunk:null;
  }
  function read(x,y,z){
    const chunk=source(x,z);
    if(!chunk||y<0||y>=H)return null;
    return y<chunk.height?chunk.data[columnIndex(x,z)+y*STRIDE]:B.AIR;
  }
  function ground(x,z){
    const key=x+','+z;
    if(floorCache.has(key))return floorCache.get(key);
    const chunk=source(x,z);
    let y=chunk?.height??0;
    const i=columnIndex(x,z);
    while(y>0&&chunk.data[i+(y-1)*STRIDE]===B.AIR)y--;
    const top=y>0&&groundIds.has(chunk.data[i+(y-1)*STRIDE])?y-1:null;
    floorCache.set(key,top);
    return top;
  }
  return {source,read,ground,
    supported(x,z,y){return groundIds.has(read(x,y,z))&&backing.has(read(x,y-1,z));}};
}

function freezeSurvey(rows){
  const map=new Map();
  const validPath=path=>Array.isArray(path)&&path.length>=1&&path.length<=32&&
    path.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isInteger));
  for(const row of rows){
    const {id,kit,x,y,z,turn,roadPath,secondaryRoadPaths=[],revision}=row;
    if(typeof id!=='string'||!/^[a-z0-9-]{2,48}$/.test(id)||map.has(id)||!KITS.has(kit)||
      ![x,y,z,turn].every(Number.isInteger)||turn<0||turn>3||y<1||y>H-24||
      revision!==MERIDIAN_HOUSE_SURVEY_REVISION||!validPath(roadPath)||!Array.isArray(secondaryRoadPaths)||
      secondaryRoadPaths.length!==KITS.get(kit).entries.length-1||!secondaryRoadPaths.every(validPath))
      throw Error('Invalid explicit Meridian house survey: '+id);
    const paths=[roadPath,...secondaryRoadPaths].map(path=>Object.freeze(path.map(p=>Object.freeze(p.slice()))));
    map.set(id,Object.freeze({id,kit,x,y,z,turn,paths:Object.freeze(paths)}));
  }
  return map;
}

function safeEntrancePath(route,start,plan,terrain,occupied,waterY){
  const [sx,sz]=route[0];
  if(!start.cells.some(([x,,z])=>x+start.dx===sx&&z+start.dz===sz))return false;
  let last=null;
  for(const [x,z] of route){
    if(!withinStockPack(x,z)||occupied.has(x+','+z))return false;
    const floor=terrain.ground(x,z);
    if(floor===null||floor<=waterY||!terrain.supported(x,z,floor)||(!last?floor!==plan.y:
      Math.abs(x-last.x)+Math.abs(z-last.z)!==1||Math.abs(floor-last.floor)>1))return false;
    for(let h=1;h<=3;h++)if(terrain.read(x,floor+h,z)!==B.AIR)return false;
    last={x,z,floor};
  }
  return PAVEMENT.has(terrain.read(last.x,last.floor,last.z));
}

function portalSafe(plan,terrain,occupied,waterY){
  for(const {cells,dx,dz,clearHeight} of plan.openings)for(const [x,y,z] of cells){
    for(let depth=1;depth<=2;depth++){
      const xx=x+depth*dx,zz=z+depth*dz,floor=terrain.ground(xx,zz);
      if(!withinStockPack(xx,zz)||occupied.has(xx+','+zz)||floor===null||floor<=waterY||
        !terrain.supported(xx,zz,floor)||Math.abs(floor-(y-1))>depth-1)return false;
      for(let h=1;h<=clearHeight;h++)if(terrain.read(xx,floor+h,zz)!==B.AIR)return false;
    }
  }
  return true;
}

// Survey input is trusted code data, not a save/object supplied by a player.
// The returned operation is atomic: a stale or unknown record changes nothing.
export function createMeridianHousePlacementAdapter(survey,{battleRoyale=false}={}){
  const allowlist=freezeSurvey(survey);
  return function prepare(chunks,map,{mode,enabled=false,siteIds=[]}={}){
    const fail=(reason,site=null)=>({chunks,reason,site,placed:[],portals:[]});
    if(enabled!==true||mode!==(battleRoyale?'br':'creative')||map?.id!==BASE.id||map.packUrl!==BASE.packUrl||
      (battleRoyale?map.brEntrywaysRevision==null||!map.eastDistrict||map.creativeApron||map.circuit:map.brEntrywaysRevision!=null))
      return fail('disabled');
    if(!(chunks instanceof Map)||!Array.isArray(siteIds)||!siteIds.length||new Set(siteIds).size!==siteIds.length||
      siteIds.some(id=>!allowlist.has(id)))return fail('unknown or unsurveyed placement');

    const terrain=terrainReader(chunks,battleRoyale),waterY=Math.max(BASE.waterY,map.waterY??BASE.waterY);
    const occupied=new Set(),planned=[],locks=new Map();
    const reserved=battleRoyale?BR_RESERVED_FLOOR:RESERVED_FLOOR;
    function stockLocked(x,z){
      const key=x+','+z;
      if(!locks.has(key))locks.set(key,protectedStockCell(x,z)||battleRoyale&&(
        map.lootZones?.some(([cx,cz,spread])=>square(x,z,cx,cz,spread+2))||
        map.interiorLootSpots?.some(([cx,cz])=>square(x,z,cx,cz,3))||
        map.carSpots?.some(([cx,cz])=>square(x,z,cx,cz,12))||
        Object.values(map.rareSpawns??{}).some(p=>square(x,z,p.x,p.z,16))));
      return locks.get(key);
    }
    for(const id of siteIds){
      const site=allowlist.get(id),plan=orientMeridianHouse(KITS.get(site.kit),site.x,site.y,site.z,site.turn);
      const audit=auditMeridianHouseLot(plan,{
        groundAt:(x,z)=>{
          const floor=terrain.ground(x,z);
          return floor!==null&&terrain.supported(x,z,floor)?floor:null;
        },
        blockAt:terrain.read,waterY,
        protectedAt:(x,y,z)=>stockLocked(x,z)||occupied.has(x+','+z)||
          y===plan.y&&reserved.has(terrain.read(x,y,z))
      });
      if(!audit.ok)return fail(audit.reason,id);
      for(let x=0;x<plan.kit.width;x++)for(let z=0;z<plan.kit.depth;z++){
        const [wx,wy,wz]=plan.toWorld(x,0,z);
        if(plan.voxel(wx,wy,wz)!==null)occupied.add(wx+','+wz);
      }
      planned.push({site,plan});
    }
    for(const {site,plan} of planned){
      if(!portalSafe(plan,terrain,occupied,waterY))return fail('blocked portal apron',site.id);
      if(!site.paths.every((route,i)=>safeEntrancePath(route,plan.openings[i],plan,terrain,occupied,waterY)))
        return fail('surveyed road access missing',site.id);
    }

    const changes=new Map(),placed=[],portals=[];
    for(const {site,plan} of planned){
      const {x,y,z,width,depth}=plan;
      for(let w=x;w<x+width;w++)for(let d=z;d<z+depth;d++)
        for(let h=y;h<y+plan.kit.stories*5+4;h++){
          const tile=plan.voxel(w,h,d);
          if(tile===null||tile===terrain.read(w,h,d))continue;
          const key=chunkKey(w,d);
          if(!changes.has(key))changes.set(key,{height:terrain.source(w,d).height,edits:[]});
          const chunk=changes.get(key);
          chunk.height=Math.max(chunk.height,h+1);
          chunk.edits.push([columnIndex(w,d)+h*STRIDE,tile]);
        }
      placed.push({id:site.id,kit:site.kit,x,y,z,width,depth});
      plan.openings.forEach((p,index)=>portals.push({...p,id:'meridian-kit/'+site.id+'/'+index,behavior:'open'}));
    }
    const output=new Map(chunks);
    for(const [key,{height,edits}] of changes){
      const data=new Uint8Array(height*STRIDE);
      data.set(chunks.get(key).data);
      for(const [index,tile] of edits)data[index]=tile;
      output.set(key,{...chunks.get(key),height,data});
    }
    return {chunks:output,reason:null,site:null,placed,portals};
  };
}

export const prepareMeridianHousePlacements=createMeridianHousePlacementAdapter(MERIDIAN_HOUSE_SURVEY);
