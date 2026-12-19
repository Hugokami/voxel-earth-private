// Benches only. Append the probe to byte-verified loopback main.js, never to live.
import {brInteractionFixtureSource} from './br-interaction-proof.mjs';

function installRaceTouchControlsProof(){
  const watched=['race-brake','car-handbrake','touch-joy'];
  const events=[];
  let samples;
  for(const id of watched)for(const type of ['pointerdown','pointerup','pointercancel']){
    document.getElementById(id).addEventListener(type,event=>{
      if(events.length<48)events.push({id,type,device:event.pointerType,pointer:event.pointerId,trusted:event.isTrusted});
    },true);
  }
  const box=id=>{
    const el=document.getElementById(id),r=el?.getBoundingClientRect();
    const style=el&&getComputedStyle(el);
    const shown=Boolean(el&&!el.hidden&&r.width&&r.height&&style.display!=='none'&&style.visibility==='visible');
    if(!shown)return {shown:false};
    const tests=[[.5,.5],[.26,.26],[.74,.26],[.26,.74],[.74,.74]];
    const hit=tests.every(([u,v])=>el.contains(document.elementFromPoint(r.x+r.width*u,r.y+r.height*v)));
    const label=el.getAttribute('aria-label')||[...el.querySelectorAll('.v-ctrl-lbl')]
      .filter(part=>getComputedStyle(part).display!=='none').map(part=>part.textContent.trim()).join(' ');
    return {shown,hit,label,width:r.width,height:r.height,left:r.left,top:r.top,right:r.right,bottom:r.bottom};
  };
  async function place(kind){
    if(!racingCtrl?.active||racingCtrl.locked||racingCtrl.track?.id!=='lantern_market')
      throw Error('Start Lantern Market normally before placing the control fixture');
    if(!samples){
      const [{circuitPoints},{marketLine}]=await Promise.all([import('/js/circuit-bed.js'),import('/js/market-racing.js')]);
      const track=racingCtrl.track,pts=circuitPoints(track,THREE).slice(0,-1),n=pts.length;
      const all=pts.map((pos,idx)=>{
        const tan=pts[(idx+1)%n].clone().sub(pts[(idx+n-1)%n]).normalize();
        return {pos,idx,yaw:Math.atan2(-tan.x,-tan.z)};
      });
      const gates=track.points.map(([x,z,y])=>{
        const pos=new THREE.Vector3(x,y,z);
        return {...all.reduce((a,b)=>pos.distanceToSquared(a.pos)<pos.distanceToSquared(b.pos)?a:b),pos};
      });
      const l=marketLine(gates);
      samples={brake:all[Math.max(0,l.brake-13)],drift:all[l.first+3]};
    }
    const car=vehicles.car,s=samples[kind];
    car.pos.copy(s.pos);
    car.yaw=car.travelYaw=s.yaw;
    car.speed=27;
    car.steer=car.airVy=0;
    car.raceSlide=false;
    car._splineIdx=s.idx;
    events.length=0;
    return {sample:s.idx,at:car.pos.toArray(),speed:car.speed};
  }
  function stateOf(){
    const car=vehicles.car;
    return {active:!!racingCtrl?.active,racing:racingCtrl?.track?.id,locked:!!racingCtrl?.locked,
      arena:!!carArena?.active,br:brMatch?.active?brMatch.phase:null,mode:state.mode,ready:state.started&&!state.loading,
      brake:!!touchState.brake,handbrake:!!touchState.handbrake,steer:touchState.joyX,
      braking:!!car.braking,sliding:!!car.raceSlide,speed:car.speed,
      slip:Math.abs(Math.sin(car.yaw-car.travelYaw)),events:events.slice()};
  }
  function layout(){
    return {width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,
      boxes:Object.fromEntries(['race-brake','car-handbrake','car-nitro','race-shift','race-dial','touch-joy','t-brake'].map(id=>[id,box(id)]))};
  }
  window.veRaceTouchControls={state:stateOf,layout,place};
}
const newline=String.fromCharCode(10);
export const raceTouchControlsSource=brInteractionFixtureSource+newline+'('+installRaceTouchControlsProof.toString()+')();'+newline;
const live='window.veRaceTouchControls';
const cue=live+'.state()';
const layout=live+'.layout()';
const query=id=>'document.getElementById('+JSON.stringify(id)+')';
const opened=id=>query(id)+'?.classList.contains("open")';
const need=(ok,message,details)=>{if(!ok)throw Error(message+' '+JSON.stringify(details));};
const conflict=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5;

