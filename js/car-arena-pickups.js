import {ARENA_CHARGE_CUT,ARENA_MIN_RELOAD} from './arena-rules.js';
// Match-local, arcade-only pickups. The arena controller owns stepping this state.
export const ARENA_PICKUP_RADIUS=2.25;
export const ARENA_PICKUP_KINDS=Object.freeze({
  repair:Object.freeze({label:'Repair',respawn:22}),
  guard:Object.freeze({label:'Guard',respawn:19}),
  charge:Object.freeze({label:'Quick Charge',respawn:16}),
});
const pad=(id,kind,x,z)=>Object.freeze({id,kind,x,z});
export const ARENA_PICKUP_PADS=Object.freeze([
  pad('repair-ne','repair',46,-58),pad('repair-sw','repair',-46,58),
  pad('guard-ne','guard',24,-30),pad('guard-sw','guard',-24,30),
  pad('charge-e','charge',40,0),pad('charge-w','charge',-40,0),
]);

export function createArenaPickups(){
  return ARENA_PICKUP_PADS.map((p,index)=>({...p,active:true,remaining:0,tie:index}));
}
const eligible=a=>Boolean(a&&typeof a.id==='string'&&a.id&&a.active&&Number.isFinite(a.health)&&a.health>0&&
  Number.isFinite(a.x)&&Number.isFinite(a.z)&&!(a.shield>0));

export function applyArenaPickup(kind,actor,grantGuard){
  if(!eligible(actor))return false;
  if(kind==='repair'){
    if(!Number.isFinite(actor.maxHealth)||actor.health>=actor.maxHealth)return false;
    actor.health=Math.min(actor.maxHealth,actor.health+24);
    return true;
  }
  if(kind==='charge'){
    if(!Number.isFinite(actor.powerCooldown)||actor.chargePrimed)return false;
    // Use exactly one charge: shorten the current reload when useful, or
    // prime the next reload when the car arrives already ready to fire.
    if(actor.powerCooldown>ARENA_MIN_RELOAD){
      actor.powerCooldown=Math.max(ARENA_MIN_RELOAD,actor.powerCooldown-ARENA_CHARGE_CUT);
    }else actor.chargePrimed=true;
    return true;
  }
  // This is deliberately NOT the spawn shield. The rules owner supplies the
  // nonstacking protection timer and applies it only to Arena hit integrity.
  return kind==='guard'&&typeof grantGuard==='function'&&grantGuard(actor,3)===true;
}

export function stepArenaPickups(pads,actors,dt,apply){
  if(!Number.isFinite(dt)||dt<=0||typeof apply!=='function')return [];
  const roster=actors.filter(eligible).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const events=[],claimed=new Set(),rangeSq=ARENA_PICKUP_RADIUS**2;
  for(const p of pads){
    if(!p.active){
      p.remaining=Math.max(0,p.remaining-dt);
      if(p.remaining>1e-8)continue;
      p.remaining=0;p.active=true;
    }
    const contenders=[];
    for(let i=0;i<roster.length;i++){
      const a=roster[i];
      if(claimed.has(a.id))continue;
      const d=(a.x-p.x)**2+(a.z-p.z)**2;
      if(d<=rangeSq)contenders.push({actor:a,d,rank:(i-p.tie%roster.length+roster.length)%roster.length});
    }
    contenders.sort((a,b)=>a.d-b.d||a.rank-b.rank);
    for(const {actor} of contenders){
      if(apply(p.kind,actor)!==true)continue;
      claimed.add(actor.id);
      p.active=false;p.remaining=ARENA_PICKUP_KINDS[p.kind].respawn;p.tie=(p.tie+1)%roster.length;
      events.push({padId:p.id,kind:p.kind,actorId:actor.id,x:p.x,z:p.z});
      break;
    }
  }
  return events;
}
