// Local-only browser proof. The adapter exposes only this disposable browser's game state.
const expect=(ok,label,detail)=>{if(!ok)throw Error(label+': '+JSON.stringify(detail));};
const ref=id=>'document.getElementById('+JSON.stringify(id)+')';

export async function proveCarArena({call,evaluate,wait,press,shot,waitFor,touch,view,clarityOnly=false}){
  const get=()=>evaluate('window.carArenaProof.snapshot()');
  const visible=id=>`(()=>{const n=${ref(id)};if(!n)return false;const r=n.getBoundingClientRect(),x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2,y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2;return r.width>0&&r.height>0&&n.contains(document.elementFromPoint(x,y));})()`;
  async function tap(id){
    await waitFor(`!!${ref(id)}`);
    await evaluate(`${ref(id)}.scrollIntoView({block:'center',inline:'center'})`);
    await waitFor(visible(id));
    await press(id);
  }
  async function tapSelector(selector){
    const target='document.querySelector('+JSON.stringify(selector)+')';
    const pt=await evaluate(`(()=>{const n=${target};if(!n)return null;n.scrollIntoView({block:'center',inline:'center'});const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return n.contains(document.elementFromPoint(x,y))?{x,y}:null;})()`);
    expect(pt,'Control center was unreachable',selector);
    if(touch){
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
      await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else for(const type of ['mousePressed','mouseReleased'])
      await call('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,...pt});
  }
  const key=(type,key,code,n)=>call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:n});
  async function trigger(){
    if(!touch){
      const armed=await evaluate('window.carArenaProof.primeDisable()');
      await waitFor(ref('car-arena-action')+`.getAttribute('aria-disabled')==='false'`);
      await key('keyDown','f','KeyF',70);await wait(60);await key('keyUp','f','KeyF',70);
      return armed;
    }
    const armed=await evaluate('window.carArenaProof.primeDisable()');
    await waitFor(ref('car-arena-action')+`.getAttribute('aria-disabled')==='false'`);
    const controls=await evaluate(`(()=>{const r=${ref('touch-joy')}.getBoundingClientRect(),a=${ref('car-arena-action')}.getBoundingClientRect();
      return {stick:{x:r.x+r.width/2,y:r.y+r.height/2,id:1},dy:r.height*.3,power:{x:a.x+a.width/2,y:a.y+a.height/2,id:2}};})()`);
    const {stick,dy,power}=controls, held={...stick,y:stick.y-dy};
    const event=(type,touchPoints)=>call('Input.dispatchTouchEvent',{type,touchPoints});
    await event('touchStart',[stick]);
    try{
      await event('touchMove',[held]);await wait(180);
      const before=await get();
      await event('touchStart',[held,power]);
      await wait(180);
      const after=await get();
      const overlap=Math.hypot(after.x-before.x,after.z-before.z);
      expect(overlap>.08,'No steering movement while both touch pointers were down',{before,after});
      return {...armed,twoTouchMovement:overlap};
    }finally{await event('touchEnd',[]);}
  }
  async function drive(){
    const before=await get();
    if(touch){
      await waitFor(visible('touch-joy'));
      const {x,y,d}=await evaluate(`(()=>{const r=${ref('touch-joy')}.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,d:r.height*.35};})()`);
      const touchEvent=(type,touchPoints)=>call('Input.dispatchTouchEvent',{type,touchPoints});
      await touchEvent('touchStart',[{x,y}]);
      try{await touchEvent('touchMove',[{x,y:y-d}]);await wait(900);}
      finally{await touchEvent('touchEnd',[]);}
    }else{
      await key('keyDown','w','KeyW',87);
      try{await wait(900);}finally{await key('keyUp','w','KeyW',87);}
    }
    const after=await get();
    expect(Math.hypot(after.x-before.x,after.z-before.z)>.3,'Trusted input did not move player',{before,after});
    return {before:[before.x,before.z],after:[after.x,after.z]};
  }
  async function freshMenu(menu){
    const previous=await evaluate('performance.timeOrigin');
    await tap(menu);
    await waitFor(`performance.timeOrigin!==${previous}&&typeof window.carArenaProof?.snapshot==="function"&&!!document.querySelector('.mode-card.chosen')`);
  }
  async function checkOtherModes(){
    await tap('btn-start-racing');
    await waitFor(`${ref('race-select-modal')}.classList.contains('open')`);
    await tap('track-apex_gp');
    await waitFor(`parseFloat(${ref('race-time-val')}.textContent)>0`);
    expect(!(await get()).active,'Arena active in Racing',await get());
    await shot('return-racing');
    await tap('btn-quick-pause');
    await freshMenu('qp-menu');
    await tap('btn-start');
    await waitFor(`${ref('br-map-modal')}.classList.contains('open')`);
    await tap('br-map-oldvale');
    await waitFor('document.body.classList.contains("br-in-plane")');
    expect(!(await get()).active,'Arena active in BR',await get());
    await shot('return-br');
    return {racing:'fresh launcher via Arena menu',br:'fresh launcher via Racing pause'};
  }
  await waitFor('typeof window.carArenaProof?.snapshot==="function"');
  if(clarityOnly)return proveClarity({evaluate,waitFor,tap,tapSelector,key,shot,touch});
  return runArenaLifecycle({call,evaluate,wait,waitFor,tap,tapSelector,key,shot,get,drive,checkOtherModes,freshMenu,trigger,view});
}


