import {RACING_WORLD} from './custom-maps.js';
import {VOLCANIC_RACING_WORLD,VOLCANIC_TRACK,VOLCANIC_LAVA,volcanicRaceUsesPrefab} from './volcanic-racing-world.js';
import {brChaseFraction} from './br-car-support.js';
import {OBSTACLE_FORMAT,OBSTACLE_TRACK} from './race-obstacles.js';

export const CINDER_LAVA_SPEED=12;
const CONTACT_TRACK=.94,CONTACT_AXLE=1.20,LAVA_DRAG=12,MAX_STEP=.08;
export const isCinderTrack=track=>volcanicRaceUsesPrefab(VOLCANIC_RACING_WORLD,track);
export function raceWorldFor(track){
  if(isCinderTrack(track))return VOLCANIC_RACING_WORLD;
  return typeof track?.id==='string'&&!track.worldId&&track.id!==VOLCANIC_TRACK.id?RACING_WORLD:null;
}
export function raceCourseSupportsFormat(track,format){
  if(format===OBSTACLE_FORMAT)return track?.id===OBSTACLE_TRACK;
  return track?.id!==VOLCANIC_TRACK.id||format==='Grand Prix'||format==='Time Attack';
}
export function raceWorldMatches(live,world,track){
  return live?.id===world?.id&&live?.packUrl===world?.packUrl&&live?.circuit?.id===track?.id&&
    live?.circuit?.mechanicsRevision===track?.mechanicsRevision&&live?.raceBed===world?.raceBed;
}
export function raceRecordCourse(track){
  return isCinderTrack(track)?track.id+'@'+track.mechanicsRevision:track.id;
}

export function cinderChaseFraction(eye,camera,isSolid){
  return brChaseFraction(eye,camera,(x,y,z)=>isSolid(x,y,z)||isSolid(x,y+.25,z));
}

// The safe inside gate follows the dry side (world -X at the southbound exit).
export function cinderShiftLane(index,lane){
  return index===11&&lane?{...lane,center:3.55}:lane;
}
export function cinderRivalLane(sample,lane){
  return sample.tan.z>.76&&sample.pos.x>145&&sample.pos.z>-53&&sample.pos.z<29?Math.max(2,lane):lane;
}

export function createCinderTraction(){return {hot:false,clean:true,yaw:null};}

// Fraction of the traveled step inside the exact, table-authored lava patch.
// Treat a stationary point at each upper edge as outside (half-open map cells).
export function cinderContactFraction(fromX,fromZ,toX,toZ){
  if(!Number.isFinite(fromX)||!Number.isFinite(fromZ)||!Number.isFinite(toX)||!Number.isFinite(toZ))return 0;
  let enter=0,exit=1;
  const dx=toX-fromX,dz=toZ-fromZ;
  if(dx===0){
    if(fromX<VOLCANIC_LAVA.minX||fromX>=VOLCANIC_LAVA.maxX)return 0;
  }else{
    const a=(VOLCANIC_LAVA.minX-fromX)/dx,b=(VOLCANIC_LAVA.maxX-fromX)/dx;
    enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
  }
  if(dz===0){
    if(fromZ<VOLCANIC_LAVA.minZ||fromZ>=VOLCANIC_LAVA.maxZ)return 0;
  }else{
    const a=(VOLCANIC_LAVA.minZ-fromZ)/dz,b=(VOLCANIC_LAVA.maxZ-fromZ)/dz;
    enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
  }
  return Math.max(0,exit-enter);
}
// Check the four compact wheel contact patches as well as the car center.
// Use the same analytic rectangle as the actual orange ribbon, independent
// of wheel meshes, LOD, decorative basin voxels, or graphics settings.
export function cinderTireExposure(x0,z0,x,z,yaw0,yaw=yaw0){
  const {minX,maxX,minZ,maxZ}=VOLCANIC_LAVA;
  const pad=1.58;
  if(!Number.isFinite(yaw0)||!Number.isFinite(yaw)||
    Math.max(x0,x)<minX-pad||Math.min(x0,x)>maxX+pad||
    Math.max(z0,z)<minZ-pad||Math.min(z0,z)>maxZ+pad)return 0;
  let exposure=cinderContactFraction(x0,z0,x,z);
  if(exposure>=1)return 1;
  const a=Math.sin(yaw0),b=Math.cos(yaw0),d=Math.sin(yaw),e=Math.cos(yaw);
  for(let end=-1;end<=1;end+=2){
    const ax=x0-end*a*CONTACT_AXLE,az=z0-end*b*CONTACT_AXLE;
    const bx=x-end*d*CONTACT_AXLE,bz=z-end*e*CONTACT_AXLE;
    for(let side=-1;side<=1;side+=2){
      exposure=Math.max(exposure,cinderContactFraction(ax+side*b*CONTACT_TRACK,az-side*a*CONTACT_TRACK,
        bx+side*e*CONTACT_TRACK,bz-side*d*CONTACT_TRACK));
      if(exposure>=1)return 1;
    }
  }
  return exposure;
}

// Not damage: drag only affects the current velocity. A stationary car can
// still pull away, reversing works, and leaving the runoff removes drag at once.
export function tickCinderTraction(traction,car,dt,oldX,oldZ,grounded){
  if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(car?.speed)||!Number.isFinite(car.yaw))return false;
  const {x,z}=car.pos;
  const exposure=grounded?cinderTireExposure(oldX,oldZ,x,z,traction.yaw??car.yaw,car.yaw):0;
  traction.yaw=car.yaw;
  traction.hot=exposure>0;
  const speed=Math.abs(car.speed);
  if(exposure>0&&speed>CINDER_LAVA_SPEED){
    car.speed=Math.sign(car.speed)*(CINDER_LAVA_SPEED+
      (speed-CINDER_LAVA_SPEED)*Math.exp(-LAVA_DRAG*Math.min(dt,MAX_STEP)*exposure));
  }
  return traction.hot;
}
