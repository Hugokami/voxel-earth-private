import {B,CHUNK,H} from './world.js';

export const CREATIVE_APRON_WIDTH=64;
const REVISION=1,IDS=new Set(['oldvale','cheminecraft','mountain_offroad']);
const ground=new Set([B.GRASS,B.DIRT,B.STONE,B.COBBLE,B.SAND,B.SANDSTONE,B.SNOW,B.ASPHALT,
  B.ROAD_YELLOW,B.ROAD_WHITE,B.SIDEWALK,B.CROSSWALK,B.LIMESTONE,B.BIKE_LANE,B.PRISMARINE]);
const paved=new Set([B.ASPHALT,B.ROAD_YELLOW,B.ROAD_WHITE,B.CROSSWALK,B.BIKE_LANE]);
const clamp=(value,a,b)=>Math.min(b,Math.max(a,value));
const smooth=x=>x*x*(3-2*x);

// Only the Creative picker calls this; source BR/Racing descriptors remain pristine.
export function creativeExpandedConfig(map){
  if(!map?.packUrl||!IDS.has(map.id)||map.creativeApron||
    !Number.isInteger(map.halfX)||!Number.isInteger(map.halfZ)||map.halfX<CHUNK||map.halfZ<CHUNK||
    map.halfX%CHUNK||map.halfZ%CHUNK)return map;
  const halfX=map.halfX+CREATIVE_APRON_WIDTH,halfZ=map.halfZ+CREATIVE_APRON_WIDTH;
  return {...map,halfX,halfZ,creativeApron:{kind:'packed',revision:REVISION,id:map.id,
    baseHalfX:map.halfX,baseHalfZ:map.halfZ,halfX,halfZ,waterY:map.waterY??0,borderY:map.borderY??18}};
}

function seamVoxel(pack,x,z){
  const chunk=pack.get(Math.floor(x/CHUNK)+','+Math.floor(z/CHUNK));
  if(!chunk?.data)return [0,0,false];
  const offset=(x&15)+(z&15)*16;
  for(let y=chunk.height-1;y>=0;y--){
    const id=chunk.data[offset+y*256];
    if(ground.has(id)){
      const clear=[1,2,3].every(dy=>{
        const over=chunk.data[offset+(y+dy)*256]??B.AIR;
        return over===B.AIR||over===B.OAK_LEAVES||over===B.SPRUCE_LEAVES;
      });
      return [y+1,id,clear];
    }
  }
  return [0,0,false];
}

function readEdge(size,coordinate,pack,water){
  const top=new Uint8Array(size),surface=new Uint8Array(size),blend=new Uint8Array(size),access=new Uint8Array(size);
  let maximum=0;
  for(let i=0;i<size;i++){
    const [x,z]=coordinate(i,0),[y,id,clear]=seamVoxel(pack,x,z);
    top[i]=y;surface[i]=id;
    maximum=Math.max(maximum,y);
    if(!clear||y<=water+1)continue;
    access[i]=[1,2,3].every(inset=>{
      const [x2,z2]=coordinate(i,inset),[other,,open]=seamVoxel(pack,x2,z2);
      return open&&other>water+1&&Math.abs(other-y)<=1;
    });
  }
  if(!maximum)throw Error('No Creative terrain data on a packed edge');
  for(let i=0;i<size;i++){
    const window=[];
    for(let j=-5;j<=5;j++)window.push(top[clamp(i+j,0,size-1)]);
    window.sort((a,b)=>a-b);blend[i]=window[5];
  }

  // A wide flat approach from real packed support. Prefer actual existing pavement,
  // but an unobstructed flat terrain gateway is valid too.
  let port=-1,cost=Infinity;
  for(const radius of [5,4,3]){
    for(let i=18;i<size-18;i++){
      let min=Infinity,max=0,roads=0,blocked=false;
      for(let j=-radius;j<=radius;j++){
        if(!access[i+j]){blocked=true;break;}
        min=Math.min(min,top[i+j]);max=Math.max(max,top[i+j]);
        if(paved.has(surface[i+j]))roads++;
      }
      if(blocked||min<=water+1||max-min>1)continue;
      const score=Math.abs(i-(size-1)/2)-roads*14;
      if(score<cost){port=i;cost=score;}
    }
    if(port>=0)break;
  }
  return {top,blend,port};
}

// Four sampled edges plus smoothed strips: ~7 KiB for Mountain, not an inflated ring.
// The state is structured-cloneable to workers and does not retain chunk references.
export function createCreativeApron(map,pack){
  const s=map?.creativeApron;
  if(!s||s.revision!==REVISION)return null;
  const {baseHalfX:hx,baseHalfZ:hz,waterY:w}=s;
  return {...s,edges:[
    readEdge(hz*2,(i,d)=>[-hx+d,i-hz],pack,w),
    readEdge(hz*2,(i,d)=>[hx-1-d,i-hz],pack,w),
    readEdge(hx*2,(i,d)=>[i-hx,-hz+d],pack,w),
    readEdge(hx*2,(i,d)=>[i-hx,hz-1-d],pack,w)
  ]};
}