async function proveClarity({evaluate,waitFor,tap,tapSelector,key,shot,touch}){
  const p='window.carArenaProof',s=p+'.clarityState()';
  await tap('car-arena-launch');
  await tapSelector('#car-arena-power label[data-kit="pulse"]');
  await tap('car-arena-start');
  await waitFor(p+'.snapshot().playing');
  await evaluate(p+'.observeClarity()');
  await evaluate(p+'.poseForClarity(false)');
  await waitFor(s+'.ready&&'+s+'.lane&&'+s+'.laneDraws>0');
  await shot('arena-forward-lane-ready');
  await tap('car-arena-pause-btn');
  await waitFor(p+'.snapshot().paused&& !'+s+'.lane&&'+s+'.windup===0');
  await tap('car-arena-resume');
  await waitFor(s+'.ready&&'+s+'.lane');
  if(touch)await tap('car-arena-action');
  else{await key('keyDown','f','KeyF',70);await key('keyUp','f','KeyF',70);}
  await waitFor(s+'.cooldown>0&&!'+s+'.ready&&!'+s+'.lane',12);
  await shot('arena-lane-hidden-on-fire');
  await evaluate(p+'.poseForClarity(true)');
  // Read a latch set by a true renderer draw rather than polling for a brief current warning.
  await waitFor(s+'.warningDraws>0&&'+s+'.warningTextDraws>0',36);
  const proof=await evaluate(s);
  await tap('car-arena-pause-btn');
  await waitFor(p+'.snapshot().paused&& !'+s+'.lane&&'+s+'.windup===0');
  return {fixture:'Scripted starting positions only; live Fire, controller windup and world mesh draws',
    laneDraws:proof.laneDraws,warningDraws:proof.warningDraws,warningTextDraws:proof.warningTextDraws,pauseAndCooldownHide:true};
}

const protectedRecords='Object.fromEntries(Object.keys(localStorage).filter(k=>/^ve_(pace_|ghost_|race_signature_|challenges_|challenge_workshop|cup|wallet|car_arena_v1$|br_progress$)/.test(k)).sort().map(k=>[k,localStorage.getItem(k)]))';
const arenaRecord='localStorage.getItem("ve_car_arena_arcade_v1")';
const viewport='({width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth})';
const modeSelector='car-arena-launch';

