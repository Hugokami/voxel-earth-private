const HALF_WIDTH=1.42,HALF_LENGTH=2.52,MAX_LEVEL_GAP=1.06;
const SEPARATION=.38,COOLDOWN=.85,MIN_SPEED=9;
const pos=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// Tuned arcade points, not a physical-energy calculation.
export function brCarBotDamage(speed){
  if(!Number.isFinite(speed)||speed<MIN_SPEED)return 0;
  return Math.round(12+128*clamp((speed-MIN_SPEED)/31,0,1));
}
function clip(start,change,limit,interval){
  if(Math.abs(change)<1e-6)return Math.abs(start)<=limit;
  const a=(-limit-start)/change,b=(limit-start)/change;
  interval[0]=Math.max(interval[0],Math.min(a,b));
  interval[1]=Math.min(interval[1],Math.max(a,b));
  return interval[0]<=interval[1];
}

function arcadeContact(from,to,bot,sin,cos){
  const dx=from.x-bot.x,dz=from.z-bot.z,stepX=to.x-from.x,stepZ=to.z-from.z;
  const interval=[0,1];
  if(!clip(dx*cos-dz*sin,stepX*cos-stepZ*sin,HALF_WIDTH,interval)||
     !clip(dx*sin+dz*cos,stepX*sin+stepZ*cos,HALF_LENGTH,interval)||
     !clip(from.y-bot.y,to.y-from.y,MAX_LEVEL_GAP,interval))return null;
  return interval[0];
}

export function createBrCarBotImpact(){
  let car=null,previous=null,time=0,touches=new WeakMap();
  function reset(){car=null;previous=null;time=0;touches=new WeakMap();}
  function tick(dt,driver,bots,{occluded=()=>false,onContact=()=>{}}={}){
    if(!Number.isFinite(dt)||dt<=0||dt>.15)return 0;
    time+=dt;
    if(driver?.type!=='car'||driver.destroyed||!pos(driver.pos)||!Number.isFinite(driver.yaw)){
      car=null;previous=null;
      return 0;
    }
    const to={x:driver.pos.x,y:driver.pos.y,z:driver.pos.z};
    if(car!==driver||!previous){car=driver;previous=to;return 0;}
    const from=previous;previous=to;
    const dx=to.x-from.x,dz=to.z-from.z,distance=Math.hypot(dx,dz);
    const displaySpeed=Math.abs(Number.isFinite(driver.speed)?driver.speed:0);
    // Never interpret spawn, recovery, terrain corrections or a warp as a hit.
    if(distance>(Math.max(86,displaySpeed+16)*dt+.22)||Math.abs(to.y-from.y)>1.3)return 0;
    const speed=Math.min(displaySpeed,distance/dt*1.08);
    const points=brCarBotDamage(speed);
    const sin=Math.sin(driver.yaw),cos=Math.cos(driver.yaw),travelY=to.y-from.y;
    let hits=0;
    for(const bot of bots){
      if(!bot.alive||bot.aboard||bot.skydiving||bot.rig?.root?.visible===false)continue;
      const p=bot.pos;
      if(!p)continue;
      const prior=touches.get(bot);
      const sx=p.x-to.x,sz=p.z-to.z;
      const overlapping=Math.abs(sx*cos-sz*sin)<=HALF_WIDTH+SEPARATION&&
        Math.abs(sx*sin+sz*cos)<=HALF_LENGTH+SEPARATION&&Math.abs(p.y-to.y)<=MAX_LEVEL_GAP+SEPARATION;
      if(prior?.inside){
        if(!overlapping)prior.inside=false;
        continue; // separation is real only once a whole frame finishes outside
      }
      if(p.x<Math.min(from.x,to.x)-3||p.x>Math.max(from.x,to.x)+3||
         p.z<Math.min(from.z,to.z)-3||p.z>Math.max(from.z,to.z)+3||!pos(p))continue;
      const t=arcadeContact(from,to,p,sin,cos);
      if(t==null)continue;
      const contact={x:from.x+dx*t,y:from.y+travelY*t,z:from.z+dz*t};
      if(occluded(contact,p))continue;
      const now=prior??{inside:false,after:0};
      now.inside=overlapping;touches.set(bot,now);
      if(!points||time<now.after)continue;
      now.after=time+COOLDOWN;
      onContact(bot,points);
      hits++;
    }
    return hits;
  }
  return {tick,reset};
}
