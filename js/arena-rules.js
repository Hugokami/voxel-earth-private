// Fictional arcade bumper rules. Controller owns movement/visuals; this module
// owns bounded round time, score, effects, and safe slot recycling. No wallet.
import {ARENA_POWER_KITS} from './arena-loadouts.js';
export {ARENA_POWER_KITS};
export const ARENA_MAX_HEALTH=100;
export const ARENA_TARGET_SCORE=6;
export const ARENA_DURATION=180;
export const ARENA_RESPAWN_SECONDS=2.4;
export const ARENA_SHIELD_SECONDS=1.35;
export const ARENA_GUARD_SECONDS=3;
const GUARD_DAMAGE_FACTOR=.70;
export const ARENA_CHARGE_CUT=.8,ARENA_MIN_RELOAD=.35;
export const ARENA_SPAWN_CLEARANCE=4.25;
export const ARENA_SLOT_SPACING=9;

export const ARENA_MAX_EFFECTS=18;
const EVENT_LIMIT=96, STEP=.05, CAR_RADIUS=1.35, CAR_END_SPACING=1.05,CAR_END_RADIUS=1.05;

const EPSILON=1e-8;
const safeSq=ARENA_SPAWN_CLEARANCE**2;
const slotSpacingSq=ARENA_SLOT_SPACING**2;
const pose=({x,z,yaw}={})=>[x,z,yaw].every(Number.isFinite);
const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const dec=(remaining,dt)=>remaining-dt<=EPSILON?0:remaining-dt;
const actorFor=(match,id)=>match.actors.find(actor=>actor.id===id);

function pickSlot(match,actor) {
  const live=match.actors.filter(other=>actor!==other&&other.active&&pose(other));
  let best=null,bestDistance=-1;
  for(let i=0;i<match.spawnSlots.length;i++){
    const n=(match.nextSlot+i)%match.spawnSlots.length,slot=match.spawnSlots[n];
    let distance=Infinity;
    for(const other of live)distance=Math.min(distance,sq(slot,other));
    if(distance>=safeSq&&distance>bestDistance){
      best=n;
      bestDistance=distance;
    }
  }
  if(best===null)return null;
  match.nextSlot=(best+1)%match.spawnSlots.length;
  return match.spawnSlots[best];
}
function respawnActor(match,actor) {
  const slot=pickSlot(match,actor);
  if(!slot)return false;
  Object.assign(actor,slot,{active:true,health:ARENA_MAX_HEALTH,respawn:0,
    shield:ARENA_SHIELD_SECONDS,guard:0,slow:0,powerCooldown:0,chargePrimed:false,spawnRevision:actor.spawnRevision+1});
  return true;
}

export function createArenaMatch({roster,spawnSlots,targetScore=ARENA_TARGET_SCORE,duration=ARENA_DURATION,seed=0}={}) {
  if(!Array.isArray(roster)||roster.length<2||roster.length>6)throw new RangeError('Arena requires 2 to 6 drivers');
  const ids=new Set();
  const actors=roster.map(entry=>{
    if(typeof entry?.id!=='string'||!entry.id||ids.has(entry.id)||!Object.hasOwn(ARENA_POWER_KITS,entry.kit))
      throw new TypeError('Arena drivers need unique IDs and a known exclusive kit');
    ids.add(entry.id);
    return {id:entry.id,kit:entry.kit,x:0,z:0,yaw:0,active:false,
      health:0,maxHealth:ARENA_MAX_HEALTH,shield:0,guard:0,slow:0,powerCooldown:0,chargePrimed:false,respawn:0,score:0,spawnRevision:0};
  });
  if(!Array.isArray(spawnSlots)||spawnSlots.length<actors.length||!spawnSlots.every(slot=>slot&&pose(slot)))
    throw new TypeError('Arena needs one valid authored slot per driver');
  const slots=spawnSlots.map(({x,z,yaw})=>Object.freeze({x,z,yaw}));
  for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++)
    if(sq(slots[i],slots[j])<slotSpacingSq)throw new RangeError('Arena spawn slots are not safely separated');
  if(!Number.isInteger(targetScore)||targetScore<1||!Number.isFinite(duration)||duration<=0)
    throw new RangeError('Arena needs a positive round limit');
  const nextSlot=(Number.isFinite(seed)?seed>>>0:0)%slots.length;
  const match={actors,spawnSlots:Object.freeze(slots),nextSlot,phase:'active',
    elapsed:0,duration,targetScore,winner:null,resultReason:null,resolving:false,effects:[],events:[],effectSequence:1};
  for(const actor of actors)respawnActor(match,actor);
  return match;
}