async function runArenaLifecycle({evaluate,wait,waitFor,tap,tapSelector,key,shot,get,drive,checkOtherModes,freshMenu,trigger,view}){
  const read=method=>evaluate(`window.carArenaProof.${method}()`);
  const set=(value,label)=>expect(value,label);
  const equal=(got,expected,label)=>expect(JSON.stringify(got)===JSON.stringify(expected),label,{got,expected});
  await evaluate(`(async()=>{
    const {career}=await import('/js/career.js');
    const {paceKey}=await import('/js/race-pace.js');
    const save=career(localStorage).load();
    save.credits=127;
    save.career.walletOwned=['dockrunner'];
    save.career.walletStyles={car:'dockrunner'};
    localStorage.setItem('ve_challenges_v1',JSON.stringify(save));
    localStorage.setItem('ve_car_arena_v1',JSON.stringify({version:1,bests:{pulse:8,arc:6}}));
    localStorage.setItem('ve_br_progress',JSON.stringify({testSentinel:7}));
    localStorage.setItem(paceKey('apex_gp','buggy','Grand Prix',0),JSON.stringify([9,18,27,36,45,54,63,72,81,90]));
    career(localStorage).load();
  })()`);
  const firstRecords=await evaluate(protectedRecords);
  const beforeArena=await evaluate(arenaRecord);
  await tap(modeSelector);
  await waitFor(`!!${ref('car-arena-start')} && ${ref('car-arena-start')}.getBoundingClientRect().width>0`);
  const dimensions=await evaluate(viewport);
  expect(dimensions.width===view.width&&dimensions.scroll<=view.width+1,'Viewport clips or horizontally overflows',dimensions);
  await tapSelector('#car-arena-power label[data-kit="pulse"]');
  set(await evaluate('document.querySelector("#car-arena-power input[value=pulse]").checked'),'Arena kit was not selected by trusted input');
  await shot('arena-picker');
  await tap('car-arena-start');
  await waitFor('window.carArenaProof.snapshot().playing');
  const live=await get();
  expect(live.player==='player'&&live.rivals.length>0&&new Set([live.player,...live.rivals]).size===live.rivals.length+1&&live.vehicles===live.rivals.length+1,'One live car per participant',live);
  equal(live.kit,'pulse','Selected Arena kit reached match');
  await shot('arena-active');
  const motion=await drive();

  await tap('car-arena-pause-btn');
  await waitFor('window.carArenaProof.snapshot().paused');
  const pause=await get();
  await wait(650);
  equal((await get()).clock,pause.clock,'Arena gameplay clock advanced during pause');
  set(await evaluate(ref('car-arena-pause')+'.open'),'Pause dialog not shown');
  await shot('arena-paused');
  await tap('car-arena-resume');
  await waitFor(`window.carArenaProof.snapshot().playing && window.carArenaProof.snapshot().clock!==${pause.clock}`);

  // Only setup is scripted: the live trusted kit input must drive the actual disable.
  const armed=await trigger();
  await waitFor(`window.carArenaProof.snapshot().score===${armed.score+1}`);
  const disabled=await read('observeTarget');
  expect(disabled.disabled,'The scripted near-disable rival remained active',disabled);
  await waitFor('window.carArenaProof.observeTarget().generation===1');
  const respawn=await read('observeTarget');
  expect(!respawn.disabled&&respawn.safe&&respawn.hp>0,'Reactivated car is not in a safe full-rules state',respawn);
  equal((await get()).score,armed.score+1,'The same disable was counted more than once');
  equal(await evaluate(arenaRecord),beforeArena,'Arena personal record changed before match completion');

  await read('primeFinish');
  await waitFor('window.carArenaProof.snapshot().finished');
  const finish=await get();
  equal(finish.score,armed.score+1,'Finish should preserve the credited disable');
  set(await evaluate(arenaRecord)!==beforeArena,'Arena record did not persist after completion');
  equal(await evaluate(protectedRecords),firstRecords,'Arena mutated Racing, BR, or Wallet records');
  await waitFor(ref('car-arena-results')+'.open');
  await shot('arena-results');
  await tap('car-arena-retry');
  await waitFor('window.carArenaProof.snapshot().playing');
  const retry=await get();
  expect(retry.score===0&&retry.kit===live.kit&&retry.vehicles===live.vehicles,'Rematch failed to reset score and preserve setup',{live,retry});
  await tap('car-arena-pause-btn');
  await waitFor('window.carArenaProof.snapshot().paused');
  await freshMenu('car-arena-pause-menu');
  expect(!(await get()).active,'Arena still running in fresh launcher',await get());
  const modeReturn=await checkOtherModes();
  equal(await evaluate(protectedRecords),firstRecords,'Arena / old-mode switch mutated Racing, BR, or Wallet records');
  return {scenario:'Scripted stationary near-disable target and late timer; trusted start, acceleration, Fire, pause, resume, rematch and mode selection',dimensions,motion,twoTouchMovement:armed.twoTouchMovement??null,disabled,respawn,score:finish.score,modeReturn};
}


