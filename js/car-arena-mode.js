import * as T from 'three';
import { createArenaCombatEffects } from './car-arena-combat-effects.js';
import { ARENA_PICKUP_RADIUS, applyArenaPickup, createArenaPickups, stepArenaPickups } from './car-arena-pickups.js';
import { createArenaPickupArt } from './car-arena-pickup-art.js';
import { arenaForwardCue, createArenaClarity } from './car-arena-clarity.js';

import {ARENA_SELECTABLE_KITS,ARENA_KIT_PRESENTATION,arenaKitSelectable} from './arena-loadouts.js';
import {createArenaMomentumGates} from './car-arena-momentum.js';
import {createArenaMomentumArt} from './car-arena-momentum-art.js';

const CORE_RIVAL_KITS=['pulse','foam'];
const WIDTH=1.65, PLAYER_REPLY_WINDOW=.65;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const turn=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z);
const pose=(a,x,z)=>({x,z,yaw:a.yaw});

export function arenaDriveSpec(stock={}){
  const tune=(v,f)=>Number.isFinite(v)?v:f;
  return {...stock,topSpeed:clamp(tune(stock.topSpeed,55)*.38,22.5,28),
    accel:clamp(tune(stock.accel,29)*.84,21,30),steerRate:clamp(tune(stock.steerRate,2.7)*1.13,2.42,3.48)};
}

export function arenaMotion(map,actor,to,others,radius=WIDTH){
  const overlaps=target=>{
    const dx=target.x-actor.x,dz=target.z-actor.z,d2=dx*dx+dz*dz,space=radius+WIDTH;
    if(!d2)return false;
    return others.some(other=>{
      if(other===actor||!other.active)return false;
      const x=other.x-actor.x,z=other.z-actor.z,entry=Math.hypot(x,z);
      const t=clamp((x*dx+z*dz)/d2,0,1);
      return Math.hypot(x-t*dx,z-t*dz)<Math.min(space,entry)-.001;
    });
  };
  const straight=map.resolveDrive(actor,to,radius);
  if(!overlaps(straight))return straight;
  let best={x:actor.x,z:actor.z,blocked:true};
  for(const target of [pose(actor,to.x,actor.z),pose(actor,actor.x,to.z)]){
    const slide=map.resolveDrive(actor,target,radius);
    if(!overlaps(slide)&&distance(actor,slide)>distance(actor,best))best={...slide,blocked:true};
  }
  return best;
}

const angleOf=(a,b)=>Math.abs(turn(heading(a,b),a.yaw));
const liveTarget=(actor,other)=>other!==actor&&other.active&&other.shield<=0;

function arenaOpponent(actor,actors,blocked){
  let best=null,cost=Infinity;
  for(const other of actors){
    if(!liveTarget(actor,other))continue;
    const d=distance(actor,other);
    if(d>42||d>=cost||blocked(actor,other))continue;
    const next=d+angleOf(actor,other)*4;
    if(next<cost){cost=next;best=other;}
  }
  return best;
}

function incomingFlight(actor,flights,blocked){
  // Visible nearby flight only. Enemies also keep their existing road clearance and steering limits.
  for(const f of flights){
    if(f.actorId===actor.id||f.chargeLeft>0||!Number.isFinite(f.yaw))continue;
    const dx=actor.x-f.x,dz=actor.z-f.z;
    const x=-Math.sin(f.yaw),z=-Math.cos(f.yaw),ahead=dx*x+dz*z,side=dx*z-dz*x;
    if(ahead>=0&&ahead<=9&&Math.abs(side)<Math.max(2.5,f.radius??0)&&!blocked(f,actor))
      return {x:z*Math.sign(side),z:-x*Math.sign(side)};
  }
  return null;
}

