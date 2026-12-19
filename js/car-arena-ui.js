import {ARENA_PICKUP_KINDS} from './car-arena-pickups.js';
import {ARENA_KIT_LABELS as KITS,ARENA_POWER_KITS} from './arena-loadouts.js';
const HIT_DIRECTIONS=Object.freeze({left:'left',right:'right',front:'ahead',rear:'behind'});
// The earlier Power-only mode used ve_car_arena_v1 and incomparable scores.
export const CAR_ARENA_RECORD_KEY='ve_car_arena_arcade_v1';

function validPoints(value){return Number.isSafeInteger(value)&&value>=0;}
function readRecords(storage){
  try{
    const raw=storage?.getItem(CAR_ARENA_RECORD_KEY);
    if(raw==null)return {version:1,bests:{}};
    const result=JSON.parse(raw);
    return result?.version===1&&result.bests&&typeof result.bests==='object'&&!Array.isArray(result.bests)?result:null;
  }catch{return null;}
}

export function carArenaBest(storage,kit){
  if(!Object.hasOwn(KITS,kit))return null;
  const best=readRecords(storage)?.bests[kit];
  return validPoints(best)?best:null;
}

export function recordCarArenaBest(storage,kit,points){
  if(!Object.hasOwn(KITS,kit))return {best:null,newBest:false};
  const record=readRecords(storage);
  const previous=record?.bests[kit];
  const best=validPoints(previous)?previous:null;
  if(!record||!storage||!validPoints(points)||(best!==null&&points<=best))return {best,newBest:false};
  try{
    storage.setItem(CAR_ARENA_RECORD_KEY,JSON.stringify({...record,bests:{...record.bests,[kit]:points}}));
    return {best:points,newBest:true};
  }catch{return {best,newBest:false};}
}

function browserStorage(){try{return globalThis.localStorage;}catch{return null;}}
function nonnegative(value,fallback=0){return Number.isFinite(value)?Math.max(0,Math.ceil(value)):fallback;}
function clockText(seconds){return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}

