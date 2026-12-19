import {MERIDIAN_EAST,QUAY_CURB} from './br-meridian-east.js';

const REVISION=1,PACK='assets/br_cheminecraft.bin.gz';
const HORIZONTAL=1,VERTICAL=2;
const MIN_X=-192,MIN_Z=-144,WIDTH=384,DEPTH=272;
const make=(id,name,width,...turns)=>Object.freeze({
  id,name,width,turns:Object.freeze(turns.map(point=>Object.freeze(point)))
});

// Cell indexes, not new map boundaries. Every strip was surveyed in the
// composed BR pack. These are streets, not instructions to cut new terrain.
export const MERIDIAN_BR_CITY_STREETS=Object.freeze([
  make('west-ring','West Ring',9,[-184,-138],[-184,92]),
  make('north-ring','North Ring',9,[-184,-138],[185,-138]),
  make('south-freight','South Freight Avenue',9,[-184,92],[157,92]),
  make('coast-ring','Coast Ring',9,[185,-138],[185,54],[110,54]),
  make('east-spine','East Spine to Quay',8,[157,-138],[157,105]),
  make('campus-cross','East Campus Cross',9,[110,20],[185,20]),
  make('campus-north','Campus North Cross',9,[157,-47],[185,-47]),
  make('commons','Commons Drive',9,[110,20],[110,54],[-35,54],[-35,92]),
  make('parkway','North Parkway',9,[-36,-138],[-36,-76],[157,-76]),
  make('quartz','Quartz–Plaza Connector',5,[-40,-19],[-40,-16],[-79,-16],[-79,92]),
  make('west-inner','West Boulevard Connector',5,[-79,29],[-92,29],[-92,44],[-125,44]),
  make('relay','Relay Station Drive',9,[-14,-138],[-14,-76]),
  make('relay-approach','Relay Station Approach',7,[-14,-101],[12,-101]),
  make('signal','Signal House Drive',9,[126,-138],[126,-76]),
  make('signal-approach','Signal House Approach',7,[126,-116],[134,-116]),
  make('south-depot','South Depot Drive',9,[-75,92],[-75,122],[-63,122]),
  make('east-freight','Eastern Freight Approach',7,[-133,92],[-133,105]),
  make('turbine','Turbine Hall Approach',5,[-184,-113],[-161,-113])
]);

const packReady=map=>map?.id==='cheminecraft'&&map.packUrl===PACK&&map.brFacade===true&&
  map.brEntrywaysRevision===1&&map.eastDistrict===MERIDIAN_EAST&&!map.circuit&&!map.creativeApron;
const requested=map=>packReady(map)&&map.meridianCityRoadsRevision===REVISION;
const results=new WeakMap();
let cityLayout;

export function withMeridianCityRoads(map){
  return packReady(map)&&!requested(map)?{...map,meridianCityRoadsRevision:REVISION}:map;
}

export function appliedMeridianCityRoads(map){return results.get(map)??null;}

export function sameMeridianCityRoads(previous,next){
  if(requested(previous)!==requested(next))return false;
  if(!requested(next))return !previous?.meridianCityRoadsRevision&&!next?.meridianCityRoadsRevision;
  const applied=results.get(previous);
  if(applied?.revision!==REVISION)return false; // A failed survey must not be cached as the upgraded map.
  results.set(next,applied);
  return true;
}

