import {brMapContains} from './br-meridian-east.js';

// BR's imported islands can contain truly empty columns. A generic map
// fallback height must never be treated as solid ground for a car.
export const BR_CAR_RADIUS=1.05;
export const BR_CAR_STEP=1.45;

export function packedCarFloor(data,column,refY,{AIR,WATER,OAK_LEAVES,SPRUCE_LEAVES}){
  if(!data||!Number.isFinite(refY))return null;
  for(let y=Math.min(data.length/256-1,Math.floor(refY)+2);y>=0;y--){
    const id=data[column+y*256];
    if(id!==AIR&&id!==WATER&&id!==OAK_LEAVES&&id!==SPRUCE_LEAVES)return y+1;
  }
  return null;
}

export function brCarBounds(map,x,z){
  return Number.isFinite(x)&&Number.isFinite(z)&&brMapContains(map,x,z,BR_CAR_RADIUS);
}

export function brCarSupport(map,x,z,y,floor){
  if(!brCarBounds(map,x,z)||!Number.isFinite(y))return null;
  const low=(map.waterY??0)+.5,high=y+BR_CAR_STEP;
  const valid=h=>Number.isFinite(h)&&h>=low&&h<=high;
  const center=floor(x,z,y);
  if(!valid(center))return null;
  let height=center,samples=1;
  for(const ox of [-BR_CAR_RADIUS,0,BR_CAR_RADIUS])for(const oz of [-BR_CAR_RADIUS,0,BR_CAR_RADIUS]){
    if(!ox&&!oz)continue;
    const h=floor(x+ox,z+oz,y);
    if(valid(h)){samples++;height=Math.max(height,h);}
  }
  return samples>=3?{height,center,samples}:null;
}

// Keep an approaching bumper back from empty or submerged terrain.
// A stationary car can still turn, and reverse is checked in its own direction.
export function brCarLeadClear(map,x,z,y,dx,dz,reach,floor){
  const length=Math.hypot(dx,dz);
  if(length<.0001)return true;
  const tx=x+dx*reach/length,tz=z+dz*reach/length;
  if(!brMapContains(map,tx,tz))return false;
  const height=floor(tx,tz,y);
  return Number.isFinite(height)&&height>=(map.waterY??0)+.5;
}

// Pull in the chase camera, rather than moving the car or lifting the
// camera through an overhang. Feet, cockpit and aircraft use their own views.
export function brChaseFraction(from,to,isSolid){
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
  const distance=Math.hypot(dx,dy,dz);
  if(distance<.001)return 1;
  const count=Math.ceil(distance/.47),flat=Math.hypot(dx,dz)||1;
  const tx=-dz/flat*.19,tz=dx/flat*.19;
  for(let i=1;i<=count;i++){
    const t=i/count,x=from.x+dx*t,y=from.y+dy*t,z=from.z+dz*t;
    if(isSolid(x,y,z)||isSolid(x-tx,y,z-tz)||isSolid(x+tx,y,z+tz)||isSolid(x,y-.19,z))
      return Math.max(0,(i-1)/count-.12/distance);
  }
  return 1;
}
