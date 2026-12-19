import {projectedSample} from './track-rewards.js';
import {gateFraction} from './race-events.js';
import {obstacleCrossing} from './race-obstacles.js';
import {firstCourseHazard} from './race-course-hazards.js';

export const PIXEL_BLINK_DISTANCE=9;
export const PIXEL_BLINK_COOLDOWN=.68;
export const PIXEL_BLINK_MAX=1;
export function pixelBlinkAvailable(shift,car,blocked=false){
  return !blocked&&shift.charge>=PIXEL_BLINK_MAX&&shift.time<=0&&!!car&&
    Number.isFinite(car.speed)&&car.speed>=14&&!car.braking&&!car.airVy;
}

// A bounded half-metre sweep; all positions refer to the same road ribbon.
export function planPixelBlink({car,samples,nearest,width,gates=[],rivals=[],obstacles=[],courseHazards=[],hazard=()=>false}){
  const {x,y,z}=car.pos;
  const fx=-Math.sin(car.yaw),fz=-Math.cos(car.yaw);
  if(![x,y,z,fx,fz,width].every(Number.isFinite)||!samples.length)return null;
  const from={x,y,z},start=nearest(x,z,car._splineIdx);
  if(!start||fx*start.tan.x+fz*start.tan.z<.64)return null;
  let last=from,sample=start,land=null;
  for(let d=.5;d<=PIXEL_BLINK_DISTANCE;d+=.5){
    const nx=x+fx*d,nz=z+fz*d;
    const next=nearest(nx,nz,sample.idx);
    if(!next)break;
    const delta=Math.min((next.idx-sample.idx+samples.length)%samples.length,
                         (sample.idx-next.idx+samples.length)%samples.length);
    if(delta>3||fx*next.tan.x+fz*next.tan.z<.64)break;
    const lateral=(nx-next.pos.x)*next.right.x+(nz-next.pos.z)*next.right.z;
    // Include the body width, and extra room for the nose while turning.
    if(Math.abs(lateral)>width*.5-1.8)break;
    const ny=projectedSample(samples,next,nx,nz).y+.06;
    if(!Number.isFinite(ny)||Math.abs(ny-last.y)>.65||Math.abs(ny-y)>3)break;
    const at={x:nx,y:ny,z:nz};
    if(gates.some(g=>g&&Math.abs(ny-g.pos.y)<4.5&&
       (gateFraction(from,at,g,width)!==null||gateFraction(at,from,g,width)!==null)))break;
    if(obstacles.some(o=>Math.abs(ny-o.sample.pos.y)<2&&obstacleCrossing(o,x,z,nx,nz)))break;
    if(firstCourseHazard(courseHazards,from,at,{strict:true}))break;
    if(hazard(nx,nz))break;
    // Conservative disk covers both native front/rear contact lobes.
    if(rivals.some(b=>b.pos&&Math.abs(ny-b.pos.y)<1.6&&Math.hypot(nx-b.pos.x,nz-b.pos.z)<4.4))break;
    sample=next;last=at;
    if(d>=2)land={from,to:at,distance:d,index:sample.idx};
  }
  return land;
}

export function firePixelBlink(shift,car,blocked,plan){
  if(!pixelBlinkAvailable(shift,car,blocked)||!plan)return false;
  Object.assign(car.pos,plan.to);
  car._splineIdx=plan.index;
  shift.charge=0;shift.time=PIXEL_BLINK_COOLDOWN;shift.uses++;
  return true;
}
