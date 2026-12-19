import {B} from './world.js';

// Surveyed existing window blocks only. These six bands are on the reachable
// ground floor of the packed Meridian houses, not painted facade decoration.
// x/z is the low tangent end; nx/nz points into the street.
const band=(id,x,z,nx,nz,width=2,y=21,height=2)=>Object.freeze({
  id,x,y,z,nx,nz,width,height,block:B.MERIDIAN_FROST
});
const MERIDIAN=Object.freeze([
  band('row-front',188,78,0,1),
  band('court-front-west',172,83,0,1),
  band('court-front-east',175,83,0,1),
  band('corner-west',198,92,-1,0),
  band('shop-west',182,96,0,1,3),
  band('shop-east',189,96,0,1,3)
]);
export const BR_CLEAR_WINDOWS=Object.freeze({cheminecraft:MERIDIAN});

const solidSupport=new Set([
  B.GRASS,B.DIRT,B.STONE,B.COBBLE,B.SAND,B.SANDSTONE,B.OAK_LOG,B.OAK_PLANK,
  B.BRICK,B.CONCRETE,B.ROOF,B.BIRCH_LOG,B.STEEL,B.LIMESTONE,B.ASPHALT,B.SIDEWALK
]);
function boundedSupport(read,x,y,z,dy,steps){
  for(let depth=1;depth<=steps;depth++){
    const cell=read(x,y+depth*dy,z);
    if(cell!==B.AIR)return solidSupport.has(cell);
  }
  return false;
}

// Called only for BR near chunk builds. Reads the original collision bytes and
// permits only real, supported, known apertures. If the pack changes, closed or
// wet faces retain their ordinary opaque material. Both sides of each allowed
// cell must be clear; even a one-voxel back wall is never hidden by this pass.
export function brClearGlazing(cx,cz,region,readLocal){
  if(!Object.hasOwn(BR_CLEAR_WINDOWS,region))return null;
  const x0=cx*16,z0=cz*16;
  let panes=null;
  for(const {x,y,z,nx,nz,width,height,block} of BR_CLEAR_WINDOWS[region]){
    const tx=Math.abs(nz),tz=Math.abs(nx);
    if(x+tx*(width-1)<x0||x>=x0+16||z+tz*(width-1)<z0||z>=z0+16)continue;
    for(let u=0;u<width;u++){
      const lx=x-x0+u*tx,lz=z-z0+u*tz;
      if(lx<0||lx>=16||lz<0||lz>=16)continue;
      for(let v=0;v<height;v++){
        const by=y+v,ix=lx-nx,iz=lz-nz,ox=lx+nx,oz=lz+nz;
        if(readLocal(lx,by,lz)!==block||readLocal(ix,by,iz)!==B.AIR||readLocal(ox,by,oz)!==B.AIR||
           !boundedSupport(readLocal,ix,by,iz,-1,5)||!boundedSupport(readLocal,ix,by,iz,1,6)||
           !boundedSupport(readLocal,ox,by,oz,-1,5))continue;
        (panes??=new Map()).set(lx+lz*16+by*256,nz!==0);
      }
    }
  }
  return panes;
}
