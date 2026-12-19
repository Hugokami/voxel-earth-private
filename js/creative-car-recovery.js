const width=1.10;
const finitePose=p=>p&&[p.x,p.y,p.z,p.yaw].every(Number.isFinite);
const halfLength=length=>Math.max(2.1,Math.min(3,Number.isFinite(length)?length/2:2.325));
function footprint(p,length,visit){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),half=halfLength(length);
  for(const along of [-half,0,half])for(const across of [-width,0,width]){
    if(visit(p.x+c*across-s*along,p.z-s*across-c*along)===false)return false;
  }
  return true;
}

// Nine fully dry, almost level points under the whole car (not just an axle on the bank).
export function creativeDryPose(p,length,world,snapRange=.60){
  if(!finitePose(p))return null;
  const floor=world.dryFloor(p.x,p.z,p.y);
  if(floor==null||Math.abs(floor-p.y)>snapRange)return null;
  if(!footprint(p,length,(x,z)=>{
    if(!world.contains(x,z))return false;
    const y=world.dryFloor(x,z,floor);
    return y!=null&&Math.abs(y-floor)<=.35;
  }))return null;
  const c=Math.abs(Math.cos(p.yaw)),s=Math.abs(Math.sin(p.yaw)),half=halfLength(length);
  if(world.occupied(p.x,floor+.08,p.z,width*c+half*s,half*c+width*s))return null;
  return {x:p.x,y:floor+.035,z:p.z,yaw:p.yaw};
}

export function creativeCarWet(p,length,world){
  return finitePose(p)&&!footprint(p,length,(x,z)=>!world.wetAt(x,p.y,z));
}

export function findCreativeRecoveryPose({recent,spawn,here,entry,length,world,parking}){
  for(const candidate of [...recent,spawn]){
    const safe=creativeDryPose(candidate,length,world);
    if(safe)return safe;
  }
  // Existing bounded parking only runs on explicit recovery, never from a frame.
  for(const anchor of [here,entry]){
    if(!finitePose(anchor))continue;
    const candidate=parking(anchor);
    const safe=creativeDryPose(candidate,length,world);
    if(safe)return safe;
  }
  return null;
}
