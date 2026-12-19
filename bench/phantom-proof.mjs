// Verified loopback and disposable Chromium profile only; never serve the adapter publicly.
const WALLET='ve_challenges_v1', PRICE=500000, TILE='[data-vehicle-id="phantom"]';
const box=id=>'document.getElementById('+JSON.stringify(id)+')';
const find=s=>'document.querySelector('+JSON.stringify(s)+')';
const modal=id=>box(id)+'?.classList.contains("open")';
const probe='window.vePhantomProof';

const requireThat=(ok,label,detail)=>{if(!ok)throw Error(label+': '+JSON.stringify(detail));};

function installPhantomProof(){
  if(location.hostname!=='127.0.0.1')throw Error('Phantom fixture only on loopback');
  const history=[],events=[];
  let raf=0;
  const creative=()=>!!creativeSandbox?.active&&!racingCtrl?.active&&!brMatch?.active&&!carArena?.active&&state.gameMode==='creative';
  for(const kind of ['pointerdown','pointerup','click']){
    addEventListener(kind,event=>{
      if(events.length<40&&event.target.closest?.('#car-phase,#car-nitro,#gar-buy'))
        events.push({kind,target:event.target.closest('button')?.id,pointer:event.pointerId,device:event.pointerType,trusted:event.isTrusted});
    },true);
  }
  function stateOf(){
    const c=vehicles.car,n=document.getElementById('car-phase'),r=n?.getBoundingClientRect();
    return {creative:creative(),racing:!!racingCtrl?.active,raceLocked:!!racingCtrl?.locked,
      mode:state.mode,started:state.started&&!state.loading,
      car:c.spec.id,fallback:!!c.fallback?.visible,visibleModel:!!c.modelNode?.visible,
      x:c.pos.x,y:c.pos.y,z:c.pos.z,speed:c.speed,nitro:c.nitro,boosting:!!c.boosting,
      nitroInput:!!touchState.nitro||!!keys.ShiftLeft,steering:touchState.joyX,
      phase:n?.dataset.phase,phaseShown:!!r&&r.width>0&&r.height>0&&!n.hidden,
      hullSolid:typeof phantomWorld!=='undefined'?phantomWorld.overlaps(c.pos):boxCollidesWorld(c.pos.x,c.pos.y+.35,c.pos.z,1.05,1.35),
      ready:typeof phantomPhase!=='undefined'?phantomPhase.state?.mode:null};
  }
  function removeWall(){
    if(history.length)applyEdits(history.splice(0),false);

  }
  function prepareWall(width){
    if(!creative()||![1,8].includes(width)||vehicles.car.spec.id!=='phantom'||!state.started||state.loading||
      (state.mode!=='foot'&&state.mode!=='car')||(typeof phantomPhase!=='undefined'&&phantomPhase.busy))
      throw Error('Fixture requires stock Creative with a clear owned Phantom and no active Phase');
    removeWall();
    const cx=Math.floor(state.px),cz=Math.floor(state.pz),feet=state.py;
    let lane=null;
    // Use a dry driveable existing flat strip, only add body-height blocks to air.
    for(let ring=0;ring<=128&&!lane;ring+=8){
      for(let oz=-ring;oz<=ring&&!lane;oz+=8)for(let ox=-ring;ox<=ring&&!lane;ox+=8){
        if(Math.max(Math.abs(ox),Math.abs(oz))!==ring)continue;
        const x=cx+ox,z=cz+oz+.5,y=getFloorUnder(x+.5,z,feet);
        if(!Number.isInteger(y)||y<=(activeCustomMap?.waterY??WATER_Y)+1||y+7>=H)continue;
        let safe=true;
        for(let dx=-3;dx<=23&&safe;dx++)for(let dz=-3;dz<=3&&safe;dz++){
          if(getFloorUnder(x+dx+.5,z+dz,y)!==y)safe=false;
          for(let dy=0;dy<=5&&safe;dy++)if(getBlock(x+dx,y+dy,Math.floor(z)+dz)!==B.AIR)safe=false;
        }
        if(safe)lane={start:x+.5,wall:x+7,far:x+7+width,z,y};
      }
    }
    if(!lane)throw Error('No dry, level 27m Creative lane for deterministic Phantom fixture');
    const blocks=[];
    for(let x=lane.wall;x<lane.far;x++)for(let z=Math.floor(lane.z)-3;z<=Math.floor(lane.z)+3;z++)
      for(let y=lane.y;y<lane.y+5;y++){
        const key=[x,y,z].join(',');
        history.push([key,modifiedBlocks.get(key)??null]);
        blocks.push([key,B.CONCRETE]);
      }
    applyEdits(blocks,false);
    const c=vehicles.car,yaw=-Math.PI/2;
    releaseControls();
    c.pos.set(lane.start,lane.y+.025,lane.z);
    c.yaw=c.travelYaw=yaw;c.speed=c.steer=c.airVy=0;
    state.orbitYaw=yaw;state.camFirstPerson=false;
    if(state.mode==='foot')Object.assign(state,{px:lane.start-2.7,py:lane.y+.02,pz:lane.z,yaw,
      pitch:0,vx:0,vy:0,vz:0,flyMode:false,onGround:true});

    return lane;
  }
  let trace=[];
  function startTrace(){
    cancelAnimationFrame(raf);trace=[];
    const sample=()=>{
      if(trace.length>=720)return;
      const {x,y,z,phase,ready,hullSolid,speed}=stateOf();
      trace.push({at:performance.now(),x,y,z,phase:phase??ready,hullSolid,speed});
      raf=requestAnimationFrame(sample);
    };
    raf=requestAnimationFrame(sample);
  }
  function endTrace(){cancelAnimationFrame(raf);return trace;}
  window.vePhantomProof={stateOf,prepareWall,removeWall,startTrace,endTrace,events:()=>events.slice()};
}
export const phantomProofSource='\n('+installPhantomProof.toString()+')();\n';

