import {variant,nextLayout,personalBest,stream,hashRun} from './run-variants.js';
import {award,installProfile} from './profile.js';
import {mappedCode,keyLabel} from './keymap.js';
import {preferences} from './preferences.js';
import { prepareCreatures, mountCreature } from './creatures.js';
import {showLoader,hideLoader} from './launcher.js';
import {reticle,pickCharacter} from './reticle.js';
import * as T from 'three';
import { missions, objectiveHint, costs, perks, perkPrice, medalNames, missionMedal, workshop, roadContact, stick, setCarHealth } from './challenge-rules.js';
import {world,roadLength} from './challenge-worlds.js';
import {defenseMaps,towers,priorities,priorityTarget,towerStats,wavePlan,enemyTypes,placeOnRoute,shieldHit} from './tower-defense.js';
import {roadPlan,dodge,highwayCenter,highwayWidth,branchPack,carTuning,carUpgradeDetails,roadHazards} from './dead-highway.js';
import {skyfall,skyEnemies,flightPath,planeTuning,nextObjective,advanceFlight,planeUpgradeDetails} from './skyfall-rescue.js';
import {carriagePlan,trainLayout,moveInCarriage,trainWeapons} from './train-carriages.js';
import {buildWeaponMesh} from './item-art.js';

const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const roadEnemyHp={zombie:49,runner:42,creeper:53,charger:133,splitter:93,bulwark:130,elite:84,jammer:78};
const encounterTypes={car:['charger','splitter'],train:['crawler'],plane:['flier'],tower:['charger','flier','splitter']};
const airborne=m=>m.type==='flier'||m.type==='moth';
const specialists=['interceptor','siphon','sentinel'];
function controlHint(id,touch){
  const k=a=>keyLabel(a,id);
  if(id==='car')return touch?'Steer with the left stick · Swipe to aim · Tap or hold FIRE · Tap Brace':`${k('KeyA')} / ${k('KeyD')} steer · ${k('ShiftLeft')} braces · ${k('KeyP')} pause`;
  if(id==='train')return touch?'Left stick moves · Swipe to look · Tap or hold FIRE':`${k('KeyW')}${k('KeyA')}${k('KeyS')}${k('KeyD')} move · Right drag to look · Click or hold to attack`;
  if(id==='plane')return touch?'Left stick flies · Swipe to aim · Tap or hold FIRE':`${k('KeyW')}/${k('KeyS')} speed · ${k('KeyA')}/${k('KeyD')} bank · ${k('ArrowUp')}/${k('ArrowDown')} altitude · Click pulse · ${k('Space')} drops`;
  return touch?'Left stick moves · Swipe to look · Tap or hold FIRE · Tap map':`${k('KeyW')}${k('KeyA')}${k('KeyS')}${k('KeyD')} move · Right drag to look · Hold click to pulse · ${k('Tab')} changes view`;
}
export function createChallenges({renderer,audio,mobile,garage,restoreVehicle,environment,release,art,density,restoreResolution}){
  let storage;
  try{storage=localStorage;}catch{}
  const store=workshop(storage),profile=store.data;
  const ui=$('ch-ui'),dialog=$('ch-dialog'),canvas=renderer.domElement;
  let {gates,pads,routes}=defenseMaps[0];
  let run=null,w=null,r=null,checkpoint=null,paused=false,ready=false,epoch=0;
  const input={x:0,y:0,drop:false};
  const keys=new Set();
  const left=stick($('ch-left'),(x,y)=>{input.x=x;input.y=y;},()=>preferences.deadZone/100);
  const aim=reticle($('ch-target'),$('ch-right'),(dx,dy)=>{
    if(!run||!r||r.build||run.id==='car')return;
    if(run.id==='plane'){
      r.camYaw=clamp((r.camYaw||0)-dx,-1.35,1.35);
      r.camPitch=clamp((r.camPitch||0)-dy,-.65,.75);
      return;
    }
    r.yaw=(r.yaw||0)-dx*1.4;
    r.pitch=clamp((r.pitch||0)-dy*1.05,-1.15,1.15);
  });
  let pointer=null;
  function clear(){
    keys.clear();pointer=null;left();aim.release();input.drop=false;
  }
  function refresh(){
    const cred=$('credits');if(cred)cred.textContent=profile.credits.toLocaleString();
    for(const id of Object.keys(missions)){
      const count=profile.wins[id];
      const card=$('play-'+id);
      const cp=profile.checkpoints[id];
      if(card){
        card.dataset.checkpoint=cp?String(cp.stage+1):'';
        const playSel=$('play-selected');
        if(card.classList.contains('chosen')&&playSel)playSel.textContent=cp?'Continue · '+(cp.stage+1):id==='car'?'Choose car':id==='plane'?'Choose plane':'Play';
      }
      const rec=$('record-'+id);
      if(rec){
        rec.textContent=profile.medals[id]?medalNames[profile.medals[id]].toUpperCase():count?'★ '+count:profile.best[id]?'BEST '+profile.best[id]:'';
        if(cp)rec.textContent='STAGE '+(cp.stage+1)+' / '+missions[id].stages.length;
        rec.hidden=!rec.textContent;
      }
    }
  }
  function popup(label,title,body,actions){
    clear();paused=!!run;
    dialog.dataset.state=title==='Paused'?'pause':title==='Mission complete'?'complete':run?'mission':'menu';
    dialog.replaceChildren();
    const small=document.createElement('div');small.className='ch-eyebrow';small.textContent=label;
    const heading=document.createElement('h2');heading.textContent=title;
    const p=document.createElement('p');p.textContent=body+(store.volatile?' • Storage unavailable. Progress lasts this session.':'');
    const buttons=document.createElement('div');buttons.className='ch-options';
    dialog.append(small,heading,p,buttons);
    for(const [name,fn,style='',disabled=false] of actions){
      const button=document.createElement('button');button.className=style;button.disabled=disabled;
      button.textContent=name;button.onclick=()=>{dialog.close();fn();};buttons.append(button);
    }
    if(!dialog.open)dialog.showModal();
  }
  dialog.oncancel=e=>{e.preventDefault();if(!run)dialog.close();};
  const showProfile=installProfile();
  function trials(id){
    const daily=variant(id,'daily'),endless=variant(id,'endless');
    function entry(v,title){
      const best=personalBest(storage,v);
      return [title+' · '+(best===null?'Session only':'Best '+best),()=>launchTrial(v)];
    }
    popup(missions[id].title,'Challenge runs','Daily and endless runs start with standard gear. Practice a single stage. Personal scores stay on this device. Campaign progress and credits are unchanged.',[
      entry(daily,daily.name+' UTC'),entry(endless,'Endless'),
      ...missions[id].stages.map((name,i)=>entry(variant(id,'practice',i),'Practice '+(i+1)+' · '+name)),
      ['Back',()=>shop(id)]
    ]);
  }
  async function launchTrial(v){
    const token=++epoch;
    if(!v.vehicle){start(v.id,null,null,null,v.map,v);return;}
    showLoader(v.id,'Preparing standard vehicle');
    try{
      const vehicle=await restoreVehicle(v.id,v.vehicle);
      if(token!==epoch)return;
      hideLoader();start(v.id,vehicle.spec,vehicle.mesh,null,v.map,v);
    }catch{
      if(token!==epoch)return;
      hideLoader();popup(v.name,'Vehicle unavailable','The standard vehicle did not load.',[['Retry',()=>launchTrial(v)],['Back',()=>trials(v.id)]]);
    }
  }
  function shop(id='car'){
    popup('Workshop   /   '+profile.credits+' credits',missions[id].title,
      'Equip one perk per mode. Earn Silver with one optional objective and 50% finishing health, or Gold with two and 80% health.',
      [...Object.keys(missions).map(key=>[missions[key].title,()=>shop(key),key===id?'main':'']),
        ['Challenge runs',()=>trials(id)],
        ['Player profile',()=>{ $('player-profile').addEventListener('close',()=>shop(id),{once:true});showProfile(); }],
        ...missions[id].tracks.map((name,i)=>{
          const level=profile.levels[id][i],price=costs[level];
          return [name+'   '+level+'/5   ·   '+(price?price+' CR':'MAX')+(id==='car'?' · '+carUpgradeDetails[i]:id==='plane'?' · '+planeUpgradeDetails[i]:''),()=>{store.buy(id,i);refresh();shop(id);},'track',!price||price>profile.credits];
        }),...perks[id].map(([key,name,description])=>{
          const active=profile.equipped[id]===key;
          const owned=profile.unlocked[id].includes(key);
          return [name+' · '+(active?'Equipped':owned?'Equip':perkPrice+' CR')+' — '+description,
            ()=>{store.equipPerk(id,key);refresh();shop(id);},'track',!owned&&profile.credits<perkPrice];
        }),['Close',()=>{}]]);
  }
  function settings(){
    popup('Preferences','Settings','Set graphics, view distance and audio for this device.',[
      ['Controls and sound',()=>{
        $('preferences-panel').addEventListener('close',settings,{once:true});
        $('btn-preferences').click();
      }],
      [$('btn-qual').textContent,()=>{
        $('graphics-panel').addEventListener('close',settings,{once:true});
        $('btn-qual').click();
      }],
      ...['btn-render-dist','btn-mute'].map(id=>[$(id).textContent,()=>{$(id).click();settings();}]),['Done',()=>{},'main']]);
  }
  if($('ch-workshop'))$('ch-workshop').onclick=()=>shop();
  if($('ch-settings'))$('ch-settings').onclick=settings;
  for(const id of Object.keys(missions))if($('play-'+id))$('play-'+id).onclick=()=>{
    const saved=store.checkpoint(id);
    const fresh=()=>['car','plane'].includes(id)?garage(id):start(id);
    if(!saved){fresh();return;}
    const continueRun=async()=>{
      if(!saved.vehicle){start(id,null,null,saved);return;}
      showLoader(id,'Restoring vehicle');
      try{
        const vehicle=await restoreVehicle(id,saved.vehicle);
        hideLoader();
        start(id,vehicle.spec,vehicle.mesh,saved);
      }catch{
        hideLoader();
        popup(missions[id].title,'Vehicle unavailable','Your checkpoint is still saved.',[['Retry',continueRun],['Main menu',home]]);
      }
    };
    popup(missions[id].title,'Continue campaign?',missions[id].stages[saved.stage]+' · '+Math.ceil(saved.hp)+' HP · '+saved.score+' points · '+saved.earned+' credits banked. A new run replaces this checkpoint when you clear its first stage.',
      [['Continue stage '+(saved.stage+1),continueRun,'main'],['New run',fresh],['Main menu',home]]);
  };
  refresh();
  function home(){
    epoch++;clear();dialog.close();disposeStage();w=r=run=checkpoint=null;ready=paused=false;
    restoreResolution();ui.hidden=true;document.body.classList.remove('challenge-active');
    $('intro-overlay').classList.remove('hidden');release();refresh();
  }
  function start(id,spec=null,vehicle=null,saved=null,map=0,trial=null){
    audio.init();release();clear();
    const levels=trial?.levels??saved?.levels??[...profile.levels[id]],max=100+levels[0]*12+(id==='car'?Math.round((80-spec.topSpeed)*.75):0);
    run={id,trial,cleared:0,baseSeed:trial?.seed,map:id==='tower'&&Number.isInteger(saved?.map)&&defenseMaps[saved.map]?saved.map:map,spec,vehicle,levels,max,loadout:trial?.loadout??saved?.loadout??profile.equipped[id],award:trial?null:store.start(id,saved),
      runId:saved?.runId??crypto.getRandomValues(new Uint32Array(4)).join('-'),
      seed:trial?.seed??saved?.seed??crypto.getRandomValues(new Uint32Array(1))[0],
      overdrive:saved?.overdrive??0,objectives:saved?.objectives??0,stage:trial?.stage??saved?.stage??0,score:saved?.score??0,earned:saved?.earned??0};
    checkpoint=saved??{hp:max,score:0,energy:135+(id==='tower'?levels[1]*20:0),towers:[],perk:0,weapon:'sword_short'};
    if(trial?.kind==='practice'&&id==='tower')checkpoint.energy+=trial.stage*65;
    document.body.classList.add('challenge-active');ui.dataset.mode=id;ui.hidden=false;ui.classList.toggle('touch',mobile);
    load(true);
  }
  function chooseArena(){
    popup('Tower Defense','Choose a map','Each campaign keeps its map until the final siege.',defenseMaps.map((m,i)=>[
      m.name+' · '+(m.hint??'Original lanes and forecast'),()=>{run.map=i;load(true);},i===run.map?'main':''
    ]));
  }
  function load(first=false){
    const token=++epoch;
    paused=true;ready=false;clear();
    showLoader(run.id,missions[run.id].stages[run.stage]);
    requestAnimationFrame(()=>requestAnimationFrame(async()=>{
      if(token!==epoch)return;
      try{
        const kinds=[...encounterTypes[run.id]];
        if((run.id==='plane'&&run.stage>0)||(run.id==='tower'&&run.stage>=6))kinds.push('moth');
        if(run.id==='plane'&&run.stage===2)kinds.push('drake');
        const models=await prepareCreatures(kinds);
        if(token!==epoch)return;
        setup(models);ready=true;render();hideLoader();
        const {id,stage}=run;
        if(first)popup((run.trial?run.trial.name+' / ':'')+missions[id].title+(id==='tower'?' · '+defenseMaps[run.map].name:'')+'   /   '+(stage+1),missions[id].stages[stage],missions[id].goal+'  '+controlHint(id,mobile)+'  Optional · '+objectiveHint(id,stage),
          [['Start mission',resume,'main'],...(id==='tower'&&!stage&&!run.trial?[[ 'Switch to '+defenseMaps[run.map?0:1].name,()=>{run.map=run.map?0:1;load(true);}],['Choose map',chooseArena]]:[]),['Main menu',home]]);
        else resume();
      }catch(err){
        hideLoader();console.error(err);
        popup('Loading interrupted','World unavailable','Try loading this stage again.',[['Retry',()=>load(first),'main'],['Main menu',home]]);
      }
    }));
  }
  function resume(){dialog.close();paused=false;clear();}
  function restart(){start(run.id,run.spec,run.vehicle,null,run.trial?.map??run.map,run.trial);}
  function pause(){
    if(!run||paused)return;
    popup(missions[run.id].title,'Paused',run.trial?run.trial.name+' · '+run.score+' points':'Stage '+(run.stage+1)+'   •   '+run.earned+' credits banked',
      [['Resume',resume,'main'],['Retry checkpoint',()=>load()],['Restart run',restart],['Main menu',home]]);
  }
  $('ch-pause').onclick=pause;
  for(const event of ['blur','orientationchange'])window.addEventListener(event,()=>{clear();pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  function fail(reason){
    if(run.trial){
      const best=personalBest(storage,run.trial,run.score);
      popup(run.trial.name,'Run ended',reason+' · '+run.score+' points · '+run.cleared+' cleared'+(best==null?'':' · Best '+best),
        [['Restart run',restart,'main'],['Main menu',home]]);
      return;
    }
    popup(missions[run.id].title,'Try again',reason+' Your banked credits are safe.',
      [['Retry checkpoint',()=>load(),'main'],['Restart run',restart],['Main menu',home]]);
  }
  function finish(){
    if(paused)return;
    const {id,stage}=run;
    run.score+=100+Math.ceil(r.hp);
    if(id==='tower'&&r.breaches===0){r.objective=true;run.score+=100;}
    if(id==='train'&&!r.tookDamage){r.objective=true;run.score+=100;}
    if(r.objective)run.objectives++;
    const final=stage+1===missions[id].stages.length;
    const integrity=id==='plane'?Math.min(r.hp/run.max,r.convoy/(100+run.levels[2]*15)):r.hp/run.max;
    const medal=final?missionMedal(integrity,run.objectives):0;
    const boundary=(repair=0,perk=0,convoyRepair=0)=>({
      version:1,map:run.map,runId:run.runId,seed:run.seed,stage:stage+1,vehicle:run.spec?.id??null,
      levels:run.levels,loadout:run.loadout,objectives:run.objectives,overdrive:run.overdrive,earned:run.earned,
      score:run.score,hp:Math.min(run.max,r.hp+repair),energy:r.energy,
      towers:r.towers.map(({index,level,kind,invested,branch,priority})=>({index,level,kind,invested,branch,priority,cd:0,jamUntil:0})),
      perk:checkpoint.perk+perk,convoy:Math.min(100+run.levels[2]*15,r.convoy+convoyRepair),weapon:r.weapon
    });
    const fallback=id==='car'?boundary(40):id==='plane'?boundary(30,0,18):boundary(id==='train'?20+run.levels[1]*6:0);
    if(run.trial){
      const {trial}=run,cleared=++run.cleared;
      const best=personalBest(storage,trial,run.score);
      const summary=run.score+' points · '+cleared+' cleared · '+Math.ceil(r.hp)+' HP'+(best==null?'':' · Best '+best);
      if(trial.kind==='practice'||trial.kind==='daily'&&final){
        popup(trial.name,'Run complete',summary,[['Play again',restart,'main'],['Main menu',home]]);
        return;
      }
      const endless=trial.kind==='endless';
      const next=endless?nextLayout(id,stage,trial.seed,cleared):stage+1;
      const advance=()=>{
        checkpoint=fallback;
        if(endless){
          run.seed=hashRun(trial.seed+'/'+cleared);
          if(id==='tower'&&next===0){
            run.map=(run.map+1)%defenseMaps.length;checkpoint.towers=[];checkpoint.energy=180;
          }
        }
        run.stage=next;load();
      };
      popup(trial.name,missions[id].stages[stage]+' clear',summary+' · Next '+missions[id].stages[next]+
        (endless&&id==='tower'&&next===0?' · New map and fresh pads with 180 energy':''),
        [['Continue',advance,'main'],['Main menu',home]]);
      return;
    }
    const before=profile.credits;
    const gain=run.award(stage,run.score,r.objective,final?null:fallback,medal);
    const xp=award(id)+(!r.tookDamage&&r.hp>=run.max?award(id+'Clean'):0)+(final?award(id+'Win'):0);
    const bonus=profile.credits-before-gain;
    run.earned+=gain;
    const result=(xp?'+'+xp+' XP · ':'')+'+'+gain+' credits · '+run.score+' points (+'+(run.score-checkpoint.score)+') · '+Math.ceil(r.hp)+' HP · '+run.objectives+' optional stages. '+(r.objective?'Objective met. ':'Objective missed. ')+
      'Silver needs 1 and 50% integrity. Gold needs 2 and 80%. Current integrity '+Math.floor(100*integrity)+'%.';
    refresh();
    if(final){
      popup(missions[id].title,'Mission complete',result+' · '+medalNames[medal]+' medal'+(bonus?' · +'+bonus+' medal credits':''),[['Play again',restart,'main'],['Workshop',()=>{home();shop(id);}],['Main menu',home]]);
      return;
    }
    function next(repair=0,perk=0,convoyRepair=0){
      checkpoint=boundary(repair,perk,convoyRepair);
      store.updateChoice(id,checkpoint);
      run.stage++;
      load();
    }
    const reward=id==='tower'&&(stage+1)%3===0;
    const actions=reward?[
      ['Reinforce reactor · +24 HP',()=>next(24),'main'],
      ['Power reserve · +50 energy',()=>{r.energy+=50;next();}],
      ['Field service · +12 HP and +25 energy',()=>{r.energy+=25;next(12);}]
    ]:id==='car'?[['Service bay · Repair +40',()=>next(40),'main'],['Brace duration +15%',()=>next(0,1)],['Ram plating · Impact +12%',()=>{run.overdrive=(run.overdrive||0)+.12;next();}]]:
      id==='plane'?[['Patch hull +30 · convoy +18',()=>next(30,0,18),'main'],['Repair convoy +42 · hull +12',()=>next(12,0,42)]]:
      [['Continue',()=>next(id==='train'?20+run.levels[1]*6:0),'main']];
    popup(missions[id].title,missions[id].stages[stage]+' clear',result+(id==='tower'?' Leaks W/C/E '+r.leaks.join('/')+'. ':'')+' Next · '+objectiveHint(id,stage+1)+(id==='car'||id==='plane'?' Leaving now selects the first repair.':''),[...actions,['Main menu',home]]);
  }
  function disposeStage(){
    r?.cache.forEach(root=>root.userData.creature?.dispose());
    w?.dispose();
  }
  function setup(models){
    disposeStage();
    const {id,stage,levels}=run;
    ({gates,pads,routes}=defenseMaps[run.map]);
    aim.reset();w=world(id,stage,run.vehicle,art,run.seed,run.map);w.scene.environment=environment;
    run.score=checkpoint.score;
    r={modelsForMobs:models,objective:false,bumper:run.loadout==='bumper',time:0,hp:checkpoint.hp,energy:checkpoint.energy,towers:checkpoint.towers.map(t=>({...t})),
      cd:0,hurt:0,combo:0,last:-9,dist:0,speed:0,yaw:0,pitch:0,spawn:0,total:0,spawned:0,
      mobs:[],cache:[],effects:[],pickups:[],open:0,shield:100+levels[1]*15,shieldTime:0,
      convoy:100+levels[2]*15,charge:100+levels[1]*15,orb:0,selected:-1,build:id==='tower',wave:false};
    r.random=stream(run.seed^stage);
    const pos=w.player.position;
    if(id==='car'){
      r.route=roadPlan(stage,run.seed);r.tuning=carTuning(levels);r.lateral=0;
      r.dodges=0;r.overdriveUntil=0;
      r.supplyChain=0;r.nextPack=0;r.cleanGates=0;
      pos.x=highwayCenter(stage,0);
      for(const [distance,lane,type] of r.route.pickups){
        const x=highwayCenter(stage,distance)+lane*(highwayWidth(stage,distance)-3.3);
        const obj=w.group(x,1,-distance);
        w.piece(obj,0,0,0,1.34,1.34,1.34,type==='repair'?0x06b978:0x1964ee);
        w.piece(obj,0,0,.68,.26,.86,.04,0xffffff,true);
        if(type==='repair')w.piece(obj,0,0,.68,.86,.26,.04,0xffffff,true);
        w.batchActor(obj);r.pickups.push({type,obj});
      }
      r.forks=r.route.forks.map(fork=>{
        const cx=highwayCenter(stage,fork.at);
        const marker=w.group(cx,0,-fork.at);
        w.piece(marker,0,.13,-8,.77,.26,19,0x47617b);
        for(const side of [-1,1]){
          const color=side<0?0x5ef3bc:0xffbd59;
          w.piece(marker,side*5.2,.048,0,4.3,.055,1.4,color,true);
          w.piece(marker,side*9.1,2.7,.1,.25,5.4,.36,0x3a465c);
          w.piece(marker,side*5.1,5.55,0,7.9,.32,.38,color,true);
        }
        w.batchActor(marker);
        return {...fork,chosen:0,warned:false,divided:false};
      });
      r.blockades=r.route.gates.map(([distance,lane])=>{
        const half=highwayWidth(stage,distance),cx=highwayCenter(stage,distance);
        const safeLane=lane*half*.63,gap=2.65;
        const gate=w.group(cx,0,-distance);
        const lengths=[safeLane-gap+half,half-safeLane-gap];
        for(const i of [0,1]){
          const size=lengths[i],mid=i===0?-half+size/2:half-size/2;
          if(size<.2)continue;
          w.piece(gate,mid,.55,0,size,1.1,.72,0xb04824);
          for(let dx=-size/2+.44;dx<size/2;dx+=.86)w.piece(gate,mid+dx,.67,.38,.36,.16,.04,0xffc54c,true);
        }
        w.piece(gate,safeLane,.038,0,gap*2,.05,3.8,0x72eeb0,true);
        w.batchActor(gate);
        return {distance,safeLane,gap,warned:false,cleared:false};
      });
    }else if(id==='train'){
      pos.set(0,0,.92);
      const carriage=carriagePlan(stage,run.seed);
      r.carriage=carriage;r.secure=false;
      r.cover=carriage.cover.map(([x,z,width,depth,height])=>new T.Box3(
        new T.Vector3(x-width/2,0,z-depth/2),new T.Vector3(x+width/2,height,z+depth/2)));
      for(const [x,z,type='zombie'] of carriage.enemies)enemy(type,x,0,z,stage===0?28:type==='armored'?90:44+stage*7);
      r.weaponRig=new T.Group();
      w.camera.add(r.weaponRig);
      equipTrainWeapon(checkpoint.weapon);
      if(carriage.weapon){
        const rack=w.group(0,0,-2.2);
        w.piece(rack,0,.05,0,1.28,.1,1.18,0x263947);
        for(const side of [-1,1])w.piece(rack,side*.54,.12,0,.08,.05,1.2,0x6ef9ca,true);
        const model=buildWeaponMesh(carriage.weapon);
        model.position.y=.94;model.scale.setScalar(1.25);rack.add(model);
        r.weaponPickup={rack,model,id:carriage.weapon};
      }
      const med=w.group(-2.5,.6,stage===0?-10:-14);
      w.piece(med,0,0,0,.4,.4,.4,0x009d72);w.piece(med,0,0,.21,.08,.3,.02,0xffffff,true);
      w.piece(med,0,0,.21,.3,.08,.02,0xffffff,true);r.med=med;
    }else if(id==='plane'){
      const path=flightPath(stage,0);
      pos.set(path.x,path.y,0);r.speed=22+run.spec.topSpeed*.15;
      r.sector=skyfall[stage];r.planeTuning=planeTuning(levels);
      r.convoy=checkpoint.convoy??r.convoy;
      r.bulkhead=run.loadout==='bulkhead';
      r.flightX=r.flightY=0;r.nextFlightPack=0;r.tracers=[];
      r.signalGates=r.sector.gates.map(gate=>{
        const path=flightPath(stage,gate.at);
        const ring=w.group(path.x+gate.x,gate.y,-gate.at);
        const radius=gate.required?5.1:4.6,color=gate.required?r.sector.tint:0xffd282;
        for(let i=0;i<16;i++){
          const angle=i*Math.PI/8;
          const mark=w.piece(ring,Math.cos(angle)*radius,Math.sin(angle)*radius,0,.35,radius*.40,.29,color,true);
          mark.rotation.z=angle;
        }
        w.batchActor(ring);
        return {...gate,ring,radius,done:false,recovered:false};
      });
      r.relays=r.sector.relays.map(relay=>{
        const m=enemy('nest',flightPath(stage,relay.at).x+relay.x,2,-relay.at,110);
        m.at=relay.at;
        w.piece(m.obj,0,4.85,0,.09,2.1,.09,0xffb066,true);
        w.piece(m.obj,0,5.86,0,.44,.09,.44,0xffb066,true).rotation.y=Math.PI/4;
        return m;
      });
    }else{
      pos.set(0,0,8.3);
      r.plan=wavePlan(run.map,stage,run.seed);r.waveTime=0;r.leaks=[0,0,0];r.total=r.plan.spawns.length;r.spawn=.9;r.breaches=0;r.coreShield=run.loadout==='resilience'?15:0;
      r.coverage=w.rangePreview();
      r.energy+=r.plan.supply;
      r.models=[];for(const t of r.towers)r.models[t.index]=modelTower(t);
      updateGateBeacons();
    }
    if(id==='tower'){
      const glove=w.group();w.camera.add(glove);glove.position.set(.32,-.31,-.59);
      w.piece(glove,0,0,.12,.19,.18,.46,0x203659);
      w.piece(glove,0,.05,-.06,.21,.12,.2,0x36f6ee,true);
      w.piece(glove,0,.065,-.08,.18,.12,.18,0x295281);
      r.glove=glove;
    }
    $('ch-meta').textContent=missions[id].title+'   '+(stage+1)+' / '+missions[id].stages.length;
    $('ch-title').textContent=id==='tower'?r.plan.name:missions[id].stages[stage];
    $('ch-action').textContent={car:'BRACE',plane:'GRAVITY',tower:'MAP',train:''}[id];
    $('ch-right').firstElementChild.textContent=id==='plane'?'FIRE':id==='train'?'ATTACK':'PULSE';
    $('ch-left').firstElementChild.textContent=id==='car'?'DRIVE':id==='plane'?'FLY':'MOVE';
    layout();updateCamera();hud();
  }
  function layout(){
    const id=run.id;
    $('ch-car-hp').hidden=id!=='car';
    $('ch-hp').hidden=id==='car';
    $('ch-left').hidden=$('ch-guide').hidden=r.build;
    $('ch-right').hidden=$('ch-target').hidden=r.build||id==='car';
    $('ch-action').hidden=r.build||id==='train';
    $('build-kit').hidden=!r.build;
    if(r.glove)r.glove.visible=!r.build;
    if(r.coverage)r.coverage.visible=false;
    if(r.build)buildMenu();
  }
  function equipTrainWeapon(id){
    r.weapon=id;
    r.weaponRig.clear();
    const sword=id==='sword_short';
    r.weaponRig.position.set(sword?.34:.31,sword?-.33:-.31,sword?-.64:-.46);
    const model=buildWeaponMesh(id);
    model.scale.setScalar(sword?.77:.68);
    r.weaponRig.add(model);
  }
  function enemy(type,x,y,z,hp){
    if(run.trial?.kind==='endless')hp=Math.ceil(hp*(1+Math.min(1.5,run.cleared*.06)));
    let obj=r.cache.find(o=>!o.visible&&o.name===type);
    if(!obj){
      obj=w.group();obj.name=type;r.cache.push(obj);
      const block=(...args)=>w.piece(obj,...args);
      const template=r.modelsForMobs.get(type==='shard'?'splitter':type==='armored'?'crawler':type);
      obj.userData.creature=mountCreature(obj,template,mobile);
      const crawler=type==='crawler'||type==='armored';
      if(crawler){
        if(!template){
          block(0,.52,-.12,1.10,.63,1.02,0x3f4359);
          block(0,.69,.38,.77,.57,.56,0x5e5060);
          for(const side of [-1,1])for(const z of [-.61,-.18,.22]){
            block(side*.62,.23,z,.48,.22,.11,0x544359).rotation.z=side*.32;
          }
          block(0,.95,-.54,.24,.20,.63,0xe18b51).rotation.x=-.48;
        }
        for(const side of [-1,1]){
          block(side*.27,.75,.68,.14,.10,.08,0xffa352,true);
          block(side*.45,.65,.18,.11,.13,.56,0xffa352,true);
        }
        block(0,1.18,0,.33,.08,.33,0xffa352,true).rotation.y=Math.PI/4;
        if(type==='armored')obj.userData.armor=block(0,.92,.08,.89,.19,.91,0xe6bb63,true);
      }
      if(template){
        if(type==='drake'){
          const glow=block(0,2.4,2.8,1.1,1.1,1.1,0xffa533,true);
          glow.visible=false;obj.userData.warning=glow;
        }
        if(type==='charger'){
          const warning=block(0,1.55,.5,.28,.1,.18,0xffcf5a,true);
          warning.visible=false;
          obj.userData.warning=warning;
        }
      }else if(crawler){
        // Use the body assembled above when the rig is unavailable.
      }else if(['runner','bulwark','conduit','jammer','juggernaut'].includes(type)){
        const armor=type==='bulwark'||type==='juggernaut',fast=type==='runner',relay=type==='conduit';
        const color=armor?0xffa34f:fast?0x5de5fa:relay?0x75ef80:0xdc8dff;
        block(0,.67,0,armor?1.08:.73,.86,.65,0x263650);
        block(0,1.34,.03,armor?.78:.59,.52,.54,0x3d4d69);
        block(0,1.38,.31,.42,.1,.067,color,true);
        block(0,.88,.35,.27,.27,.075,color,true).rotation.z=.785;
        for(const side of [-1,1]){
          block(side*.34,.26,0,.24,.49,.52,0x101930);
          block(side*(armor?.72:.49),.82,0,armor?.32:.24,.63,.62,0x566689);
          block(side*(armor?.66:.39),.78,.34,.13,.34,.062,color,true);
          if(armor)block(side*.34,.77,.44,.61,.81,.2,0xa46d50);
          if(relay)block(side*.29,1.22,-.32,.14,.55,.16,color,true);
          if(type==='jammer')block(side*.53,1.14,-.15,.096,.66,.102,color,true);
        }
      }else if(type==='drake'){
        block(0,1.2,0,2.5,1.9,5.8,0x593d79);
        block(0,1.54,3.05,1.66,1.34,1.3,0x985885);
        block(0,1.8,3.75,.68,.43,.16,0xff9f55,true);
        for(const side of [-1,1]){
          const wing=block(side*3.5,1.55,-.1,5.7,.46,3.7,0xae55a4);wing.rotation.z=side*.28;
          block(side*5.2,2.02,-.44,2.1,.13,1.47,0xe977b7,true);
        }
      }else if(specialists.includes(type)){
        const siphon=type==='siphon',sentinel=type==='sentinel';
        const color=siphon?0x75ef81:sentinel?0xffaa54:0x57e8ff;
        block(0,0,0,siphon?1.4:1.8,sentinel?1.25:.85,2.2,0x463a62);
        block(0,.37,.6,.8,.42,.8,0x595980);
        block(0,.23,1.12,1.05,.22,.09,color,true);
        for(const side of [-1,1]){
          const wing=block(side*1.2,0,.15,.91,.24,siphon?2.7:1.64,0x64477e);
          wing.rotation.z=side*.38;wing.rotation.y=side*.25;
          block(side*1.59,.18,.45,.28,.26,.64,color,true);
          if(sentinel)block(side*1.0,-.24,1.05,.77,.69,.19,0xa47763);
          if(siphon)block(side*.84,-.16,-1.0,.19,.37,.66,color,true);
        }
      }else if(type==='nest'||type==='drone'){
        const nest=type==='nest';
        block(0,0,0,2.3,1.6,2,0x492766);
        block(0,.1,1.02,1.45,.48,.1,0xff358f,true);
        for(const s of [-1,1]){
          block(s*1.7,0,0,1.2,.52,1.1,0xae52db);
          block(s*2.2,.3,0,.28,.9,1,0xff51ce,true);
        }
        if(nest){obj.scale.setScalar(2.6);block(0,2,0,.32,4,.32,0xff51ce,true);}
      }else{
        const green=type==='creeper',boss=type==='boss',elite=type==='elite';
        const skin=green?0x8df72b:boss?0xa760ff:elite?0xf69447:0x6ba982;
        block(0,1.63,0,.76,.71,.68,skin);
        block(0,.91,0,.65,.81,.45,green?0x4bb435:boss?0x581592:0x306a8b);
        for(const s of [-1,1]){
          block(s*.18,1.67,.35,.15,.1,.035,green?0x10192b:0xff394c,!green);
          block(s*.18,.28,0,.29,.56,.32,green?0x257f37:0x253151);
          if(!green)block(s*.43,1.19,.27,.21,.22,.8,skin);
        }
        block(0,1.45,.35,.26,.095,.045,0x152937);
        block(0,1.97,0,.78,.105,.7,green?0x519631:0x29433b);
        block(-.24,1.86,.345,.21,.17,.04,green?0x519631:0x35523b);
        block(0,.59,.01,.68,.1,.48,0x201839);
        block(0,.59,.26,.16,.11,.05,0xdabb7a);
        block(.13,1.04,.24,.14,.23,.04,green?0x377b25:0x243955);
        for(const s of [-1,1]){
          block(s*.18,.09,.04,.31,.17,.41,0x161e2a);
          if(!green)block(s*.43,1.19,.1,.23,.24,.4,0x264964);
        }
        if(green)block(0,2.23,0,.24,.32,.24,0xffdd25,true);
        if(boss||elite)block(0,2,0,.95,.23,.79,0xffba41,true);
      }
      if(obj.children.length>2&&!obj.userData.creature&&!obj.userData.armor)w.batchActor(obj);
      if(type==='drake'&&!obj.userData.warning){
        obj.userData.warning=block(0,1.75,3.72,.76,.48,.15,0xffa533,true);
      }
      if(run.id==='train')obj.userData.windup=block(0,crawler?1.43:2.12,0,.28,.13,.28,0xffbe61,true);
      if(run.id==='plane'&&specialists.includes(type))obj.userData.warning=block(0,1,0,.32,.21,.32,0xffc378,true);
      if(run.id==='car'&&type==='jammer')obj.userData.warning=block(0,1.91,0,.28,.13,.28,0xffbe61,true);
      if(run.id==='car'&&roadHazards[type]){
        const marker=new T.Group();
        marker.position.y=type==='juggernaut'?2.62:2.43;
        obj.add(marker);
        const diamond=w.piece(marker,0,0,0,.35,.35,.08,0xff2639,true);
        diamond.rotation.z=Math.PI/4;
        w.piece(marker,0,0,.052,.05,.17,.02,0xfffcf1,true);
        w.piece(marker,0,-.11,.052,.048,.045,.02,0xfffcf1,true);
        for(const side of [-1,1])w.piece(obj,side*.66,.075,0,.17,.065,1.38,0xff2639,true);
        obj.userData.hazard=marker;
      }
    }
    if(obj.userData.warning) obj.userData.warning.visible=false;
    obj.visible=true;obj.position.set(x,y,z);
    if(obj.userData.armor)obj.userData.armor.visible=true;
    if(obj.userData.windup)obj.userData.windup.visible=false;
    const m={obj,pos:obj.position,type,hp,cd:0,slow:0,lane:x,age:0,phase:0,armor:type==='armored'?2:0};
    m.maxHp=hp;r.mobs.push(m);return m;
  }
  function roadWave({at,enemies,side=0}){
    const stage=run.stage;
    for(const [i,type] of enemies.entries()){
      const d=at+i*3.1, width=highwayWidth(stage,d);
      const spread=side?side*(.43+(i%3)*.19):[-.68,0,.68,.32,-.32][i%5]*(Math.floor(at/50)%2?-1:1);
      const m=enemy(type,highwayCenter(stage,d)+width*spread,0,-d,roadEnemyHp[type]+stage*6);
      m.lane=width*spread;
    }
  }
  function spark(a,b,c=0x66fff5){
    let fx=r.effects.find(f=>f.life<=0&&f.color===c);
    if(!fx){
      if(r.effects.length>36)return;
      fx={obj:w.piece(w.scene,0,0,0,1,1,1,c,true),color:c};r.effects.push(fx);
    }
    const o=fx.obj;o.visible=true;fx.life=.105;
    o.position.copy(a).lerp(b,.5);o.scale.set(.088,.088,Math.max(.1,a.distanceTo(b)));o.lookAt(b);
  }
  function hit(m,dmg,pierce=false){
    if(m.hp<=0)return false;
    if(m.type==='drake'&&!m.exposed){
      if(!r.noticeUntil||r.time>=r.noticeUntil)showNotice('Drake guarded · wait for the amber glow');
      return false;
    }
    if(m.armor>0){
      m.armor--;
      if(!m.armor){m.obj.userData.armor.visible=false;showNotice('Crawler armor broken');}
      dmg*=.3;
    }
    if((m.type==='bulwark'||m.type==='juggernaut'||m.type==='sentinel')&&!pierce)dmg*=.48;
    m.hp-=dmg;m.flash=.09;
    if(m.hp<=0){
      m.obj.visible=false;
      const window=run.id==='car'?5:3;
      r.combo=r.time-r.last<window?r.combo+1:1;r.last=r.time;run.score+=10*Math.min(5,r.combo);
      if(run.id==='car'&&r.combo===5){run.score+=80;r.objective=true;showNotice('5-hit ram combo · +80 points');}
      if(run.id==='tower')r.energy+=(m.type==='shard'?1:5)+(run.loadout==='economy'?1:0);
      if(run.id==='car'&&run.loadout==='salvage')addRoadShield(6);
      if(m.type==='splitter'){
          for(const offset of [-1,1]){
            const shard=enemy('shard',m.lane+offset*2,0,m.pos.z,24+run.stage*3);
            shard.progress=m.progress;
            if(run.id==='tower'){shard.route=m.route;shard.pathOffset=offset*.64;}
            shard.pos.x=m.pos.x+offset*.9;
            shard.obj.scale.setScalar(.46);
          }
          showNotice('Splitter broke into two fast shards');
      }
      if(m.type==='drake'){
        run.score+=300;r.objective=true;showNotice('Rift Drake defeated');
      }
      if(m.type==='nest'){
        restoreConvoy(run.loadout==='repair'?15:6);run.score+=90;
        if(r.relays.every(relay=>relay.hp<=0))showNotice('Foundry relays disabled · escort the convoy out');
        else showNotice('Ground relay disabled · +90 points');
      }
      if(run.id==='plane'&&run.loadout==='relief'&&specialists.includes(m.type))restoreConvoy(8);
      if(m.type==='charger'&&run.id==='tower'){r.objective=true;showNotice('Road charger stopped');}
      audio.playMobSfx('hit');
    }
    return true;
  }
  function hurt(dmg,collision=false){
    if(collision&&run.id==='car')dmg=Math.ceil(dmg*r.tuning.collision);
    if(r.shieldTime>0||r.hurt>0&&run.id!=='tower')return;
    if(run.id==='plane'&&r.bulkhead){r.bulkhead=false;showNotice('Emergency bulkhead absorbed the hit');return;}
    if(r.bumper){r.bumper=false;showNotice('Bumper absorbed the hit');return;}
    r.hp=Math.max(0,r.hp-dmg);r.hurt=.55;r.tookDamage=true;audio.playBump();
  }
  function pulse(){
    if(run.id==='car'||r.build||!aim.pressed()||r.cd>0)return;
    if(run.id==='train'){fireTrain();return;}
    const fly=run.id==='plane';
    if(fly&&r.charge<6)return;
    if(fly)r.charge-=6;
    const spdBonus=fly?Math.max(1,(r.speed||28)/28):1;
    r.cd=(fly?.16:.14)/spdBonus;
    const ray=aim.ray(w.camera);
    const range=fly?145:52;
    const pick=pickCharacter(ray,r.mobs,range,m=>m.hp>0&&m.type!=='nest'?m.obj:null);
    const dest=pick?.point||ray.at(range,new T.Vector3());
    const a=w.player.position.clone();a.y+=1.38;
    if(!fly){a.x+=.27*Math.cos(r.yaw);a.z-=.27*Math.sin(r.yaw);a.y-=.07;}
    if(pick&&hit(pick.actor,Math.round((fly?38:36)*(0.85+spdBonus*0.28)*(fly?r.planeTuning.pulse:1))))r.confirm=.11;
    if(fly)launchTracers(dest);
    else spark(a,dest);
  }
  function fireTrain(){
    const weapon=trainWeapons[r.weapon],aimRay=aim.ray(w.camera),p=w.player.position;
    r.cd=weapon.delay;r.attackTime=r.time;
    if(!weapon.sound){
      audio.playSwordSwing();
      for(const mob of r.mobs){
        if(mob.hp<=0||mob.pos.distanceTo(p)>weapon.range||trainCoverBlocksStrike(p,mob.pos))continue;
        const direction=mob.pos.clone().sub(p).normalize();
        if(direction.dot(aimRay.direction)>.5&&hit(mob,weapon.damage))r.confirm=.13;
      }
      return;
    }
    audio.playGunshot(weapon.sound);
    const muzzle=w.camera.localToWorld(new T.Vector3(.27,-.19,-.85));
    const target=new T.Vector3();
    for(let i=0;i<(weapon.pellets||1);i++){
      const ray=aimRay.clone();
      if(weapon.spread&&(i||!weapon.pellets)){
        const spread=weapon.spread*(run.loadout==='scanner'?.7:1);
        ray.direction.add(new T.Vector3((r.random()-.5)*spread,(r.random()-.5)*spread,(r.random()-.5)*spread)).normalize();
      }
      let range=weapon.range;
      for(const cover of r.cover)if(ray.intersectBox(cover,target))range=Math.min(range,target.distanceTo(ray.origin));
      const pick=pickCharacter(ray,r.mobs,range,m=>m.hp>0?m.obj:null);
      const end=pick?.point||ray.at(range,new T.Vector3());
      spark(muzzle,end,0xffd47f);
      if(pick&&hit(pick.actor,weapon.damage,weapon.pierce))r.confirm=.13;
      if(weapon.splash){
        audio.playExplosion();
        for(const mob of r.mobs){
          if(mob!==pick?.actor&&mob.hp>0&&mob.pos.distanceToSquared(end)<weapon.splash**2&&
             !trainCoverBlocksStrike(end,mob.pos)&&hit(mob,weapon.damage*.58,true))r.confirm=.13;
        }
      }
    }
  }

  const streakHead=new T.Vector3(),streakTail=new T.Vector3();
  function launchTracers(dest){
    for(const side of [-1,1]){
      let tracer=r.tracers.find(line=>!line.obj.visible);
      if(!tracer){
        if(r.tracers.length>=14)break;
        tracer={obj:w.piece(w.scene,0,0,0,1,1,1,0xffd171,true),start:new T.Vector3(),direction:new T.Vector3()};
        r.tracers.push(tracer);
      }
      tracer.start.set(side*2.4,-.15,-3.75);
      w.player.localToWorld(tracer.start);
      tracer.direction.subVectors(dest,tracer.start);
      tracer.distance=tracer.direction.length();
      tracer.direction.normalize();tracer.travel=0;tracer.obj.visible=true;
    }
  }
  function updateTracers(dt){
    for(const tracer of r.tracers){
      if(!tracer.obj.visible)continue;
      tracer.travel+=dt*285;
      const tail=Math.max(0,tracer.travel-9),head=Math.min(tracer.distance,tracer.travel+3);
      if(tail>=head){tracer.obj.visible=false;continue;}
      streakHead.copy(tracer.start).addScaledVector(tracer.direction,head);
      streakTail.copy(tracer.start).addScaledVector(tracer.direction,tail);
      tracer.obj.position.copy(streakTail).lerp(streakHead,.5);
      tracer.obj.scale.set(.21,.21,head-tail);
      tracer.obj.lookAt(streakHead);
    }
  }

  function addRoadShield(amount){
    r.shield=clamp(r.shield+amount,0,100+run.levels[1]*15);
  }
  function crashHazard(damage){
    r.combo=0;r.last=-9;
    r.dodges=0;r.overdriveUntil=0;
    const protection=(r.shieldTime>0?.44:1)*(r.bumper?.7:1);
    r.bumper=false;
    r.hp=Math.max(0,r.hp-Math.ceil(damage*r.tuning.collision*protection));
    r.hurt=.55;
    audio.playBump();
    showNotice('Impact · combo broken');
  }
  function drive(dt,x){
    const {spec,stage,levels}=run,p=w.player.position,prev=p.clone();
    r.speed=27+spec.topSpeed*.1;
    r.shieldTime=Math.max(0,r.shieldTime-dt);
    addRoadShield(dt*r.tuning.recharge);
    p.z-=r.speed*dt;r.dist=-p.z;
    const center=highwayCenter(stage,r.dist),width=highwayWidth(stage,r.dist);
    r.lateral=clamp(r.lateral+x*dt*(8+spec.steerRate*1.7)*r.tuning.steering,-width,width);
    p.x=center+r.lateral;
    const bend=Math.atan2(highwayCenter(stage,r.dist+6)-center,6);
    r.yaw=T.MathUtils.damp(r.yaw,-bend-x*.31,10,dt);
    w.player.rotation.y=r.yaw;
    if(Math.abs(r.lateral)>=width-.02&&Math.sign(r.lateral)===Math.sign(x))hurt(6,true);
    for(const fork of r.forks)updateRoadFork(fork);
    for(const gate of r.blockades){
      if(!gate.warned&&r.dist>=gate.distance-58){
        gate.warned=true;showNotice('Roadblock · '+(gate.safeLane<0?'left gap':gate.safeLane>0?'right gap':'center gap'));
      }
      if(gate.cleared||r.dist<gate.distance)continue;
      gate.cleared=true;
      if(Math.abs(r.lateral-gate.safeLane)>gate.gap){
        crashHazard(24);
      }else{
        r.cleanGates++;run.score+=40;
        if(r.cleanGates===r.blockades.length){run.score+=120;r.objective=true;showNotice('All roadblocks cleared · +120 points');}
        else showNotice('Gap cleared · +40 points');
      }
    }
    const wave=r.route.waves[r.nextPack];
    if(wave&&r.dist+115>=wave.at&&r.mobs.length<27){roadWave(wave);r.nextPack++;}
    if(stage===2&&!r.juggernaut&&r.dist>=873){
      const d=1055;
      r.juggernaut=enemy('juggernaut',highwayCenter(stage,d),0,-d,490);
      r.juggernaut.obj.scale.setScalar(2.1);
      showNotice('Red hazard · steer wide around the juggernaut');
    }
    for(const pickup of r.pickups){
      const obj=pickup.obj;if(!obj.visible)continue;
      if(obj.position.z>p.z+3){obj.visible=false;r.supplyChain=0;continue;}
      obj.rotation.y=r.time*2;
      if(obj.position.distanceTo(p)<2.45){
        obj.visible=false;audio.playBlockSfx(true);
        r.supplyChain++;
        if(r.supplyChain%3===0){run.score+=90;r.objective=true;showNotice('Three supplies in a row · +90 points');}
        if(pickup.type==='shield')addRoadShield(42+levels[2]*5);
        else r.hp=Math.min(run.max,r.hp+22+levels[2]*4);
      }
    }
    for(const m of r.mobs){
      if(m.hp<=0)continue;
      if(m.pos.z>p.z+24){m.hp=0;m.obj.visible=false;continue;}
      const d=m.pos.distanceTo(p);
      const oldX=m.pos.x,oldZ=m.pos.z;
      if(m.type==='charger'){
        if(m.phase===0&&d<61){
          m.phase=1;m.windup=r.time+1.28;m.targetLane=r.lateral;
          showNotice('Charger winding up · switch sides');audio.playBump();
        }
        if(m.phase===1&&r.time>=m.windup){m.phase=2;m.obj.userData.creature?.play('attack');}
        if(m.obj.userData.warning)m.obj.userData.warning.visible=m.phase===1&&(preferences.reduced||Math.floor(r.time*12)%2===0);
        if(m.phase===2){
          m.pos.z+=14*dt;
          m.pos.x=T.MathUtils.damp(m.pos.x,highwayCenter(stage,-m.pos.z)+m.targetLane,2.65,dt);
        }
      }else if(m.type==='jammer')updateRoadJammer(m,d,dt);
      else if(m.type==='juggernaut'){
        if(d<95)m.pos.x=T.MathUtils.damp(m.pos.x,p.x,1.05,dt);
      }else if(d<48&&d>1){
        const speed=m.type==='runner'?6.4:m.type==='elite'||m.type==='shard'?5.3:3.4;
        m.pos.lerp(p,dt*speed/d);
        if(m.type==='runner')m.pos.x+=Math.sin(r.time*8+m.lane)*dt*3.1;
      }
      const impact=roadContact(m,prev,p,r.speed,oldX,oldZ);
      const points=roadHazards[m.type]&&dodge(m,p.z,impact);
      if(points){
        run.score+=points;
        addRoadShield(points===60?12:6);
        if(++r.dodges===3){
          r.dodges=0;r.overdriveUntil=r.time+6;
          showNotice('Overdrive · +30% ram power for 6s');
        }else showNotice((points===60?'Perfect dodge':'Near miss')+' · +'+points+' · '+r.dodges+'/3');
      }
      if(impact&&roadHazards[m.type]){
        crashHazard(roadHazards[m.type]);
        m.hp=0;m.obj.visible=false;
        if(m.type==='creeper')audio.playExplosion();
      }else if(impact){
        hit(m,impact*(r.tuning.ram+(run.overdrive||0))*(run.loadout==='ram'?1.35:1)*(r.time<r.overdriveUntil?1.3:1),true);
      }
      if(m.type==='creeper')m.obj.scale.setScalar(1+.14*Math.sin(r.time*11));
    }
  }
  function updateRoadFork(fork){
    if(!fork.warned&&r.dist>=fork.at-68){
      fork.warned=true;showNotice('Left · '+fork.left.reward+' / Right · risky cache +125');
    }
    if(!fork.chosen&&r.dist>=fork.at){
      fork.chosen=r.lateral<0?-1:1;
      const route=fork.chosen<0?fork.left:fork.right;
      const {reward}=route;
      if(reward==='repair')r.hp=Math.min(run.max,r.hp+28);
      if(reward==='shield')addRoadShield(38);
      if(reward==='cache'){run.score+=125;r.objective=true;}
      showNotice(route.name+' · '+({repair:'+28 HP',shield:'+38 shield',cache:'+125 points'}[reward]));
      roadWave(branchPack(fork,fork.chosen));
    }
    if(fork.chosen&&!fork.divided&&r.dist>fork.at+3&&r.dist<fork.at+22&&r.lateral*fork.chosen<.72){
      fork.divided=true;crashHazard(14);
    }
  }
  function updateRoadJammer(m,distance,dt){
    if(distance>=64)return;
    if(!m.phase){m.phase=1;showNotice('Red jammer sweeping across the road');}
    const stage=run.stage,z=-m.pos.z;
    const target=highwayCenter(stage,z)+Math.sin(r.time*1.55+m.lane)*highwayWidth(stage,z)*.66;
    m.pos.x=T.MathUtils.damp(m.pos.x,target,2.2,dt);
  }
  function restoreConvoy(amount){
    r.convoy=Math.min(100+run.levels[2]*15,r.convoy+amount);
  }
  function flight(dt,x,y){
    const p=w.player.position,stage=run.stage,sector=r.sector,stats=r.planeTuning;
    r.speed=clamp(r.speed+((keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0))*18*dt,15,run.spec.topSpeed);
    const pending=nextObjective(sector,r.signalGates,r.relays,r.drake?.hp<=0);
    const turning=!!r.loop;
    const turn=advanceFlight(r,sector,pending,r.speed*dt);
    r.turnAngle=turn.angle;
    if(r.loop&&!turning)showNotice('Turning back · another approach');
    const track=flightPath(stage,r.dist);
    r.flightX=clamp(r.flightX+x*dt*17*run.spec.turnRate*stats.response,-25,25);
    r.flightY=clamp(r.flightY+y*dt*13*stats.response,5-track.y,38-track.y);
    p.set(track.x+r.flightX+turn.offset,track.y+r.flightY,-r.dist);
    const bend=Math.atan2(flightPath(stage,r.dist+7).x-track.x,7);
    w.player.rotation.set(y*.18,-x*.21-bend-turn.angle,-x*.42-turn.bank*.38,'YXZ');
    for(const [i,ship] of w.convoy.entries()){
      const ahead=i===1?25:27;
      const lead=r.dist+ahead*Math.cos(turn.angle)-(i-1)*9*Math.sin(turn.angle);
      const point=flightPath(stage,lead);
      ship.position.set(point.x+turn.offset+ahead*Math.sin(turn.angle)+(i-1)*9*Math.cos(turn.angle),Math.max(4,point.y-7)+Math.sin(r.time*2+i)*.33,-lead);
      ship.rotation.y=-turn.angle;
    }
    r.charge=Math.min(100+run.levels[1]*15,r.charge+dt*stats.recharge);
    for(const gate of r.signalGates){
      if(gate.done||r.loop)continue;
      if(r.dist>gate.at+4){if(!gate.required){gate.done=true;gate.ring.visible=false;}continue;}
      const center=gate.ring.position;
      if(Math.abs(r.dist-gate.at)>3.5||Math.hypot(p.x-center.x,p.y-center.y)>gate.radius-.43)continue;
      gate.done=true;gate.recovered=true;gate.ring.visible=false;
      run.score+=75;restoreConvoy(sector.kind==='rescue'?16:9);
      const count=r.signalGates.filter(g=>g.recovered).length;
      const label=sector.kind==='rescue'?'Pilot recovered':sector.kind==='rift'?'Rift anchor charged':'Nav gate crossed';
      showNotice(label+' · '+count+'/'+r.signalGates.length);
      if(count===r.signalGates.length){run.score+=120;r.objective=true;}
    }
    updateGravity(dt,p);
    const wave=sector.waves[r.nextFlightPack];
    if(!r.loop&&wave&&r.progress+112>=wave.at&&r.mobs.length<20){spawnFlightPack(wave);r.nextFlightPack++;}
    for(const m of r.mobs){
      if(!r.loop&&m.hp>0&&m.type!=='nest'&&m.type!=='drake')tickFlightEnemy(m,dt,p);
    }
    if(sector.bossAt&&(r.drake||r.dist>=sector.bossAt))tickDrake(p);
  }
  function spawnFlightPack({at,enemies,side}){
    for(const [i,type] of enemies.entries()){
      const d=at+i*6,track=flightPath(run.stage,d),def=skyEnemies[type];
      const lane=(side?side*(7+i*4):[-10,4,13,-2][i%4])*(run.trial&&run.seed%2?-1:1);
      const m=enemy(type,track.x+lane,Math.max(7,track.y-4+(i%3)*4),-d,def.hp+run.stage*5);
      m.lane=lane;
      if(type==='flier'||type==='moth')m.obj.scale.setScalar(type==='moth'?.7:.62);
    }
  }
  function updateGravity(dt,p){
    r.orb=Math.max(0,r.orb-dt);
    if(input.drop&&!r.orb){
      r.orb=r.planeTuning.reload;r.gravityAge=0;
      const center=new T.Vector3(p.x,1,p.z);
      spark(p,center,0xff80fa);audio.playExplosion();
      const range=run.loadout==='gravity'?32:24;
      for(const m of r.relays)if(m.pos.distanceTo(center)<range)hit(m,135,true);
      if(!r.ring){
        r.ring=w.group();
        for(let i=0;i<20;i++){
          const a=i*Math.PI/10;
          w.piece(r.ring,.5*Math.cos(a),0,.5*Math.sin(a),.018,.006,.16,0xd95aff,true).rotation.y=-a;
        }
        w.batchActor(r.ring);
      }
      r.ring.position.copy(center);
    }
    input.drop=false;
    if(!r.ring)return;
    r.gravityAge+=dt;
    const range=run.loadout==='gravity'?32:24;
    const radius=range*T.MathUtils.smoothstep(r.gravityAge,0,.76);
    r.ring.visible=r.gravityAge<.78;
    if(!r.ring.visible)return;
    r.ring.scale.setScalar(2*radius);
    for(const m of r.mobs){
      if(skyEnemies[m.type]&&m.pos.distanceToSquared(r.ring.position)<radius**2)hit(m,135,true);
    }
  }
  function retireFlightEnemy(m){
    m.hp=0;m.obj.visible=false;
  }
  function tickFlightEnemy(m,dt,p){
    const def=skyEnemies[m.type],forward=p.z-m.pos.z;
    const fighter=specialists.includes(m.type),convoy=w.convoy[1].position;
    if(forward<-14){retireFlightEnemy(m);return;}
    const target=m.type==='interceptor'?p:convoy;
    if(forward<105){
      m.pos.z+=dt*def.speed;
      m.pos.x=T.MathUtils.damp(m.pos.x,target.x+(m.type==='moth'?Math.sin(r.time*6)*6:m.type==='interceptor'?Math.sin(r.time*3)*6:0),m.type==='sentinel'?.4:.78,dt);
      m.pos.y=T.MathUtils.damp(m.pos.y,target.y+(m.type==='interceptor'?1:0),.61,dt);
    }
    if(fighter){
      const warning=m.obj.userData.warning;
      if(!m.phase&&forward<65){
        m.phase=1;m.windup=r.time+1.35;m.lockX=p.x;m.lockY=p.y;
        const message=m.type==='siphon'?'Siphon charging · defend the convoy':
          m.type==='sentinel'?'Armored sentinel locking on · dodge or drop gravity':'Interceptor locking on · change altitude or bank';
        showNotice(message);
      }
      warning.visible=m.phase===1&&(preferences.reduced||Math.floor(r.time*12)%2===0);
      if(m.phase===1&&r.time>=m.windup){
        m.phase=2;
        if(m.type==='siphon'){
          r.convoy-=def.convoy;spark(m.pos,convoy,0x76ff8e);
          showNotice('Siphon hit the convoy');
        }else{
          const locked=new T.Vector3(m.lockX,m.lockY,p.z);
          spark(m.pos,locked,0xffa36f);
          if(Math.hypot(p.x-m.lockX,p.y-m.lockY)<4.4)hurt(def.hull);
        }
      }
      if(m.phase===2&&forward<17)retireFlightEnemy(m);
      return;
    }
    if(forward<28&&Math.hypot(m.pos.x-convoy.x,m.pos.y-convoy.y)<9){
      r.convoy-=def.convoy;retireFlightEnemy(m);
      showNotice(m.type==='drone'?'Drone struck the convoy':'Flier struck the convoy');
    }
  }
  function tickDrake(player){
    if(!r.drake){
      r.drake=enemy('drake',5,12,player.z-48,345);
      r.drake.nextStrike=r.time+2.1;r.drake.born=r.time;
      showNotice('Rift Drake · bank away from the flash, then aim at its core');
    }
    const drake=r.drake;
    if(drake.hp<=0)return;
    const time=r.time-drake.born,turn=Math.floor(time/7.5),phase=time%7.5;
    const track=flightPath(run.stage,r.sector.bossAt);
    const lead=45+6*Math.cos(time*.62),side=13*Math.sin(time*.94);
    drake.pos.set(player.x+lead*Math.sin(r.turnAngle)+side*Math.cos(r.turnAngle),
      track.y+3.2*Math.cos(time*1.1),player.z-lead*Math.cos(r.turnAngle)+side*Math.sin(r.turnAngle));
    drake.exposed=phase>=2.1;
    if(turn!==drake.lockTurn){
      drake.lockTurn=turn;drake.lockX=player.x;drake.lockY=player.y;
      showNotice('Drake charging · bank or climb');
    }
    const glow=drake.obj.userData.warning;
    if(glow)glow.visible=drake.exposed;
    drake.obj.userData.creature?.play(drake.exposed?'idle':'attack');
    if(r.time>=drake.nextStrike){
      drake.nextStrike+=7.5;
      const target=new T.Vector3(drake.lockX,drake.lockY,player.z);
      spark(drake.pos,target,0xff7d36);
      if(Math.hypot(player.x-drake.lockX,player.y-drake.lockY)<6){
        hurt(20);r.convoy-=6;
      }
      showNotice('Drake core exposed · fire');
    }
  }
  function walk(dt,x,y){
    const train=run.id==='train',p=w.player.position;
    if(!r.build){
      const speed=(train?5.5+run.levels[2]*.4:7)*dt/Math.max(1,Math.hypot(x,y));
      const dx=(x*Math.cos(r.yaw)-y*Math.sin(r.yaw))*speed;
      const dz=-(x*Math.sin(r.yaw)+y*Math.cos(r.yaw))*speed;
      if(train)moveInCarriage(p,dx,dz,r.carriage.cover,.28);
      else{p.x=clamp(p.x+dx,-17,17);p.z=clamp(p.z+dz,-18,16);}
    }
    if(!train){defend(dt);return;}

    if(Math.abs(x)+Math.abs(y)>.1&&r.time>(r.step||0)){audio.playStep();r.step=r.time+.32;}
    const pickup=r.weaponPickup;
    if(pickup?.rack.visible){
      pickup.model.position.y=.9+Math.sin(r.time*3)*.10;
      pickup.model.rotation.y=r.time*1.3;
      if(p.distanceToSquared(pickup.rack.position)<1.75**2){
        equipTrainWeapon(pickup.id);
        pickup.rack.visible=false;
        audio.playBlockSfx(true);
        showNotice(trainWeapons[pickup.id].name+' equipped');
      }
    }
    const swing=Math.max(0,1-(r.time-(r.attackTime??-1))*5.5);
    r.weaponRig.rotation.z=r.weapon==='sword_short'?-swing*1.32:0;
    r.weaponRig.rotation.x=swing*(r.weapon==='sword_short'?-.30:.16);
    if(r.med.visible&&r.hp<run.max&&p.distanceToSquared(r.med.position)<1.25**2){
      r.med.visible=false;r.hp=Math.min(run.max,r.hp+28+(run.loadout==='rescue'?18:0));
      showNotice('Medkit recovered');
    }
    if(r.secure){
      r.open=Math.min(1,r.open+dt*1.8);
      w.doors.forEach((d,i)=>d.position.x=(i?1:-1)*(trainLayout.doorHalf+r.open*trainLayout.doorTravel));
      return;
    }
    let alive=false;
    for(const m of r.mobs){
      if(m.hp<=0)continue;
      alive=true;
      updateTrainAttacker(m,dt,p);
    }
    if(!alive){
      r.secure=true;
      audio.playBlockSfx(true);
      showNotice('Carriage secure · exit unlocked');
    }
  }
  function updateTrainAttacker(m,dt,p){
    const distance=m.pos.distanceTo(p);
    const windup=m.obj.userData.windup;
    const crawler=m.type==='crawler'||m.type==='armored';
    if(m.strikeAt){
      windup.visible=(preferences.reduced||Math.floor(r.time*12)%2===0);
      if(r.time<m.strikeAt)return;
      m.strikeAt=0;windup.visible=false;
      if(distance>(crawler?1.82:1.28)||trainCoverBlocksStrike(m.pos,p))return;
      if(r.hurt<=0){
        const dx=m.pos.x-p.x,dz=m.pos.z-p.z;
        const leftRight=dx*Math.cos(r.yaw)-dz*Math.sin(r.yaw);
        const front=-dx*Math.sin(r.yaw)-dz*Math.cos(r.yaw);
        const direction=Math.abs(front)>Math.abs(leftRight)?(front>0?'Ahead':'Behind'):(leftRight>0?'Right':'Left');
        const amount=run.stage===0?8:12;
        hurt(amount);showNotice(direction+' · '+(m.type==='zombie'?'Zombie':'Crawler')+' −'+amount+' HP');
      }
      return;
    }
    if(distance<=(crawler?1.58:1.12)){
      if(m.cd<=0){
        m.strikeAt=r.time+(run.stage===0?.72:.55);m.cd=1.65;
        windup.visible=true;
        if(r.time>(r.nextAttackCue||0)){
          audio.playMobSfx('hit');r.nextAttackCue=r.time+.6;
          if(crawler)showNotice('Crawler winding up · sidestep');
        }
      }
      return;
    }
    const speed=(m.type==='crawler'?2.45:m.type==='armored'?1.65:1.35+run.stage*.16)*dt;
    followCarriagePath(m,p,distance,speed);
  }
  const strikeRay=new T.Ray(),strikePoint=new T.Vector3();
  function trainCoverBlocksStrike(from,to){
    strikeRay.origin.copy(from).setY(.48);
    strikeRay.direction.subVectors(to,from).setY(0).normalize();
    return r.cover.some(box=>strikeRay.intersectBox(box,strikePoint)&&
      strikePoint.distanceToSquared(strikeRay.origin)<from.distanceToSquared(to));
  }
  function followCarriagePath(actor,target,distance,speed){
    const pos=actor.pos,cover=r.carriage.cover,radius=.31;
    const bypass=actor.bypass;
    if(bypass){
      const dx=bypass.x-pos.x,dz=bypass.z-pos.z;
      moveInCarriage(pos,clamp(dx,-speed,speed),Math.abs(dx)<.08?clamp(dz,-speed,speed):0,cover,radius);
      if(Math.abs(pos.z-bypass.z)<.09)actor.bypass=null;
      return;
    }
    const dz=(target.z-pos.z)/distance*speed;
    const beforeZ=pos.z;
    moveInCarriage(pos,(target.x-pos.x)/distance*speed,dz,cover,radius);
    if(Math.abs(dz)<.001||beforeZ!==pos.z)return;
    const ahead=pos.z+Math.sign(dz)*.15;
    const blocker=cover.find(([x,z,width,depth])=>Math.abs(pos.x-x)<width/2+radius&&Math.abs(ahead-z)<depth/2+radius);
    if(!blocker)return;
    const [x,z,width,depth]=blocker;
    const lanes=[x-width/2-radius-.12,x+width/2+radius+.12]
      .filter(lane=>Math.abs(lane)<=trainLayout.walkLimit);
    const lane=lanes.reduce((best,next)=>Math.abs(next-pos.x)<Math.abs(best-pos.x)?next:best,Infinity);
    if(Number.isFinite(lane))actor.bypass={x:lane,z:z+Math.sign(dz)*(depth/2+radius+.16)};
  }
  function modelTower(t){
    const [x,z]=pads[t.index],def=towers[t.kind],c=def.color;
    const g=w.group(x,.19,z);
    w.piece(g,0,.12,0,1.34,.26,1.34,0x25314c);
    w.piece(g,0,.31,0,1.02,.18,1.02,c,true);
    if(def.pierce){
      for(const side of [-1,1]){
        w.piece(g,side*.22,.48,-.23,.14,.16,1.21,0x5680a5);
        w.piece(g,side*.22,.58,-.48,.08,.06,.65,c,true);
      }
    }else if(def.support){
      for(const side of [-1,1]){
        w.piece(g,side*.45,.45,0,.14,.25,.82,c,true);
        w.piece(g,0,.45,side*.45,.70,.25,.14,c,true);
      }
      w.piece(g,0,.47,0,.48,.13,.48,0x314668);
    }else{
      const crystal=w.piece(g,0,.49,0,def.airOnly?.62:.52,.36,.56,c,true);
      crystal.rotation.y=Math.PI/4;
      for(const side of [-1,1]){
        w.piece(g,.47*side,.44,0,.17,.16,.67,0x4b607c);
        w.piece(g,.47*side,.54,-.08,.09,.08,.28,c,true);
      }
    }
    for(let i=0;i<t.level;i++)w.piece(g,(i-1)*.22,.37,.67,.10,.072,.044,0xfff0ba,true);
    w.batchActor(g);return g;
  }
  function buildMenu(){
    const kit=$('build-kit');kit.replaceChildren();
    const t=r.towers.find(v=>v.index===r.selected);
    const h=document.createElement('b');kit.append(h);
    h.textContent=r.wave?'Wave active · '+r.plan.name:
      'Energy '+r.energy+' · '+r.plan.name+' · '+(t?towers[t.kind].name+' Tier '+t.level:r.selected<0?'Select a pad':'Pad '+(r.selected+1));
    const guide=document.createElement('span');guide.className='build-forecast';
    function coverage(stats){
      r.coverage.visible=!!stats?.range&&r.selected>=0;
      if(!r.coverage.visible)return;
      const [x,z]=pads[r.selected];
      r.coverage.position.set(x,.2,z);
      r.coverage.scale.setScalar(stats.range);
      r.coverage.material.color.setHex(stats.color);
    }
    const current=t&&towerStats(t,run.loadout);
    coverage(current);
    guide.textContent=t?current.title+' · '+current.role+' · Range '+current.range+' · '+(t.impact||0)+' damage this wave':r.plan.forecast;
    kit.append(guide);
    function button(title,fn,off=false,main=false,role=''){
      const btn=document.createElement('button');btn.textContent=title;btn.disabled=off;btn.onclick=fn;
      if(main)btn.className='main';
      if(role){
        const caption=document.createElement('small');caption.textContent=role;btn.append(caption);
      }
      kit.append(btn);return btn;
    }
    function offer(kind,level,branch){
      const def=towers[kind];
      const cost=Math.ceil(def.cost*(level===1?1:level===2?.8:1.1)*(1-.06*run.levels[2]));
      const stats=towerStats({kind,level,branch},run.loadout);
      const caption=level===1?def.role:[
        stats.damage?Math.round(stats.damage)+' damage':'',
        stats.range?'Range '+stats.range:'',
        stats.delay.toFixed(2)+'s',
        stats.splash?'Radius '+stats.splash:'',
        kind===1?stats.slow+'s slow':'',
        stats.chain?stats.chain+' targets':'',
        stats.shield?'+8 shield':'',stats.heal?'2× heal':'',stats.push?'70% more push':''
      ].filter(Boolean).join(' · ');
      const option=button((level===2?'Upgrade':stats.title)+' '+cost,()=>{
        if(r.wave||r.energy<cost)return;
        r.energy-=cost;
        if(t){t.level=level;t.branch=branch;t.invested+=cost;}
        else r.towers.push({kind,level,index:r.selected,cd:0,invested:cost});
        removeTowerModel(r.selected);
        r.models[r.selected]=modelTower(t||r.towers.at(-1));buildMenu();
      },cost>r.energy,false,caption);
      option.onfocus=option.onpointerenter=()=>coverage(stats);
      option.onblur=option.onpointerleave=()=>coverage(current);
    }
    if(!r.wave&&r.selected>=0){
      if(!t)towers.forEach((_,i)=>offer(i,1));
      else {
        if(!current.support)button('Target · '+(t.priority||'First'),()=>{
          t.priority=priorities[(priorities.indexOf(t.priority||'First')+1)%priorities.length];
          buildMenu();
        });
        if(t.level===1)offer(t.kind,2);
        if(t.level===2){offer(t.kind,3,0);offer(t.kind,3,1);}
        const refund=Math.floor(t.invested*.65);
        button('Sell +'+refund+' (65%)',()=>{
          r.energy+=refund;
          r.towers.splice(r.towers.indexOf(t),1);
          removeTowerModel(t.index);
          buildMenu();
        });
      }
    }
    button(r.wave?'Join fight':'Start wave',()=>{r.wave=true;r.build=false;updateGateBeacons();clear();layout();},false,true);
  }
  function removeTowerModel(index){
    const model=r.models[index];
    if(!model)return;
    model.removeFromParent();
    for(const mesh of model.children)mesh.dispose();
    delete r.models[index];
  }
  function choosePad(e){
    if(r.wave)return;
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),w.camera);
    const point=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-.155),new T.Vector3());
    if(!point)return;
    let index=-1,distance=1.8;
    for(const [i,[x,z]] of pads.entries()){
      const d=Math.hypot(point.x-x,point.z-z);
      if(d<distance){index=i;distance=d;}
    }
    if(index<0)return;
    r.selected=index;
    w.padMeshes.forEach((pad,i)=>pad.scale.y=i===index?.17:.018);
    buildMenu();
  }
  function updateGateBeacons(){
    const next=r.plan.spawns[r.spawned]?.lane;
    const active=new Set(r.wave?(next===undefined?[]:[next]):r.plan.spawns.map(entry=>entry.lane));
    w.gateBeacons.forEach((marker,i)=>marker.visible=active.has(i));
  }
  function spawnTowerEnemy(entry){
    const {lane,type,interval}=entry,data=enemyTypes[type];
    const [x,z]=gates[lane].path[0];
    const m=enemy(type,x,data.height??0,z,data.hp+run.stage*(type==='boss'?5:2));
    m.progress=entry.dock?routes[lane].segments[0].size/routes[lane].length:0;m.route=lane;m.obj.scale.setScalar(data.scale??1);
    r.spawned++;r.spawn=interval;updateGateBeacons();
  }
  function defend(dt){
    if(!r.wave)return;
    r.spawn-=dt;
    const next=r.plan.spawns[r.spawned];
    r.waveTime+=dt;
    if(next&&r.spawn<=0&&r.mobs.length<24)spawnTowerEnemy(next);
    const frozen=run.map===1&&r.waveTime>=12&&r.waveTime%12<2;
    if(frozen&&!r.frozen)showNotice('Reactor pulse · enemies frozen');
    r.frozen=frozen;

    for(const t of r.towers)fireTower(t,dt);
    for(const m of r.mobs){
      if(m.hp<=0)continue;
      tickDefenseEnemy(m,frozen?0:dt);
      if(m.progress<1)continue;
      const result=shieldHit(r.hp,r.coreShield,enemyTypes[m.type].impact);
      r.coreShield=result.shield;
      if(r.hp>result.hp){
        r.leaks[m.route]++;r.breaches++;hurt(r.hp-result.hp);showNotice('Reactor hit · '+gates[m.route].name+' lane');
      }else showNotice('Barrier absorbed a breach');
      m.hp=0;m.obj.visible=false;
    }
  }
  function fireTower(t,dt){
    t.cd-=dt;
    if(t.cd>0||(t.jamUntil??0)>r.time)return;
    const def=towerStats(t,run.loadout);
    const [x,z]=pads[t.index];
    if(def.support==='barrier'){
      r.coreShield=Math.min(60,r.coreShield+7+3*t.level+(def.shield||0));t.cd=def.delay;
      return;
    }
    if(def.support==='repair'){
      if(r.hp<run.max){r.hp=Math.min(run.max,r.hp+2*t.level*(def.heal||1));t.cd=def.delay;}
      else if(t.level>=2){
        for(const other of r.towers){
          if(towers[other.kind].support||other.cd<=.15)continue;
          const [ax,az]=pads[other.index];
          if(Math.hypot(x-ax,z-az)>def.range)continue;
          other.cd=Math.max(.12,other.cd-.28*t.level);t.cd=def.delay;
        }
      }
      return;
    }
    const range=def.range;
    const eligible=m=>m.hp>0&&(airborne(m)?def.air:!def.airOnly);
    const nearby=r.mobs.filter(m=>eligible(m)&&Math.hypot(m.pos.x-x,m.pos.z-z)<=range);
    if(!nearby.length)return;
    const target=priorityTarget(nearby,t.priority,x,z);
    t.cd=def.delay;
    const chain=def.chain||(t.kind===0&&run.loadout==='chain'?3:0);
    const targets=def.splash?r.mobs.filter(m=>eligible(m)&&m.pos.distanceToSquared(target.pos)<=def.splash**2):
      chain?[target,...nearby.filter(m=>m!==target&&m.pos.distanceToSquared(target.pos)<5.5**2).slice(0,chain-1)]:[target];
    let origin=new T.Vector3(x,.7,z);
    for(const [i,m] of targets.entries()){
      if(t.kind===1)m.slow=def.slow;
      if(t.kind===3)m.progress=Math.max(0,m.progress-(def.push||1)*(.75+.5*t.level)/routes[m.route].length);
      const focus=run.loadout==='focus'&&t.kind===0&&['charger','boss'].includes(m.type);
      const damage=def.damage*(chain&&i>0?(def.chain?.58:.5):focus?1.25:1);
      const before=m.hp;
      hit(m,damage,def.pierce);
      t.impact=(t.impact||0)+Math.round(before-Math.max(0,m.hp));
      const end=m.pos.clone().setY(m.pos.y+.7);
      spark(origin,end,def.color);
      if(chain)origin=end;
    }
  }
  const routeAhead=new T.Vector3();
  function tickDefenseEnemy(m,dt){
    const def=enemyTypes[m.type],route=routes[m.route],height=def.height??0;
    m.progress+=dt*def.speed*(m.slow>0?.52:1)/route.length;
    placeOnRoute(m.pos,m.route,m.progress,height,routes);
    placeOnRoute(routeAhead,m.route,m.progress+.013,height,routes);
    if(routeAhead.distanceToSquared(m.pos)>.001)m.obj.rotation.y=Math.atan2(routeAhead.x-m.pos.x,routeAhead.z-m.pos.z);
    m.pos.x+=m.pathOffset??0;
    if(r.frozen)return;
    if(m.type==='conduit'&&m.cd<=0){
      const ally=r.mobs.find(o=>o!==m&&o.hp>0&&o.hp<o.maxHp&&o.pos.distanceToSquared(m.pos)<5.8**2);
      if(ally){
        ally.hp=Math.min(ally.maxHp,ally.hp+23);m.cd=2.35;
        spark(m.pos.clone().setY(1.1),ally.pos.clone().setY(ally.pos.y+1.1),0x65ef9a);
      }
    }
    if(m.type==='jammer'&&m.cd<=0){
      const nearby=r.towers.filter(t=>{
        const [x,z]=pads[t.index];return Math.hypot(x-m.pos.x,z-m.pos.z)<4.3;
      });
      if(nearby.length){
        for(const t of nearby)t.jamUntil=r.time+2.4;
        m.cd=4;showNotice('Jammer disrupted '+nearby.length+(nearby.length===1?' tower':' towers'));
        for(const t of nearby){const [x,z]=pads[t.index];spark(m.pos.clone().setY(1.3),new T.Vector3(x,.72,z),0xdc8dff);}
      }
    }
  }
  function updateCamera(){
    const p=w.player.position,c=w.camera;
    if(run.id==='car'){
      const cy=r.camYaw||0,cp=r.camPitch||0;
      const track=highwayCenter(run.stage,r.dist+20)-highwayCenter(run.stage,r.dist);
      c.position.set(p.x+Math.sin(cy)*9.5,Math.max(1.8,5.3-Math.sin(cp)*3.5),p.z+Math.cos(cy)*9.5);
      c.lookAt(p.x+track*.54-Math.sin(cy)*14,1.9+Math.sin(cp)*10,p.z-Math.cos(cy)*14);
    }else if(run.id==='plane'){
      const cy=(r.camYaw||0)-(r.turnAngle||0),cp=r.camPitch||0;
      const pitch=Math.sin(cp),yaw=Math.sin(cy),forward=Math.cos(cy);
      c.position.set(p.x+yaw*21,p.y+11-pitch*2,p.z+forward*21);
      const lead=flightPath(run.stage,r.dist+40*forward).x-flightPath(run.stage,r.dist).x;
      c.lookAt(p.x+lead*.65-yaw*38,p.y+6+pitch*19,p.z-forward*38);
    }else if(r.build){
      c.position.set(0,Math.max(41,39/c.aspect),9);c.lookAt(0,0,-3);
    }else if(run.id==='tower'){
      c.position.copy(p);c.position.y=4.35;
      c.rotation.set(r.pitch-.15,r.yaw,0,'YXZ');
    }else{
      c.position.copy(p);c.position.y=1.62+Math.sin(r.time*9)*.018;
      c.rotation.set(r.pitch,r.yaw,0,'YXZ');
    }
  }
  function hud(){
    const id=run.id,n=r.mobs.filter(m=>m.hp>0).length;
    const stats=id==='car'?Math.round(r.speed*3.6)+' km/h  ·  Shield '+Math.floor(r.shield)+'  ·  Supplies '+(r.supplyChain%3)+'/3'+'\n'+Math.ceil(roadLength-r.dist)+' m to gate':
      id==='plane'?'Convoy '+Math.max(0,Math.ceil(r.convoy))+'  ·  Energy '+Math.floor(r.charge)+'\n'+(r.loop?'Returning · '+Math.floor(r.flown)+' m flown':Math.max(0,Math.round(r.sector.length-r.dist))+' m to exit')+'  ·  Gravity '+(r.orb?r.orb.toFixed(1)+'s':'ready'):
      id==='train'?trainReadout(n):
      towerReadout(n);
    $('ch-encounter').textContent=r.noticeUntil>r.time?r.notice:(r.objective?'Optional objective complete':'');
    const bossStatus=r.drake?.hp>0?'\nDrake '+Math.ceil(r.drake.hp)+' · '+(r.drake.exposed?'Exposed':'Guarded'):'';
    const chain=r.time-r.last<(id==='car'?5:3)&&r.combo>1?'  ×'+r.combo+(id==='car'?' · '+Math.ceil(5-r.time+r.last)+'s':''):'';
    const power=r.overdriveUntil>r.time?' · Overdrive '+Math.ceil(r.overdriveUntil-r.time)+'s':'';
    $('ch-readout').textContent=stats+bossStatus+'\n'+run.score+' pts'+chain+power;
    $('ch-hp').firstElementChild.style.width=100*r.hp/run.max+'%';
    $('ch-hp').firstElementChild.style.background=r.hp<35?'#ff664b':'#6affa2';
    if(r.build&&r.wave)$('build-kit').firstElementChild.textContent='Wave active · '+r.energy+' energy';
    if(id==='car')setCarHealth($('ch-car-hp'),r.hp,run.max);
    const guide=id==='train'?(r.secure?'Exit '+Math.max(0,Math.ceil(w.player.position.z-trainLayout.exit))+' m · follow the aisle':r.carriage.goal):
      id==='plane'?planeGuide():id==='tower'?r.plan.forecast+' · '+(mobile?'Tap MAP for overview':'Tab opens map'):roadGuide();
    $('ch-hint').textContent=id==='car'?guide:(id==='tower'?'Core ':id==='plane'?'Hull ':'HP ')+Math.ceil(r.hp)+' · '+guide;
    ui.classList.toggle('hurt',r.hurt>.29);
    ui.classList.toggle('shielded',r.shieldTime>0);
    $('ch-action').disabled=id==='car'&&(r.shield<shieldCost()||r.shieldTime>0);
    if(id==='car')$('ch-action').textContent=r.shieldTime>0?'Braced '+r.shieldTime.toFixed(1)+'s':'Brace';
    if(id==='plane')$('ch-action').textContent=r.orb?'Gravity '+r.orb.toFixed(1)+'s':'Gravity';
  }
  function roadGuide(){
    const fork=r.forks.find(entry=>!entry.chosen&&entry.at-r.dist<100);
    return fork?'Fork '+Math.ceil(fork.at-r.dist)+' m · ← '+fork.left.name+' / '+fork.right.name+' →':r.route.hint;
  }
  function towerReadout(hostiles){
    const next=r.plan.spawns[r.spawned];
    const ice=run.map===1&&r.wave?(r.frozen?' · Frozen':' · Freeze in '+Math.ceil(12-r.waveTime%12)+'s'):'';
    return 'Energy '+r.energy+' · Shield '+r.coreShield+ice+'\n'+(r.wave
      ?hostiles+' on field · '+(r.total-r.spawned)+' incoming'+(next?' · '+gates[next.lane].name+(next.dock?' dock ':' ')+next.type:'')
      :r.total+' incoming');
  }
  function trainReadout(hostiles){
    if(r.weaponPickup?.rack.visible&&w.player.position.distanceTo(r.weaponPickup.rack.position)<6){
      const next=trainWeapons[r.weaponPickup.id],now=trainWeapons[r.weapon];
      return now.name+' → '+next.name+'\n'+now.damage+' → '+next.damage+(next.pellets?' × '+next.pellets:'')+' power · '+next.range+' m';
    }
    return trainWeapons[r.weapon].name+'\n'+(hostiles?hostiles+' hostile'+(hostiles===1?'':'s')+' remaining':'Carriage secure');
  }
  function planeGuide(){
    const p=w.player.position;
    if(r.drake?.hp>0)return r.drake.exposed?'Core exposed · fire':'Bank or climb before the blast';
    if(r.loop)return '↻ Returning to the missed objective · line up after the turn';
    const gate=r.signalGates.find(g=>!g.done);
    const relay=r.relays.find(m=>m.hp>0);
    if(gate&&(!relay||gate.at<relay.at)){
      const center=gate.ring.position,d=Math.max(0,Math.round(gate.at-r.dist));
      const horizontal=center.x>p.x+2?' →':center.x<p.x-2?' ←':'';
      const vertical=center.y>p.y+2?' ↑':center.y<p.y-2?' ↓':'';
      const name=!gate.required?'Bonus ring':r.sector.kind==='rescue'?'Pilot rescue ring':'Rift anchor ring';
      return name+' · '+(d?d+' m':'fly through')+horizontal+vertical+(vertical?' '+Math.round(Math.abs(center.y-p.y))+' m':'');
    }
    if(relay){
      const d=Math.max(0,Math.round(relay.at-r.dist));
      const horizontal=relay.pos.x>p.x+5?' →':relay.pos.x<p.x-5?' ←':'';
      const intoRange=Math.hypot(p.x-relay.pos.x,p.z-relay.pos.z,1)<(run.loadout==='gravity'?32:24);
      if(intoRange)return 'Ground relay in range · GRAVITY';
      return d>20?'Ground relay · '+d+' m'+horizontal:'Bank toward the relay'+horizontal;
    }
    if(r.sector.bossAt&&!r.drake)return 'Anchors charged · approach the Rift Drake';
    return r.sector.kind==='rescue'?'Rescue complete · escort the convoy to exit':'Objective complete · escort the convoy to exit';
  }
  function render(){
    const c=w.camera,aspect=innerWidth/innerHeight;
    if(c.aspect!==aspect){c.aspect=aspect;c.updateProjectionMatrix();updateCamera();}
    // Match the physical display when possible, with a bounded pixel budget.
    const budget=mobile?2200000:4500000;
    const ratio=Math.min(Math.max(1,devicePixelRatio),[1,1.75,2][density()],Math.sqrt(budget/(innerWidth*innerHeight)));
    if(Math.abs(renderer.getPixelRatio()-ratio)>.001)renderer.setPixelRatio(ratio);
    w.lighting();
    if(r.lastShadow==null||r.time-r.lastShadow>(mobile?.095:.048)){
      renderer.shadowMap.needsUpdate=true;r.lastShadow=r.time;
    }
    renderer.render(w.scene,c);
  }
  function tick(dt){
    if(!ready)return;
    if(paused){if(w.camera.aspect!==innerWidth/innerHeight)render();return;}
    const id=run.id;
    r.time+=dt;r.cd-=dt;r.hurt-=dt;
    const down=k=>Number(keys.has(k));
    let x=clamp(input.x+down('KeyD')-down('KeyA')+down('ArrowRight')-down('ArrowLeft'),-1,1);
    let y=clamp(-input.y+down('ArrowUp')-down('ArrowDown')+(id==='plane'?0:down('KeyW')-down('KeyS')),-1,1);
    for(const m of r.mobs){m.cd-=dt;m.slow-=dt;m.age+=dt;}
    if(id==='car')drive(dt,x,y);
    else if(id==='plane')flight(dt,x,y);
    else walk(dt,x,y);
    updateCamera();aim.advance(dt);pulse();
    if(id==='plane')updateTracers(dt);
    r.confirm=(r.confirm||0)-dt;$('ch-target').classList.toggle('confirmed',r.confirm>0);
    r.mobs=r.mobs.filter(m=>m.hp>0);
    for(const m of r.mobs){
      m.flash=(m.flash||0)-dt;
      const actor=m.obj.userData.creature;
      if(actor){
        if(m.age<=dt*2&&m.type!=='drake')actor.play(airborne(m)?'idle':'walk');
        if(m.pos.distanceToSquared(w.player.position)<18500)actor.update(dt);
      }
      if(m.obj.userData.hazard){
        m.obj.userData.hazard.rotation.y=-m.obj.rotation.y;
        m.obj.userData.hazard.scale.setScalar(1+.12*Math.sin(r.time*6));
      }
      m.obj.rotation.z=m.flash>0?.18:actor?0:Math.sin(r.time*6+m.lane)*.04;
      if(id==='tower')continue;
      if(m.type==='drake')m.obj.rotation.y=Math.atan2(w.player.position.x-m.pos.x,31);
      else if(airborne(m))m.obj.rotation.y=run.id==='plane'?0:Math.atan2(-m.lane,31.5);
      else if(m.type!=='nest'&&m.type!=='drone'&&!specialists.includes(m.type))m.obj.rotation.y=Math.atan2(w.player.position.x-m.pos.x,w.player.position.z-m.pos.z);
    }
    for(const f of r.effects){f.life-=dt;f.obj.visible=f.life>0;}
    w.update(r.time);
    if(!r.lastHud||r.time-r.lastHud>.08){hud();r.lastHud=r.time;}
    render();
    if(r.hp<=0||r.convoy<=0)fail(r.convoy<=0?'Convoy lost.':id==='tower'?'Reactor offline.':'Health depleted.');
    else if(id==='car'&&r.dist>=roadLength||id==='plane'&&!r.loop&&r.dist>=r.sector.length&&nextObjective(r.sector,r.signalGates,r.relays,r.drake?.hp<=0)===r.sector.length||
      id==='train'&&r.secure&&r.open>=1&&Math.abs(w.player.position.x)<1.65&&w.player.position.z<-24||
      id==='tower'&&r.wave&&r.spawned===r.total&&!r.mobs.length)finish();
  }
  function shieldCost(){return run.loadout==='quick'?20:35;}
  function showNotice(message){
    r.notice=message;r.noticeUntil=r.time+3.2;
  }
  function action(){
    if(!run||paused)return;
    if(run.id==='plane')input.drop=true;
    if(run.id==='car'&&r.shield>=shieldCost()&&!r.shieldTime){
      r.shield-=shieldCost();r.shieldTime=(run.loadout==='quick'?1.35:2)*(1+checkpoint.perk*.15);
    }
    if(run.id==='tower'&&r.wave){r.build=!r.build;clear();layout();}
  }
  $('ch-action').onclick=action;
  window.addEventListener('keydown',e=>{
    if(!run||dialog.open)return;
    const code=mappedCode(e.code,run.id);
    e.preventDefault();keys.add(code);
    if(e.repeat)return;
    if(code==='Escape'||code==='KeyP')pause();
    if(code==='Tab'&&run.id==='tower'||code==='Space'&&run.id==='plane'||code==='ShiftLeft'&&run.id==='car')action();
  });
  window.addEventListener('keyup',e=>{if(run)keys.delete(mappedCode(e.code,run.id));});
  canvas.addEventListener('pointerdown',e=>{
    if(!run||paused||run.id==='car')return;
    if(r.build){choosePad(e);return;}
    if(pointer)return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
    pointer.look=e.pointerType==='touch'||e.button===2;
    if(!pointer.look)aim.down(e);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!run||paused||r.build||run.id==='car')return;
    if(e.pointerType!=='touch'&&!pointer?.look){aim.move(e);return;}
    if(pointer?.id!==e.pointerId)return;
    const sens=.004325*preferences.camera/100,dy=(e.clientY-pointer.y)*(preferences.invert?-1:1);
    if(run.id==='plane'){
      r.camYaw=clamp((r.camYaw||0)-(e.clientX-pointer.x)*sens,-1.35,1.35);
      r.camPitch=clamp((r.camPitch||0)-dy*sens*.8,-0.65,0.75);
    }else{
      r.yaw-=(e.clientX-pointer.x)*sens;r.pitch=clamp(r.pitch-dy*sens*.8,-.85,.85);
    }
    pointer.x=e.clientX;pointer.y=e.clientY;
  });
  function end(e){if(pointer?.id===e.pointerId){pointer=null;aim.up();}}
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,end);
  return {start,tick,get active(){return !!run;}};
}
