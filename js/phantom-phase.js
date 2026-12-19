export const PHANTOM_PHASE=Object.freeze({duration:2.1,cooldown:7.5,solidLimit:12,step:.45,returnSpeed:17});
const EPS=1e-6;
const point=({x,y,z})=>({x,y,z});
const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const advance=(p,q,ratio)=>({x:p.x+(q.x-p.x)*ratio,y:p.y+(q.y-p.y)*ratio,z:p.z+(q.z-p.z)*ratio});
const copy=(to,from)=>{to.x=from.x;to.y=from.y;to.z=from.z;};

export function phantomMayPhase({id,driving,creative,otherMode}){
  return id==='phantom'&&driving&&creative&&!otherMode;
}

// Motion remains continuous. The ability only suppresses sideways body contact;
// a grounded, in-bounds path is required on every swept step in either direction.
export function createPhantomPhase(){
  let active=0,cooldown=0,returning=false,trail=[],solidDistance=0;
  function clearPath(pos){
    trail=pos?[point(pos)]:[];
    solidDistance=0;
  }
  function cool(){
    active=0;returning=false;cooldown=PHANTOM_PHASE.cooldown;clearPath();
  }
  function finishActive(pos,world){
    active=0;
    if(world.overlaps(pos)){returning=true;return false;}
    cool();return true;
  }
  function stop(pos,world){return active<=0&&!returning||finishActive(pos,world);}
  function start(pos,world){
    if(active>0||returning||cooldown>0||!world.contains(pos.x,pos.z)||
       !Number.isFinite(world.floor(pos.x,pos.z,pos.y))||world.overlaps(pos))return false;
    active=PHANTOM_PHASE.duration;clearPath(pos);
    return true;
  }
  function supported(pos,x,z,world){
    if(!world.contains(x,z))return null;
    const y=world.floor(x,z,pos.y);
    return Number.isFinite(y)?{x,y,z}:null;
  }
  function drive(pos,dx,dz,world){
    const distance=Math.hypot(dx,dz);
    if(distance<=EPS)return false;
    const parts=Math.ceil(distance/PHANTOM_PHASE.step);
    let blocked=false;
    for(let i=0;i<parts;i++){
      // Keep stock wall-sliding behavior at a bank or edge; no axis tunneling.
      const before=point(pos),x=pos.x+dx/parts,z=pos.z+dz/parts;
      const next=supported(pos,x,z,world)||supported(pos,x,pos.z,world)||supported(pos,pos.x,z,world);
      if(!next||horizontal(before,next)<=EPS){blocked=true;break;}
      if(Math.abs(next.x-x)>EPS||Math.abs(next.z-z)>EPS)blocked=true;
      const solid=world.overlaps(next);
      if(solid&&solidDistance+horizontal(before,next)>PHANTOM_PHASE.solidLimit){
        stop(pos,world);blocked=true;break;
      }
      copy(pos,next);
      if(solid){trail.push(point(pos));solidDistance+=horizontal(before,next);}
      else clearPath(pos);
    }
    return blocked;
  }
  function recover(pos,dt,world){
    let budget=dt*PHANTOM_PHASE.returnSpeed;
    while(budget>EPS&&trail.length>0){
      const previous=trail.at(-1),distance=horizontal(pos,previous);
      if(distance<=EPS){trail.pop();continue;}
      const step=Math.min(budget,distance,PHANTOM_PHASE.step);
      const sample=advance(pos,previous,step/distance);
      const grounded=supported(pos,sample.x,sample.z,world);
      if(!grounded)return true;
      copy(pos,grounded);budget-=step;
      if(!world.overlaps(pos)){cool();return false;}
      if(step>=distance-EPS)trail.pop();
    }
    // A door or edit can clear the car without another movement sample.
    if(!world.overlaps(pos)){cool();return false;}
    return true;
  }
  function tickCooldown(dt){
    if(cooldown>0&&dt>0)cooldown=Math.max(0,cooldown-dt);
  }
  function step(pos,dx,dz,dt,world){
    if(!Number.isFinite(dt)||dt<=0)return {handled:active>0||returning,returning};
    if(returning){recover(pos,dt,world);return {handled:true,blocked:false,returning:true};}
    if(active<=0){tickCooldown(dt);return {handled:false};}
    const duration=Math.min(dt,active);
    const blocked=drive(pos,dx*duration/dt,dz*duration/dt,world);
    if(active>0){active=Math.max(0,active-dt);if(active<=EPS)finishActive(pos,world);}
    return {handled:true,blocked,returning:false};
  }
  return {start,stop,step,tickCooldown,interrupt(){
    if(active>0||returning)cool();
  },get busy(){return active>0||returning;},get state(){
    const mode=returning?'returning':active>0?'active':cooldown>0?'cooldown':'ready';
    return {mode,seconds:mode==='active'?active:mode==='cooldown'?cooldown:0};
  }};
}
