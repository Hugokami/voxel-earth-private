import * as THREE from 'three';
import {awardNeighborhoodCredits,savedKit,signalColor} from './career.js';
import { dispatch, spawn, createRun, distance, bearing, courierJobs, compassDirection, readRecord, saveRecord, hasLearnedCourier, completeCourierIntro } from './neighborhood-rules.js';

const cocoa='#82502e', tape='#f9d881', peach='#ed9c69', ink='#203447', cream='#f8e4bc', teal='#3ba89e', mint='#a4dfb7';
const parcel=(x,y,z,s=1)=>[
  [x,y+.24*s,z,.62*s,.48*s,.55*s,cocoa],
  [x,y+.49*s,z,.16*s,.035*s,.55*s,tape],
  [x+.23*s,y+.27*s,z+.283*s,.13*s,.11*s,.025*s,cream],
];
const pieces={
  depot:[
    [0,.14,0,2.14,.28,1.47,ink],[0,1.04,-.54,2,1.91,.22,teal],
    [-.94,1.08,0,.17,1.9,1.32,teal],[.94,1.08,0,.17,1.9,1.32,teal],
    [0,1.07,.31,1.81,.24,.62,cream],[0,2.21,0,2.35,.2,1.63,ink],
    ...Array.from({length:7},(_,i)=>[(i-3)*.31,2.03,.51,.31,.14,.82,i%2?cream:peach]),
    ...parcel(-.46,1.19,.22,.65),...parcel(.44,1.19,.22,.85),
  ],
  locker:[
    [0,.11,0,1.71,.22,.74,ink],[0,1.03,0,1.55,1.82,.66,teal],[0,1.99,0,1.68,.14,.74,mint],
    ...Array.from({length:6},(_,i)=>{
      const x=(i%3-1)*.47,y=.53+Math.floor(i/3)*.72;
      return [[x,y,.345,.42,.62,.05,i%2?cream:mint],[x+.12,y,.38,.075,.15,.048,ink]];
    }),
  ],
  cart:[
    [0,.35,0,1.58,.16,.95,teal],[.99,.59,0,.48,.11,.8,ink],
    ...[-.52,.52].flatMap(x=>[-.48,.48].map(z=>[x,.2,z,.25,.35,.14,ink])),
    ...parcel(-.36,.43,0,1.24),...parcel(.43,.43,.06,.91),...parcel(-.34,1.04,-.02,.67),
  ],
  shelf:[
    [0,.14,0,1.72,.28,.88,ink],[0,1.48,0,1.7,.13,.85,peach],
    [-.77,.84,-.19,.15,1.5,.18,teal],[.77,.84,-.19,.15,1.5,.18,teal],
    [0,.68,0,1.62,.16,.77,cream],...parcel(-.36,.76,.02,.82),...parcel(.42,.76,.02,.8),
  ],
  tower:[
    [0,.17,0,1.48,.34,1.48,ink],[0,1.23,0,.68,1.8,.68,teal],
    [0,2.2,0,1.09,.21,1.09,cream],[0,2.44,0,.71,.34,.71,peach],
    [0,2.77,0,.13,.35,.13,ink],[0,2.98,0,1.13,.11,.12,ink],[.43,3.08,0,.32,.28,.14,mint],
  ],
  glasshouse:[
    [0,.19,0,1.88,.38,1.21,teal],[0,.42,0,1.68,.26,1.04,cream],
    ...[-.75,0,.75].flatMap(x=>[
      [x,.99,-.45,.09,1.11,.09,teal],[x,.99,.45,.09,1.11,.09,teal],
      [x,1.59,0,.1,.12,1.02,mint],[x,1.71,0,.1,.12,.73,mint],[x,1.83,0,.1,.12,.42,mint],
    ]),
    [0,1.88,0,1.72,.09,.19,mint],[0,.83,-.22,1.41,.6,.31,'#62966a'],[-.37,.8,.2,.26,.69,.3,peach],[.34,.81,.17,.32,.64,.3,mint],
  ],
  clock:[
    [0,.12,0,1.84,.24,1.16,ink],[-.73,.97,-.35,.13,1.74,.13,teal],[.73,.97,-.35,.13,1.74,.13,teal],
    [0,.54,-.21,1.45,.17,.51,peach],[0,1.97,0,1.98,.19,1.25,mint],
    [0,2.26,0,.65,.62,.24,cream],[0,2.27,.132,.09,.35,.045,ink],[.11,2.22,.15,.27,.08,.05,ink],
  ],
};

function fixture(site,geometry,material){
  const boxes=pieces[site.model], obj=new THREE.InstancedMesh(geometry,material,boxes.length);
  const dummy=new THREE.Object3D(), paint=new THREE.Color();
  boxes.forEach(([x,y,z,w,h,d,color],i)=>{
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();
    obj.setMatrixAt(i,dummy.matrix);obj.setColorAt(i,paint.set(color));
  });
  // Keep prop geometry beside its ground-level arrival point, off the direct route.
  obj.position.set(site.x+site.art[0],site.y+.02,site.z+site.art[1]);
  obj.name='Neighborhood: '+site.label;
  return obj;
}
const formatTime = value => {
  const seconds=Math.max(0,Math.ceil(value));
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
};
const formatResult = value => value.toFixed(1)+'s';

