import {ProfileGeometry} from './profile-geometry.js';
import * as THREE from 'three';

const setups=['Street','Precision','Slide'];
const bestKey='ve_drift_records_v1';
const ghostHz=8;
const ghostLimit=4800;
const stride=4;
const gateRadius=15;
const lapTime=record=>Number.isFinite(record?.fastest)?record.fastest:Number.isFinite(record?.time)?record.time:null;

function ghostFrames(record){
  const points=record?.ghost;
  return Array.isArray(points)&&points.length>=2*stride&&points.length<=ghostLimit*stride&&
    points.length%stride===0&&points.every(Number.isFinite)?points:null;
}

function comparisonTimes(record,frames,gates,x,z){
  const splits=record?.splits;
  if(Array.isArray(splits)&&splits.length===gates.length&&
    splits.every((time,i)=>Number.isFinite(time)&&time>=(splits[i-1]??0)))return splits;
  if(!frames)return [];
  // Older ghosts store positions at a fixed rate but have no checkpoint timestamps.
  const times=[];
  for(let i=0;i<frames.length&&times.length<gates.length;i+=stride){
    const gate=gates[times.length];
    if(Math.hypot(x+frames[i]-gate.x,z+frames[i+2]-gate.z)<gateRadius){
      times.push(i/(stride*ghostHz));
    }
  }
  if(Number.isFinite(record.time)&&record.time>=0)times[gates.length-1]=record.time;
  return times;
}