function installCarArenaProbe(getArena){
  let targetId=null,initialRevision=0,spawn=null,traceFrame=0;
  const group=()=>scene.getObjectByName('Afterglow Arena vehicles and feedback');
  function snapshot(){
    const a=getArena(),p=a?.player,m=a?.match;
    return {active:!!a?.active,playing:m?.phase==='active'&&!a.paused,paused:!!a?.paused,finished:m?.phase==='finished',
      clock:m?.elapsed,player:p?.id,rivals:a?.rivals?.map(r=>r.id)??[],
      vehicles:Number(!!p)+(group()?.children.filter(n=>n.name.startsWith('rival-')).length??0),
      x:p?.x,z:p?.z,kit:p?.kit,score:p?.score};
  }
  function readTarget(){
    const a=getArena(),r=a.rivals.find(r=>r.id===targetId);
    const nearest=Math.min(...a.match.actors.filter(b=>b!==r&&b.active).map(b=>Math.hypot(b.x-r.x,b.z-r.z)));
    const authored=a.map.spawnSlots.some(s=>Math.hypot(s.x-r.x,s.z-r.z)<.12);
    const generation=r.spawnRevision-initialRevision;
    return {id:r.id,disabled:!r.active,hp:r.health,generation,nearest,authored,shield:r.shield};
  }

  let clarityLog=null;
  function observeClarity(){
    const lane=scene.getObjectByName('Arena forward lane'),warning=scene.getObjectByName('Arena rival windup');
    if(!lane||!warning)throw Error('Arena clarity scene nodes not mounted');
    clarityLog={laneDraws:0,warningDraws:0,warningTextDraws:0};
    lane.onAfterRender=()=>{if(clarityLog&&lane.visible)clarityLog.laneDraws++;};
    const matrix=new THREE.Matrix4(),point=new THREE.Vector3();
    warning.onAfterRender=(_renderer,_scene,camera)=>{
      if(!clarityLog||!warning.visible||warning.count<1)return;
      for(let i=0;i<warning.count;i++){
        warning.getMatrixAt(i,matrix);
        point.setFromMatrixPosition(matrix).applyMatrix4(warning.matrixWorld).project(camera);
        if(Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1)continue;
        clarityLog.warningDraws++;
        break;
      }
      const el=document.getElementById('car-arena-warning'),r=el?.getBoundingClientRect();
      if(r?.width>0&&r.height>0&&/rival preparing to fire/i.test(el.textContent)&&el.getAttribute('role')==='status'&&clarityLog.warningDraws>0)
        clarityLog.warningTextDraws++;
    };
    return true;
  }
  function clarityState(){
    const a=getArena(),lane=scene.getObjectByName('Arena forward lane'),warning=scene.getObjectByName('Arena rival windup');
    return {lane:!!lane?.visible,windup:warning?.count??0,ready:document.getElementById('car-arena-action')?.getAttribute('aria-disabled')==='false',
      cooldown:a?.player?.powerCooldown??0,clocks:a?.match?.elapsed??0,...clarityLog};
  }
  function poseForClarity(withRival){
    const a=getArena(),p=a.player,c=vehicles.car;
    if(!a.active||a.paused||p.kit!=='pulse')throw Error('Clarity fixture needs active Pulse match');
    const {x,z,yaw}=a.map.spawnSlots[0];
    Object.assign(p,{x,z,yaw,shield:0,powerCooldown:0});
    c.pos.set(x,a.map.driveY+.025,z);c.yaw=c.travelYaw=yaw;c.speed=c.steer=0;
    state.camFirstPerson=false;state.orbitYaw=yaw;
    for(const b of a.rivals)Object.assign(b,{active:false,respawn:100});
    if(withRival){
      // Real AI intent and windup still run on the stock clear road. No fabricated threats.
      const b=a.rivals[0], bx=x-Math.sin(yaw)*11,bz=z-Math.cos(yaw)*11;
      if(a.map.powerBlocked({x:bx,z:bz},p))throw Error('Authored clarity lane blocked');
      Object.assign(b,{x:bx,z:bz,yaw:yaw+Math.PI,active:true,shield:0,powerCooldown:0,respawn:0,slow:0});
    }
    return true;
  }
  window.carArenaProof={
    observeClarity,clarityState,poseForClarity,
    snapshot,
    primeDisable(){
      const a=getArena(),p=a.player,r=a.rivals[0],c=vehicles.car;
      if(!a.active||a.paused||p.kit!=='pulse')throw Error('Expected live Pulse selection');
      const {x,z,yaw}=a.map.spawnSlots[0];
      const candidate={x:x-Math.sin(yaw)*9,z:z-Math.cos(yaw)*9,yaw};
      if(a.map.powerBlocked({x,z},candidate)||a.map.resolveDrive({x,z,yaw},candidate,1.65).blocked)
        throw Error('Pulse fixture must start on an authored clear road');
      Object.assign(p,{x,z,yaw,shield:0,powerCooldown:0});
      c.pos.set(x,a.map.driveY+.025,z);c.yaw=c.travelYaw=yaw;c.speed=c.steer=0;state.orbitYaw=yaw;
      for(const b of a.rivals)if(b!==r)Object.assign(b,{active:false,respawn:100});
      Object.assign(r,candidate,{active:true,health:6,shield:0,powerCooldown:5,slow:5});
      // A stationary low-health target keeps this fixture independent of renderer and input timing.
      // The normal shot/cover/range/scoring/respawn path remains in control.
      const move=a.map.resolveDrive;
      a.map.resolveDrive=(from,to,radius)=>from===r&&r.active&&r.spawnRevision===initialRevision?
        {x:r.x,z:r.z,blocked:true}:move(from,to,radius);
      targetId=r.id;initialRevision=r.spawnRevision;spawn=null;
      cancelAnimationFrame(traceFrame);
      const sample=()=>{
        const now=readTarget();
        if(now.disabled)a.map.resolveDrive=move;
        if(!now.disabled&&now.generation>0){spawn=now;return;}
        traceFrame=requestAnimationFrame(sample);
      };
      traceFrame=requestAnimationFrame(sample);
      return {score:p.score,target:r.id};
    },
    observeTarget(){
      const now=readTarget();
      return {...now,safe:!!spawn&&spawn.authored&&spawn.nearest>=4.20&&spawn.shield>0};
    },
    primeFinish(){
      const m=getArena().match;
      if(m.phase!=='active')throw Error('Arena finished before expiry setup');
      m.elapsed=Math.max(m.elapsed,m.duration-.35);
      return true;
    }
  };
}
export const carArenaProofSource='\n('+installCarArenaProbe.toString()+')(()=>typeof carArena==="undefined"?null:carArena);';
