import {CHUNK} from './world.js';
import {metropolisInteriorSiteAt} from './metropolis-building-interiors.js';
import {lightworksFaceStyle} from './metropolis-lightworks.js';

const STRIDE=CHUNK+2;

export function metroInteriorMeshChunk(cx,cz){
  const x0=cx*CHUNK,z0=cz*CHUNK;
  return !(x0>61||x0+CHUNK<17||z0>61||z0+CHUNK<17||x0>=35&&z0>=35);
}

// The authored building volumes are fixed, so this inexpensive 18x18 mask is
// only allocated for pilot chunks. Face normals point from solid into air:
// a face is simplified only when that air cell is within an authored room.
// Exterior profiles, skyline and collision voxels are not changed.
export function metroInteriorFaceStyle(cx,cz,lodCoarse=false,lightworks=false){
  if(!metroInteriorMeshChunk(cx,cz))return lightworks?lightworksFaceStyle(cx,cz,lodCoarse):null;
  const x0=cx*CHUNK,z0=cz*CHUNK;
  const roofs=new Uint8Array(STRIDE*STRIDE),bridge=new Uint8Array(STRIDE*STRIDE);
  let found=false;
  for(let lz=-1;lz<=CHUNK;lz++)for(let lx=-1;lx<=CHUNK;lx++){
    const x=x0+lx,z=z0+lz,site=metropolisInteriorSiteAt(x,z);
    if(!site)continue;
    const tx=x-site.x,tz=z-site.z,i=lx+1+(lz+1)*STRIDE;
    if(site.mask[tx+tz*18]===1){roofs[i]=site.roof;found=true;}
    if(site.id==='twin-spires'&&tx>=6&&tx<=11&&tz>=7&&tz<=10){bridge[i]=1;found=true;}
  }
  if(!found)return null;
  return (lx,y,lz,nx,ny,nz)=>{
    const ay=y+ny,i=lx+nx+1+(lz+nz+1)*STRIDE;
    return ay>20&&(ay<roofs[i]||bridge[i]===1&&ay>=109&&ay<=112);
  };
}

export function compactMetroSurface(geo){
  if(typeof Float16Array!=='function'||!(geo.surface instanceof Float32Array)||!geo.surface.length)return;
  // The native half-float bit pattern is bound unchanged by Three r160's
  // Float16BufferAttribute, which uses gl.HALF_FLOAT on WebGL 2.
  geo.surface=new Uint16Array(new Float16Array(geo.surface).buffer);
  geo.surfaceHalf=true;
}