const nearest=(points,position)=>points.reduce((best,node)=>!best||distance(position,node)<distance(position,best)?node:best,null);
function chooseNext(nav,actor,driver,opponent){
  const here=nav.get(driver.next)??nearest([...nav.values()],actor);
  if(!here)return null;
  const neighbors=here.neighbors.map(id=>nav.get(id)).filter(Boolean);
  const route=neighbors.length>1?neighbors.filter(node=>node.id!==driver.previous):neighbors;
  if(!route.length)return null;
  const score=n=>{
    const bearing=heading(actor,n),bend=Math.abs(turn(bearing,actor.yaw));
    const distanceToRival=opponent?distance(n,opponent):0;
    const spacing=opponent?(driver.retreat>0?Math.max(0,19-distanceToRival)*.11:
      Math.abs(distanceToRival-ARENA_KIT_PRESENTATION[actor.kit].rivalRange)*.055):0;
    const spread=((Number(n.id)||0)*13+driver.idx*23+driver.legs*17)%11*.036;
    return bend*.63+spacing+spread;
  };
  const next=route.reduce((best,n)=>score(n)<score(best)?n:best);
  driver.previous=here.id;driver.next=next.id;driver.legs++;
  return next;
}

export function createCarArenaController({
  scene,rules,map,onUpdate=()=>{},onFinish=()=>{},onPlayerSpawn=()=>{},onPlayerDown=()=>{},
  reducedMotion=()=>false,lowGraphics=()=>false,playSound=()=>{},
  createEffects=createArenaCombatEffects,createRival,releaseRival=()=>{}
}){
  let match=null,car=null,drivers=[],fx=null,clarity=null,paused=false,completed=false,tune=null,playerRevision=-1,group=null;
  let feedback=null,feedbackLeft=0,pads=null,padArt=null,pickupBits=0,padNotice=null,playerReply=0;
  const fireInputs=new Set();
  let momentum=null,momentumArt=null,momentumCue=null;
  const nav=new Map(map.aiNodes.map(n=>[n.id,n]));
  const nodes=[...nav.values()];
  const me=()=>match?.actors.find(actor=>actor.id==='player');
  const locked=()=>!match||paused||match.phase==='finished'||!me()?.active;
  function clearFeedback(){feedback=null;feedbackLeft=0;}
  function showFeedback(info){
    if((feedback?.kind==='incoming'&&info.kind!=='incoming')||(feedback?.kind==='confirmed'&&['pickup','pad'].includes(info.kind)))return;
    feedback=info.kind==='pickup'||info.kind==='pad'?{kind:info.kind,pickup:info.pickup}:
      {kind:info.kind,direction:info.direction,amount:info.amount,disabled:Boolean(info.disabled)};
    feedbackLeft=info.duration??1.05;
  }
  function refresh(){
    if(!match)return;
    const p=me(),leaderPoints=Math.max(0,...match.actors.filter(a=>a!==p).map(a=>a.score));
    const actionable=!locked()&&p.shield<=0;
    const charging=actionable&&p.kit==='lance'&&match.effects.some(shot=>shot.actorId===p.id&&shot.chargeLeft>0);
    const actionReady=actionable&&!charging&&p.powerCooldown<=0&&match.effects.length<rules.ARENA_MAX_EFFECTS;
    const threats=actionable?drivers.filter(d=>d.actor.active&&d.focus===p&&(d.windup>0||
      d.actor.kit==='lance'&&match.effects.some(shot=>shot.actorId===d.actor.id&&shot.chargeLeft>0))).map(d=>d.actor):[];
    const cue=actionReady?arenaForwardCue(p,car.yaw,rules.ARENA_POWER_KITS[p.kit].range,map.powerBlocked):null;
    clarity?.show(cue,threats);
    const actionText=actionReady?'Ready':p.shield>0?'Shielded':charging?'Charging shot':p.powerCooldown>0?Math.ceil(p.powerCooldown)+'s cooldown':'Charging';
    onUpdate({hp:p.health,maxHp:p.maxHealth,points:p.score,leaderPoints,secondsLeft:Math.max(0,match.duration-match.elapsed),
      actionReady,actionText,charging,cooldownSeconds:p.powerCooldown,respawnSeconds:p.respawn,shielded:p.shield>0,guardSeconds:p.guard??0,chargePrimed:p.chargePrimed,feedback,momentumText:actionable?momentumCue?.text:null,threatWarning:threats.length>0});
  }
  function syncCar(force=false){
    const p=me();
    if(!p)return;
    if(force||p.spawnRevision!==playerRevision){
      clearFeedback();
      fireInputs.clear();padNotice=null;
      playerRevision=p.spawnRevision;
      car.speed=car.steer=car.airVy=0;car.yaw=car.travelYaw=p.yaw;
      car.pos.set(p.x,map.driveY+.025,p.z);car.mesh.rotation.y=p.yaw;
      car.boosting=false;
      if(car.nitroFlames)car.nitroFlames.visible=false;
      if(car.nitroLight)car.nitroLight.intensity=0;
      onPlayerSpawn(p);
    }
    if(!p.active&&car.mesh.visible)onPlayerDown();
    car.mesh.visible=p.active;
    if(!p.active){car.speed=0;fireInputs.clear();padNotice=null;}
  }
  function start(player,kit,{seed=0}={}){
    if(!arenaKitSelectable(kit)||!player||typeof createRival!=='function')return false;
    stop();
    car=player;
    // Players choosing a familiar kit keep the established rival playlist.
    const rivals=CORE_RIVAL_KITS.includes(kit)?CORE_RIVAL_KITS:ARENA_SELECTABLE_KITS;
    const roster=[{id:'player',kit},...Array.from({length:5},(_,i)=>({id:'rival-'+(i+1),kit:rivals[i%rivals.length]}))];
    match=rules.createArenaMatch({roster,spawnSlots:map.spawnSlots,seed});
    paused=completed=false;playerRevision=-1;tune=arenaDriveSpec(car.spec);
    group=new T.Group();group.name='Afterglow Arena vehicles and feedback';scene.add(group);
    drivers=match.actors.filter(actor=>actor.id!=='player').map((actor,idx)=>{
      const mesh=createRival({index:idx,kit:actor.kit,color:ARENA_KIT_PRESENTATION[actor.kit].badge});mesh.name=actor.id;
      mesh.position.set(actor.x,map.driveY+.025,actor.z);mesh.rotation.y=actor.yaw;
      group.add(mesh);return {actor,mesh,idx,
        next:null,previous:null,legs:0,revision:-1,speed:0,think:.13+idx*.09,focus:null,windup:0,retreat:0,evade:null};
    });
    fx=createEffects({group,lowGraphics,reducedMotion,playSound,onFeedback:showFeedback});
    clarity=createArenaClarity(group,map.driveY);
    pads=createArenaPickups();pickupBits=availablePads();
    padArt=createArenaPickupArt({pads,driveY:map.driveY});group.add(padArt.group);
    momentum=createArenaMomentumGates();momentumArt=createArenaMomentumArt(group,map.driveY);
    syncCar(true);refresh();
    return true;
  }
  function stop(){
    fx?.dispose();padArt?.dispose();clarity?.dispose();momentumArt?.dispose();momentum?.reset();
    momentum=momentumArt=momentumCue=null;
    if(group){
      group.removeFromParent();
      for(const d of drivers)releaseRival(d.mesh);
    }
    if(car)car.mesh.visible=true;
    match=car=tune=group=fx=clarity=pads=padArt=null;pickupBits=0;fireInputs.clear();padNotice=null;playerReply=0;drivers=[];paused=completed=false;clearFeedback();
  }
  function move(actor,dx,dz){
    const result=arenaMotion(map,actor,pose(actor,actor.x+dx,actor.z+dz),match.actors);
    actor.x=result.x;actor.z=result.z;
    return result;
  }
  function movePlayer(dx,dz){
    if(locked())return false;
    const p=me();
    p.yaw=car.yaw;
    const result=move(p,dx,dz);
    car.pos.set(p.x,map.driveY+.025,p.z);
    if(result.blocked){car.speed*=.65;car.travelYaw=car.yaw;}
    return !result.blocked;
  }
  function availablePads(){
    return pads.reduce((bits,pad,index)=>pad.active?bits|(1<<index):bits,0);
  }
  function tickPickups(dt){
    const apply=(kind,actor)=>applyArenaPickup(kind,actor,(target,seconds)=>rules.grantArenaGuard(match,target.id,seconds));
    const claims=stepArenaPickups(pads,match.actors,dt,apply);
    const visible=availablePads();
    if(visible!==pickupBits){pickupBits=visible;padArt.sync(pads);}
    for(const claim of claims)if(claim.actorId==='player')
      showFeedback({kind:'pickup',pickup:claim.kind,duration:1.15});
    const p=me(),repair=p.active&&p.shield<=0&&p.health>=p.maxHealth?
      pads.find(pad=>pad.kind==='repair'&&pad.active&&distance(p,pad)<=ARENA_PICKUP_RADIUS):null;
    if(repair&&repair.id!==padNotice){
      if(!feedback||feedback.kind==='pad'){
        showFeedback({kind:'pad',pickup:'repair',duration:1.4});
        padNotice=repair.id;
      }
    }else if(!repair)padNotice=null;
  }
  function processEvents(){
    const p=me();
    for(const event of rules.drainArenaEvents(match)){
      if(event.type==='hit'){
        const a=match.actors.find(actor=>actor.id===event.targetId);
        if(a?.active&&(event.pushX||event.pushZ)){
          move(a,event.pushX??0,event.pushZ??0);
          if(a===p)car.pos.set(a.x,map.driveY+.025,a.z);
        }
        const d=drivers.find(driver=>driver.actor===a);
        if(d){d.retreat=.9;d.windup=0;d.focus=null;}
      }
      fx.paintEvent(event,map.driveY,{playerId:p.id,playerYaw:p.yaw,playerX:p.x,playerZ:p.z});
    }
  }
  function fire(actorId='player',updateNow=true){
    if(!match||paused||match.phase!=='active')return false;
    const player=actorId==='player';
    // Use the actual visible car facing for a button pressed before the next drive update.
    if(player)me().yaw=car.yaw;
    if(!rules.useArenaShot(match,actorId,{blocked:map.powerBlocked}))return false;
    if(player&&updateNow){processEvents();fx.syncFlights(match.effects,map.driveY);refresh();}
    return true;
  }
  function setFireHeld(held,source){
    if(!held){
      if(source)fireInputs.delete(source);else fireInputs.clear();
      return false;
    }
    if(locked()||!source||fireInputs.has(source))return false;
    const first=fireInputs.size===0;
    fireInputs.add(source);
    return first&&fire();
  }
  function tickRival(d,dt){
    const a=d.actor;
    d.mesh.visible=a.active;
    if(!a.active)return;
    if(d.revision!==a.spawnRevision){
      d.revision=a.spawnRevision;d.next=nearest(nodes,a)?.id;d.previous=null;d.speed=0;
      d.windup=d.retreat=0;d.focus=d.evade=null;d.think=.18+d.idx*.08;
      if(d.revision===1&&d.idx%2)a.yaw+=Math.PI;
    }
    d.think-=dt;
    d.retreat=Math.max(0,d.retreat-dt);
    if(d.think<=0){
      d.think=.17+d.idx*.028;
      d.focus=arenaOpponent(a,match.actors,map.powerBlocked);
      d.evade=incomingFlight(a,match.effects,map.powerBlocked);
    }
    const opponent=d.focus?.active?d.focus:null;
    const gap=opponent?distance(a,opponent):Infinity;
    const power=rules.ARENA_POWER_KITS[a.kit],shotRange=power.range;
    const charging=power.windUp>0&&match.effects.some(shot=>shot.actorId===a.id&&shot.chargeLeft>0);
    const engage=opponent&&liveTarget(a,opponent)&&a.shield<=0&&d.retreat<=0&&!d.evade&&
      (a.powerCooldown<.25||charging)&&gap<shotRange*.91&&
      (d.speed<5&&gap<8||angleOf(a,opponent)<1.22)&&!map.powerBlocked(a,opponent);
    let target=nav.get(d.next);
    if(!target||distance(a,target)<5)target=chooseNext(nav,a,d,opponent);
    if(target){
      const distanceToNode=distance(a,target)||1;
      const rightX=(a.z-target.z)/distanceToNode,rightZ=(target.x-a.x)/distanceToNode;
      const avoidSide=d.evade?Math.sign(d.evade.x*rightX+d.evade.z*rightZ):0;
      const lane=d.evade?3.75*(avoidSide||((d.idx%2)*2-1)):2.12+d.idx%3*.36;
      const line={x:target.x-(target.z-a.z)*lane/distanceToNode,z:target.z+(target.x-a.x)*lane/distanceToNode};
      // Traffic navigation is still authoritative, but a nearby clear arcade
      // duel gets enough steering time to expose the existing warning and shot.
      const bend=turn(heading(a,engage?opponent:line),a.yaw);
      a.yaw+=clamp(bend,-2.5*dt,2.5*dt);
      const avoidance=d.evade!==null?.85:1;
      const pace=(engage?Math.min(9,gap*.68):17.3+d.idx*.59)*
        (1-Math.min(.69,Math.abs(bend)*.48))*(a.slow>0?.72:1)*avoidance*(momentum?.boostScale(a.id)??1);
      d.speed+=(pace-d.speed)*(1-Math.exp(-4.6*dt));
      const stride=d.speed*dt;
      if(move(a,-Math.sin(a.yaw)*stride,-Math.cos(a.yaw)*stride).blocked){
        d.speed*=.56;
        if(Math.abs(bend)<.12)d.next=nearest(nodes,a)?.id;
      }
    }
    d.mesh.position.set(a.x,map.driveY+.025,a.z);d.mesh.rotation.y=a.yaw;
    const inRange=opponent&&liveTarget(a,opponent)&&distance(a,opponent)<shotRange*.88;
    if(!inRange||a.shield>0||a.powerCooldown>0||d.retreat>0||d.evade!==null||
       angleOf(a,opponent)>ARENA_KIT_PRESENTATION[a.kit].aimTolerance||map.powerBlocked(a,opponent)){
      d.windup=0;return;
    }
    const isPlayer=opponent===me();
    // Do not stack simultaneous warnings aimed at the human. Independent
    // rival duels and incidental contacts still use the same arcade rules.
    if(isPlayer&&(playerReply>0||drivers.some(other=>other!==d&&other.windup>0&&other.focus===opponent))){
      d.windup=0;return;
    }
    // Holding a clear line briefly makes a turn or brake a fair response, not an instant AI hit.
    d.windup+=dt;
    if(d.windup>=.22+d.idx*.035){
      d.windup=0;
      if(fire(a.id)&&isPlayer)playerReply=PLAYER_REPLY_WINDOW+power.windUp;
    }
  }
  function tick(dt){
    if(!match||paused||match.phase==='finished')return;
    feedbackLeft-=dt;if(feedbackLeft<=0)clearFeedback();
    playerReply=Math.max(0,playerReply-dt);
    rules.stepArena(match,dt,{blocked:map.powerBlocked});
    syncCar();processEvents();
    if(fireInputs.size&&!locked())fire('player',false);
    for(const d of drivers){
      if(match.phase==='finished')break;
      tickRival(d,dt);
    }
    processEvents();
    if(match.phase==='active'){
      tickPickups(dt);
      momentum.step(match.actors,dt);
      momentumCue=momentum.cue('player',{reducedMotion:true});
      momentumArt.sync(momentumCue?.gateId??null);
    }
    fx.syncFlights(match.effects,map.driveY);
    fx.tick(dt);
    refresh();finishIfNeeded();
  }
  function finishIfNeeded(){
    if(match.phase==='finished'&&!completed){
      completed=true;car.speed=0;fx.clear();
      const p=me(),leaderPoints=Math.max(0,...drivers.map(d=>d.actor.score));
      onFinish({points:p.score,leaderPoints,won:match.winner===p.id,tie:match.winner===null,reason:match.resultReason,completed:true});
    }
  }
  return {start,stop,tick,fire,setFireHeld,activate:fire,movePlayer,
    setPaused(next){
      if(match&&match.phase==='active'){paused=Boolean(next);if(paused){fireInputs.clear();clearFeedback();fx.pause();}}
      refresh();
    },
    get active(){return !!match;},get paused(){return paused;},get ended(){return match?.phase==='finished';},
    get locked(){return locked();},get match(){return match;},get map(){return map;},get player(){return me();},
    get rivals(){return drivers.map(d=>d.actor);},get pickups(){return pads;},get driveSpec(){return tune;},
    get gripLimit(){return me()?.slow>0 ? .73 : 1;},
    get momentumScale(){return locked()?1:momentum?.boostScale('player')??1;}
  };
}