const asphalt=1,centerline=2,shoulder=3;
function planCityLayout(){
  const axis=new Uint8Array(WIDTH*DEPTH),styles=new Uint8Array(axis.length),touched=[];
  for(const {width,turns} of MERIDIAN_BR_CITY_STREETS){
    let distance=0;
    for(let i=1;i<turns.length;i++){
      const [x,z]=turns[i-1],[u,v]=turns[i];
      const horizontal=x!==u,n=horizontal?Math.abs(u-x):Math.abs(v-z),dx=Math.sign(u-x),dz=Math.sign(v-z);
      if(!n||((dx!==0)===(dz!==0)))throw Error('Meridian lane must follow surveyed grid');
      const first=-Math.floor((width-1)/2),last=Math.floor(width/2);
      for(let along=0;along<=n;along++)for(let across=first;across<=last;across++){
        const wx=x+dx*along+(horizontal?0:across),wz=z+dz*along+(horizontal?across:0);
        const p=(wx-MIN_X)+WIDTH*(wz-MIN_Z),a=horizontal?HORIZONTAL:VERTICAL;
        if(!axis[p])touched.push(p);
        axis[p]|=a;
        const cap=i===1&&along<3||i===turns.length-1&&along>n-3;
        if(!styles[p])styles[p]=!cap&&across===0&&(distance+along)%11<4?centerline:
          !cap&&width>=8&&(across===first||across===last)&&(distance+along)%12<7?shoulder:asphalt;
      }
      distance+=n;
    }
  }
  // No conflicting center/shoulder marks on a junction or its immediate approach.
  for(const p of touched)if(axis[p]===(HORIZONTAL|VERTICAL))
    for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++)
      if(styles[p+WIDTH*dz+dx])styles[p+WIDTH*dz+dx]=asphalt;
  return {styles,touched};
}

export function applyMeridianCityRoads(chunks,map,B){
  if(!requested(map))return chunks;
  results.delete(map);
  cityLayout??=planCityLayout();
  const {styles,touched}=cityLayout;
  const floorTypes=new Set([B.GRASS,B.DIRT,B.STONE,B.COBBLE,B.CONCRETE,B.LIMESTONE,B.SIDEWALK,
    B.ASPHALT,B.ROAD_WHITE,B.ROAD_YELLOW,B.CROSSWALK,B.BIKE_LANE,QUAY_CURB]);
  const oldRoad=new Set([B.ASPHALT,B.ROAD_WHITE,B.ROAD_YELLOW,B.CROSSWALK,B.BIKE_LANE,QUAY_CURB]);
  const mats=[B.AIR,B.ASPHALT,B.ROAD_YELLOW,B.ROAD_WHITE];
  const floor=new Uint8Array(styles.length),edits=new Map();
  let painted=0,filled=0;
  for(const p of touched){
    const x=MIN_X+p%WIDTH,z=MIN_Z+Math.floor(p/WIDTH),key=(x>>4)+','+(z>>4);
    const ch=chunks.get(key);
    if(!ch||ch.height<19||ch.data.length!==ch.height*256)return chunks;
    const slot=(x&15)+16*(z&15);
    let h=ch.height;
    while(h&&ch.data[slot+(h-1)*256]===B.AIR)h--;
    const id=h?ch.data[slot+(h-1)*256]:B.AIR,under=h>1?ch.data[slot+(h-2)*256]:B.AIR;
    if(h<18||h>21||h<=(map.waterY??0)||!floorTypes.has(id)||
      [B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES,B.CURTAIN_GLASS,B.GLASS].includes(under))return chunks;
    // Keep every existing lane, crosswalk and Quay border byte. Never lower
    // terrain. Existing low dirt channels are filled behind the paved cap.
    const keep=oldRoad.has(id),target=keep?h:Math.max(20,h);
    floor[p]=target;
    if(keep)continue;
    let group=edits.get(key);
    if(!group){group={ch,stack:[],max:ch.height};edits.set(key,group);}
    group.stack.push({slot,h,target,paint:mats[styles[p]]});
    group.max=Math.max(group.max,target);
    filled+=target-h;painted++;
  }

  // The two original district grades can meet at a single one-block step;
  // a two-block cliff or unreconciled pit declines the entire network.
  for(const p of touched)for(const q of [p+1,p-1,p+WIDTH,p-WIDTH])
    if(floor[q]&&Math.abs(floor[p]-floor[q])>1)return chunks;
  if(!painted)return chunks;

  const prepared=new Map(chunks);
  for(const [key,{ch,stack,max}] of edits){
    const data=new Uint8Array(max*256);
    data.set(ch.data);
    for(const {slot,h,target,paint} of stack){
      for(let y=h;y<target-1;y++)data[slot+y*256]=B.STONE;
      data[slot+(target-1)*256]=paint;
    }
    prepared.set(key,{...ch,height:max,data});
  }
  results.set(map,Object.freeze({revision:REVISION,streets:MERIDIAN_BR_CITY_STREETS.length,
    surveyedColumns:touched.length,painted,filled,chunks:edits.size}));
  return prepared;
}