function finish(match,winner,reason) {
  match.phase='finished';
  match.winner=winner;
  match.resultReason=reason;
  match.effects.length=0;
}
function disable(match,target,creditId) {
  if(match.phase!=='active'||!target?.active)return false;
  if(creditId!=null&&target.shield>0)return false;
  Object.assign(target,{active:false,health:0,respawn:ARENA_RESPAWN_SECONDS,shield:0,guard:0,slow:0,powerCooldown:0,chargePrimed:false});
  const scorer=creditId==null?null:actorFor(match,creditId);
  if(scorer?.active&&scorer!==target){
    scorer.score++;
    if(scorer.score>=match.targetScore)finish(match,scorer.id,'target');
  }
  return true;
}
// The optional out-of-play hook disables/recycles without awarding a point by default.
export function disableArenaVehicle(match,id,creditId=null) {
  return !match.resolving&&disable(match,actorFor(match,id),creditId);
}


// Guard is a short pickup protection timer, not the respawn shield. It never
// locks actions and can only refresh a longer remaining window, not stack.
export function grantArenaGuard(match,actorId,seconds=ARENA_GUARD_SECONDS){
  if(match?.phase!=='active'||match.resolving||!Number.isFinite(seconds)||seconds<=0)return false;
  const actor=actorFor(match,actorId),duration=Math.min(seconds,ARENA_GUARD_SECONDS);
  if(!actor?.active||duration<=(actor.guard??0)+EPSILON)return false;
  actor.guard=duration;
  return true;
}
function tickTimers(match,step){
  let expiring=null;
  const flight=match.effects.length>0;
  for(const actor of match.actors){
    if(actor.active){
      const shield=dec(actor.shield,step),guard=dec(actor.guard,step);
      // Only timers that expired during this substep need their previous values.
      if(flight&&((shield===0&&actor.shield>0)||(guard===0&&actor.guard>0))){
        (expiring??=new Map()).set(actor,{shield:actor.shield,guard:actor.guard});
      }
      actor.powerCooldown=dec(actor.powerCooldown,step);
      actor.shield=shield;actor.guard=guard;
      actor.slow=dec(actor.slow,step);
    }else actor.respawn=dec(actor.respawn,step);
  }
  return expiring;
}

// The protection window is [grant, expire): contact on its end is unprotected.
const protectedAt=(actor,kind,expiring,contact)=>{
  return actor[kind]>0||(expiring?.get(actor)?.[kind]??0)-contact>EPSILON;
};

function clearLine(blocked,from,to){
  if(typeof blocked!=='function')return true;
  try{return !blocked(from,to);}catch{return false;}
}

function note(match,effect,type,x=effect.x,z=effect.z,detail={}){
  if(match.events.length>=EVENT_LIMIT)match.events.shift();
  match.events.push({type,effectId:effect.id,actorId:effect.actorId,kit:effect.kit,x,z,yaw:effect.yaw,
    sourceX:effect.sourceX,sourceZ:effect.sourceZ,...detail});
}

export function drainArenaEvents(match){
  return match.events.splice(0);
}

// First touch between a short game sprite segment and a simplified car circle.
function spriteEntry(from,to,tx,tz,radius){
  const x=tx-from.x,z=tz-from.z,dx=to.x-from.x,dz=to.z-from.z;
  if(x*x+z*z<=radius*radius)return 0;
  const len=dx*dx+dz*dz;
  if(len<=EPSILON)return null;
  const along=(x*dx+z*dz)/len;
  const cross=(x-along*dx)**2+(z-along*dz)**2;
  if(cross>radius*radius)return null;
  const at=along-Math.sqrt((radius*radius-cross)/len);
  return at>=0&&at<=1?at:null;
}

