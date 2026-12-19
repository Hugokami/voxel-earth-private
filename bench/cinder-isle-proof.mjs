// VOXEL_CINDER_PROOF=1 node bench/run.mjs clean desktop|touch
// Loopback verification only. This test never changes asset bytes or a real player profile.
const ensure=(pass,msg,detail)=>{if(!pass)throw Error(msg+(detail?': '+JSON.stringify(detail):''));};
const open=id=>'document.getElementById('+JSON.stringify(id)+')?.classList.contains("open")';

function installCinderProbe(){
  const artNames=['Cinder lava runoff','Cinder dry route','Cinder basalt tunnel lamps'];
  const readCar=()=>vehicles.car;
  let oldChunks, watch, clock, road, roadClock;
  function snapshot(){
    const r=racingCtrl,c=readCar(),goal=document.getElementById('race-goal');
    const cam=camera.position;
    return {track:r?.track?.id,rules:r?.rules,active:r?.active,locked:r?.locked,
      map:activeCustomMap?.id,pack:activeCustomMap?.packUrl,bed:activeCustomMap?.raceBed,chunks:importedChunks.size,
      checkpoint:r?.nextCheckpoint,checkpointIndex:r?.track?.points.indexOf(r.nextCheckpoint),
      priorGate:r?.track?.points[(r.track.points.indexOf(r.nextCheckpoint)-1+r.track.points.length)%r.track.points.length],
      volcanic:!!r?.isVolcanic,chassis:r?.cinder??null,
      x:c?.pos.x,y:c?.pos.y,z:c?.pos.z,yaw:c?.yaw,speed:c?.speed,camera:cam.toArray(),
      heat:goal?.dataset.heat??null,goal:goal?.textContent,
      art:artNames.map(name=>!!scene.getObjectByName(name))};
  }
  function sampleCamera(t){
    if(!watch)return;
    const c=readCar(),p=c.pos,q=camera.position;
    watch.minX=Math.min(watch.minX,p.x);watch.maxX=Math.max(watch.maxX,p.x);
    if(p.x>-47&&p.x<47){
      watch.frames++;
      watch.maxCenterOffset=Math.max(watch.maxCenterOffset,Math.abs(p.z-82));
      const dx=q.x-p.x,dy=q.y-p.y-1.5,dz=q.z-p.z;
      const dist=Math.hypot(dx,dy,dz);
      watch.minDistance=Math.min(watch.minDistance,dist);
      // Independent voxel sampling, not the camera's own hit-test helper.
      const n=Math.ceil(dist/.3);
      let occluded=false;
      for(let i=1;i<=n;i++){
        const f=i/n;
        if(isSolid(p.x+dx*f,p.y+1.5+dy*f,p.z+dz*f)){occluded=true;break;}
      }
      if(occluded)watch.blocked++;
      const rise=Math.sin(state.orbitPitch)*state.orbitDist+2.2;
      if(rise>19.5&&q.y<p.y+rise-1)watch.highClipped++;
    }
    clock=requestAnimationFrame(sampleCamera);
  }
  const module=()=>import('/js/circuit-bed.js');
  async function points(){
    const {circuitPoints}=await module();
    return circuitPoints(racingCtrl.track,THREE).slice(0,-1);
  }
  function nearest(samples,x,z){
    let i=0,d=Infinity;
    for(let j=0;j<samples.length;j++){
      const s=samples[j], dd=(s.x-x)**2+(s.z-z)**2;
      if(dd<d){d=dd;i=j;}
    }
    return i;
  }
  function pose(samples,x,y,z,yaw,speed=0){
    const c=readCar();
    c.pos.set(x,y,z);c.yaw=c.travelYaw=yaw;c.speed=speed;c.airVy=0;c.steer=0;
    c.roadPitch=0;c.braking=false;c.boosting=false;c._splineIdx=nearest(samples,x,z);
  }
  function cross(samples,gate,dt=.32){
    const [x,z,y]=gate,i=nearest(samples,x,z),n=samples.length;
    const t=samples[(i+1)%n].clone().sub(samples[(i-1+n)%n]);t.y=0;t.normalize();
    const yaw=Math.atan2(-t.x,-t.z),c=readCar();
    pose(samples,x-2.5*t.x,y,z-2.5*t.z,yaw);
    racingCtrl.update(.026,0,c,false);
    c.pos.set(x+2.5*t.x,y,z+2.5*t.z);
    racingCtrl.update(dt,0,c,false);
  }
  window.cinderProof={
    snapshot,
    stores:()=>Object.fromEntries(Object.keys(localStorage).filter(k=>/^ve_(pace_|ghost_|race_signature_|challenges_|challenge_workshop|cup)/.test(k)).sort().map(k=>[k,localStorage.getItem(k)])),
    saveChunkRefs(){
      oldChunks=new Map(Array.from(importedChunks).slice(0,24).map(([k,v])=>[k,v.data]));
      return oldChunks.size;
    },
    reusedCinderRefs(){return oldChunks?Array.from(oldChunks).filter(([k,v])=>importedChunks.get(k)?.data===v).length:-1;},
    async startRoad(){
      const samples=await points(),track=racingCtrl.track;
      const gates=track.points.map(([x,z])=>{
        const i=nearest(samples,x,z),n=samples.length,t=samples[(i+1)%n].clone().sub(samples[(i-1+n)%n]);
        t.y=0;t.normalize();return {x,z,tx:t.x,tz:t.z};
      });
      const capture=()=>{const c=readCar();return {x:c.pos.x,z:c.pos.z,index:track.points.indexOf(racingCtrl.nextCheckpoint)};};
      road={previous:capture(),events:[]};
      const sample=()=>{
        if(!road)return;
        const from=road.previous,to=capture();
        if(from.index!==to.index){
          const g=gates[from.index];
          const side=p=>(p.x-g.x)*g.tx+(p.z-g.z)*g.tz;
          const a=side(from),b=side(to),f=Math.max(0,Math.min(1,-a/(b-a||1)));
          const lateral=(from.x+(to.x-from.x)*f-g.x)*-g.tz+(from.z+(to.z-from.z)*f-g.z)*g.tx;
          road.events.push({from,to,sides:[a,b],lateral,forward:to.index===from.index+1&&a<=.6&&b>=-.6&&b>a&&Math.abs(lateral)<=track.width/2+1.6});
        }
        road.previous=to;roadClock=requestAnimationFrame(sample);
      };
      roadClock=requestAnimationFrame(sample);return true;
    },
    endRoad(){cancelAnimationFrame(roadClock);const events=road?.events??[];road=null;return events;},
    async place(kind){
      const samples=await points();
      if(kind==='normal'||kind==='high'){
        pose(samples,63,55.38,82,Math.PI/2,0);
        state.camFirstPerson=false;state.orbitYaw=Math.PI/2;
        state.orbitDist=kind==='high'?28:10.5;state.orbitPitch=kind==='high'?1.15:.24;
      }else{
        // Road is authored straight along +Z here; choose deck height by interpolation.
        const x=kind==='park-hot'?163:160,z=kind==='park-hot'?3:-14;
        const y=44.5+(z+15)*(48-44.5)/31+.06;
        pose(samples,x,y,z,Math.PI,kind==='park-hot'?0:11);
        state.camFirstPerson=false;state.orbitYaw=Math.PI;state.orbitDist=10.5;state.orbitPitch=.24;
      }
      return snapshot();
    },
    startCamera(){
      if(clock)cancelAnimationFrame(clock);
      watch={frames:0,blocked:0,maxCenterOffset:0,minDistance:Infinity,highClipped:0,minX:Infinity,maxX:-Infinity};
      clock=requestAnimationFrame(sampleCamera);
    },
    endCamera(){
      cancelAnimationFrame(clock);clock=null;
      const done=watch;watch=null;return done;
    },
    async advance(lastGate=null){
      const samples=await points(),r=racingCtrl;
      let passed=0;
      const cap=r.track.points.length*(r.track.laps||2)+3;
      while(r.active&&!r.locked&&passed<cap){
        const p=r.nextCheckpoint,index=r.track.points.indexOf(p);
        cross(samples,p);passed++;
        if(r.nextCheckpoint===p&&!r.locked)throw Error('Scripted checkpoint did not advance at '+index);
        if(lastGate===index)break;
      }
      return {passed,next:r.track.points.indexOf(r.nextCheckpoint),finished:r.locked};
    }
  };
}