export function makeNeighborhood({scene,player,release,reset,interactionBlocked,mobile,actionKey}) {
  const $=id=>document.getElementById(id), hud=$('neighborhood-hud'), result=$('neighborhood-result'), action=$('neighborhood-action');
  const status=$('neighborhood-objective'), heading=$('neighborhood-title'), way=$('neighborhood-bearing');
  const time=$('neighborhood-time'), receipt=$('neighborhood-checklist'), notice=$('neighborhood-notice');
  const hints=$('neighborhood-hint'), compass=$('neighborhood-compass'), card=$('neighborhood-route-label');
  const cargo=$('neighborhood-cargo'), condition=$('neighborhood-cargo-condition'), meter=$('neighborhood-cargo-meter');
  const group=new THREE.Group(), geometry=new THREE.BoxGeometry(), material=new THREE.MeshStandardMaterial({ roughness:.84 });
  const beaconMat=new THREE.MeshBasicMaterial({color:signalColor()});
  document.addEventListener('voxel-wallet-finish',event=>beaconMat.color.set(event.detail));
  const beacon=new THREE.Mesh(geometry,beaconMat);
  beacon.scale.set(.44,.44,.44); beacon.rotation.z=Math.PI/4; beacon.rotation.y=Math.PI/4;
  let mode,run,seenPhase,storage,assisted=false,solids=[],learned=false;
  try{storage=window.localStorage;}catch{}
  action.onclick=()=>interact(player());
  $('neighborhood-retry').onclick=()=>reset(mode,run.settings.id,run.settings.job);
  $('neighborhood-menu').onclick=()=>location.assign(location.pathname);
  result.addEventListener('cancel',event=>event.preventDefault());
  const label=()=>mode==='courier'
    ? ({pickup:'Collect parcels',briefing:'Start timer'}[run.phase]||'Deliver parcel'):'Record landmark';
  function announce(message){notice.textContent=message;}
  function show(){
    const children=[];
    if(mode==='courier'){
      const item=document.createElement('li');
      item.textContent='Dispatch';item.dataset.done=String(run.phase!=='pickup');children.push(item);
    }
    for(const site of run.settings.stops){
      const item=document.createElement('li');
      item.textContent=site.label;item.dataset.done=String(run.visited.includes(site.id));children.push(item);
    }
    receipt.replaceChildren(...children);
  }
  function interact(pos){
    if(!run||result.open||interactionBlocked())return;
    const before=run.phase, site=run.interact(pos);
    if(!site)return;
    action.blur();show();
    if(before==='briefing'){
      learned=true;completeCourierIntro(storage);announce(run.settings.job==='multidrop'?'Timer started. Choose any stop.':'Timer started. Head to '+run.targets()[0].label+'.');
    }else if(before==='pickup'){
      announce(run.phase==='briefing'?'Parcels loaded. The timer has not started.':run.settings.job==='multidrop'?'Parcels loaded. Choose any stop.':'Parcels loaded. Head to '+run.targets()[0].label+'.');
    }else announce(site.label+(mode==='courier'?' delivered.':' recorded.'));
    if(run.phase==='complete')finish();
  }
  function finish(){
    if(result.open)return;
    release();
    if(document.pointerLockElement)document.exitPointerLock();
    const won=run.phase==='complete', task=run.settings, record=run.score(), fragile=task.job==='fragile';
    const credits=won?awardNeighborhoodCredits(mode,run.walletScore()):0;
    const improved=won&&saveRecord(storage,mode,record,assisted,task.id,task.job), best=readRecord(storage,mode,assisted,task.id,task.job);
    $('neighborhood-result-title').textContent=!won?'Out of time':mode==='courier'?run.medal()+' delivery':'Stamp card complete';
    $('neighborhood-result-summary').textContent=
      (mode==='courier'?(won?'Three parcels delivered in '+formatResult(run.elapsed)+'.':run.visited.length+' of 3 parcels delivered.'):'All three landmarks recorded.')+
      (fragile?' Cargo condition '+run.integrity+'%.':'')+
      (improved?' New personal best.':best===null?'':mode==='courier'?' Personal best: '+(fragile?best+'% condition':formatResult(best))+'.':' Best: '+best+'/3.')+
      (credits?' +'+credits+' CR to your wallet.':credits===null?' Credits could not be saved.':'')+
      (assisted?' Meridian Compass run · assisted record.':'');
    $('neighborhood-result-route').textContent=task.name+' · '+(mode==='courier'?courierJobs[task.job].name:'Neighborhood routes');
    hud.hidden=true;action.hidden=true;beacon.visible=false;
    result.showModal();$('neighborhood-retry').focus();
    status.textContent=task.title+' finished';
  }
  return {
    get active(){return Boolean(run);},
    get mode(){return mode;},
    get ended(){return result.open;},
    get tracksCargo(){return run?.settings.job==='fragile'&&run.phase==='active';},
    impact(wall,landing){
      if(run.impact(wall,landing))announce('Cargo condition '+run.integrity+'%.');
    },
    start(next,routeId,job){
      mode=next;run=createRun(mode,routeId,{job,tutorial:mode==='courier'&&!learned&&!hasLearnedCourier(storage)});seenPhase=null;
      assisted=mode==='courier'&&savedKit().walletStyles?.courier==='meridian';
      compass.hidden=!assisted;
      if(result.open)result.close();
      group.clear();scene.add(group);
      const sites=mode==='courier'?[dispatch,...run.settings.stops]:run.settings.stops;
      solids=[];
      for(const site of sites){
        const model=fixture(site,geometry,material);group.add(model);
        for(const [x,y,z,w,h,d] of pieces[site.model]){
          const {x:lx,y:ly,z:lz}=model.position;
          solids.push([lx+x-w/2,ly+y-h/2,lz+z-d/2,lx+x+w/2,ly+y+h/2,lz+z+d/2]);
        }
      }
      group.add(beacon);hud.hidden=false;
      heading.textContent=run.settings.title;
      card.textContent=run.settings.name+(mode==='courier'?' · '+courierJobs[run.settings.job].name:'');
      cargo.hidden=run.settings.job!=='fragile';
      show();announce('');this.update(0,player());
    },
    stop(){
      run=null;mode=null;solids=[];group.clear();group.removeFromParent();hud.hidden=true;
      if(result.open)result.close();
    },
    interact,
    blocked(x,y,z,r,head){
      return solids.some(([left,bottom,front,right,top,back])=>
        x+r>left&&x-r<right&&z+r>front&&z-r<back&&y<top&&y+head>bottom);
    },
    vertical(x,y,z,delta){
      // Swept model surfaces use the same units as the voxel player controller.
      const up=delta>0, face=y+(up?1.72:0);
      let limit=null;
      for(const [left,bottom,front,right,top,back] of solids){
        if(x+.28<=left||x-.28>=right||z+.28<=front||z-.28>=back)continue;
        const edge=up?bottom:top;
        if(up?face<=edge&&face+delta>=edge:face>=edge&&face+delta<=edge){
          const bound=edge-(up?1.72:0);
          limit=limit===null?bound:up?Math.min(limit,bound):Math.max(limit,bound);
        }
      }
      return limit;
    },
    update(seconds,pos){
      if(!run||result.open)return;
      run.tick(seconds);
      if(run.phase==='timeout'){finish();return;}
      const target=run.targets().reduce((nearest,site)=>!nearest||distance(pos,site)<distance(pos,nearest)?site:nearest,null);
      if(!target)return;
      const m=Math.ceil(distance(pos,target));
      const next=target.label+' · '+m+' m';
      if(status.textContent!==next)status.textContent=next;
      const nextTime=mode==='courier'?(run.tutorial&&run.phase!=='active'?'Practice':formatTime(run.settings.seconds-run.elapsed)):run.visited.length+'/3';
      if(time.textContent!==nextTime)time.textContent=nextTime;
      if(!cargo.hidden&&condition.textContent!==run.integrity+'%'){
        condition.textContent=run.integrity+'%';meter.value=run.integrity;
        cargo.classList.toggle('warning',run.integrity<80);
      }
      const near=Boolean(run.actionable(pos));
      const stage=run.phase+':'+near;
      if(seenPhase!==stage){
        seenPhase=stage;
        const actionHint=mobile?'Tap the action button':'Press '+actionKey();
        hints.textContent=mode==='hunt'?(near?actionHint+' to record a landmark.':'Record the landmarks in any order.'):
          run.phase==='pickup'?(near?actionHint+' to collect three parcels.':run.tutorial?(mobile?'Move with the stick and swipe to look. Head to the kiosk.':'Walk with your movement keys and drag to look. Head to the kiosk.'):'Pick up all three parcels at Dispatch.'):
          run.phase==='briefing'?(near?'Look toward the waypoint. '+actionHint+' when ready.':'Return to Dispatch to start the timer.'):
          near?actionHint+' to deliver a parcel.':run.settings.job==='multidrop'?'Choose any remaining stop.':run.settings.job==='fragile'?'Protect the cargo. Avoid hard collisions and drops.':'Deliver the parcels in order.';
      }
      time.classList.toggle('urgent',mode==='courier'&&run.phase==='active'&&run.settings.seconds-run.elapsed<=15);
      const rotation='rotate('+(Math.round(bearing(pos,target,pos.yaw)*50)/50)+'rad)';
      if(way.style.transform!==rotation)way.style.transform=rotation;
      if(assisted){
        const stops=run.settings.stops;
        const nextSite=run.settings.job==='multidrop'?null:stops[stops.findIndex(site=>site.id===target.id)+1];
        const guidance='Meridian · '+compassDirection(pos,target)+(nextSite?' · then '+compassDirection(target,nextSite)+' to '+nextSite.label:'');
        if(compass.textContent!==guidance)compass.textContent=guidance;
      }
      action.hidden=!near; if(near&&action.textContent!==label())action.textContent=label();
      beacon.visible=true;beacon.position.set(target.x,target.y+2.1,target.z);
    },
  };
}
export {spawn};
