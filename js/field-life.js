import {Extrusion} from './profile-geometry.js';
import {createSeason} from './field-season.js';
import * as THREE from 'three';
import { prepareCreatures, mountCreature } from './creatures.js';

const archivePoint = new THREE.Vector3(345.5, 19.05, 128.5);
const kennel = new THREE.Vector3(154.5, 19.05, 39.5);
const reef = [[162,50],[175,58],[188,54]];
const guardianPoint=new THREE.Vector3(193,13.1,61);
const habitatPoint=new THREE.Vector3(350.5,19.05,128.5);
const categories = {
  'Building supplies':['wood','stick','cobble','glass'],
  'Metals':['iron','copper','gold','scrap'],
  'Gems and components':['coal','diamond','redstone','lapis','emerald','gunpowder','slime']
};

export function readFieldData(data) {
  const supplies={};
  for (const key of Object.values(categories).flat()) {
    const count=data?.supplies?.[key];
    if (Number.isSafeInteger(count)&&count>0) supplies[key]=count;
  }
  return {
    tamed:data?.tamed===true,
    dogRole:data?.dogRole==='hauler'?'hauler':'scout',
    cache:data?.cache===true,
    guardian:data?.guardian===true,
    habitat:data?.habitat===true,
    apiary:data?.apiary===true,
    iceTrial:data?.iceTrial===true,
    nectar:data?.nectar===true,
    foxCache:data?.foxCache===true,
    salvaged:Math.max(0,Math.min(reef.length,Math.trunc(Number(data?.salvaged)||0))),
    supplies
  };
}

