/* Navigation for a fictional game vehicle. This module never knows about
   aim, damage, resources, awards, timers other than its own or any saves. */
const RADIUS=1.14, AXLE=1.29, ENDS=2.5, HEIGHT=2;
const UP=1.16, DOWN=2.12, MAX_RETURN=7, COOLDOWN=1.5;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)&&Number.isFinite(p.yaw);
const pose=t=>({x:t.pos.x,y:t.pos.y,z:t.pos.z,yaw:t.yaw});
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function hullOverlaps(world,x,y,z,yaw,permitEdge=false){
  const s=Math.sin(yaw),c=Math.cos(yaw);
  for(const a of [-AXLE,0,AXLE]){
    const X=x-s*a,Z=z-c*a;
    if((!permitEdge&&!world.contains(X,Z,RADIUS))||world.blocked(X,y+.07,Z,RADIUS,HEIGHT))return true;
  }
  return false;
}
function support(world,p,full=false){
  if(!finite(p)||!world.contains(p.x,p.z,RADIUS))return null;
  const at=(x,z)=>world.floor(x,z,p.y),base=at(p.x,p.z);
  if(base==null||base-p.y>UP||p.y-base>DOWN)return null;
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
  let h=base;
  // Only a small set of near-contact points. Low shoulders and one-step ramps may
  // meet a track before reaching the center; raise once, never climb a wall.
  for(const [u,v] of [[-1.1,0],[1.1,0],[-.9,-1.5],[.9,-1.5],[-.9,1.5],[.9,1.5],[0,-ENDS],[0,ENDS]]){
    const x=p.x+c*u-s*v,z=p.z-s*u-c*v;
    if(!world.contains(x,z,.1))return null;
    const y=at(x,z);
    const valid=y!=null&&y-p.y<=UP&&p.y-y<=DOWN;
    if(!valid){
      // Bumpers may overhang a dry one-block depression briefly. Neither
      // track may leave real support, and a recovery pad uses every point.
      if(full||u!==0||y==null)return null;
    }else{
      if(full&&Math.abs(y-base)>.25)return null;
      if(y<=base+UP||y<=p.y+.10)h=Math.max(h,y);
    }
  }
  if(h!==base&&!hullOverlaps(world,p.x,base,p.z,p.yaw))return base;
  if(hullOverlaps(world,p.x,h,p.z,p.yaw))return null;
  return h;
}
function admissible(world,from,to,permitEdge){
  const distance=gap(from,to);
  if(distance<1.15||distance>MAX_RETURN||Math.abs(to.y-from.y)>3.3||
     world.recoveryOccupied?.(to)||world.zoneAllowed?.(from,to)===false)return false;
  const high=Math.max(from.y,to.y),delta=high-from.y;
  // Extract through air first when slightly below the lip; do not cut through
  // an overhang then snap inside a room. Walk the entire horizontal hull too.
  for(let dz=.3;dz<delta+.28;dz+=.3){
    if(hullOverlaps(world,from.x,Math.min(high,from.y+dz),from.z,from.yaw,permitEdge))return false;
  }
  const n=Math.ceil(distance/.35);
  const yawDelta=Math.atan2(Math.sin(to.yaw-from.yaw),Math.cos(to.yaw-from.yaw));
  for(let i=1;i<=n;i++){
    const t=i/n,p={x:from.x+(to.x-from.x)*t,y:high,z:from.z+(to.z-from.z)*t,yaw:from.yaw+yawDelta*t};
    if(world.zoneAllowed?.(from,p)===false||hullOverlaps(world,p.x,high,p.z,p.yaw,permitEdge))return false;
  }
  if(high-to.y>.25)for(let drop=.25;drop<high-to.y;drop+=.25)
    if(hullOverlaps(world,to.x,high-drop,to.z,to.yaw))return false;
  return true;
}