export function creativeApronContains(apron,x,z){
  return !!apron&&x>=-apron.halfX&&x<apron.halfX&&z>=-apron.halfZ&&z<apron.halfZ&&
    (x< -apron.baseHalfX||x>=apron.baseHalfX||z< -apron.baseHalfZ||z>=apron.baseHalfZ);
}

// The leading axle can touch a one-block rise before the car's centre reaches
// the seam. Allow a small packed-side approach only at surveyed road ports.
export function creativeApronCarStepArea(apron,x,z){
  if(!apron?.edges||!Number.isFinite(x)||!Number.isFinite(z))return false;
  if(creativeApronContains(apron,x,z))return true;
  const {baseHalfX:hx,baseHalfZ:hz,edges}=apron;
  const lane=(edge,distance,cross)=>edge.port>=0&&distance>=0&&distance<=5&&
    Math.abs(cross-edge.port-.5)<=5;
  return lane(edges[0],x+hx,z+hz)||lane(edges[1],hx-x,z+hz)||
    lane(edges[2],z+hz,x+hx)||lane(edges[3],hz-z,x+hx);
}

export function creativeApronColumn(a,x,z){
  x=Math.floor(x);z=Math.floor(z);
  if(!creativeApronContains(a,x,z))return null;
  const hx=a.baseHalfX,hz=a.baseHalfZ;
  const dx=x< -hx?-hx-x:x>=hx?x-hx+1:0,dz=z< -hz?-hz-z:z>=hz?z-hz+1:0;
  const depth=Math.max(dx,dz),eastWest=dx>=dz;
  const edge=eastWest?a.edges[x<0?0:1]:a.edges[z<0?2:3];
  const i=eastWest?clamp(z+hz,0,hz*2-1):clamp(x+hx,0,hx*2-1);
  const settle=smooth(clamp((depth-1)/17,0,1));
  const visibleDepth=clamp((depth-4)/(CREATIVE_APRON_WIDTH-4),0,1);
  const maxHeight=H-4;
  const empty=a.waterY>0?Math.max(2,a.waterY-6):a.borderY;
  const raw=edge.top[i]||empty,soft=edge.blend[i]||empty;
  let surface=raw+(soft-raw)*settle;
  // Restrained original terrain tint/contours; no foliage or extra mesh passes.
  const wave=a.id==='cheminecraft'?0:Math.sin((x+z)*.041)*2.2+Math.sin((x-z)*.063)*1.1;
  surface+=wave*visibleDepth;
  if(raw<=a.waterY)surface=Math.min(a.waterY,surface);
  const delta=edge.port<0?Infinity:Math.abs(i-edge.port);
  const corridor=dx===0||dz===0;
  if(corridor&&delta<=11&&edge.port>=0){
    const influence=1-smooth(clamp((delta-4)/7,0,1));
    surface+=(edge.top[edge.port]-surface)*settle*influence;
  }
  const height=clamp(Math.round(surface),1,maxHeight),road=corridor&&delta<=4;
  const top=road?(i===edge.port&&depth%10<5?B.ROAD_YELLOW:
    a.id==='cheminecraft'?B.ASPHALT:B.COBBLE):
    a.waterY>0&&height<=a.waterY+1?B.SAND:a.id==='mountain_offroad'&&height>=62?B.STONE:B.GRASS;
  return {height,top,waterY:a.waterY};
}

export function creativeApronVoxel(column,y){
  if(y<0)return B.AIR;
  const {height,top,waterY}=column;
  if(y===height-1)return top;
  if(y<height-1)return y>=height-3?B.DIRT:B.STONE;
  return waterY>0&&y<=waterY?B.WATER:B.AIR;
}

export function generateCreativeApronChunk(a,cx,cz){
  const x0=cx*CHUNK,z0=cz*CHUNK;
  // All authored bounds align at 16, so a chunk is either untouched or wholly apron.
  if(!creativeApronContains(a,x0,z0))return null;
  const columns=new Array(256);
  let height=Math.max(1,a.waterY+1);
  for(let z=0;z<CHUNK;z++)for(let x=0;x<CHUNK;x++){
    const column=creativeApronColumn(a,x0+x,z0+z);
    columns[x+z*16]=column;
    height=Math.max(height,column.height);
  }
  const data=new Uint8Array(height*256);
  for(let i=0;i<256;i++)for(let y=0;y<height;y++)data[i+y*256]=creativeApronVoxel(columns[i],y);
  return {height,data};
}