export function createDriftRun(scene,courses,ground,prompt) {
  let index=-1, run=null, setup=0, records={};
  try {records=JSON.parse(localStorage.getItem(bestKey))||{};} catch {}
  const hud=document.getElementById('drift-run');
  const select=document.getElementById('drift-setup');
  const ghostToggle=document.getElementById('drift-ghost');
  const ghost=new THREE.Group();
  const ghostMaterial=new THREE.MeshBasicMaterial({color:0x74dfff,transparent:true,opacity:.37,depthWrite:false});
  for(const [width,height,length,y,z] of [[1.84,.47,4.22,.51,0],[1.31,.43,1.67,.94,.16]]){
    const shape=new THREE.EdgesGeometry(new ProfileGeometry(width,height,length));
    const outline=new THREE.LineSegments(shape,new THREE.LineBasicMaterial({color:0x92eaff,transparent:true,opacity:.63,depthWrite:false}));
    const body=new THREE.Mesh(new ProfileGeometry(width,height,length),ghostMaterial);
    body.position.set(0,y,z);outline.position.copy(body.position);ghost.add(body,outline);
  }
  ghost.visible=false;scene.add(ghost);
  const marker=new THREE.Group();
  scene.add(marker);marker.visible=false;
  const poleGeometry=new ProfileGeometry(.25,3.2,.25);
  const poleMaterial=new THREE.MeshBasicMaterial({color:0xffd66c});
  for(const side of [-1,1]){
    const pole=new THREE.Mesh(poleGeometry,poleMaterial);
    pole.position.set(side*12,1.6,0);marker.add(pole);
  }
  const beam=new THREE.Mesh(new ProfileGeometry(24.2,.24,.24),poleMaterial);
  beam.position.y=3.2;marker.add(beam);

  select.onchange=()=>{
    setup=Number(select.value);
    if(run){stop();prompt('Setup changed · restart Drift Circuit for a new run');}
  };
  function start(course,car){
    const [x,z,half,r]=courses[course];
    index=course;
    const gates=[
      [x+half,z-r],[x+half+r,z],[x+half,z+r],[x,z+r],
      [x-half,z+r],[x-half-r,z],[x-half,z-r],[x,z-r]
    ].map(([gx,gz])=>new THREE.Vector3(gx,0,gz));
    const prior=records[index+':'+setup];
    const frames=ghostFrames(prior);
    run={gates,gate:0,time:0,score:0,split:0,refresh:0,complete:false,chain:0,offTrack:0,
      ghost:[],nextSample:0,prior:frames,splits:[],delta:null,
      comparison:comparisonTimes(prior,frames,gates,x,z)};
    car.pos.set(x,0,z-r);
    car.pos.y=ground(x,z-r,35)+.02;
    car.yaw=car.travelYaw=-Math.PI/2;car.speed=car.steer=0;
    marker.visible=true;hud.hidden=false;
    placeMarker();
    updateGhost(car);
  }
  function placeMarker(){
    const current=run.gates[run.gate],prev=run.gates[(run.gate+7)%8];
    const y=ground(current.x,current.z,35);
    marker.position.set(current.x,y+.03,current.z);
    marker.rotation.y=Math.atan2(current.x-prev.x,current.z-prev.z);
  }
  function stop(){run=null;marker.visible=ghost.visible=false;hud.hidden=true;}
  function updateGhost(car){
    const sampleIndex=Math.floor(run.time*ghostHz);
    const [x,z]=courses[index];
    // A fixed-rate trace needs only four values per sample.
    if(run.ghost.length/stride<ghostLimit&&sampleIndex>=run.nextSample){
      const round=v=>Math.round(v*100)/100;
      run.ghost.push(round(car.pos.x-x),round(car.pos.y),round(car.pos.z-z),round(Math.atan2(Math.sin(car.yaw),Math.cos(car.yaw))));
      run.nextSample=sampleIndex+1;
    }
    const points=run.prior;
    ghost.visible=Boolean(ghostToggle.checked&&points&&sampleIndex+1<points.length/stride);
    if(!ghost.visible)return;
    const a=sampleIndex*stride,b=a+stride,t=run.time*ghostHz-sampleIndex;
    ghost.position.set(x+THREE.MathUtils.lerp(points[a],points[b],t),
      THREE.MathUtils.lerp(points[a+1],points[b+1],t),z+THREE.MathUtils.lerp(points[a+2],points[b+2],t));
    const yawDelta=points[b+3]-points[a+3];
    ghost.rotation.y=points[a+3]+Math.atan2(Math.sin(yawDelta),Math.cos(yawDelta))*t;
  }
  function tick(car,dt,enabled,hitWall){
    if(!run||run.complete)return;
    if(!enabled){stop();return;}
    const [x,z,half,r,width]=courses[index];
    const onTrack=Math.abs(Math.hypot(Math.max(0,Math.abs(car.pos.x-x)-half),car.pos.z-z)-r)<=width;
    const angle=Math.abs(Math.atan2(Math.sin(car.yaw-car.travelYaw),Math.cos(car.yaw-car.travelYaw)));
    run.time+=dt;updateGhost(car);
    if(onTrack&&!hitWall&&car.speed>9&&angle>.12)run.split+=car.speed*angle*dt*8;
    run.offTrack=onTrack?0:run.offTrack+dt;
    if(hitWall||run.offTrack>.7){run.split=0;run.chain=0;}
    if(Math.hypot(run.gates[run.gate].x-car.pos.x,run.gates[run.gate].z-car.pos.z)<gateRadius){
      const previous=run.comparison[run.gate];
      run.delta=previous===undefined?null:run.time-previous;
      run.splits.push(run.time);
      if(run.split>=30)run.chain++;
      else run.chain=0;
      const multiplier=1+Math.min(4,Math.max(0,run.chain-1))*.25;
      run.score+=100+Math.floor(run.split*multiplier);run.split=0;run.gate++;
      if(run.gate===run.gates.length){
        run.complete=true;marker.visible=ghost.visible=false;
        const key=index+':'+setup, last=records[key];
        const fastest=lapTime(last)??Infinity;
        const faster=run.time<fastest;
        const higher=!last||run.score>last.score||run.score===last.score&&run.time<last.time;
        run.record=!(last)&&higher?'First finish':higher&&faster?'New score and time records':higher?'New score record':faster?'New time record':'';
        if(higher||faster){
          records[key]={...(higher?{score:run.score,time:run.time,ghost:run.ghost,splits:run.splits}:last),fastest:Math.min(fastest,run.time)};
          try{localStorage.setItem(bestKey,JSON.stringify(records));}catch{}
        }
      }else placeMarker();
    }
    if(run.complete||run.time>=run.refresh){
      const best=records[index+':'+setup];
      const fastest=lapTime(best);
      const delta=run.delta===null||!ghostToggle.checked?'':Math.abs(run.delta)<.005?' · Tied with ghost':
        ' · '+Math.abs(run.delta).toFixed(2)+' s '+(run.delta<0?'ahead':'behind')+' of ghost';
      hud.textContent=(run.complete?(run.record||'Lap complete'):'Gate '+(run.gate+1)+' / 8')+
        ' · '+run.score+' pts · '+run.time.toFixed(1)+' s · '+setups[setup]+(run.chain>1?' · Drift chain ×'+(1+Math.min(4,run.chain-1)*.25):'')+(best?' · Best '+best.score+' pts'+(fastest===null?'':' / '+fastest.toFixed(1)+' s'):'')+delta;
      run.refresh=run.time+.12;
    }
  }
  return {start,stop,tick,get active(){return Boolean(run);},get grip(){return run?[1,1.22,.72][setup]:1;}};
}
