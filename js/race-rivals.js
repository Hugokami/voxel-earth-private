import {earnShift,fireShift,SHIFT_TOP_SPEED} from './track-rewards.js';
import {gateFraction,serviceTires} from './race-events.js';
import {cinderRivalLane,tickCinderChassis,recoverCinderChassis} from './cinder-racing.js';
import {earnSignature,fireSignature,tickSignature,beginSignatureLap,resetSignature} from './race-signatures.js';
import {resolveCourseHazardMotion,courseHazardGuidance,courseHazardSpeed,noteCourseHazard} from './race-course-hazards.js';

export function prepareCourse(samples){
  let length=0;
  for(const s of samples){
    s.distance=length;
    s.length=Math.max(.001,s.pos.distanceTo(samples[(s.idx+1)%samples.length].pos));
    length+=s.length;
  }
  return {length,samples};
}

// Rank by distance along this sector. Going backward across the start
// line cannot promote a driver still waiting for the first gate.
export function sectorScore(course,gates,car,lap,cp,index){
  const s=course.samples[index],n=gates.length;
  const start=gates[(cp+n-1)%n].distance,end=cp?gates[cp].distance:course.length;
  let d=s.distance+(car.pos.x-s.pos.x)*s.tan.x+(car.pos.z-s.pos.z)*s.tan.z;
  if(cp===1&&d>course.length*.5)d-=course.length;
  if(cp===0&&d<course.length*.5)d+=course.length;
  return lap*course.length+Math.max(start-35,Math.min(end,d));
}

export function rivalClearTempo(bend){
  const clear=Math.max(0,Math.min(1,(.135-bend)/.085));
  return {speed:1+.055*clear,response:1.55+.19*clear};
}