export const cinderProofSource='\n('+installCinderProbe.toString()+')();';

export async function proveCinder({call,evaluate,wait,press,shot,waitFor,touch}){
  const api='window.cinderProof';
  const inspect=()=>evaluate(api+'.snapshot()');
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const viewport='document.getElementById("race-time-val").textContent';
  let joystick,pressed=new Set(),touchDown=false;
  async function control(throttle=0,steer=0){
    if(touch){
      if(!joystick)joystick=await evaluate('(()=>{const n=document.getElementById("touch-joy"),r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,r:r.width*.36,visible:r.width>0&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};})()');
      ensure(joystick.visible,'Touch steering outside unobscured viewport',joystick);
      const {x,y,r}=joystick;
      if(!throttle&&!steer){
        if(touchDown)await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        touchDown=false;return;
      }
      if(!touchDown)await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      touchDown=true;
      await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-steer*r,y:y-throttle*r}]});
    }else{
      const next=new Set([throttle>0?'w':throttle<0?'s':null,steer>0?'a':steer<0?'d':null].filter(Boolean));
      const events=new Set([...pressed,...next]);
      for(const key of events)if(pressed.has(key)!==next.has(key)){
        const up=key.toUpperCase();
        await call('Input.dispatchKeyEvent',{type:next.has(key)?'keyDown':'keyUp',code:'Key'+up,key,windowsVirtualKeyCode:up.charCodeAt(0)});
      }
      pressed=next;
    }
  }
  async function poll(label,allow,{frames=140,interval=80,onSample}={}){
    let last;
    for(let i=0;i<frames;i++){
      last=await inspect();
      if(allow(last))return last;
      if(onSample)await onSample(last);
      await wait(interval);
    }
    await shot('cinder-failure-'+label);
    throw Error('Cinder wait failed: '+label+' '+JSON.stringify(last));
  }
  async function choose(id,format,rules){
    await waitFor(open('race-select-modal'));
    const shown=await evaluate('('+((id,format,rules)=>{
      const event=document.getElementById('race-format');
      event.value=format;event.dispatchEvent(new Event('change',{bubbles:true}));
      const mode=document.getElementById('race-ruleset');
      if(!mode)return null;
      mode.value=rules;mode.dispatchEvent(new Event('change',{bubbles:true}));
      const b=document.getElementById('track-'+id);
      b?.scrollIntoView({block:'center'});return b?b.textContent:null;
    }).toString()+')('+[id,format,rules].map(v=>JSON.stringify(v)).join(',')+')');
    ensure(shown,id+' not selectable in '+format+' '+rules);
    if(id==='caldera_coast'&&rules==='signature')ensure(shown.includes('Thermal Draft'),'Cinder picker misses Thermal Draft',shown);
    await shot('cinder-picker-'+id+'-'+rules);
    await press('track-'+id);
    const running='(()=>{const r='+api+'.snapshot();return r.track==='+JSON.stringify(id)+'&&r.rules==='+JSON.stringify(rules)+'&&r.active&&!r.locked&&parseFloat('+viewport+')>0;})()';
    await waitFor(running,330);
    return inspect();
  }
  function cinder(s){
    ensure(s.map==='volcanic_atoll'&&s.pack==='assets/race_cinder_isle.bin.gz'&&s.bed==='prefit-v1'&&s.chunks>0&&s.volcanic,
      'Cinder did not load the verified authored world pack',s);
    ensure(s.art.every(Boolean),'Cinder visual markers are absent',s.art);
    ensure(s.chassis?.hp===100&&s.heat!=='hot','New Cinder race did not reset chassis',s);
  }
  async function traverse(mode){
    const start=await evaluate(api+'.place('+JSON.stringify(mode)+')');
    await wait(350);
    await evaluate(api+'.startCamera(); true');
    let entrance,inside,exit,samples;
    try{
      await control(1,0);
      entrance=await poll(mode+'-east-entry',r=>r.x<47&&r.x>-25&&Math.abs(r.z-82)<8);
      inside=await poll(mode+'-inside',r=>r.x<22&&r.x>-37&&Math.abs(r.z-82)<8);
      await shot('cinder-tunnel-'+mode+'-inside');
      exit=await poll(mode+'-west-exit',r=>r.x<-51&&Math.abs(r.z-82)<8);
      await shot('cinder-tunnel-'+mode+'-exit');
    }finally{
      await control();samples=await evaluate(api+'.endCamera()');
    }
    ensure(start.x>48&&exit.x<-48&&exit.speed>8&&samples.frames>=4,'Did not actually drive through both portals',{start,exit,samples});
    ensure(samples.blocked===0&&samples.minDistance>1.2&&samples.maxCenterOffset<8,'Camera ray became blocked or disengaged inside tunnel',samples);
    if(mode==='high')ensure(samples.highClipped>0,'High/wide stress angle did not exercise camera clipping',samples);
    return {startX:start.x,eastX:entrance.x,midX:inside.x,westX:exit.x,exitSpeed:exit.speed,samples};
  }
  async function finishAndSwitch(){
    const finish=await evaluate(api+'.advance()');
    ensure(finish.finished,'Scripted finish did not reach results',finish);
    await waitFor(open('race-result-modal'));
    await press('race-change-track');await waitFor(open('race-select-modal'));
  }

  await press('btn-start-racing');await waitFor(open('race-select-modal'));
  const picker=await evaluate('(()=>{const s=document.getElementById("race-ruleset"),f=document.getElementById("race-format");const original=f.value;f.value="Endurance";f.dispatchEvent(new Event("change"));const endurance=!!document.getElementById("track-caldera_coast");f.value=original;f.dispatchEvent(new Event("change"));return {rules:s?.value,endurance};})()');
  ensure(picker.rules==='classic'&&!picker.endurance,'Cinder default or valid-format gate changed',picker);
  const classic=await choose('caldera_coast','Time Attack','classic');cinder(classic);
  const normal=await traverse('normal');
  await finishAndSwitch();

  const signature=await choose('caldera_coast','Grand Prix','signature');cinder(signature);
  const high=await traverse('high');
  const progress=await evaluate(api+'.advance(8)');
  ensure(progress.next===9&&!progress.finished,'Could not establish previous passed dry gate',progress);
  const storage=await evaluate(api+'.stores()');
  const beforeLava=await inspect();
  const staged=await evaluate(api+'.place("steer-hot")');
  let hot,dry;
  await evaluate(api+'.startRoad()');
  try{
    await control(.42,1);
    hot=await poll('enter-lava-by-steering',r=>r.chassis?.hot&&Number.isFinite(r.chassis.hp)&&r.chassis.hp<staged.chassis.hp-.2);
    await control(.6,-1);
    dry=await poll('steer-back-dry',r=>r.x<160.95&&r.z>=-19&&r.z<22&&!r.chassis?.hot,{frames:85});
    await control(-1,0);
    await poll('brake-after-dry-exit',r=>r.speed<=2&&!r.chassis?.hot,{frames:100,interval:55});
  }finally{await control();}
  await shot('cinder-escaped-lava');
  const settled=await poll('dry-remains-clear',r=>!r.chassis?.hot&&r.x<161);
  await wait(500);
  const stillDry=await inspect();
  ensure(hot.x>=161&&hot.x<166&&hot.heat==='hot'&&hot.goal.includes('LAVA')&&Number.isFinite(dry.chassis?.hp),
    'Hot geometry, live status or finite damage did not agree',{staged,hot,dry});
  ensure(stillDry.heat!=='hot'&&!stillDry.chassis?.hot&&Math.abs(stillDry.chassis.hp-settled.chassis.hp)<.04,
    'Damage continued after leaving the hot edge',{settled,stillDry});
  ensure(same(storage,await evaluate(api+'.stores()')),'Lava contact changed wallet or record storage');
  const transitions=await evaluate(api+'.endRoad()');
  ensure(stillDry.checkpointIndex-beforeLava.checkpointIndex===transitions.length&&transitions.every(e=>e.forward),
    'Lava skipped or lost a checkpoint outside actual driving',{beforeLava,stillDry,transitions});
  const previous=stillDry.checkpoint;
  const expected=stillDry.priorGate;

  await evaluate(api+'.place("park-hot")');
  const low=await poll('parked-heat-under-half',r=>r.chassis?.hot&&r.chassis.hp<32&&r.chassis.hp>0,{frames:220});
  await shot('cinder-lava-warning-low');
  const recovery=await poll('recover-on-real-depletion',r=>r.chassis?.recovered===1&&!r.chassis.hot,{frames:220});
  await shot('cinder-checkpoint-recovery');
  ensure(Math.abs(recovery.chassis.hp-55)<.3&&same(previous,recovery.checkpoint)&&recovery.heat==='dry'&&Math.hypot(recovery.x-expected[0],recovery.z-expected[1])<2.1,
    'Depletion did not preserve prior checkpoint progress or dry re-entry',{previous,expected,recovery});
  ensure(same(storage,await evaluate(api+'.stores()')),'Depletion changed wallet or record storage');
  ensure(await evaluate(api+'.saveChunkRefs()')>0,'Cannot track Cinder pack cache');
  await finishAndSwitch();
  const legacy=await choose('apex_gp','Grand Prix','classic');
  ensure(legacy.map!==signature.map&&legacy.pack!==signature.pack&&legacy.chunks>0&&legacy.track==='apex_gp'&&
    !legacy.volcanic&&!legacy.chassis&&!legacy.art.some(Boolean)&&legacy.heat!=='hot'&&
    !/CAR \d+ HP|LAVA/.test(legacy.goal),'Cinder pack, HUD or art leaked to old course',legacy);
  ensure(await evaluate(api+'.reusedCinderRefs()')===0,'Old course reused Cinder chunks');
  await shot('cinder-return-to-apex');
  return {touchEmulation:touch,classic:'Time Attack',signature:'Grand Prix',normal,high,
    heat:{startHP:staged.chassis.hp,hotHP:hot.chassis.hp,exitHP:dry.chassis.hp,stoppedHP:stillDry.chassis.hp,
      lowHP:low.chassis.hp,recoveredHP:recovery.chassis.hp,checkpointPreserved:true,actualLastDryGate:expected,drivenGateTransitions:transitions,recordsUnchanged:true},
    cache:{from:signature.pack,to:legacy.pack,samePage:true,reusedCinderChunks:0,sharedVisualsCleared:true},
    scripted:'Initial tunnel/runoff poses, previous gate setup, stationary hot placement and race finishes are scripted. Portal traversal and steering into/back out of lava use real keyboard or emulated touch. Chassis depletion is live, not forced HP.'};
}