export async function proveRaceTouchControls({call,evaluate,navigate,press,waitFor,shot,touch,scope='all',screen='both'}){
  if(!touch)throw Error('Racing controls proof requires the runner touch argument');
  const screens=[['landscape',812,375],['portrait',390,844]].filter(([name])=>screen==='both'||screen===name);
  if(!screens.length)throw Error('Choose landscape, portrait or both');
  async function tap(id){
    const target=query(id);
    await waitFor('!!'+target);
    await evaluate(target+'.scrollIntoView({block:"nearest",inline:"nearest"})');
    await waitFor('(()=>{const n='+target+',r=n.getBoundingClientRect();return r.width>0&&r.height>0&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()');
    await press(id);
  }
  const results=[];
  for(const [name,width,height] of screens){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1.25,mobile:true});
    await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    await navigate();
    await waitFor('typeof '+live+'?.state==="function"');
    const lobby=await evaluate(layout);
    need(!lobby.boxes['race-brake'].shown,'Racing brake visible in launcher',lobby);
    await tap('btn-start-racing');
    await waitFor(opened('race-select-modal'));
    await evaluate(`(()=>{const f=document.getElementById('race-format');if(f&&[...f.options].some(o=>o.value==='Time Attack')){f.value='Time Attack';f.dispatchEvent(new Event('change',{bubbles:true}));}})()`);
    await tap('track-lantern_market');
    await waitFor(cue+'.active&&'+cue+'.racing==="lantern_market"&&!'+cue+'.locked&&'+cue+'.mode==="car"',300);
    const initial=await evaluate(layout),boxes=initial.boxes;
    need(initial.width===width&&initial.height===height&&initial.scroll<=width+1,'Wrong viewport or horizontal scroll',initial);
    const controls=['race-brake','car-handbrake','car-nitro','race-shift','touch-joy'];
    for(const id of controls){
      const r=boxes[id];
      need(r.shown&&r.hit&&r.width>=44-.01&&r.height>=44-.01&&r.left>=0&&r.top>=0&&r.right<=width+.01&&r.bottom<=height+.01,
        'Offscreen, obstructed or undersized Racing control '+id,r);
    }
    for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++)
      need(!conflict(boxes[controls[i]],boxes[controls[j]]),'Racing control targets overlap',[controls[i],controls[j],boxes]);
    for(const id of ['race-brake','car-handbrake','car-nitro','race-shift'])
      need(!conflict(boxes[id],boxes['race-dial']),'Racing control covers the speed dial '+id,boxes);
    need(boxes['race-brake'].label==='Brake'&&boxes['car-handbrake'].label==='DRIFT'&&!boxes['t-brake'].shown,'Duplicate or ambiguous Racing labels',boxes);
    await shot?.('race-phone-'+name+'-controls');

    const center=(id,pointer)=>{const r=boxes[id];return {id:pointer,x:r.left+r.width/2,y:r.top+r.height/2};};
    const joy=center('touch-joy',1);
    const steering={...joy,x:joy.x+boxes['touch-joy'].width*.27,y:joy.y-boxes['touch-joy'].height*.12};
    const touchEvent=(type,touchPoints)=>call('Input.dispatchTouchEvent',{type,touchPoints});
    const pedals={};
    for(const [kind,id] of [['brake','race-brake'],['drift','car-handbrake']]){
      const staged=await evaluate(live+'.place('+JSON.stringify(kind)+')');
      const pedal=center(id,2);
      let held;
      await touchEvent('touchStart',[joy]);
      try{
        await touchEvent('touchMove',[steering]);
        await touchEvent('touchStart',[steering,pedal]);
        const needPedal=kind==='brake'?cue+'.brake&&!'+cue+'.handbrake&&'+cue+'.braking&&!'+cue+'.sliding&&'+cue+'.speed<23':
          cue+'.handbrake&&!'+cue+'.brake&&'+cue+'.sliding&&'+cue+'.speed>12&&'+cue+'.slip>.035';
        await waitFor(cue+'.steer>.22&&'+needPedal,30);
        held=await evaluate(cue);
      }finally{await touchEvent('touchEnd',[]);}
      await waitFor('!'+cue+'.brake&&!'+cue+'.handbrake&&Math.abs('+cue+'.steer)<.01&&!'+cue+'.sliding',24);
      const released=await evaluate(cue);
      const starts=['touch-joy',id].map(key=>held.events.find(e=>e.id===key&&e.type==='pointerdown'));
      need(starts.every(e=>e?.trusted&&e.device==='touch')&&starts[0].pointer!==starts[1].pointer,
        'Joystick and pedal were not simultaneous separate trusted touches',held);
      need(starts.every(start=>released.events.some(e=>e.id===start.id&&e.type==='pointerup'&&e.trusted&&e.pointer===start.pointer)),
        'Trusted touch did not release a pedal or joystick',released);
      pedals[kind]={staged,held,released};
    }
    results.push({name,width,height,boxes,pedals});
  }

  const other={};
  if(scope==='all'){
    await navigate();
    await waitFor('typeof '+live+'?.state==="function"');
    await tap('car-arena-launch');
    await waitFor(query('car-arena-picker')+'?.open');
    await tap('car-arena-start');
    await waitFor(cue+'.arena&&'+cue+'.ready&&'+cue+'.mode==="car"',300);
    const arena=(await evaluate(layout)).boxes;
    need(!arena['race-brake'].shown&&arena['t-brake'].shown&&arena['car-handbrake'].label==='BRAKE',
      'Racing pedals altered Car Arena controls',arena);
    other.arena=arena;

    await navigate();
    await waitFor('typeof '+live+'?.state==="function"');
    await tap('btn-start');
    await waitFor(opened('br-map-modal'));
    await tap('br-map-oldvale');
    await waitFor(cue+'.br==="plane"&&'+cue+'.ready',300);
    need(!(await evaluate(layout)).boxes['race-brake'].shown,'Racing brake visible in the BR plane');
    await tap('br-quickdrop-btn');
    await waitFor(cue+'.br==="combat"&&'+cue+'.ready',350);
    await evaluate('window.veBrInteraction.stageVehicle()');
    await waitFor('window.veBrInteraction.snapshot().entry.reachable',55);
    await tap('br-vehicle-entry');
    await waitFor(cue+'.br==="combat"&&'+cue+'.mode==="car"',55);
    const br=(await evaluate(layout)).boxes;
    need(!br['race-brake'].shown&&br['t-brake'].shown&&br['car-handbrake'].label==='BRAKE',
      'Racing pedals altered BR car controls',br);
    other.br=br;
  }
  return {fixturePlacement:true,physicalPhone:false,viewports:results,other};
}
