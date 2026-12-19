import {B} from './world.js';
import {doorway} from './room-layout.js';

const PACK='assets/br_cheminecraft.bin.gz';
const QUARTZ=42; // Imported district palette entry.
const LEVELS=[21,25,29,33,37];
const SLITS=[
  {z:-10, wall:[[B.GLASS,B.GLASS,B.GLASS],[B.AIR,B.AIR,B.GLASS]], rim:[]},
  {z:-23, wall:[[B.AIR,B.AIR,B.GLASS],[B.GLASS,B.GLASS,B.GLASS]],
    rim:[[-127,1,-23,B.LIMESTONE],[-127,0,-22,QUARTZ]]}
];

export function meridianDoorFix(map){
  return map?.id==='cheminecraft'&&map.packUrl===PACK&&!map.circuit&&
    (map.creativeApron?.kind==='packed'||(map.brEntrywaysRevision??0)>0);
}

// Same finite native aperture on all five levels in each of the west tower's
// two halls. Preserve lintel, jambs, slab, stairs and unrecognized pack data.
export function prepareMeridianDoors(chunks,map){
  if(!meridianDoorFix(map))return 0;
  function cell(x,y,z){
    const c=chunks.get((x>>4)+','+(z>>4));
    return c&&y>=0&&y<c.height?[c.data,(x&15)+(z&15)*16+y*256]:null;
  }
  const read=(x,y,z)=>{const c=cell(x,y,z);return c?c[0][c[1]]:null;};
  let count=0;
  for(const y of LEVELS)for(const {z,wall,rim} of SLITS){
    const mayClear=new Map(rim.map(([x,v,w,id])=>[[x,v,w].join(','),id]));
    for(let dz=0;dz<2;dz++)for(let v=0;v<3;v++)mayClear.set([-125,v,z+dz].join(','),wall[dz][v]);
    const clear=[];
    let sound=true;
    for(let w=z;w<=z+1;w++)for(let x=-127;x<=-123;x++){
      if(read(x,y-1,w)!==B.ROOF)sound=false;
      for(let v=0;v<3;v++){
        const c=cell(x,y+v,w);
        if(!c){sound=false;continue;}
        const id=c[0][c[1]],expected=mayClear.get([x,v,w].join(','));
        if(id!==B.AIR&&id!==expected)sound=false;
        else if(id!==B.AIR)clear.push(c);
      }
    }
    for(let dz=0;dz<2;dz++){
      const lintel=read(-125,y+3,z+dz);
      if(lintel!==B.ROOF&&lintel!==QUARTZ)sound=false;
    }
    for(const w of [z-1,z+2])for(let v=0;v<2;v++){
      const jamb=read(-125,y+v,w);
      if(jamb!==B.GLASS&&jamb!==QUARTZ)sound=false;
    }
    if(!sound)continue;
    for(const [data,i] of clear)data[i]=B.AIR;
    count++;
  }
  return count;
}

// Adjacent planes with exactly the same interval/head-floor are not two
// portals; they are one thick opening. Resolve from packed/edited voxels,
// not from tile-cache arrival order, to preserve one leaf state across tiles.
export function meridianSharedDoor(door,read){
  const {x,y,z,ax,az,width}=door;
  const firstX=Math.floor(x-ax*(width-1)/2);
  const firstZ=Math.floor(z-az*(width-1)/2);
  const at=n=>doorway(firstX+n*az,y,firstZ+n*ax,ax,az,read);
  let lo=0,hi=0,h=door.h;
  for(const direction of [-1,1]){
    for(let n=direction;Math.abs(n)<=4;n+=direction){
      const next=at(n);
      if(next?.width!==width)break;
      h=Math.min(h,next.h);
      if(direction<0)lo=n;else hi=n;
    }
  }
  const chosen=lo?at(lo):door;
  if(lo||hi){
    const span=hi-lo+1,middle=(span-1)/2;
    return {...chosen,x:chosen.x+az*middle,z:chosen.z+ax*middle,h,span,clearApproach:true};
  }
  const widened=x===-124.5&&ax===0&&width===2&&h===3&&LEVELS.includes(y)&&
    SLITS.some(s=>z===s.z+1);
  return widened?{...door,span:1,clearApproach:true}:door;
}

export const meridianDoorCellKey=(x,y,z)=>x*4194304+y*2048+z;

export function meridianDoorFloorCells(doors){
  const keep=new Set();
  for(const {x,y,z,ax,az,width,span,clearApproach} of doors){
    if(!clearApproach)continue;
    const startX=Math.floor(x-ax*(width-1)/2-az*(span-1)/2);
    const startZ=Math.floor(z-az*(width-1)/2-ax*(span-1)/2);
    for(let n=-2;n<span+2;n++)for(let t=0;t<width;t++)
      keep.add(meridianDoorCellKey(startX+az*n+ax*t,y,startZ+ax*n+az*t));
  }
  return keep;
}