function carContact(from,to,actor,radius){
  let early=spriteEntry(from,to,actor.x,actor.z,CAR_RADIUS+radius);
  if(early===0)return early;
  // A visible compact car has a nose and tail; preserve the old lateral
  // contact radius, but don't let a clear shot through those ends.
  const dx=Math.sin(actor.yaw)*CAR_END_SPACING,dz=Math.cos(actor.yaw)*CAR_END_SPACING;
  for(const sign of [-1,1]){
    const t=spriteEntry(from,to,actor.x+dx*sign,actor.z+dz*sign,CAR_END_RADIUS+radius);
    if(t!==null&&(early===null||t<early))early=t;
  }
  return early;
}
function firstWall(blocked,from,to){
  if(clearLine(blocked,from,to))return 1;
  let lo=0,hi=1;
  for(let i=0;i<7;i++){
    const t=(lo+hi)*.5;
    const sample={x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t};
    if(clearLine(blocked,from,sample))lo=t;
    else hi=t;
  }
  return lo;
}

function hit(match,effect,power,target,energy,guarded){
  const dx=target.x-effect.sourceX,dz=target.z-effect.sourceZ,d=Math.hypot(dx,dz)||1;
  const actual=Math.min(target.health,guarded?Math.ceil(energy*GUARD_DAMAGE_FACTOR):energy);
  target.health-=actual;
  const disabled=target.health===0&&disable(match,target,effect.actorId);
  if(!disabled&&power.slow>0&&target.slow===0)target.slow=power.slow;
  note(match,effect,'hit',target.x,target.z,{targetId:target.id,energy:actual,disabled,...(guarded?{guarded:true}:null),
    pushX:disabled?0:dx/d*power.push,pushZ:disabled?0:dz/d*power.push});
}

function movePacket(match,effect,power,distance,blocked,expiring){
  const from={x:effect.x,z:effect.z};
  const to={x:from.x+effect.dx*distance,z:from.z+effect.dz*distance};
  const wall=firstWall(blocked,from,to);
  let target=null,entry=Infinity;
  for(const other of match.actors){
    if(other.id===effect.actorId||!other.active||!pose(other))continue;
    const t=carContact(from,to,other,effect.radius);
    if(t!==null&&t<entry&&(wall===1||t<wall)&&clearLine(blocked,from,other)){
      entry=t;target=other;
    }
  }
  if(target){
    const contact=entry*distance/power.speed;
    if(protectedAt(target,'shield',expiring,contact))
      note(match,effect,'blocked',target.x,target.z,{targetId:target.id,reason:'shield'});
    else hit(match,effect,power,target,power.energy,protectedAt(target,'guard',expiring,contact));
    return false;
  }
  if(wall<1){
    note(match,effect,'blocked',from.x+(to.x-from.x)*wall,from.z+(to.z-from.z)*wall,{reason:'wall'});
    return false;
  }
  effect.x=to.x;effect.z=to.z;
  return true;
}

function expandFan(match,effect,power,distance,blocked,expiring){
  const prev=effect.radius;
  effect.radius+=distance;
  const crossing=[];
  for(const other of match.actors){
    if(other.id===effect.actorId||!other.active||effect.seen.has(other.id)||!pose(other))continue;
    const x=other.x-effect.sourceX,z=other.z-effect.sourceZ,d=Math.hypot(x,z);
    if(d<prev||d>effect.radius||d<=EPSILON||(x*effect.dx+z*effect.dz)/d<power.minDot)continue;
    crossing.push({other,d});
  }
  crossing.sort((a,b)=>a.d-b.d);
  for(const {other,d} of crossing){
    effect.seen.add(other.id);
    if(!clearLine(blocked,effect,other))continue;
    const contact=(d-prev)/power.speed;
    if(protectedAt(other,'shield',expiring,contact))
      note(match,effect,'blocked',other.x,other.z,{targetId:other.id,reason:'shield'});
    else{
      hit(match,effect,power,other,effect.scores?power.energy*.5:power.energy,protectedAt(other,'guard',expiring,contact));
      if(++effect.scores>=power.maxTargets||match.phase!=='active')return false;
    }
  }
  return true;
}

