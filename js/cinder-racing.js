import {RACING_WORLD} from './custom-maps.js';
import {VOLCANIC_RACING_WORLD,VOLCANIC_TRACK,VOLCANIC_LAVA,volcanicRaceUsesPrefab} from './volcanic-racing-world.js';
import {brChaseFraction} from './br-car-support.js';
import {OBSTACLE_FORMAT,OBSTACLE_TRACK} from './race-obstacles.js';

export const CINDER_HEAT_DPS=12;
const MAX_STEP=.08;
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

export function createCinderChassis(){return {hp:100,hot:false,recovered:0,clean:true};}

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
export function tickCinderChassis(state,dt,fromX,fromZ,toX,toZ,grounded){
  if(!Number.isFinite(dt)||dt<=0||state.hp<=0)return false;
  const exposure=grounded?cinderContactFraction(fromX,fromZ,toX,toZ):0;
  state.hot=exposure>0;
  state.hp=Math.max(0,state.hp-Math.min(dt,MAX_STEP)*CINDER_HEAT_DPS*exposure);
  return state.hp<=0;
}
export function recoverCinderChassis(state){
  if(state.hp>0)return false;
  state.hp=55;
  state.hot=false;
  state.recovered++;
  return true;
}
