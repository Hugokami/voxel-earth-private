// One surveyed local BR pilot. Stock BR and every Creative path are separate.
import {B} from './world.js';
import {QUAY_CURB} from './br-meridian-east.js';
import {createMeridianHousePlacementAdapter,MERIDIAN_HOUSE_SURVEY_REVISION} from './meridian-house-placement.js';

export const BR_MERIDIAN_ROWHOUSE_PILOT=false;
const PACK='assets/br_cheminecraft.bin.gz',SITE='br-glass-verge-rowhouse',PREFIX='meridian-kit/'+SITE+'/';
const scope=new WeakMap();
const box={x0:183,x1:192,z0:66,z1:79},FLOOR=20;
const nodes=[{x:181.5,z:64.5},{x:193.5,z:64.5},{x:193.5,z:80.5},{x:181.5,z:80.5}];
const minX=nodes[0].x,maxX=nodes[1].x,minZ=nodes[0].z,maxZ=nodes[2].z;
const door={x:187,z:79.5};
const safeSupport=new Set([B.GRASS,B.DIRT,B.STONE,B.SIDEWALK,QUAY_CURB]);
export const BR_MERIDIAN_ROWHOUSE_SURVEY=Object.freeze({
  id:SITE,kit:'rowhouse',x:183,y:19,z:66,turn:2,revision:MERIDIAN_HOUSE_SURVEY_REVISION,
  roadPath:Object.freeze([
    ...Array.from({length:8},(_,i)=>Object.freeze([187-i,79])),
    ...Array.from({length:22},(_,i)=>Object.freeze([180,80+i]))
  ])
});
const prepare=createMeridianHousePlacementAdapter([BR_MERIDIAN_ROWHOUSE_SURVEY],{battleRoyale:true});

function eligible(map){
  return map?.id==='cheminecraft'&&map.packUrl===PACK&&map.brEntrywaysRevision!=null&&
    !!map.eastDistrict&&!map.creativeApron&&!map.circuit;
}
export function withBrMeridianRowhouse(map,enabled=false){
  if(enabled!==true||!eligible(map))return map;
  const copy={...map};
  scope.set(copy,{applied:false});
  return copy;
}
export function appliedBrMeridianRowhouse(map){return scope.get(map)?.applied===true;}
export function sameBrMeridianRowhouse(previous,next){
  const a=scope.get(previous),b=scope.get(next);
  if(!b)return !a;
  if(!a?.applied)return false;
  b.applied=true;
  return true;
}
function packed(chunks,x,y,z){
  const c=chunks.get((x>>4)+','+(z>>4));
  if(!c||y<0)return null;
  return y>=c.height?B.AIR:c.data[(x&15)+16*(z&15)+y*256]??null;
}
function certifiedPerimeter(chunks){
  for(let x=Math.floor(minX);x<=Math.floor(maxX);x++)for(let z=Math.floor(minZ);z<=Math.floor(maxZ);z++){
    if(x!==Math.floor(minX)&&x!==Math.floor(maxX)&&z!==Math.floor(minZ)&&z!==Math.floor(maxZ))continue;
    if(!safeSupport.has(packed(chunks,x,FLOOR-1,z))||!safeSupport.has(packed(chunks,x,FLOOR-2,z)))return false;
    for(let y=FLOOR;y<=FLOOR+2;y++)if(packed(chunks,x,y,z)!==B.AIR)return false;
  }
  return true;
}
export function applyBrMeridianRowhouse(chunks,map){
  const state=scope.get(map);
  if(!state)return chunks;
  state.applied=false;
  const original=Array.isArray(map.brOpenEntries)?map.brOpenEntries:[];
  const entries=original.filter(p=>typeof p?.id!=='string'||!p.id.startsWith(PREFIX));
  if(entries.length!==original.length)map.brOpenEntries=entries;
  if(!(chunks instanceof Map)||!eligible(map)||!certifiedPerimeter(chunks))return chunks;
  let result;
  try{result=prepare(chunks,map,{mode:'br',enabled:true,siteIds:[SITE]});}
  catch{return chunks;}
  if(result?.reason||result?.placed.length!==1)return chunks;
  for(const {cells,dx:nx,dz:nz,id,clearHeight:height} of result.portals){
    const width=cells.length;
    entries.push({id,x:cells.reduce((sum,p)=>sum+p[0],0)/width,y:cells[0][1],
      z:cells.reduce((sum,p)=>sum+p[2],0)/width,nx,nz,width,height});
  }
  map.brOpenEntries=entries;
  state.applied=true;
  return result.chunks;
}