export function advanceRival(b,course,gates,field,event,dt,playerScore,width,deferProgress=false){
  const {samples}=course,n=samples.length;
  const here=samples[b.splineIdx],future=samples[(b.splineIdx+4)%n];
  const turn=Math.atan2(Math.sin(future.yaw-here.yaw),Math.cos(future.yaw-here.yaw));
  const gap=playerScore-(b.score??0);
  const catchup=gap>115?1.035:gap< -115?.975:1;
  const bend=Math.min(.42,Math.abs(turn)*.7);
  const endurance=event.format==='Endurance';
  const pit=endurance&&b.wear>.24&&b.cp===0&&course.length-here.distance<55;
  if(endurance){
    b.wear=Math.min(1,b.wear+b.speed*dt/12000);
    if(serviceTires(b.wear,b.speed,b.pos.distanceToSquared(samples[0].pos)<26*26))b.wear=0;
  }
  const gate=gates[b.cp],shift=b.shift,signature=b.signature;
  const ahead=(gate.idx-b.splineIdx+n)%n;
  let lane=b.laneOffset;
  if(gate.shiftLane&&ahead<12)lane=gate.shiftLane.center;
  shift.time=Math.max(0,shift.time-dt);
  if(signature)tickSignature(signature,dt);
  let blocked=false, trafficAhead=false;
  for(const other of field){
    if(other===b||other.finished)continue;
    const dx=other.pos.x-b.pos.x,dz=other.pos.z-b.pos.z;
    const forward=dx*here.tan.x+dz*here.tan.z;
    if(forward>0&&forward<12&&Math.abs(dx*here.right.x+dz*here.right.z)<2.3){
      trafficAhead=true;
      lane=b.laneOffset+(b.laneOffset>=0?2.7:-2.7);
      if(forward<5)blocked=true;
    }
  }
  const guidance=courseHazardGuidance(course,b,width);
  if(guidance)lane=guidance.lane;
  if(!signature&&!blocked&&!guidance&&bend<.12&&!pit&&gap>-55)fireShift(shift,b);
  if(b.chassis)lane=cinderRivalLane(here,lane);
  const response=5.5;
  b.lane+=Math.max(-dt*response,Math.min(dt*response,lane-b.lane));
  b.lane=Math.max(2-width/2,Math.min(width/2-2,b.lane));
  let target=b.topSpeed*catchup*(1-bend)*(1-b.wear*.2);
  if(event.format==='Hyperloop')target*=1.12;
  if(shift.time>0&&!blocked)target=Math.min(target*SHIFT_TOP_SPEED,b.topSpeed*SHIFT_TOP_SPEED);
  if(signature&&!blocked&&!pit&&!guidance){
    const ready=signature.trackReady?signature.course:signature.car;
    const e=ready.effect;
    const corner=e.grip||e.brake||e.slideDrag;
    if((corner?bend>.11:bend<.12)&&gap>-55)fireSignature(signature,b);
    const power=signature.active?.effect;
    if(power){
      const burst=(power.accel??0)+(here.tan.y<-.015?(power.downhill??0):0);
      const turn=(power.turn??1)-1;
      const grip=(power.grip??1)-1+(b.speed>=31?(power.highGrip??0):0);
      const drift=1-(power.slideDrag??1);
      const braking=(power.brake??1)-1;
      const coast=1-(power.coast??1);
      target=Math.min(b.topSpeed*(power.top??1.06),target*(1+burst*.004+(turn+grip+drift+braking)*bend*.24+coast*.12));
      if(power.reserve)b.nitro=Math.min(b.spec.nitroCap,b.nitro+power.reserve*dt);
    }else if(b.nitro>1&&bend<.12){
      b.nitro=Math.max(1,b.nitro-.23*dt);
      target*=1.03;
    }
  }
  if(pit)target=16;
  if(blocked)target*=.75;
  if(guidance)target=Math.min(target,guidance.cap);
  // Slight road pace when clear only. Leave pit, tight bends, traffic,
  // terrain hazards, special boosts and the prior gap policy unchanged.
  const safe=!pit&&!trafficAhead&&!guidance&&event.format!=='Hyperloop'&&shift.time<=0&&!signature?.active&&
    !(b.chassis&&(b.chassis.hot||cinderRivalLane(here,0)>0));
  const tempo=safe?rivalClearTempo(bend):null;
  if(tempo)target*=tempo.speed;
  b.speed+=(target-b.speed)*(1-Math.exp(-(pit?5:tempo?.response??1.55)*dt));
  const prev=(b.lastPosition??=b.pos.clone()).copy(b.pos);
  b.segment+=b.speed*dt;
  while(b.segment>=samples[b.splineIdx].length){
    b.segment-=samples[b.splineIdx].length;b.splineIdx=(b.splineIdx+1)%n;
  }
  const s=samples[b.splineIdx],next=samples[(b.splineIdx+1)%n],f=b.segment/s.length;
  b.pos.lerpVectors(s.pos,next.pos,f).addScaledVector(s.right,b.lane*(1-f)).addScaledVector(next.right,b.lane*f);
  b.yaw=s.yaw+Math.atan2(Math.sin(next.yaw-s.yaw),Math.cos(next.yaw-s.yaw))*f;
  b.mesh.rotation.set(Math.asin(s.tan.y),b.yaw,0,'YXZ');
  b.air=Math.max(0,b.air+(b.airVy-=24*dt)*dt);
  if(!b.air)b.airVy=0;
  b.pos.y+=.08+b.air;
  if(course.hazards?.length){
    const hit=resolveCourseHazardMotion(course.hazards,prev,b.pos);
    if(hit){
      applyRivalContactOffset(b,course,hit.x-b.pos.x,hit.z-b.pos.z,width);
      b.pos.set(hit.x,hit.y,hit.z);
      noteRivalHazard(b,hit);
    }else if(b.hazardState)noteCourseHazard(b.hazardState,null,b.pos);
  }
  if(b.chassis&&tickCinderChassis(b.chassis,dt,prev.x,prev.z,b.pos.x,b.pos.z,!b.airVy)){
    recoverCinderChassis(b.chassis);
    const safe=samples[gates[(b.cp+gates.length-1)%gates.length].idx];
    b.splineIdx=safe.idx;b.segment=b.lane=b.speed=b.air=b.airVy=0;
    b.pos.copy(safe.pos);b.pos.y+=.08;
    b.yaw=safe.yaw;b.mesh.rotation.set(0,b.yaw,0);
    shift.charge=shift.time=0;if(signature)resetSignature(signature);
    b.score=sectorScore(course,gates,b,b.lap,b.cp,b.splineIdx);
    return false;
  }
  if(!deferProgress)scoreRivalMotion(b,course,gates,event,width,prev,b.pos);
  return true;
}

export function noteRivalHazard(rival,hit){
  const state=rival.hazardState??={hits:0,last:null};
  const first=noteCourseHazard(state,hit,rival.pos);
  rival.hazardHits=state.hits;
  rival.speed=courseHazardSpeed(rival.speed,first);
}

// Store the accepted path in the spline driver so the next sample does not undo contact.
export function applyRivalContactOffset(b,course,dx,dz,width){
  const samples=course.samples,s=samples[b.splineIdx];
  b.lane=Math.max(2-width/2,Math.min(width/2-2,b.lane+dx*s.right.x+dz*s.right.z));
  b.segment+=Math.min(0,dx*s.tan.x+dz*s.tan.z);
  while(b.segment<0){
    b.splineIdx=(b.splineIdx+samples.length-1)%samples.length;
    b.segment+=samples[b.splineIdx].length;
  }
}

export function scoreRivalMotion(b,course,gates,event,width,prev,to){
  const gate=gates[b.cp],{shift,signature}=b;
  const crossed=gateFraction(prev,to,gate,width);
  if(crossed!==null){
    if(signature)earnSignature(signature,gate,prev,to,crossed,b);
    else earnShift(shift,gate.shiftLane,prev,to,gate,crossed,b);
    const finish=b.cp===0||(event.format==='Touge'&&b.cp===9);
    b.cp=(b.cp+1)%gates.length;
    if(finish){b.lap++;if(signature)beginSignatureLap(signature);}
  }
  b.score=sectorScore(course,gates,b,b.lap,b.cp,b.splineIdx);
}