export function createHeavyVehicleDrive(world,{onRecovered}={}){
  const states=new WeakMap();
  const ensure=t=>{
    if(!states.has(t))states.set(t,{safe:[],cue:'',stall:0,edge:0,wait:0,sample:0,command:0});
    return states.get(t);
  };
  function reset(t){if(t)states.delete(t);}
  function cue(t){return t&&!t.destroyed?states.get(t)?.cue??'':'';}
  function remember(t,m,p){
    const h=support(world,p,true),last=m.safe[0];
    if(h==null||Math.abs(h-p.y)>.45||last&&gap(last,p)<1.65)return;
    m.safe.unshift({...p,y:h+.045});
    if(m.safe.length>5)m.safe.length=5;
  }
  function recover(t){
    if(!t||t.destroyed)return false;
    const m=ensure(t),from=pose(t);
    if(!m.cue||m.wait>0||!finite(from))return false;
    m.wait=COOLDOWN;
    const tries=[...m.safe];
    if(m.cue==='edge'){
      // Already caught in a shallow gap from an old save or after terrain
      // changes: consider only the immediately surrounding floor.
      for(const r of [2.5,4,5.5])for(const theta of [0,Math.PI/2,Math.PI,-Math.PI/2,Math.PI/4,3*Math.PI/4,-3*Math.PI/4,-Math.PI/4])
        tries.push({x:from.x+Math.cos(theta)*r,y:from.y+.85,z:from.z+Math.sin(theta)*r,yaw:from.yaw});
    }
    for(const p of tries){
      const h=support(world,p,true);
      if(h==null)continue;
      const dest={...p,y:h+.045};
      if(!admissible(world,from,dest,m.cue==='edge'))continue;
      Object.assign(t.pos,{x:dest.x,y:dest.y,z:dest.z});
      t.yaw=dest.yaw;t.speed=0;
      if(t.mesh)t.mesh.rotation.y=t.yaw;
      m.safe=[dest];m.cue='';m.trapped=null;m.edge=m.stall=0;m.command=0;
      onRecovered?.(t);
      return true;
    }
    return false;
  }
  function drive(t,seconds,throttle,steer,stop=false){
    if(!t||t.destroyed||!finite(pose(t)))return;
    const m=ensure(t),dt=clamp(seconds,0,.05);
    if(!(dt>0))return;
    m.wait=Math.max(0,m.wait-dt);
    const p=pose(t);
    const a=stop?0:clamp(throttle||0,-1,1),turn=clamp(steer||0,-1,1);
    if(stop)t.speed=0;
    const wants=Math.abs(a)>.08,speed=t.speed||0;
    const newSpeed=wants?clamp(speed+a*(speed*a<0?17:a>0?11:13)*dt,-7.5,15.5):speed*Math.exp(-4.1*dt);
    const turnRate=Math.abs(newSpeed)<2?1.63:1.32;
    const yaw=p.yaw+turn*(Math.abs(turn)>.10?turnRate:0)*dt;
    let advanced=false,h=null;
    if(Math.abs(newSpeed)>.025){
      const next=Y=>({...p,x:p.x-Math.sin(Y)*newSpeed*dt,z:p.z-Math.cos(Y)*newSpeed*dt,yaw:Y});
      let q=next(yaw);
      h=support(world,q);
      if(h==null&&yaw!==p.yaw){
        q=next(p.yaw);
        h=support(world,q);
      }
      if(h!=null){
        t.pos.x=q.x;t.pos.z=q.z;t.yaw=q.yaw;t.speed=newSpeed;
        advanced=true;
      }else t.speed=0;
    }else t.speed=0;
    if(!advanced){
      if(yaw!==p.yaw){
        h=support(world,{...p,yaw});
        if(h!=null)t.yaw=yaw;
      }
      if(h==null)h=support(world,p);
    }
    if(h!=null){
      // Use the same validated surface for movement and chassis settlement.
      const target=h+.045;
      t.pos.y=target>=t.pos.y||t.pos.y-target>1.15?target:t.pos.y+(target-t.pos.y)*(1-Math.exp(-13*dt));
      m.edge=0;
      if(m.command!==Math.sign(a)||!wants||advanced&&Math.abs(newSpeed)>.8)m.stall=0;
      else if(!advanced)m.stall+=dt;
      m.command=Math.sign(a);
      if(m.trapped&&gap(m.trapped,pose(t))>.68)m.trapped=null;
      if(m.stall>=1.35&&!m.trapped)m.trapped=pose(t);
      m.cue=m.trapped?'trapped':'';
      m.sample-=dt;
      if(m.sample<=0){m.sample=.24;remember(t,m,pose(t));}
    }else{
      t.speed=0;m.edge+=dt;
      m.cue=m.edge>=.34?'edge':'';
      if(m.cue&&!m.wait)recover(t);
    }
    if(t.mesh)t.mesh.rotation.y=t.yaw;
  }

  function exit(t){
    if(!t||t.destroyed||!finite(pose(t)))return null;
    const from=pose(t);
    for(const [turn,d] of [[Math.PI/2,2.25],[-Math.PI/2,2.25],[Math.PI,3.15],[0,3.15],[.78,2.9],[-.78,2.9]]){
      const yaw=from.yaw+turn,x=from.x-Math.sin(yaw)*d,z=from.z-Math.cos(yaw)*d;
      if(!world.contains(x,z,.35))continue;
      const y=world.floor(x,z,from.y);
      if(y==null||y-from.y>UP||from.y-y>DOWN)continue;
      const to={x,y:y+.04,z};
      if(world.zoneAllowed?.(from,to)===false||world.blocked(x,to.y,z,.32,1.75))continue;
      const n=Math.ceil(d/.30);
      let clear=true;
      for(let i=0;i<=n;i++){
        const f=i/n,P={x:from.x+(x-from.x)*f,z:from.z+(z-from.z)*f};
        if(world.zoneAllowed?.(from,P)===false||world.blocked(P.x,Math.max(from.y,to.y)+.03,P.z,.30,1.72)){
          clear=false;break;
        }
      }
      if(clear)return to;
    }
    return null;
  }
  return {drive,reset,cue,recover,exit};
}
