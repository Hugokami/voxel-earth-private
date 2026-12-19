import {MARKET_TRACK} from './market-racing.js';

export const OBSTACLE_FORMAT='Obstacle Run';
export const OBSTACLE_TRACK=MARKET_TRACK.id;
export const OBSTACLE_SPEED_FACTOR=.83;
const coursePlan=Object.freeze([
  {index:35,warning:6,side:1},
  {index:182,warning:154,side:-1},
  {index:315,warning:285,side:1}
].map(Object.freeze));

// One occupied side; the other half of the 33 m road is never obstructed.
export function planObstacles(track,samples){
  if(track?.id!==OBSTACLE_TRACK||samples?.length!==360||track.width!==MARKET_TRACK.width)return [];
  return coursePlan.map(({index,warning,side},id)=>{
    const sample=samples[index],stripe=samples[warning],post=samples[index-8];
    const middle=6.9*side;
    return {id,index,warning,sample,stripe,post,side,middle,halfAcross:5.15,halfDepth:1.65,
      x:sample.pos.x+sample.right.x*middle,z:sample.pos.z+sample.right.z*middle};
  });
}

export function newObstacleRun(sections){
  return {sections,hits:0,hitMask:0,reset:false};
}

// A sweep in the cone row's local rectangle avoids skipping a hazard in a long frame.
// The small pad accounts for car width; position, steering and gate progress never change here.
export function obstacleCrossing(section,oldX,oldZ,x,z){
  if(!Number.isFinite(oldX)||!Number.isFinite(oldZ)||!Number.isFinite(x)||!Number.isFinite(z))return false;
  const dx=x-oldX,dz=z-oldZ;
  if(dx*dx+dz*dz<1e-7)return false;
  const a=oldX-section.x,b=oldZ-section.z;
  const {right,tan}=section.sample;
  const across=a*right.x+b*right.z,acrossStep=dx*right.x+dz*right.z;
  const along=a*tan.x+b*tan.z,alongStep=dx*tan.x+dz*tan.z;
  const halfAcross=section.halfAcross+1.1,halfDepth=section.halfDepth+1.1;
  let entry=0,exit=1;
  if(Math.abs(acrossStep)<1e-8){if(Math.abs(across)>halfAcross)return false;}
  else{
    const left=(-halfAcross-across)/acrossStep,rightEdge=(halfAcross-across)/acrossStep;
    entry=Math.max(entry,Math.min(left,rightEdge));exit=Math.min(exit,Math.max(left,rightEdge));
  }
  if(Math.abs(alongStep)<1e-8){if(Math.abs(along)>halfDepth)return false;}
  else{
    const near=(-halfDepth-along)/alongStep,far=(halfDepth-along)/alongStep;
    entry=Math.max(entry,Math.min(near,far));exit=Math.min(exit,Math.max(near,far));
  }
  return exit>=entry;
}

export function touchObstacle(run,oldX,oldZ,x,y,z,grounded){
  if(!grounded||!Number.isFinite(y))return false;
  for(const section of run.sections){
    const bit=1<<section.id;
    if(run.hitMask&bit||Math.abs(y-section.sample.pos.y)>2||
      !obstacleCrossing(section,oldX,oldZ,x,z))continue;
    run.hitMask|=bit;
    run.hits++;
    return true;
  }
  return false;
}

export const obstacleClean=run=>run.hits===0&&!run.reset;
export const obstacleTime=time=>Number.isFinite(time)&&time>=5&&time<=3600;
export const obstacleBestKey=(track,car)=>track===OBSTACLE_TRACK&&typeof car==='string'&&car
  ? 've_race_obstacle_blink_1:'+JSON.stringify([track,car]) : null;
