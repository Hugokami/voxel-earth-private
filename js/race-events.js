import { MOUNTAIN_TRACKS } from './custom-maps.js';
import {OBSTACLE_FORMAT} from './race-obstacles.js';

export const formats={
  'Grand Prix':'Eight drivers. Cross the line after every gate.',
  'Elimination':'Last place is eliminated every 22 seconds. Keep racing until one driver remains.',
  'Drift King':'Steer while braking above 65 km/h. Earn 900 drift points in two laps.',
  'Time Attack':'One flying circuit against your saved best ghost.',
  [OBSTACLE_FORMAT]:'Solo practice: one Market lap. Follow the roadwork arrows and steer around three cone rows. Clean runs save their own best time. No CR payout.',
  'Checkpoint Rush':'Solo. Start with 26 seconds. Each gate adds 9 seconds.',
  'Endurance':'Five laps. Slow below 75 km/h near the line to service tires.',
  'Touge':'Head to head. Reach gate 9 first to win the mountain pass.',
  'Hyperloop':'One night lap. Stay on the throttle for extra acceleration.',
  'Championship':'Race the four Mountain Offroad circuits. Win the points title for 250 CR.'
};
export const extraTracks = MOUNTAIN_TRACKS.slice(4, 6);
export function setupRace(track,format){
  const solo=['Time Attack','Checkpoint Rush','Drift King',OBSTACLE_FORMAT].includes(format);
  const laps={'Endurance':5,'Drift King':2,'Time Attack':1,'Touge':1,[OBSTACLE_FORMAT]:1,'Checkpoint Rush':1,'Championship':1,'Hyperloop':1,'Elimination':Infinity}[format]||track.laps;
  return {format,laps,grid:solo?1:format==='Touge'?2:8,remaining:26,drift:0,wear:0,cut:22,solo};
}
export function cupResult(previous,index,order){
  const points=index>0&&index===cupRound(previous)?previous.points.slice():Array(8).fill(0);
  order.forEach((id,i)=>points[id]+=[12,9,7,5,4,3,2,1][i]);
  return {points,next:(index+1)%4,won:index===3&&points[0]===Math.max(...points)};
}
export function ghostFrame(tape,time){
  if(!tape.length||time>tape.at(-1)[0])return null;
  let lo=0,hi=tape.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(tape[mid][0]<time)lo=mid;else hi=mid;}
  const a=tape[lo],b=tape[hi],k=Math.max(0,(time-a[0])/(b[0]-a[0]||1));
  return a.slice(1).map((v,i)=>{
    const diff=b[i+1]-v;
    return v+(i===3?Math.atan2(Math.sin(diff),Math.cos(diff)):diff)*k;
  });
}

export function cupRound(saved){
  if(!Number.isInteger(saved?.next)||saved.next<1||saved.next>3)return 0;
  return Array.isArray(saved.points)&&saved.points.length===8&&
    saved.points.every(n=>Number.isInteger(n)&&n>=0&&n<=12*saved.next)?saved.next:0;
}
export function validGhost(tape){
  return Array.isArray(tape)&&tape.length>=2&&tape.length<=36001&&
    tape.every((frame,i)=>Array.isArray(frame)&&frame.length===5&&frame.every(Number.isFinite)&&
      frame[0]>=0&&(!i||frame[0]>tape[i-1][0]));
}
export function gateCrossing(from,to,gate,width){
  return gateFraction(from,to,gate,width)!==null;
}
export function gateFraction(from,to,gate,width){
  if(!from)return null;
  const {pos,tan,right}=gate;
  const side=p=>(p.x-pos.x)*tan.x+(p.z-pos.z)*tan.z;
  const a=side(from),b=side(to);
  if(a>=0||b<0)return null;
  const f=-a/(b-a);
  const dx=from.x+(to.x-from.x)*f-pos.x,dz=from.z+(to.z-from.z)*f-pos.z;
  return Math.abs(dx*right.x+dz*right.z)<=width/2+1?f:null;
}
export function serviceTires(wear,speed,nearLine){
  return wear>.05&&nearLine&&Math.abs(speed)*3.6<75;
}
export function driftPoints(car,tangent,from,dt){
  if(!from||car.speed<=18||car.airVy||dt<=0)return 0;
  const forward=(car.pos.x-from.x)*tangent.x+(car.pos.z-from.z)*tangent.z;
  const slip=Math.abs(Math.sin(car.yaw-car.travelYaw));
  if(forward<=0||slip<.085||Math.cos(car.yaw-car.travelYaw)<.2)return 0;
  return Math.min(forward,dt*car.speed)*slip*15;
}
