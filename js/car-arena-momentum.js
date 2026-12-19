// Match-local driving incentive. Deliberately independent of weapons, score,
// pickups, progression, storage, render quality, and which actor is the player.
const gate=(id,label,x,z)=>Object.freeze({id,label,x,z,halfWidth:4,halfDepth:.8});
export const ARENA_MOMENTUM_GATES=Object.freeze([gate('east','East gate',70,-23),gate('west','West gate',-70,23)]);
export const ARENA_MOMENTUM_WINDOW=16;
export const ARENA_MOMENTUM_COOLDOWN=8;
export const ARENA_MOMENTUM_BURST=.9;
export const ARENA_MOMENTUM_BOOST=.10;

const finite=Number.isFinite;
const eligible=a=>Boolean(a&&typeof a.id==='string'&&a.id&&a.active===true&&finite(a.health)&&a.health>0&&
  !(a.shield>0)&&Number.isInteger(a.spawnRevision)&&a.spawnRevision>=1&&finite(a.x)&&finite(a.z));
const fit=(g,x)=>Math.abs(g.x-x)<=g.halfWidth;
function fresh(a){
  return {x:a.x,z:a.z,revision:a.spawnRevision,entry:[0,0],first:null,windowEnd:0,burstEnd:0,cooldownEnd:0};
}
function xOnLine(state,a,z){return state.x+(a.x-state.x)*((z-state.z)/(a.z-state.z));}

function crossed(state,a,index){
  const g=ARENA_MOMENTUM_GATES[index],dz=a.z-state.z;
  const low=g.z-g.halfDepth,high=g.z+g.halfDepth;
  let entered=state.entry[index],pass=false;
  // A genuine entry through either end of the marked lane is required. Cars
  // placed in the stripe or sliding sideways through the center can't score.
  if(dz>0&&state.z<=low&&a.z>low)entered=fit(g,xOnLine(state,a,low))?-1:0;
  if(dz<0&&state.z>=high&&a.z<high)entered=fit(g,xOnLine(state,a,high))?1:0;
  if((entered===-1&&state.z<g.z&&a.z>=g.z)||(entered===1&&state.z>g.z&&a.z<=g.z)){
    pass=fit(g,xOnLine(state,a,g.z));
    entered=0;
  }
  if(a.z<=low||a.z>=high||!fit(g,a.x))entered=0;
  state.entry[index]=entered;
  return pass;
}

export function createArenaMomentumGates(){
  const drivers=new Map();
  let elapsed=0;
  function reset(){drivers.clear();elapsed=0;}
  function step(actors,dt){
    if(!Array.isArray(actors)||!finite(dt)||dt<=0)return [];
    // This samples resolved movement, not teleports or time spent suspended.
    if(dt>.25){reset();return [];}
    elapsed+=dt;
    const events=[],seen=new Set();
    for(const a of actors){
      if(!a||typeof a.id!=='string'||seen.has(a.id))continue;
      seen.add(a.id);
      if(!eligible(a)){drivers.delete(a.id);continue;}
      let state=drivers.get(a.id);
      if(!state||state.revision!==a.spawnRevision||
         Math.hypot(a.x-state.x,a.z-state.z)>dt*42+.30){
        drivers.set(a.id,fresh(a));continue;
      }
      if(state.windowEnd<=elapsed)state.first=null;
      for(let i=0;i<ARENA_MOMENTUM_GATES.length;i++){
        if(!crossed(state,a,i)||state.cooldownEnd>elapsed)continue;
        const gateId=ARENA_MOMENTUM_GATES[i].id,nextGateId=ARENA_MOMENTUM_GATES[1-i].id;
        if(state.first===gateId)continue;
        if(state.first!==null){
          state.first=null;state.windowEnd=0;
          state.burstEnd=elapsed+ARENA_MOMENTUM_BURST;state.cooldownEnd=elapsed+ARENA_MOMENTUM_COOLDOWN;
          events.push({type:'momentum',actorId:a.id,gateId,nextGateId:null});
        }else{
          state.first=gateId;state.windowEnd=elapsed+ARENA_MOMENTUM_WINDOW;
          events.push({type:'armed',actorId:a.id,gateId,nextGateId});
        }
      }
      state.x=a.x;state.z=a.z;
    }
    for(const id of drivers.keys())if(!seen.has(id))drivers.delete(id);
    return events;
  }

  function boostScale(id){
    const remaining=Math.max(0,(drivers.get(id)?.burstEnd??0)-elapsed);
    return 1+ARENA_MOMENTUM_BOOST*Math.min(1,remaining/ARENA_MOMENTUM_BURST);
  }

  function cue(id,{reducedMotion=false}={}){
    const state=drivers.get(id);
    if(!state)return null;
    if(state.burstEnd>elapsed)return {gateId:null,text:'Momentum',flash:!reducedMotion};
    const next=state.first&&state.windowEnd>elapsed&&ARENA_MOMENTUM_GATES.find(g=>g.id!==state.first);
    return next?{gateId:next.id,text:'Next: '+next.label,flash:false}:null;
  }

  return {step,reset,boostScale,cue};
}