export function createCarArenaUi({
  onOpen,onStart,onPower,onPowerHeld,onPause,onResume,onRetry,onMenu,
  doc=globalThis.document,storage=browserStorage()
}){
  const $=id=>doc.getElementById('car-arena-'+id);
  const picker=$('picker'),pause=$('pause'),results=$('results'),hud=$('hud'),launcher=$('launch');
  const car=$('car'),form=$('setup'),powers=$('power');
  const action=$('action'),hpEl=$('hp'),meter=$('meter'),score=$('points'),timer=$('time'),guard=$('guard');
  const leader=$('leader'),leaderPanel=$('leader-panel'),status=$('status'),feedbackEl=$('feedback'),warning=$('warning');
  const actionName=$('action-name'),actionState=$('action-state');
  const resultTitle=$('result-title'),resultPoints=$('result-points');
  const resultLeader=$('result-leader'),resultLeaderPanel=$('result-leader-panel');
  const bestTitle=$('best-title'),bestEl=$('best'),resultStatus=$('result-status');
  let firePointer=null,lastChargeFill=null;
  let kit='pulse',ready=false,touchTime=-Infinity,lastResultPoints=null;
  let allowCarIndex=()=>false;

  function text(el,value){const data=String(value);if(el.textContent!==data)el.textContent=data;}
  function visible(el,show){if(el.hidden!==!show)el.hidden=!show;}
  function attr(el,name,value){const data=String(value);if(el.getAttribute(name)!==data)el.setAttribute(name,data);}
  function paintRecharge(kind,remaining=0){
    const capacity=ARENA_POWER_KITS[kit].cooldown;
    const fraction=kind==='ready'||kind==='primed'?1:
      kind==='reload'?Math.max(0,Math.min(.95,1-remaining/capacity)):0;
    const fill=String(Math.round(fraction*20)/20);
    attr(action,'data-charge',kind);
    if(fill!==lastChargeFill){
      action.style.setProperty('--arena-charge-fill',fill);
      lastChargeFill=fill;
    }
  }
  function dialogs(active){
    for(const dlg of [picker,pause,results])if(dlg!==active&&dlg.open)dlg.close();
    if(active&&!active.open)active.showModal();
  }
  function phase(name){
    visible(hud,name==='hud');
    doc.body.classList.toggle('mode-car-arena',name==='hud'||name==='pause'||name==='results');
    dialogs(name==='picker'?picker:name==='pause'?pause:name==='results'?results:null);
    if(name!=='hud'){
      releaseFirePointer();
      ready=false;
      attr(action,'aria-disabled',true);
      showFeedback(null);
      showGuard(0);
      paintRecharge('locked');
      text(status,'');
      attr(status,'data-kind','');
      text(warning,'');
    }
  }
  function showGuard(seconds){
    const left=nonnegative(seconds);
    visible(guard,left>0);
    text(guard,left?'Guard '+left+'s':'');
  }
  function showFeedback(event){
    const kind=event?.kind;
    const incoming=kind==='incoming',confirmed=kind==='confirmed';
    const direction=incoming&&Object.hasOwn(HIT_DIRECTIONS,event.direction)?HIT_DIRECTIONS[event.direction]:null;
    const pickup=kind==='pickup'&&Object.hasOwn(ARENA_PICKUP_KINDS,event.pickup)?ARENA_PICKUP_KINDS[event.pickup]:null;
    const fullRepair=kind==='pad'&&event.pickup==='repair';
    const amount=nonnegative(event?.amount);
    const damage=amount?' · −'+amount+' integrity':'';
    text(feedbackEl,incoming?('Hit'+(direction?' from '+direction:'')+damage):
      confirmed?(event.disabled?'Rival disabled':'Hit confirmed'):pickup?pickup.label+' collected':
      fullRepair?'Integrity full · Repair stays available':'');
    attr(feedbackEl,'data-kind',incoming?'incoming':confirmed?'confirmed':pickup?'pickup':fullRepair?'pad':'');
    attr(hpEl,'data-hit',incoming);
  }
  function activate(){if(!hud.hidden&&ready)onPower();}
  function releaseFirePointer(event){
    if(firePointer===null||event&&event.pointerId!==firePointer)return;
    firePointer=null;onPowerHeld?.(false);
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])action.addEventListener(name,releaseFirePointer);
  action.addEventListener('pointerdown',event=>{
    event.stopPropagation();
    if(onPowerHeld){
      if(hud.hidden||firePointer!==null||event.button!==0||!Number.isFinite(event.pointerId))return;
      if(event.pointerType==='touch')event.preventDefault();
      firePointer=event.pointerId;
      if(typeof action.setPointerCapture==='function'){
        try{action.setPointerCapture(event.pointerId);}catch{releaseFirePointer();return;}
      }
      onPowerHeld(true);return;
    }
    if(event.pointerType!=='touch')return;
    event.preventDefault();
    touchTime=event.timeStamp;
    activate();
  });
  action.addEventListener('click',event=>{
    event.stopPropagation();
    if(onPowerHeld){if(event.detail===0)activate();return;}
    if(event.detail!==0&&(event.pointerType==='touch'||(!event.pointerType&&
      (event.sourceCapabilities?.firesTouchEvents??(event.timeStamp-touchTime<700)))))return;
    activate();
  });
  launcher.addEventListener('click',()=>onOpen());
  $('pause-btn').addEventListener('click',event=>{event.stopPropagation();onPause();});
  function leave(){phase(null);onMenu();}
  function resume(){onResume();}
  function retry(){phase(null);onRetry();}
  for(const id of ['back','pause-menu','menu'])$(id).addEventListener('click',leave);
  $('resume').addEventListener('click',resume);
  $('retry').addEventListener('click',retry);
  for(const [dlg,handle] of [[picker,leave],[pause,resume],[results,null]]){
    dlg.addEventListener('keydown',event=>event.stopPropagation());
    dlg.addEventListener('cancel',event=>{event.preventDefault();event.stopPropagation();handle?.();});
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const choice=powers.querySelector(':checked')?.value;
    const carIndex=Number(car.value);
    if(!picker.open||!Object.hasOwn(KITS,choice)||!car.value||!allowCarIndex(carIndex))return;
    kit=choice;
    lastResultPoints=null;
    phase(null);
    onStart({carIndex,kit});
  });

  return {
    openPicker({cars,activeCar,kit:previous=kit,canSelect=()=>true}){
      kit=Object.hasOwn(KITS,previous)?previous:'pulse';
      allowCarIndex=i=>Number.isInteger(i)&&Boolean(cars[i])&&canSelect(cars[i],i);
      car.replaceChildren(...cars.map((spec,index)=>{
        const available=allowCarIndex(index),option=doc.createElement('option');
        option.value=String(index);
        option.textContent=(spec.name||('Car '+(index+1)))+(available?'':' · Garage unlock required');
        option.disabled=!available;return option;
      }));
      const initial=allowCarIndex(activeCar)?activeCar:cars.findIndex((_,i)=>allowCarIndex(i));
      car.value=initial<0?'':String(initial);
      $('start').disabled=initial<0;
      for(const input of powers.querySelectorAll('input'))input.checked=input.value===kit;
      phase('picker');
    },
    showHud(){
      lastResultPoints=null;
      phase('hud');
      text(actionName,KITS[kit]);
    },
    update({hp,maxHp,points,secondsLeft,actionReady,leaderPoints,respawnSeconds,shielded,charging,cooldownSeconds,guardSeconds,chargePrimed,feedback,momentumText,threatWarning}){
      const max=Math.max(1,nonnegative(maxHp,100));
      const health=Math.min(max,nonnegative(hp));
      const time=nonnegative(secondsLeft);
      const respawning=Number.isFinite(respawnSeconds)&&respawnSeconds>0;
      const lead=validPoints(leaderPoints);
      const healthText=health+' / '+max;
      text(hpEl,healthText);attr(hpEl,'data-low',health/max<=.25);
      if(meter.max!==max)meter.max=max;
      if(meter.value!==health)meter.value=health;
      text(score,nonnegative(points));text(timer,clockText(time));attr(timer,'data-low',time<=10);
      visible(leaderPanel,lead);if(lead)text(leader,leaderPoints);
      const momentum=!feedback&&!threatWarning&&!hud.hidden&&typeof momentumText==='string'?momentumText:'';
      text(status,respawning?'Respawning':shielded?'Spawn shield':momentum);
      attr(status,'data-kind',respawning?'respawn':shielded?'shield':momentum==='Momentum'?'boost':momentum?'route':'');
      ready=Boolean(actionReady)&&!respawning&&!shielded&&!charging;
      attr(action,'aria-disabled',!ready);
      const cooldown=Number.isFinite(cooldownSeconds)&&cooldownSeconds>0?Math.ceil(cooldownSeconds*10)/10:0;
      text(actionState,respawning?'Respawning':shielded?'Shielded':charging?'Charging shot':ready?(chargePrimed?'Charge primed':'Ready'):cooldown?'Reload '+cooldown.toFixed(1)+' s':'Waiting');
      paintRecharge(hud.hidden||respawning||shielded?'locked':charging?'charging':
        ready?(chargePrimed?'primed':'ready'):cooldown?'reload':'locked',cooldownSeconds);
      showGuard(hud.hidden||respawning?0:guardSeconds);
      showFeedback(hud.hidden?null:feedback);
      text(warning,!hud.hidden&&!respawning&&!shielded&&threatWarning?'Rival preparing to fire':'');
    },
    showPause(){phase('pause');},
    showResults({points,leaderPoints,completed=true,won,tie,reason}){
      const lead=validPoints(leaderPoints);
      const outcome=!completed?'Match incomplete':tie===true?'Draw':won===true?'Win':won===false?'Loss':'Match complete';
      text(resultTitle,outcome+(completed&&reason==='time'?' (time expired)':''));
      text(resultPoints,nonnegative(points));
      visible(resultLeaderPanel,lead);if(lead)text(resultLeader,leaderPoints);
      // Results may be shown again when focus returns. Keep the same badge without rewriting.
      if(!lastResultPoints||lastResultPoints.points!==points||lastResultPoints.completed!==completed){
        const result=completed?recordCarArenaBest(storage,kit,points):{best:carArenaBest(storage,kit),newBest:false};
        lastResultPoints={points,completed,...result};
      }
      text(bestTitle,KITS[kit]+' arcade best');text(bestEl,lastResultPoints.best??'—');
      text(resultStatus,lastResultPoints.newBest?'New personal best':'');
      phase('results');
    },
    hide(){phase(null);}
  };
}