function advanceEffects(match,step,blocked,expiring){
  for(let i=0;i<match.effects.length&&match.phase==='active';){
    const effect=match.effects[i],power=ARENA_POWER_KITS[effect.kit],owner=actorFor(match,effect.actorId);
    if(!owner?.active||owner.spawnRevision!==effect.revision){
      note(match,effect,'expire');
      match.effects.splice(i,1);continue;
    }
    if(effect.chargeLeft>0){
      // A visible charge moves and turns with its owner. It cannot touch
      // another car until the actual launch event locks the current heading.
      if(!pose(owner)){note(match,effect,'expire');match.effects.splice(i,1);continue;}
      effect.x=effect.sourceX=owner.x;effect.z=effect.sourceZ=owner.z;effect.yaw=owner.yaw;
      effect.dx=-Math.sin(effect.yaw);effect.dz=-Math.cos(effect.yaw);
      effect.chargeLeft=dec(effect.chargeLeft,step);
      if(effect.chargeLeft===0)note(match,effect,'launch');
      i++;continue;
    }
    const distance=Math.min(effect.remaining,step*power.speed);
    const allowWall=blocked??effect.blocked;
    const keep=power.shape==='fan'?expandFan(match,effect,power,distance,allowWall,expiring):
      movePacket(match,effect,power,distance,allowWall,expiring);
    if(match.phase!=='active')break;
    effect.remaining=Math.max(0,effect.remaining-distance);
    if(!keep||effect.remaining<=EPSILON){
      if(keep)note(match,effect,'expire');
      match.effects.splice(i,1);
    }else i++;
  }
}

export function stepArena(match,dt,{blocked}={}){
  if(match.phase!=='active'||match.resolving||!Number.isFinite(dt)||dt<=0)return [];
  const respawned=[];
  let remaining=Math.min(dt,match.duration-match.elapsed);
  match.resolving=true;
  try{
    while(remaining>EPSILON&&match.phase==='active'){
      let step=match.effects.length?Math.min(remaining,STEP):remaining;
      for(const actor of match.actors)if(!actor.active&&actor.respawn>0)step=Math.min(step,actor.respawn);
      // Cut a substep at a charge boundary. Any remaining time advances
      // the launched bolt at its real time; protection expiry stays exact.
      for(const effect of match.effects)if(effect.chargeLeft>0)step=Math.min(step,effect.chargeLeft);
      remaining=dec(remaining,step);
      match.elapsed+=step;
      const expiring=tickTimers(match,step);
      if(match.duration-match.elapsed<=EPSILON){
        match.elapsed=match.duration;
        const best=Math.max(...match.actors.map(actor=>actor.score));
        const leaders=match.actors.filter(actor=>actor.score===best);
        finish(match,leaders.length===1?leaders[0].id:null,'time');
        break;
      }
      for(const actor of match.actors)if(!actor.active&&actor.respawn===0&&respawnActor(match,actor))respawned.push(actor.id);
      advanceEffects(match,step,blocked,expiring);
    }
  }finally{match.resolving=false;}
  return respawned;
}

export function useArenaShot(match,actorId,{blocked}={}){
  const actor=actorFor(match,actorId);
  if(match.phase!=='active'||match.resolving||match.effects.length>=ARENA_MAX_EFFECTS||
     !actor?.active||actor.shield>0||actor.powerCooldown>0||!pose(actor))return null;
  const power=ARENA_POWER_KITS[actor.kit];
  if(!power||power.windUp>0&&match.effects.some(effect=>effect.actorId===actorId&&effect.chargeLeft>0))return null;
  actor.powerCooldown=actor.chargePrimed?Math.max(ARENA_MIN_RELOAD,power.cooldown-ARENA_CHARGE_CUT):power.cooldown;
  actor.chargePrimed=false;
  const {x,z,yaw}=actor;
  const effect={id:match.effectSequence++,actorId,kit:actor.kit,x,z,yaw,sourceX:x,sourceZ:z,
    radius:power.radius,minDot:power.minDot,dx:-Math.sin(yaw),dz:-Math.cos(yaw),revision:actor.spawnRevision,
    remaining:power.range,chargeLeft:power.windUp,chargeTotal:power.windUp,
    blocked,seen:power.shape==='fan'?new Set():null,scores:0};
  match.effects.push(effect);
  note(match,effect,effect.chargeLeft>0?'charge':'launch');
  return {actorId,kit:actor.kit,x,z,yaw,effectId:effect.id,hits:[],...(effect.chargeLeft>0?{charging:true}:null)};
}
export const useArenaPower=useArenaShot;

export function snapshotArena(match){
  return {phase:match.phase,winner:match.winner,resultReason:match.resultReason,
    elapsed:match.elapsed,duration:match.duration,targetScore:match.targetScore,
    actors:match.actors.map(actor=>({...actor})),effects:match.effects.map(({id,actorId,kit,x,z,yaw,sourceX,sourceZ,radius,minDot,chargeLeft,chargeTotal})=>
      ({id,actorId,kit,x,z,yaw,sourceX,sourceZ,radius,minDot,...(chargeLeft>0?{chargeLeft,chargeTotal}:null)}))};
}
