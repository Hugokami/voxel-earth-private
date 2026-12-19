import * as T from 'three';
import {ARENA_POWER_KITS} from './arena-loadouts.js';

// Render-only arcade light. Rules own every accepted action, position and hit.
export const ARENA_COMBAT_FX_BUDGET=Object.freeze({ribbons:36,motes:18,cues:8,flights:12});
const empty=Object.freeze([]);
const art=Object.freeze({
  pulse:{core:0xa6faff,shell:0x32d9ed,tail:0x22799e},
  foam:{core:0xffc5ef,shell:0xd85cde,tail:0x8b3c9e},
  arc:{core:0xffdf92,shell:0xffab4b,tail:0xae592c},
  scatter:{core:0xe2ffc2,shell:0x81e76d,tail:0x3e8d51},
  lance:{core:0xfff4bc,shell:0xffcf67,tail:0xbb6625},
});
const hitColor=0xff6569,hitShell=0xd62844,confirmedColor=0xffdb8c,neutral=0x8bb5bc;
const finite=(value)=>typeof value==='number'&&Number.isFinite(value);
const enabled=(setting)=>typeof setting==='function'?!!setting():!!setting;
const at=(event)=>finite(event?.x)&&finite(event?.z);
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));

export function arenaHitDirection(x,z,yaw,sourceX,sourceZ){
  if(!finite(x)||!finite(z)||!finite(yaw)||!finite(sourceX)||!finite(sourceZ))return null;
  const dx=sourceX-x,dz=sourceZ-z;
  if(dx*dx+dz*dz<.0001)return null;
  const side=dx*Math.cos(yaw)-dz*Math.sin(yaw);
  const front=-dx*Math.sin(yaw)-dz*Math.cos(yaw);
  return Math.abs(side)>Math.abs(front)?(side>0?'right':'left'):(front>0?'front':'rear');
}

function batch(group,geometry,max,name){
  const material=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const mesh=new T.InstancedMesh(geometry,material,max);
  mesh.name=name;
  mesh.count=0;
  mesh.visible=false;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0,new T.Color(0xffffff));
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  group.add(mesh);
  return {mesh,geometry,material,max,used:0};
}

