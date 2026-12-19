import {Extrusion} from './profile-geometry.js';
import {guardian,startTrial,targetSeal,advanceTrial,claimTrial,damageTrialBoss} from './trials.js';
import {createGuardianBoss} from './guardian-boss.js';
import {attune,gatewayUI} from './gateway.js';
import {localSite} from './rural-world.js';
import {renderLog} from './journal.js';
import {remember} from './field-log.js';
import {award as achievement} from './profile.js';
import * as THREE from 'three';
import {expeditions,fieldEvents,tickOffers} from './survival-rules.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createSurvivalWorld({pulse,realm,go,villageSystem,navigation,mobs,scene,data,ground,inventory,spawn,despawn,save,prompt,xp,track,release,heal,useDressing,workshop,peaceful,seed,mobile=false}){
  const geometry=new Extrusion(1,1,1), materials=new Map();
  const byId=id=>document.getElementById(id);
  const dialog=byId('survival-journal'), hud=byId('survival-field'), button=byId('survival-interact');
  const rows=byId('survival-sites'), signal=byId('survival-signal'), dressing=byId('survival-dress');
  let focus=null,current=null,fight=null,eventActor=null,lastX,lastZ,active=false, canInteract=false;
  function piece(parent,x,y,z,w,h,d,color,glow=false){
    const key=color+':'+glow;
    if(!materials.has(key))materials.set(key,glow?new THREE.MeshBasicMaterial({color}):new THREE.MeshLambertMaterial({color}));
    const m=new THREE.Mesh(geometry,materials.get(key));
    m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
  }
  function tower(x,z,color,kind){
    const obj=new THREE.Group();obj.position.set(x,0,z);obj.visible=false;scene.add(obj);
    const plinth=kind==='crystal'?.75:1.45;
    piece(obj,0,.12,0,plinth,.24,plinth,0x394958);
    piece(obj,0,.48,0,plinth*.71,.65,plinth*.7,0x5c7182);
    piece(obj,0,.7,.39,.59,.18,.045,color,true);
    const lamp=piece(obj,0,1.27,0,.55,.55,.55,color,true);
    for(const side of [-1,1]){
      piece(obj,side*plinth*.48,.52,0,.09,.78,.11,0x899baa);
    }
    if(kind==='cache'){
      piece(obj,0,.47,-.07,1.38,.51,1.11,0x775637);
      for(const side of [-1,1])piece(obj,side*.42,.75,.04,.12,.07,1.15,0xc1a37b);
    }else if(kind==='relay'){
      for(const side of [-1,1]){
        piece(obj,side*.69,.85,0,.21,1.47,.23,0x6f5e59);
        piece(obj,side*.69,1.62,0,.43,.18,.44,color,true);
      }
      piece(obj,0,1.54,0,1.53,.08,.09,0xd5a273);
    }else if(kind==='watch'){
      for(const side of [-1,1]){
        const brace=piece(obj,side*.71,.76,0,.098,1.43,.17,0x506479);
        brace.rotation.z=side*.32;
      }
      piece(obj,0,1.75,0,.88,.10,.88,color,true);
    }else if(kind==='ruins'){
      for(const side of [-1,1]){
        piece(obj,side*1.16,.75,0,.37,1.49,.53,0xb2a07d);
        piece(obj,side*1.16,1.49,0,.48,.15,.59,0xd1b98d);
      }
      piece(obj,0,1.64,0,2.73,.23,.58,0xa28969);
    }else if(['eclipse','aurora','storm'].includes(kind)){
      for(let i=0;i<12;i++){
        const t=i*Math.PI/6;
        piece(obj,Math.sin(t)*.85,1.8+Math.cos(t)*.85,0,.41,.11,.21,color,true).rotation.z=-t;
      }
      if(kind==='storm')piece(obj,0,2.2,0,.09,2.6,.09,0xaabcd3);
    }else if(kind==='meteor'||kind==='bloom'){
      if(kind==='bloom')for(let i=-2;i<=2;i++){
        piece(obj,i*.34,.78,-.25,.24,1.5-Math.abs(i)*.3,.27,color,true).rotation.z=-i*.31;
      }
      piece(obj,0,.29,0,1.74,.28,1.45,0x45415d).rotation.y=.6;
      piece(obj,.16,.69,.15,.48,1.08,.57,color,true).rotation.set(.29,-.3,.57);
      piece(obj,-.34,.48,-.28,.51,.42,.54,0x574c56);
    }else if(['caravan','explorer','festival','fleet','migration'].includes(kind)){
      piece(obj,-.79,.53,0,1.1,.82,.91,0x826d4c);
      piece(obj,.86,.64,-.13,.91,1.03,.92,0x617b70);
      piece(obj,.86,1.21,-.13,.94,.12,.95,color,true);
    }else if(['breach','awakening','emergency'].includes(kind)){
      for(const side of [-1,1]){
        piece(obj,side*.87,.95,0,.28,1.53,.32,0x5b506a).rotation.z=side*.22;
        piece(obj,side*.77,1.6,.12,.22,.19,.31,color,true);
      }
      piece(obj,0,1.88,0,1.82,.12,.26,color,true);
    }
    return {obj,lamp,grounded:false};
  }
  const stations=expeditions.map(s=>({...s,visual:tower(s.x,s.z,s.color,s.id)}));
  const crystals=[[-279.5,119.5],[-266.5,132.5]].map(([x,z],i)=>({i,x,z,visual:tower(x,z,0xe4ad59,'crystal')}));
  function reveal(marker,visible,elapsed,done=false){
    marker.obj.visible=visible&&distance(focus,marker.obj.position)>1.3;
    if(!visible)return;
    if(!marker.grounded){
      marker.obj.position.y=ground(marker.obj.position.x,marker.obj.position.z);
      marker.grounded=true;
    }
    marker.lamp.rotation.set(elapsed*.29,elapsed*.91,0);
    marker.lamp.visible=!done;
  }
  function eventPoint(){
    const event=data().event,site=event&&stations[event.site];
    return site&&{x:site.x+10,z:site.z-8,name:fieldEvents.find(e=>e.id===event.id).name};
  }
  function setEventVisual(){
    eventActor?.obj.removeFromParent();
    const event=data().event,point=eventPoint();
    eventActor=point?tower(point.x,point.z,fieldEvents.find(e=>e.id===event.id).color,event.id):null;
  }
  setEventVisual();
  function updateButton(node,text){
    if(node.textContent!==text)node.textContent=text;
  }
  let trial=null,boss=null,seal=null;
  function stopTrial(){
    trial=null;
    if(boss){boss.dispose();boss=null;}
    if(seal){scene.remove(seal);seal=null;}
  }
  function completeTrial(){
    if(!trial)return;
    const name=trial.name,id=trial.id;
    const first=claimTrial(data(),id);
    prompt(name+(first?' DEFEATED · +150 XP':' · Rematch complete'),4);
    stopTrial();
    if(first){xp(150);save();}
  }
  function challenge(r){
    stopTrial();
    trial=startTrial(r);
    boss=createGuardianBoss(scene,r,trial,mobile);
    seal=new THREE.Group();
    scene.add(seal);
    for(const sign of [-1,1]){
      piece(seal,sign*1.35,.05,0,.15,.08,2.8,0x68ffda,true);
      piece(seal,0,.05,sign*1.35,2.8,.08,.15,0x68ffda,true);
    }
    piece(seal,0,.7,0,.32,.32,.32,0xffefba,true).rotation.z=Math.PI/4;
    prompt(trial.name+' awakened! Strike with weapons or shatter mint seals. Leave shrine to retreat.',4.2);
  }
  function hitBoss(origin,dir,maxDist,dmg){
    if(!trial||!boss)return null;
    const hit=boss.raycastHit(origin,dir,maxDist);
    if(!hit)return null;
    boss.flashHit();
    const res=damageTrialBoss(trial,dmg||20);
    if(res==='phase2')prompt(trial.name+' ENRAGED · PHASE 2!',2.6);
    else if(res==='win')completeTrial();
    return hit;
  }
  function tickTrial(pos,dt,time){
    if(!trial)return '';
    const result=advanceTrial(trial,pos,dt,active?realm()?.id:null);
    if(result==='retreat'){stopTrial();return '';}
    if(result==='win'){completeTrial();return '';}
    if(result==='next'){boss?.flashHit();prompt(trial.name+' SEAL SHATTERED!',1.5);}
    if(result==='miss'&&!peaceful())pulse('SHRINE PULSE',12);
    const target=targetSeal(trial);
    seal.position.copy(target);
    boss?.update(dt,time,pos,trial,peaceful(),(name,dmg)=>pulse(name,dmg));
    const dx=target.x-pos.x,dz=target.z-pos.z;
    const direction=Math.abs(dx)>Math.abs(dz)?(dx>0?'East':'West'):(dz>0?'South':'North');
    return `${trial.name} · HP ${trial.hp}/${trial.maxHp} · P${trial.phase} · ${trial.index+1}/${trial.pattern.length} · ${direction} ${Math.ceil(Math.hypot(dx,dz))}m · ${Math.ceil(trial.time)}s`;
  }
  function context(){
    if(!focus||!canInteract)return null;
    const r=realm();
    if(r){
      if(trial)return {type:'retreat',label:'Retreat'};
      if(Math.hypot(focus.x-r.x-.5,focus.z-r.z+71.5)<4&&Math.abs(focus.y-r.y)<5){
        if(!data().attuned.includes(r.id))return {type:'shrine',label:'Attune '+r.landmark};
        return {type:'guardian',label:(data().guardians.includes(r.id)?'Rematch ':'Challenge ')+guardian(r.id)};
      }
      if(Math.hypot(focus.x-r.x-.5,focus.z-r.z-4)<3)return {type:'return',label:'Return to the Overworld'};
      return null;
    }
    const profile=data(),point=eventPoint();
    if(point&&distance(focus,point)<2.7&&Math.abs(focus.y-(eventActor?.obj.position.y??focus.y))<2.6){
      return {type:'event',label:fieldEvents.find(e=>e.id===profile.event.id).action??(profile.event.id==='meteor'?'Recover star fragment':
        profile.event.id==='caravan'?'Trade 3 wood':'Secure breach beacon')};
    }
    for(const c of crystals){
      if(!profile.crystals.includes(c.i)&&distance(focus,c)<2.35&&Math.abs(focus.y-c.visual.obj.position.y)<2.6){
        return {type:'crystal',crystal:c,label:'Collect survey crystal'};
      }
    }
    for(const s of stations){
      if(profile.completed.includes(s.id)||distance(focus,s)>2.75||Math.abs(focus.y-s.visual.obj.position.y)>2.6)continue;
      if(s.id==='watch'&&fight?.id==='watch')return null;
      return {type:'site',site:s,label:{cache:'Open trail cache',relay:'Restore copper relay',watch:'Light watch beacon',ruins:'Read observatory console'}[s.id]};
    }
    const label=villageSystem?.context();
    return label?{type:'village',label}:null;
  }
  function award(stock){
    for(const [key,amount] of Object.entries(stock))inventory().addResource(key,amount);
  }
  function finishSite(site){
    if(data().completed.includes(site.id))return;
    data().completed.push(site.id);
    award(site.stock);xp(site.xp);
    prompt(site.name+' completed · blueprint unlocked',3);save();
  }
  function finishEvent(id){
    if(data().event?.id!==id)return;
    const type=fieldEvents.find(e=>e.id===id);
    data().event=null;data().events++;setEventVisual();
    award(type.reward);
    if(type.apples||id==='caravan')data().apples=Math.min(99,data().apples+(type.apples??1));
    if(id==='caravan')data().dressings=Math.min(99,data().dressings+1);
    if(id==='meteor')heal(15);
    xp(38);prompt(type.name+' complete · supplies recovered',3);save();
  }
  function cancelFight(){
    fight?.mobs.forEach(m=>{if(m.alive)despawn(m);});
    fight=null;
  }
  function startFight(id,x,z,types){
    if(peaceful()){
      if(id==='watch')finishSite(stations.find(s=>s.id===id));
      else finishEvent(id);
      return true;
    }
    if(fight){
      prompt('Finish the defense already in progress',2);return false;
    }
    const points=[[-7,5],[7,-6],[-5,-8]];
    const mobs=[];
    for(const [i,type] of types.entries()){
      const [dx,dz]=points[i],sx=x+dx,sz=z+dz;
      const mob=spawn(type,sx,sz,ground(sx,sz));
      if(mob)mobs.push(mob);
    }
    if(mobs.length!==types.length){
      mobs.forEach(despawn);prompt('Area crowded · try again after the nearby mobs disperse',2.5);return false;
    }
    fight={id,x,z,mobs};
    prompt(id==='watch'?'Frostlings incoming · hold the beacon':'Breach prowlers incoming · hold the beacon',3);
    return true;
  }
  function interact(){
    const target=current;
    if(!target||!active)return false;
    const profile=data();
    if(target.type==='retreat'){stopTrial();return true;}
    if(target.type==='guardian'){if(!trial&&realm())challenge(realm());return true;}
    if(target.type==='return'){go(null);return true;}
    if(target.type==='shrine'){
      const r=realm();
      if(attune(profile,r,inventory(),xp)){save();prompt(r.landmark+' · +3 '+r.material+' · +75 XP',3);}
      return true;
    }
    if(target.type==='village')return villageSystem.open();
    if(target.type==='crystal'){
      if(!profile.crystals.includes(target.crystal.i)){
        profile.crystals.push(target.crystal.i);
        xp(12);save();prompt('Survey crystals · '+profile.crystals.length+'/2',2);
      }
    }else if(target.type==='site'){
      const site=target.site;
      if(profile.completed.includes(site.id))return false;
      if(site.id==='relay'&&!inventory().spend(site.materials)){
        prompt('Bring 3 copper and 2 redstone',2.5);return true;
      }
      if(site.id==='ruins'&&profile.crystals.length<2){
        prompt('Collect both amber crystals beside the observatory',2.5);return true;
      }
      if(site.id==='watch')startFight('watch',site.x,site.z,['frostling','frostling']);
      else finishSite(site);
    }else if(profile.event){
      const {id}=profile.event, type=fieldEvents.find(e=>e.id===id);
      if(id==='breach'||type.mobs){
        if(fight?.id!==id){
          const {x,z}=eventPoint();startFight(id,x,z,type.mobs??['ridgeguard','scuttler']);
        }
      }else if(type.cost&&!inventory().spend(type.cost)){
        prompt(type.hint,2.5);
      }else finishEvent(id);
    }
    current=null;
    return true;
  }
  function update(pos,dt,elapsed,enabled,foot){
    active=enabled;canInteract=enabled&&foot;focus=pos;
    const profile=data();
    hud.hidden=!active;
    if(active&&dt>0&&!realm())villageSystem?.update(pos,dt);
    const change=updateFieldState(profile,pos,dt);
    for(const s of stations){
      reveal(s.visual,active&&distance(pos,s)<94,elapsed,profile.completed.includes(s.id));
    }
    for(const c of crystals){
      reveal(c.visual,active&&distance(pos,c)<72&&!profile.crystals.includes(c.i),elapsed);
    }
    if(eventActor)reveal(eventActor,active&&distance(pos,eventActor.obj.position)<110,elapsed);
    const trialCue=tickTrial(pos,dt,elapsed);
    current=context();
    button.hidden=!current;
    if(current)updateButton(button,current.label);
    dressing.disabled=profile.dressings===0;
    updateButton(dressing,'Dressings '+profile.dressings);
    const remaining=fight?.mobs.filter(m=>m.alive).length;
    updateButton(signal,trialCue||(!active?'':fight?remaining+' threats at the beacon':
      !realm()&&profile.event&&!profile.event.dismissed?eventPoint().name+' · '+Math.ceil(profile.event.remaining)+'s':''));
    if(dialog.open&&change)renderJournal();
  }
  let sightingTimer=0;
  function updateFieldState(profile,pos,dt){
    let changed=false;
    if(!active){
      if(fight)cancelFight();
      return false;
    }
    if(realm()){lastX=lastZ=null;return false;}
    sightingTimer-=dt;
    if(dt>0&&sightingTimer<=0){
      sightingTimer=1;
      const site=localSite(pos.x,pos.z);
      if(site&&distance(site,pos)<27&&remember(profile.log,'structures',site.x+','+site.z)){
        prompt(site.name+' · Entrance marked in Field Journal',3);save();
      }
      for(const m of mobs()){
        if(m.alive&&Math.abs(pos.y-m.pos.y)<10&&distance(pos,m.pos)<24&&remember(profile.log,'creatures',m.type))save();
      }
    }
    if(fight){
      if(distance(pos,fight)>55||fight.mobs.some(m=>!m.alive&&!m.defeated)){
        cancelFight();prompt('Defense abandoned · return to the beacon to retry',2.5);
      }else if(fight.mobs.every(m=>m.defeated)){
        const id=fight.id;fight=null;
        if(id==='watch')finishSite(stations.find(s=>s.id===id));
        else finishEvent(id);
        changed=true;
      }
    }
    for(const s of stations){
      if(!profile.discovered.includes(s.id)&&distance(pos,s)<28){
        profile.discovered.push(s.id);if(!villageSystem)achievement('village');xp(8);save();changed=true;
        prompt('Discovered '+s.name+' · Field Journal updated',2.5);
      }
    }
    const moving=lastX!=null&&Math.hypot(pos.x-lastX,pos.z-lastZ)>dt*.25;
    lastX=pos.x;lastZ=pos.z;
    if(!fight&&!dialog.open){
      const result=tickOffers(profile,pos,dt,moving,seed());
      if(result){
        setEventVisual();save();changed=true;
        if(result==='offered')prompt(eventPoint().name+' reported · open Field Journal to track it',3);
      }
    }
    return changed;
  }
  function renderJournal(){
    const profile=data();
    renderLog(profile,navigation(),save,item=>{track(item);dialog.close();prompt('Tracking '+item.name,2);});
    gatewayUI(byId('journal-log'),profile,realm(),id=>{
      if(fight){prompt('Finish your current defense before traveling',2);return;}
      go(id);
    },item=>{track(item);dialog.close();});
    byId('journal-progress').textContent=profile.completed.length+' / '+stations.length+' expeditions completed · '+profile.events+' world events resolved';
    rows.replaceChildren();
    if(realm())return;
    const list=stations.map(s=>({...s,detail:s.task,state:profile.completed.includes(s.id)?'Completed':profile.discovered.includes(s.id)?'Discovered':'Unvisited'}));
    if(profile.event){
      const e=fieldEvents.find(v=>v.id===profile.event.id);
      list.unshift({...eventPoint(),event:true,state:profile.event.dismissed?'Dismissed':'World event',detail:e.hint+' · '+Math.ceil(profile.event.remaining)+'s'});
    }
    for(const item of list){
      const row=document.createElement('article'), content=document.createElement('div'),heading=document.createElement('strong');
      heading.textContent=item.name;
      const detail=document.createElement('p');detail.textContent=item.state+' · '+item.detail;
      const action=document.createElement('button');action.type='button';action.textContent='Track';
      action.setAttribute('aria-label','Track '+item.name);
      if(item.event){
        const dismiss=document.createElement('button');
        dismiss.textContent=profile.event.dismissed?'Show alert':'Dismiss';
        dismiss.onclick=()=>{profile.event.dismissed=!profile.event.dismissed;save();renderJournal();};
        row.append(dismiss);
      }
      action.onclick=()=>{if(item.event){profile.event.dismissed=false;save();}track(item);dialog.close();prompt('Tracking '+item.name,2);};
      content.append(heading,detail);row.prepend(content);row.append(action);rows.append(row);
    }
  }
  button.onclick=interact;
  dressing.onclick=useDressing;
  byId('journal-open').onclick=()=>{
    if(!active||dialog.open)return;
    release();if(document.pointerLockElement)document.exitPointerLock();
    renderJournal();dialog.showModal();
  };
  byId('journal-close').onclick=()=>dialog.close();
  byId('journal-workshop').onclick=()=>{dialog.close();workshop();};
  return {interact,update,hitBoss,paused:()=>dialog.open,eventPoint:()=>realm()||data().event?.dismissed?null:eventPoint()};
}

