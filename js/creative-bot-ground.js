import {B} from './world.js';

const HALF=.26, HEIGHT=1.9, FOOT=.025, MAX_SQUAD=10;
const RINGS=[18,26,36,11,6,3.5];
const SPAWN_LEVELS=[0,1,-1,-2,-3];
const WALK_LEVELS=[0,1,-1];

// Creative uses local walkable terrain, not Battle Royale's aerial drop or
// global roof search. These probes are bounded to a few cells and ten actors.
export function createCreativeBotGround({read,solid,blocked,bounds}){
  function clear(x,z,y){
    return !blocked(x,y+FOOT,z,HALF,HEIGHT)&&
      read(Math.floor(x),Math.floor(y+FOOT),Math.floor(z))!==B.WATER;
  }
  function surface(x,z,ref,levels,wide=false){
    const {halfX,halfZ}=bounds();
    if(Math.abs(x)+HALF>=halfX||Math.abs(z)+HALF>=halfZ)return null;
    const cx=Math.floor(x),cz=Math.floor(z);
    const l=Math.floor(x-HALF),r=Math.floor(x+HALF),n=Math.floor(z-HALF),s=Math.floor(z+HALF);
    for(const delta of levels){
      const y=ref+delta,below=y-1;
      if(wide){
        if(!solid(l,below,n)||!solid(r,below,n)||!solid(l,below,s)||!solid(r,below,s)||
          read(l,y,n)===B.WATER||read(r,y,n)===B.WATER||read(l,y,s)===B.WATER||read(r,y,s)===B.WATER)continue;
      }else if(!solid(cx,below,cz)&&!solid(l,below,n)&&!solid(r,below,n)&&
        !solid(l,below,s)&&!solid(r,below,s))continue;
      // A leading foot can meet the next tread before the body center
      // crosses its cell; the collision check still tests the whole body.
      if(clear(x,z,y))return y;
    }
    return null;
  }

  function plan(focus,count,seed){
    if(![focus.x,focus.y,focus.z].every(Number.isFinite))return [];
    const result=[],t=Math.floor(focus.y+.12);
    const limit=Math.max(0,Math.min(MAX_SQUAD,count|0));
    const angle=(seed>>>0)/0x100000000*Math.PI*2;
    for(let ring=0;ring<RINGS.length;ring++){
      for(let i=0;i<16&&result.length<limit;i++){
        const a=angle+(i/16+ring*.023)*Math.PI*2;
        const x=focus.x+Math.cos(a)*RINGS[ring],z=focus.z+Math.sin(a)*RINGS[ring];
        if(result.some(p=>(p.x-x)**2+(p.z-z)**2<2.25**2))continue;
        const y=surface(x,z,t,SPAWN_LEVELS,true);
        if(y!==null)result.push({x,y,z,yaw:Math.atan2(x-focus.x,z-focus.z)});
      }
      if(result.length===limit)break;
    }
    return result;
  }

  function step(bot,x,z,dt){
    const ref=bot.practiceFloor,p=bot.pos;
    function attempt(nx,nz){
      const floor=surface(nx,nz,ref,WALK_LEVELS);
      if(floor===null)return null;
      const want=floor+FOOT;
      if(want>p.y+.015){
        // Rise into headroom before entering the riser, rather than sliding
        // the model through the front of the next block. Keep the original
        // foothold until the close-by target can actually be reached.
        if(!clear(p.x,p.z,floor))return null;
        const y=Math.min(want,p.y+dt*7);
        if(y<want-.015)return {x:p.x,y,z:p.z,floor:ref};
        return {x:nx,y:want,z:nz,floor};
      }
      const y=Math.max(want,p.y-dt*8);
      if(y>want+.015&&blocked(nx,y,nz,HALF,HEIGHT))return null;
      return {x:nx,y,z:nz,floor};
    }
    const result=attempt(x,z);
    if(result)return result;
    // Slide beside walls instead of alternating a blocked diagonal nudge.
    const firstX=Math.abs(x-p.x)>=Math.abs(z-p.z);
    const slideX=()=>x!==p.x?attempt(x,p.z):null;
    const slideZ=()=>z!==p.z?attempt(p.x,z):null;
    return firstX?(slideX()??slideZ()):(slideZ()??slideX());
  }

  function push(bot,dx,dz){
    const p=bot.pos,steps=Math.min(12,Math.ceil(Math.hypot(dx,dz)/.18));
    const firstX=p.x,firstZ=p.z;
    for(let n=1;n<=steps;n++){
      const x=firstX+dx*n/steps,z=firstZ+dz*n/steps;
      if(surface(x,z,bot.practiceFloor,[0])===null||blocked(x,p.y,z,HALF,HEIGHT))break;
      p.x=x;p.z=z;
    }
  }

  return {plan,step,push};
}