const within=(x,z)=>x>=box.x0&&x<box.x1&&z>=box.z0&&z<box.z1;
const gap=(x,z)=>Math.max(box.x0-x,x-box.x1,box.z0-z,z-box.z1,0);
const range=(n,min,max)=>Math.min(max,Math.max(min,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Just the surveyed envelope plus ankle clearance; the existing world
// collision still makes the final movement decision on every frame.
function crosses(x,z,gx,gz){
  const dx=gx-x,dz=gz-z,margin=.36;
  let a=0,b=1;
  for(const [o,d,low,high] of [[x,dx,box.x0-margin,box.x1+margin],[z,dz,box.z0-margin,box.z1+margin]]){
    if(Math.abs(d)<1e-8){if(o<low||o>high)return false;continue;}
    const f=(low-o)/d,g=(high-o)/d;
    a=Math.max(a,Math.min(f,g));b=Math.min(b,Math.max(f,g));
    if(a>b)return false;
  }
  return true;
}
const see=(a,b)=>!crosses(a.x,a.z,b.x,b.z);
const done=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)<.3;

// Limit scope and retain a selected corner to avoid left/right dithering.
// Call only for an outside-zone runner in a successfully prepared pilot.
export function meridianRowhouseDetour(x,y,z,gx,gz,previous){
  if(gap(x,z)>12||!(Math.abs(y-FLOOR)<=1.05)||!crosses(x,z,gx,gz))return null;
  if(within(x,z))return door;
  if(gap(x,z)<=.37){
    if(x<box.x0)return {x:minX,z};if(x>=box.x1)return {x:maxX,z};
    if(z<box.z0)return {x,z:minZ};return {x,z:maxZ};
  }
  const here={x,z},goal={x:gx,z:gz};
  if(previous&&previous!==door&&!done(here,previous)&&see(here,previous))return previous;
  if(within(gx,gz)){
    // Final circles can overlap the lot. Aim for the closest certified side;
    // the unchanged actual safe-circle geometry still ends storm movement.
    const edges=[{x:range(gx,minX,maxX),z:minZ},{x:maxX,z:range(gz,minZ,maxZ)},
      {x:range(gx,minX,maxX),z:maxZ},{x:minX,z:range(gz,minZ,maxZ)}];
    edges.sort((a,b)=>dist(goal,a)-dist(goal,b));
    const edge=edges.find(p=>see(here,p)&&!done(here,p));
    if(edge)return edge;
    return door;
  }
  let choice=null,best=Infinity;
  for(let i=0;i<nodes.length;i++){
    const first=nodes[i];
    if(done(here,first)||!see(here,first))continue;
    for(const direction of [1,-1]){
      let last=first,cost=dist(here,first);
      for(let side=0;side<nodes.length;side++){
        if(see(last,goal)){
          const full=cost+dist(last,goal);
          if(full<best-1e-6){best=full;choice=first;}
          break;
        }
        const next=nodes[(i+direction*(side+1)+nodes.length)%nodes.length];
        cost+=dist(last,next);last=next;
      }
    }
  }
  return choice;
}

// All other bot candidates are selected before this opt-in projection, so
// existing placements, IDs, count and spread do not shift with this roof.
export function meridianRowhouseLanding(x,z,y,groundY){
  if(y<FLOOR+6||!within(x,z))return null;
  const edges=[{x:range(x,minX,maxX),z:minZ},{x:maxX,z:range(z,minZ,maxZ)},
    {x:range(x,minX,maxX),z:maxZ},{x:minX,z:range(z,minZ,maxZ)}];
  edges.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
  for(const v of edges)if(groundY(v.x,v.z)===FLOOR)return {...v,y:FLOOR};
  return null;
}