export function createArenaCombatEffects({group,lowGraphics=false,reducedMotion=false,playSound=()=>{},onFeedback=()=>{}}){
  const budget=ARENA_COMBAT_FX_BUDGET;
  const ribbons=batch(group,new T.BoxGeometry(1,1,1),budget.ribbons,'Arena power trails');
  const motes=batch(group,new T.OctahedronGeometry(.5,0),budget.motes,'Arena bright motes');
  const drawObject=new T.Object3D(),color=new T.Color();
  const slots=Array.from({length:budget.cues},()=>({ttl:0,span:0,x:0,y:0,z:0,yaw:0,kit:'pulse',role:'launch'}));
  const soundGate={charge:0,launch:0,incoming:0,confirmed:0,blocked:0};
  let flights=empty,groundY=0,next=0,disposed=false,liveFlights=0,visibleCues=0;

  function put(target,x,y,z,sx,sy,sz,yaw,tint,tilt=0){
    if(target.used>=target.max)return;
    const index=target.used++;
    drawObject.position.set(x,y,z);
    drawObject.rotation.set(0,yaw,tilt);
    drawObject.scale.set(sx,sy,sz);
    drawObject.updateMatrix();
    target.mesh.setMatrixAt(index,drawObject.matrix);
    target.mesh.setColorAt(index,color.setHex(tint));
  }
  function finish(target){
    target.mesh.count=target.used;
    target.mesh.visible=target.used>0;
    if(target.used){
      target.mesh.instanceMatrix.needsUpdate=true;
      target.mesh.instanceColor.needsUpdate=true;
    }
  }
  function sound(kind,kit){
    if(soundGate[kind]>0)return;
    soundGate[kind]=.14;
    try{playSound({kind,kit});}catch{/* Graphics and hit feedback do not depend on audio. */}
  }
  function queue(role,event,y,ttl){
    // Keep a player's actual hits ahead of short ambient cues under burst load.
    let index=-1;
    for(let i=0;i<slots.length;i++){
      const candidate=(next+i)%slots.length;
      if(slots[candidate].ttl<=0){index=candidate;break;}
    }
    if(index===-1)for(let i=0;i<slots.length;i++){
      const c=slots[i];
      if(c.role==='incoming'||c.role==='confirmed')continue;
      if(index===-1||c.ttl<slots[index].ttl)index=i;
    }
    if(index===-1){
      if(role!=='incoming'&&role!=='confirmed')return;
      index=0;
      for(let i=1;i<slots.length;i++)if(slots[i].ttl<slots[index].ttl)index=i;
    }
    next=(index+1)%slots.length;
    const cue=slots[index];
    cue.ttl=cue.span=ttl;
    cue.x=event.x;cue.y=y;cue.z=event.z;cue.yaw=finite(event.yaw)?event.yaw:0;
    cue.kit=event.kit;cue.role=role;
  }

  function paintEvent(event,y,player={}){
    if(disposed||!at(event)||!Object.hasOwn(art,event.kit)||!finite(y))return;
    const own=typeof player.playerId==='string'&&event.actorId===player.playerId;
    if(event.type==='charge'){
      if(own)sound('charge',event.kit);
    }else if(event.type==='launch'){
      queue('launch',event,y,.23);
      if(own)sound('launch',event.kit);
    }else if(event.type==='blocked'){
      queue('blocked',event,y,.25);
      if(own)sound('blocked',event.kit);
    }else if(event.type==='hit'&&finite(event.energy)&&event.energy>0){
      const targetId=event.targetId??event.hitId;
      const incoming=typeof player.playerId==='string'&&targetId===player.playerId;
      const role=incoming?'incoming':own?'confirmed':'ambient';
      queue(role,event,y,(incoming||own)?.42:.28);
      if(incoming||own){
        const direction=incoming?arenaHitDirection(
          finite(player.playerX)?player.playerX:event.x,
          finite(player.playerZ)?player.playerZ:event.z,
          player.playerYaw,event.sourceX,event.sourceZ):null;
        onFeedback({kind:role,direction,amount:event.energy,kit:event.kit,disabled:!!event.disabled,duration:1.05});
        sound(role,event.kit);
      }
    }
  }

  function syncFlights(nextFlights,y){
    if(disposed)return;
    flights=Array.isArray(nextFlights)?nextFlights:empty;
    groundY=finite(y)?y:0;
  }

  function flightCore(shot,quiet){
    const y=groundY,look=finite(shot.yaw)?shot.yaw:0,p=art[shot.kit];
    if(shot.chargeLeft>0){
      // A steady directional marker stays present in Low and Reduce Motion.
      // It is a telegraph attached to the car, never a damaging projectile.
      const dx=-Math.sin(look),dz=-Math.cos(look);
      const progress=quiet?0:1-clamp(shot.chargeLeft/shot.chargeTotal,0,1);
      put(motes,shot.x+dx*1.9,y+1.18,shot.z+dz*1.9,
        .55+progress*.27,.45,.55+progress*.27,look,p.core);
      put(ribbons,shot.x+dx*2.61,y+.87,shot.z+dz*2.61,.16,.115,1.54,look,p.shell);
      return;
    }
    if(ARENA_POWER_KITS[shot.kit].shape==='fan')return;
    const isFoam=shot.kit==='foam';
    const size=isFoam?1.08:1.16;
    put(motes,shot.x,y+(isFoam?1.07:.98),shot.z,size,size*.78,size,look,p.core,quiet?0:.23);
    // A lit core stays visible even when trails are reduced or the arena blooms.
    put(ribbons,shot.x,y+.59,shot.z,isFoam?.72:.43,.20,isFoam?.84:1.42,look,p.shell);
  }

  function flightAccent(shot,quiet){
    const yaw=finite(shot.yaw)?shot.yaw:0,p=art[shot.kit],y=groundY;
    if(shot.chargeLeft>0)return;
    if(ARENA_POWER_KITS[shot.kit].shape==='fan'){
      const radius=finite(shot.radius)?clamp(shot.radius,0,50):0;
      if(radius<.08)return;
      const half=Math.acos(clamp(finite(shot.minDot)?shot.minDot:.36,0,1));
      const count=shot.kit==='scatter'?quiet?3:5:quiet?5:7;
      for(let i=0;i<count;i++){
        const angle=yaw+(2*i/(count-1)-1)*half;
        put(ribbons,shot.x-Math.sin(angle)*radius,y+.36,shot.z-Math.cos(angle)*radius,
          clamp(radius*half*.56,.43,3.4),.36,.24,angle,i===(count-1)/2?p.core:p.shell);
      }
      return;
    }
    if(!finite(shot.sourceX)||!finite(shot.sourceZ))return;
    const span=clamp(Math.hypot(shot.x-shot.sourceX,shot.z-shot.sourceZ),0,quiet?1.8:3.3);
    if(span<.2)return;
    const dx=Math.sin(yaw),dz=Math.cos(yaw),isFoam=shot.kit==='foam';
    const width=isFoam?.31:shot.kit==='lance'?.14:.19;
    put(ribbons,shot.x+dx*span*.49,y+.83,shot.z+dz*span*.49,width,.19,span,yaw,p.tail);
    if(!quiet&&span>.75){
      const sx=Math.cos(yaw),sz=-Math.sin(yaw);
      for(const side of [-1,1])
        put(ribbons,shot.x+dx*span*.64+sx*side*.33,y+.70,shot.z+dz*span*.64+sz*side*.33,
          .16,.15,span*.43,yaw,side===1?p.shell:p.tail);
    }
  }
  function burstCore(cue,quiet){
    const {x,y,z,yaw,role}=cue;
    const p=art[cue.kit],hit=role==='incoming'||role==='confirmed'||role==='ambient';
    if(!hit)return;
    const tone=role==='incoming'?hitColor:role==='confirmed'?confirmedColor:p.core;
    const size=role==='ambient'?.68:1.04;
    put(motes,x,y+1.56,z,size,size,size,yaw,tone,quiet?0:.21);
    if(role!=='ambient')put(ribbons,x,y+1.26,z,1.32,.15,.26,yaw,tone);
  }
  function burstAccent(cue,quiet){
    const {x,y,z,yaw,role}=cue,p=art[cue.kit],dx=Math.sin(yaw),dz=Math.cos(yaw);
    if(role==='launch'||role==='blocked'){
      const width=role==='launch'?.43:.9,tone=role==='launch'?p.shell:neutral;
      put(ribbons,x,y+.91,z,width,.28,width*1.34,yaw,tone);
      if(role==='launch'&&!quiet)
        put(ribbons,x+dx*.58,y+.62,z+dz*.58,.22,.13,1.04,yaw,p.tail);
      return;
    }
    const span=quiet?.68:.44+.60*(1-cue.ttl/cue.span),sx=Math.cos(yaw),sz=-Math.sin(yaw);
    const tone=role==='incoming'?hitShell:role==='confirmed'?confirmedColor:p.shell;
    for(const side of [-1,1])
      put(ribbons,x+side*sx*span,y+1.32,z+side*sz*span,.49,.18,.29,yaw+side*.66,tone);
  }

  function tick(dt){
    if(disposed)return;
    dt=finite(dt)?clamp(dt,0,.1):0;
    for(const event in soundGate)soundGate[event]=Math.max(0,soundGate[event]-dt);
    ribbons.used=motes.used=liveFlights=visibleCues=0;
    const quiet=enabled(lowGraphics)||enabled(reducedMotion);
    for(const cue of slots){
      if(cue.ttl<=0)continue;
      cue.ttl=Math.max(0,cue.ttl-dt);
      if(cue.ttl>0){visibleCues++;burstCore(cue,quiet);}
    }
    const count=Math.min(flights.length,budget.flights);
    for(let i=0;i<count;i++){
      const shot=flights[i];
      if(at(shot)&&Object.hasOwn(art,shot.kit)){liveFlights++;flightCore(shot,quiet);}
    }
    for(let i=0;i<count;i++){
      const shot=flights[i];
      if(at(shot)&&Object.hasOwn(art,shot.kit))flightAccent(shot,quiet);
    }
    for(const cue of slots)if(cue.ttl>0)burstAccent(cue,quiet);
    finish(motes);finish(ribbons);
  }

  function clear(){
    flights=empty;groundY=0;next=0;liveFlights=visibleCues=0;
    for(const cue of slots)cue.ttl=0;
    for(const event in soundGate)soundGate[event]=0;
    ribbons.used=motes.used=0;
    finish(motes);finish(ribbons);
  }
  function inspect(){
    return {flights:liveFlights,cues:visibleCues,motes:motes.used,ribbons:ribbons.used,
      low:enabled(lowGraphics),reduced:enabled(reducedMotion),disposed};
  }
  function dispose(){
    if(disposed)return;
    clear();disposed=true;
    for(const target of [motes,ribbons]){
      group.remove(target.mesh);
      target.mesh.dispose();
      target.geometry.dispose();target.material.dispose();
    }
  }
  return {syncFlights,paintEvent,tick,pause:clear,clear,dispose,inspect};
}