export async function provePhantom({call,evaluate,navigate,waitFor,press,shot,wait,touch,base,verified,scope='all'}){
  if(!verified||!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base??''))throw Error('Phantom proof is disposable verified local only');
  const quote=JSON.stringify,s=probe+'.stateOf()',read=()=>evaluate(s);
  const current='JSON.parse(localStorage.getItem("'+WALLET+'"))';
  const saved=()=>evaluate(current);
  const eq=(a,b,label)=>requireThat(quote(a)===quote(b),label,{a,b});
  const hit=selector=>`(()=>{const n=${find(selector)};if(!n)return null;const r=n.getBoundingClientRect();
    const p={x:r.left+r.width/2,y:r.top+r.height/2};
    return {x:p.x,y:p.y,w:r.width,h:r.height,hit:n.contains(document.elementFromPoint(p.x,p.y))};})()`;
  const evt=(type,touchPoints)=>call('Input.dispatchTouchEvent',{type,touchPoints});
  const key=(type,code)=>call('Input.dispatchKeyEvent',{type,code,key:code.slice(3).toLowerCase(),windowsVirtualKeyCode:code.charCodeAt(3)});
  async function tap(selector){
    await waitFor('!!'+find(selector));
    await evaluate(find(selector)+'.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');
    await waitFor(hit(selector)+'?.hit');
    const {x,y}=await evaluate(hit(selector));
    if(touch){await evt('touchStart',[{x,y,id:1}]);await evt('touchEnd',[]);}
    else for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,x,y});
  }
  await waitFor('typeof '+probe+'?.stateOf==="function"');
  const old=await saved();
  requireThat(old?.credits===0&&!old?.career?.races&&!old?.career?.matches&&
    !old?.career?.walletOwned?.length,'Refusing to seed non-disposable profile',old?.credits);
  await evaluate(`(()=>{if(location.origin!==${quote(base)})throw Error('Wrong origin');
    const d=${current};d.credits=${PRICE-1};Object.assign(d.career,{walletOwned:['dockrunner'],walletStyles:{car:'dockrunner'},
      tunes:{ferrari458:1},records:{qaSentinel:42},kits:{p18c:{scope:'prior'}}});
    localStorage.setItem(${quote(WALLET)},JSON.stringify(d));
    localStorage.setItem('ve_car_arena_v1','{"version":1,"bests":{"pulse":4}}');
  })()`);
  const keep=`(()=>{const c=${current}.career;return {styles:c.walletStyles,owned:c.walletOwned,tunes:c.tunes,
    records:c.records,kits:c.kits,arena:localStorage.getItem('ve_car_arena_v1')};})()`;
  const sentinels=await evaluate(keep);
  async function garage(){
    await tap('#btn-start-garage');await waitFor(modal('garage-modal'));await tap(TILE);
    await waitFor('document.getElementById("garage-ownership")?.dataset.modelReady==="true"',180);
  }
  await garage();
  requireThat(await evaluate(`${find(TILE)}.innerText.includes('500,000 CR')&&${box('gar-buy')}.innerText.includes('500,000 CR')`),
    'Phantom tile lacks the exact 500,000 CR offer');
  requireThat(await evaluate(box('gar-buy')+'.disabled&&'+box('gar-select-btn')+'.disabled'),'Cannot buy or equip at 499,999');
  const unaffordable=await saved();
  eq(unaffordable.credits,PRICE-1,'Unowned preview debited Wallet');
  requireThat(!unaffordable.career.vehiclesOwned.includes('phantom'),'Preview unlocked Phantom');
  await tap('#gar-close');
  await tap('#btn-start-racing');await waitFor(modal('race-select-modal'));
  const ownedGating=await evaluate(`[...${box('race-car')}.options].filter(o=>o.textContent.toLowerCase().includes('phantom')).map(o=>({name:o.textContent,disabled:o.disabled}))`);
  requireThat(ownedGating.every(x=>x.disabled),'Unowned Phantom is selectable as loaner',ownedGating);
  let ordinaryNitro=null;
  if(scope==='all'){
    await tap('#track-apex_gp');
    await waitFor(s+'.racing&&!'+s+'.raceLocked&&'+s+'.mode==="car"&&'+s+'.car!=="phantom"&&'+s+'.started',320);
    const before=await read(),nitro=await evaluate(hit('#car-nitro'));
    requireThat(!before.phaseShown,'Normal vehicle exposed Phase',before);
    try{
      if(touch){
        const joy=await evaluate(hit('#touch-joy'));
        requireThat(joy?.hit&&nitro?.hit,'Normal Racing nitro or steering target obstructed',{joy,nitro});
        const a={x:joy.x,y:joy.y,id:1},forward={...a,y:a.y-joy.h*.3};
        await evt('touchStart',[a]);await evt('touchMove',[forward]);
        await waitFor(s+'.speed>3',25);
        await evt('touchStart',[forward,{x:nitro.x,y:nitro.y,id:2}]);
      }else{
        await key('keyDown','KeyW');await waitFor(s+'.speed>3',25);
        await call('Input.dispatchKeyEvent',{type:'keyDown',code:'ShiftLeft',key:'Shift',windowsVirtualKeyCode:16,modifiers:8});
      }
      await waitFor(s+'.nitroInput&&'+s+'.boosting&&'+s+'.nitro<'+before.nitro,20);
      ordinaryNitro={before:before.nitro,active:(await read()).nitro};
    }finally{
      if(touch)await evt('touchEnd',[]);
      else{
        await call('Input.dispatchKeyEvent',{type:'keyUp',code:'ShiftLeft',key:'Shift',windowsVirtualKeyCode:16});
        await key('keyUp','KeyW');
      }
    }
  }
  await navigate();
  await evaluate(`(()=>{const d=${current};d.credits=${PRICE};localStorage.setItem(${quote(WALLET)},JSON.stringify(d));})()`);
  await garage();
  await waitFor('!'+box('gar-buy')+'?.disabled&&!!'+box('gar-buy'));
  await tap('#gar-buy');
  await waitFor(current+'.career.vehiclesOwned.includes("phantom")&&'+current+'.credits===0');
  const purchased=await saved();
  eq(purchased.career.vehiclesOwned.filter(id=>id==='phantom').length,1,'Duplicate Phantom purchase');
  eq(await evaluate(keep),sentinels,'Existing Wallet/tune/BR kit/record data changed');
  await shot('phantom-owned-garage');
  await tap('#gar-select-btn');await waitFor(modal('race-select-modal'),260);
  await tap('#track-apex_gp');
  await waitFor(s+'.racing&&'+s+'.mode==="car"&&'+s+'.car==="phantom"&&'+s+'.started',320);
  requireThat(!(await read()).phaseShown,'Phantom Phase leaked to ordinary Racing');
  await navigate();
  const afterReload=await saved();
  eq(afterReload.credits,0,'Phantom Wallet changed after reload');
  requireThat(afterReload.career.vehiclesOwned.includes('phantom'),'Phantom ownership did not persist after reload');
  if(scope==='ownership')return {purchased:true,raceOwnOnly:true,presentInRacing:true,phaseAbsentInRacing:true};
  await tap('#btn-start-creative');await waitFor(modal('creative-map-modal'));
  await tap('#creative-map-open_world');await waitFor(s+'.creative&&'+s+'.started&&'+s+'.car==="phantom"',350);
  const thin=await evaluate(probe+'.prepareWall(1)');
  if(touch)await tap('#t-act');
  else{await key('keyDown','KeyE');await key('keyUp','KeyE');}
  await waitFor(s+'.mode==="car"&&'+s+'.phaseShown&&'+s+'.phase==="ready"');
  const joystick=await evaluate(hit('#touch-joy')),phase=await evaluate(hit('#car-phase')),brake=await evaluate(hit('#car-handbrake'));
  if(touch)requireThat(joystick?.hit&&phase?.hit&&phase.w>=44&&phase.h>=44&&brake?.hit,'Inaccessible Creative touch Phase or steering',{joystick,phase,brake});
  const stick=touch?{x:joystick.x,y:joystick.y,id:1}:null;
  const thrust=touch?{...stick,y:stick.y-joystick.h*.20}:null;
  const brakePoint=touch?{x:brake.x,y:brake.y,id:3}:null;
  const drive=async()=>{
    if(touch){await evt('touchStart',[stick]);await evt('touchMove',[thrust]);}
    else await key('keyDown','KeyW');
  };
  const release=async()=>{if(touch)await evt('touchEnd',[]);else await key('keyUp','KeyW');};
  const activate=async()=>{
    if(touch){
      await tap('#car-phase'); // discrete trusted tap, including release before advancing
    }else{await key('keyDown','KeyQ');await key('keyUp','KeyQ');}
  };
  let traversal,expiry;
  try{
    await drive();
    try{await waitFor(s+'.x>'+String(thin.wall-2.5));await wait(850);}finally{await release();}
    requireThat((await read()).x<thin.wall+.1,'Without Phase the Phantom crossed the real fixture wall',await read());
    await evaluate(probe+'.startTrace()');await activate();await drive();
    try{
      await waitFor(s+'.x>'+String(thin.far+1.3)+'&&!'+s+'.hullSolid',33);
      await shot('phantom-live-through-thin-wall');
    }finally{await release();traversal=await evaluate(probe+'.endTrace()');}
    requireThat(traversal.some(f=>f.phase==='active'&&f.hullSolid),'No recorded active hull inside wall',traversal.slice(-12));
    await waitFor(s+'.phase==="ready"',140);
    const thick=await evaluate(probe+'.prepareWall(8)');
    await drive();
    try{await waitFor(s+'.x>'+String(thick.wall-2.5));}finally{await release();}
    await evaluate(probe+'.startTrace()');await activate();await drive();
    try{
      await waitFor(s+'.x>'+String(thick.wall+.15)+'&&'+s+'.hullSolid',19);
    }finally{await release();}
    if(touch)await evt('touchStart',[brakePoint]);else await key('keyDown','KeyX');
    try{await waitFor(s+'.phase==="cooldown"&&!'+s+'.hullSolid',42);}
    finally{
      if(touch)await evt('touchEnd',[]);else await key('keyUp','KeyX');
      expiry=await evaluate(probe+'.endTrace()');
    }
    const end=await read();
    requireThat(expiry.some(f=>f.phase==='returning'&&f.hullSolid)&&end.x<thick.wall&&Math.abs(end.y-thick.y)<.4,
      'Phase expired without observable safe retreat to same dry aisle',{end,tail:expiry.slice(-10)});
    await shot('phantom-safe-expiry');
  }finally{await evaluate(probe+'.removeWall()');}
  eq(await evaluate(keep),sentinels,'Phantom proof changed unrelated progression');
  return {purchased:true,raceOwnOnly:true,presentInRacing:true,phaseAbsentInRacing:true,ordinaryNitro,
    traversed:traversal.length,expiryFrames:expiry.length,events:await evaluate(probe+'.events()'),
    fixture:'Disposable loaded Creative terrain; authored-level lane selected, temporary test walls and initial placement only. Input and return physics real.'};
}