export function createFieldLife({scene,state,data,ground,isWater,inventory,save,prompt,damage,mobile,refresh,release,pollinate}) {
  const group=new THREE.Group();
  scene.add(group);
  const position=new THREE.Vector3(), target=new THREE.Vector3();
  const box=new Extrusion(1,1,1);
  const materials=new Map();
  function piece(parent,color,size,at,lit=false) {
    const key=color+':'+lit;
    if(!materials.has(key))materials.set(key,lit
      ? new THREE.MeshBasicMaterial({color})
      : new THREE.MeshLambertMaterial({color}));
    const mesh=new THREE.Mesh(box,materials.get(key));
    mesh.scale.set(...size);mesh.position.set(...at);parent.add(mesh);
    return mesh;
  }
  function actor(kind,at,color) {
    const root=new THREE.Group();
    root.position.copy(at);root.visible=false;group.add(root);
    const fallback=piece(root,color,[.76,.72,.9],[0,.42,0]);
    const result={root,motion:null,loading:false,checked:false};
    result.ensure=()=>{
      if(result.loading||result.checked)return;
      result.loading=true;
      prepareCreatures([kind]).then(list=>{
        result.loading=false;
        if(!list.has(kind)){
          result.checked=true;
          return;
        }
        result.motion=mountCreature(root,list.get(kind),mobile);
        result.checked=true;fallback.visible=false;
      });
    };
    return result;
  }
  const dog=actor('dog',kennel,0xc15535);
  const sorter=actor('sorter',archivePoint,0x48bba7);
  const stalker=actor('stalker',new THREE.Vector3(),0x24768c);
  const guardian=actor('guardian',guardianPoint,0x136e8b);
  const reefBoss={pos:guardian.root.position,height:1.9,radius:1.48,alive:false};
  const reefLight=piece(guardian.root,0xffca6c,[.20,.20,.20],[0,1.75,1.30],true);
  const habitat=new THREE.Group();habitat.position.copy(habitatPoint);group.add(habitat);
  piece(habitat,0x326a57,[1.8,.10,1.8],[0,.02,0]);
  const habitatLamp=piece(habitat,0x6efbc8,[.34,.12,.34],[0,.09,0],true);
  let bossAge=0,bossHp=185,bossOpen=false,bossStrike=-1;
  const aquatic={pos:stalker.root.position,height:.9,radius:.74,alive:false};
  let stalkerHp=60, stunned=0;
  let dogPark=null, stalkerWarning=0, stalkerRecover=0, activeCache=-1;
  let nextGround=0;
  const dogCache=new THREE.Group();
  dogCache.position.set(167.5,19.25,39.5);
  piece(dogCache,0x664a38,[.74,.45,.58],[0,0,0]);
  piece(dogCache,0xffd263,[.38,.10,.08],[0,.08,.3],true);
  group.add(dogCache);
  const caches=reef.map(([x,z])=>{
    const marker=new THREE.Group();
    marker.position.set(x,13,z);group.add(marker);
    piece(marker,0x2d454e,[1.04,.57,.74],[0,0,0]);
    piece(marker,0x56f1ff,[.8,.08,.52],[0,.31,0],true);
    return marker;
  });
  const bins=Object.values(categories).map((_,i)=>{
    const pos=archivePoint.clone().add(new THREE.Vector3(-1.6+i*1.55,0,1.2));
    const bin=new THREE.Group();
    bin.position.copy(pos);group.add(bin);
    piece(bin,0x335369,[1.16,.6,.9],[0,.32,0]);
    piece(bin,[0xa4f4bc,0xffb973,0xbba8ff][i],[.91,.09,.67],[0,.66,0],true);
    return bin;
  });
  const season=createSeason({actor,piece,group,ground,data,inventory,prompt,save,damage,pollinate});
  const help=document.getElementById('field-interact');
  const dialog=document.getElementById('field-storage');
  let current='',motor=0;
  function syncStorage() {
    const list=document.getElementById('field-bin-list');
    list.replaceChildren();
    for(const [name,keys] of Object.entries(categories)){
      const supplied=keys.filter(key=>data().supplies[key]);
      const button=document.createElement('button');
      const count=supplied.reduce((sum,key)=>sum+data().supplies[key],0);
      button.textContent=count?'Withdraw '+name.toLowerCase()+' ('+count+')':name+' · empty';
      button.disabled=!count;
      button.onclick=()=>{
        for(const key of supplied){
          inventory().bag[key]=(inventory().bag[key]||0)+data().supplies[key];
          delete data().supplies[key];
        }
        refresh();save();syncStorage();
      };
      list.append(button);
    }
  }
  function openStorage() {
    syncStorage();
    release();
    document.exitPointerLock?.();
    dialog.showModal();
  }
  dialog.addEventListener('close',()=>{current='';});
  document.getElementById('field-deposit').onclick=()=>{
    for(const key of Object.values(categories).flat()){
      const count=inventory().bag[key]||0;
      if(count<=0)continue;
      data().supplies[key]=(data().supplies[key]||0)+count;
      inventory().bag[key]=0;
    }
    motor=2.5;refresh();save();syncStorage();
  };
  const roleButton=document.getElementById('field-role');
  const showRole=()=>{roleButton.textContent='Trail Dog · '+(data().dogRole==='scout'?'Scout':'Hauler');};
  showRole();
  function setRole() {
    data().dogRole=data().dogRole==='scout'?'hauler':'scout';
    save();showRole();
    prompt('Trail Dog · '+(data().dogRole==='scout'?'Scout':'Hauler'));
  }
  roleButton.onclick=setRole;
  document.getElementById('field-close').onclick=()=>dialog.close();

  function nearby(a,b,dist) {return a.distanceToSquared(b)<dist*dist;}
  function update(focus,dt,elapsed) {
    position.copy(focus);
    const profile=data(), creative=state.gameMode==='creative';
    const shore=nearby(focus,kennel,36);
    const inArchive=nearby(focus,archivePoint,24);
    const delivered=profile.salvaged;
    const isFoot=state.mode==='foot';
    const next=reef[delivered];
    const active=next&&Math.hypot(focus.x-next[0],focus.z-next[1])<36;
    sorter.root.visible=inArchive;
    bins.forEach(bin=>{bin.visible=inArchive;});
    if(inArchive){
      sorter.ensure();
      motor=Math.max(0,motor-dt);
      sorter.motion?.play(motor?'special':'idle');
      sorter.motion?.update(dt);
    }
    habitat.visible=creative&&inArchive;
    habitatLamp.visible=profile.habitat;
    if(creative||profile.tamed){
      dog.root.visible=(shore||profile.tamed||creative&&inArchive&&profile.habitat)&&isFoot;
    }else dog.root.visible=shore;
    if(dog.root.visible){
      dog.ensure();
      const follows=isFoot&&profile.tamed&&!dogPark;
      if(creative&&profile.habitat){
        target.copy(habitatPoint);
        if(inArchive&&dog.root.position.distanceToSquared(target)>100)dog.root.position.copy(target);
      }else if(dogPark) target.copy(dogPark);
      else if(follows)target.set(focus.x+1.2,focus.y,focus.z+1.2);
      else target.copy(kennel);
      const dist=Math.hypot(target.x-dog.root.position.x,target.z-dog.root.position.z);
      if(dist>20&&follows&&focus.y>17)dog.root.position.copy(target);
      else if(dist>1.6&&target.y>17){
        const p=dog.root.position;
        dog.root.rotation.y=Math.atan2(target.x-p.x,target.z-p.z);
        const step=Math.min(dist-1.4,dt*3.8);
        p.x+=Math.sin(dog.root.rotation.y)*step;
        p.z+=Math.cos(dog.root.rotation.y)*step;
      }
      if(elapsed>=nextGround){
        nextGround=elapsed+.15;
        const p=dog.root.position;
        p.y=ground(p.x,p.z,p.y);
      }
      const dogMode=dist>1.65&&target.y>17?'walk':'idle';

      if(dog.motion)dog.motion.play(dogMode);
      dog.motion?.update(dt);
    }
    dogCache.visible=shore&&profile.tamed&&profile.dogRole==='scout'&&!profile.cache;
    dogCache.rotation.y=.12*Math.sin(elapsed*2);
    for(let i=0;i<caches.length;i++){
      caches[i].visible=Boolean(active&&!creative&&i===delivered);
      if(caches[i].visible)caches[i].rotation.y=elapsed*.6;
    }
    stunned=Math.max(0,stunned-dt);
    if(activeCache!==delivered)stunned=0;
    stalker.root.visible=Boolean(active&&!creative&&stunned===0);
    aquatic.alive=stalker.root.visible;
    if(stalker.root.visible){
      stalker.ensure();
      if(activeCache!==delivered){
        stalker.root.position.set(next[0]-3,14,next[1]);
        activeCache=delivered;stalkerWarning=0;stalkerRecover=0;stalkerHp=60;
      }
      const p=stalker.root.position;
      const inWater=isFoot&&focus.y<16.15&&isWater(focus.x,focus.y,focus.z);
      const near=inWater&&nearby(focus,p,11);
      stalkerRecover=Math.max(0,stalkerRecover-dt);
      if(near&&!stalkerRecover){
        if(stalkerWarning===0){stalkerWarning=.9;prompt('Reef stalker · move away from the glow');}
        stalkerWarning=Math.max(.0001,stalkerWarning-dt);
        if(stalkerWarning<.001){
          if(nearby(focus,p,2.1))damage(focus.x-p.x,focus.z-p.z);
          else p.lerp(focus,Math.min(1,dt*7));
          if(nearby(focus,p,2.1)){stalkerRecover=2.3;stalkerWarning=0;}
        }else p.y=14+.3*Math.sin(elapsed*25);
        p.y=THREE.MathUtils.clamp(p.y,12,15.7);
        stalker.motion?.play(stalkerWarning<.001?'attack':'alert');
      }else{
        stalkerWarning=0;
        p.set(next[0]+Math.cos(elapsed*.7)*4,14+Math.sin(elapsed*1.8)*.35,next[1]+Math.sin(elapsed*.7)*4);
        stalker.motion?.play('walk');
      }
      stalker.root.rotation.y=Math.atan2(focus.x-p.x,focus.z-p.z);
      stalker.motion?.update(dt);
    }
    const atBoss=delivered===reef.length&&!creative&&!profile.guardian&&nearby(focus,guardianPoint,29);
    guardian.root.visible=reefBoss.alive=atBoss;
    if(atBoss){
      guardian.ensure();
      const submerged=isFoot&&focus.y<16.15&&isWater(focus.x,focus.y,focus.z);
      if(submerged)bossAge+=dt;
      const phase=bossAge%8;
      bossOpen=submerged&&phase>=2.6;
      reefLight.visible=bossOpen||Math.floor(bossAge*8)%2===0;
      guardian.root.position.set(guardianPoint.x+Math.cos(bossAge*.8)*3,
        guardianPoint.y+.5*Math.sin(bossAge*1.8),guardianPoint.z+Math.sin(bossAge*.8)*3);
      guardian.root.rotation.y=Math.atan2(focus.x-guardian.root.position.x,focus.z-guardian.root.position.z);
      guardian.motion?.play(bossOpen?'idle':'attack');
      guardian.motion?.update(dt);
      const cycle=Math.floor(bossAge/8);
      if(submerged&&cycle!==bossStrike&&phase>=2.25){
        bossStrike=cycle;
        if(nearby(focus,guardian.root.position,8))damage((focus.x-guardian.root.position.x)*.4,(focus.z-guardian.root.position.z)*.4,'REEF GUARDIAN');
        prompt('Guardian core exposed');
      }
    }
    season.update(focus,dt,elapsed,creative,isFoot,inArchive);
    let context='',label='';
    if(!state.invOpen&&!dialog.open){
      const seasonal=isFoot?season.context(focus,creative):[];
      if(seasonal.length){[context,label]=seasonal;}
      else if(isFoot&&inArchive&&nearby(focus,archivePoint,3)){
        context='sort';label='Use Archive sorter';
      }else if(isFoot&&habitat.visible&&nearby(focus,habitatPoint,2.5)){
        context='habitat';label=profile.habitat?'Close Archive dog habitat':'Open Archive dog habitat';
      }else if(isFoot&&dogCache.visible&&nearby(focus,dogCache.position,2.5)){
        context='dog-cache';label='Open the cache found by your Scout';
      }else if(isFoot&&dog.root.visible&&nearby(focus,dog.root.position,2.6)){
        context='dog';label=profile.tamed?(dogPark?'Ask Trail Dog to follow':'Ask Trail Dog to stay'):creative?'Invite Trail Dog':'Befriend Trail Dog · 1 stick';
      }else if(isFoot&&active&&!creative&&nearby(focus,caches[delivered].position,2.6)&&focus.y<16.15){
        context='reef';label='Recover reef salvage · '+(delivered+1)+' / '+reef.length;
      }
    }
    if(current!==context||help.textContent!==label){
      current=context;help.textContent=label;help.hidden=!context;
    }
  }
  function interact(){
    const profile=data();
    if(season.interact(current))return true;
    if(current==='sort'){openStorage();return true;}
    if(current==='habitat'){
      profile.habitat=!profile.habitat;save();
      prompt(profile.habitat?'Trail Dog habitat opened':'Trail Dog habitat closed');
      return true;
    }
    if(current==='dog'){
      if(profile.tamed){
        dogPark=dogPark?null:dog.root.position.clone();
        prompt(dogPark?'Trail Dog will stay here':'Trail Dog is following');
      }else{
        if(state.gameMode!=='creative'){
          if(!inventory().bag.stick){prompt('Bring one stick to befriend Trail Dog');return true;}
          inventory().bag.stick--;refresh();
        }
        profile.tamed=true;save();prompt('Trail Dog is following. Change its role in the Mobs menu.');
      }
      return true;
    }
    if(current==='reef'){
      profile.salvaged++;
      inventory().addResource('copper',3);
      if(profile.salvaged===reef.length){
        inventory().addResource('diamond',2);prompt('Dive fins unlocked · guardian deeper in the reef');
      }else prompt('Salvage recovered · '+profile.salvaged+' / '+reef.length);
      current='';save();return true;
    }
    if(current==='dog-cache'){
      profile.cache=true;current='';
      inventory().addResource('emerald',2);save();prompt('Scout found two emeralds');
      return true;
    }
    return false;
  }
  function hit(mob,amount){
    if(season.hit(mob,amount))return true;
    if(mob===reefBoss){
      if(!reefBoss.alive)return false;
      if(!bossOpen){prompt('Guardian guarded · wait for the core to light');return true;}
      bossHp-=amount;
      if(bossHp<=0){
        reefBoss.alive=guardian.root.visible=false;data().guardian=true;
        inventory().addResource('diamond',4);save();prompt('Reef Guardian cleared · four diamonds recovered');
      }
      return true;
    }
    if(mob!==aquatic||!aquatic.alive)return false;
    stalkerHp-=amount;
    if(stalkerHp<=0){
      aquatic.alive=false;stalker.root.visible=false;
      stalkerHp=60;stunned=24;stalkerWarning=0;stalkerRecover=0;
      prompt('Reef stalker driven off · recover the salvage');
    }else stalker.motion?.play('hit');
    return true;
  }
  help.onclick=interact;
  return {update,interact,hit,mobs:list=>season.mobs(reefBoss.alive?[...list,reefBoss]:aquatic.alive?[...list,aquatic]:list),
    get speed(){return season.speed;},get diving(){return data().salvaged===reef.length;},
    get haul(){return data().tamed&&data().dogRole==='hauler';},
    paused:()=>dialog.open};
}
