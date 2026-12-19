import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const profiles={
  apex_gp:{target:23,gate:0,lead:0},
  lantern_market:{target:21,gate:2,lead:45},
  skyline_hyper:{target:31,gate:0,lead:0},
  harbor_drift:{target:24,gate:0,lead:0}
};
export const racePacingSource=`
window.veRacePacing=(()=>{
  const data={gaps:[],renders:[],calls:[],tris:[],speeds:[],dprs:[],programs:[],loads:[],tasks:[],fx:[]};
  const race=()=>racingCtrl,car=()=>vehicles.car;
  let record=false,last=0,origin=0,moved=0,previous=null,points=[],spec=null,marker=null,reached=null;
  let wheel=null,wheelFrames=0,wheelPeak=0;
  if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
    new PerformanceObserver(entries=>{
      if(record)for(const t of entries.getEntries())if(t.startTime>=origin)data.tasks.push({at:t.startTime-origin,ms:t.duration});
    }).observe({type:'longtask'});
  }
  const render=renderer.render;
  renderer.render=function(...args){
    const watched=record&&race()?.active&&args[0]===scene,now=watched?performance.now():0;
    if(watched){
      if(last)data.gaps.push([now-last,now-origin,data.renders.at(-1)||0,pendingMeshUploads.size,chunkBuildQueue.length]);
      last=now;const c=car();
      if(previous)moved+=Math.hypot(c.pos.x-previous[0],c.pos.z-previous[1]);
      previous=[c.pos.x,c.pos.z];data.speeds.push(c.speed);
    }
    const result=render.apply(this,args);
    if(watched){
      data.renders.push(performance.now()-now);data.calls.push(this.info.render.calls);
      data.tris.push(this.info.render.triangles);data.dprs.push(this.getPixelRatio());
      data.programs.push(this.info.programs?.length||0);
      if(!wheel?.parent&&data.renders.length%8===1)wheel=scene.getObjectByName('Race course wheel FX');
      if(wheel?.isInstancedMesh&&wheel.visible&&wheel.count){
        wheelFrames++;wheelPeak=Math.max(wheelPeak,wheel.count);
      }
      const c=car();
      if(marker&&c._splineIdx>=marker.index-2){
        const cross=(c.pos.x-marker.x)*marker.dx+(c.pos.z-marker.z)*marker.dz;
        if(cross>=0){reached={ms:now-origin,x:c.pos.x,z:c.pos.z,speedKph:c.speed*3.6,overshootM:cross};record=false;}
      }
      if(data.renders.length%45===1){
        data.loads.push({pending:pendingMeshUploads.size,queued:chunkBuildQueue.length,working:workerInFlight.size});
        data.fx.push({reduced:race().reducedMotion,rain:state.raining===true,boost:car().boosting===true,
          shift:document.getElementById('race-shift').dataset.state,
          wheelFx:wheel?.isInstancedMesh?{visible:wheel.visible,count:wheel.count}:null});
      }
    }
    return result;
  };
  const len=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  const at=i=>points[(i%points.length+points.length)%points.length];
  const yaw=(p,q)=>Math.atan2(p[0]-q[0],p[1]-q[1]);
  const angle=n=>Math.atan2(Math.sin(n),Math.cos(n));
  const step=(i,meters,sign=1)=>{
    for(let j=0;j<points.length&&meters>0;j++){
      const distance=len(at(i),at(i+sign));if(distance>meters)return i;
      meters-=distance;i+=sign;
    }
    return i;
  };
  function nearest(x,z){
    let index=0,dist=Infinity;
    for(let i=0;i<points.length;i++){
      const p=points[i],d=(p[0]-x)**2+(p[1]-z)**2;
      if(d<dist){dist=d;index=i;}
    }
    return {index,off:Math.sqrt(dist)};
  }
  function anchor(config){
    if(!race()?.active||race().locked)throw Error('Race must be live before positioning');
    spec=config;points=race().getTrackSplinePoints();
    if(points.length<40)throw Error('Missing detailed course centerline');
    const c=car(), gate=race().track.points[spec.gate];
    let index=nearest(gate[0],gate[1]).index;
    if(spec.lead)index=step(index,spec.lead,-1);
    const p=at(index),heading=yaw(p,at(index+2));
    // Sample the real road height. The fixture places once; subsequent travel is trusted input.
    const ref=gate[2]+4,y=getFloorUnder(p[0],p[1],ref);
    c.pos.set(p[0],y+.08,p[1]);c.yaw=c.travelYaw=heading;c.steer=0;c.airVy=0;c.speed=0;
    c._splineIdx=(index+points.length)%points.length;
    marker=null;reached=null;
    if(spec.markerM){
      const i=step(index,spec.markerM),before=at(i),after=at(i+1),length=len(before,after);
      if(i<=index||i>=points.length-1||length<=0)throw Error('No comparable course marker');
      let distanceM=0;
      for(let j=index;j<i;j++)distanceM+=len(at(j),at(j+1));
      marker={index:i,x:before[0],z:before[1],dx:(after[0]-before[0])/length,dz:(after[1]-before[1])/length,distanceM};
    }
    state.camFirstPerson=false;state.orbitYaw=heading;state.orbitPitch=.28;state.orbitDist=9.5;
    c.mesh.rotation.y=heading;updateCamera(0);
    return pose();
  }
  function pose(){
    const c=car(),p=nearest(c.pos.x,c.pos.z);
    return {track:race().track.id,car:c.spec.id,rivals:race().bots.length,locked:race().locked,
      x:c.pos.x,y:c.pos.y,z:c.pos.z,yaw:c.yaw,off:p.off,index:p.index,speed:c.speed};
  }
  function drive(){
    const p=pose(),c=car(),ahead=step(p.index,Math.max(11,c.speed*.53+9)),far=step(ahead,17);
    const wanted=yaw([p.x,p.z],at(ahead||p.index+1));
    const bend=Math.abs(angle(yaw(at(ahead),at(far))-yaw(at(p.index),at(ahead||p.index+1))));
    const desired=Math.max(14,spec.target-(bend>.23?Math.min(11,bend*15):0));
    return {...p,turn:angle(wanted-p.yaw),desired,reached:Boolean(reached)};
  }
  function begin(){
    for(const list of Object.values(data))list.length=0;
    moved=last=wheelFrames=wheelPeak=0;previous=wheel=reached=null;origin=performance.now();record=true;
  }
  function end(){record=false;return {data,moved,pose:pose(),graphics:{...graphics},composer:Boolean(composer),
    viewTier:renderPreset,viewLabel:getRenderRadii().label,marker,reached,
    wheelFx:{seen:Boolean(wheel),visibleFrames:wheelFrames,peakInstances:wheelPeak},
    reducedMotion:race().reducedMotion,lighting:state.timeOfDay};}
  const settings=level=>level==null?{...graphics}:preset(level,compactDevice);
  return {get active(){return Boolean(race()?.active&&!race().locked)},anchor,drive,pose,begin,end,settings};
})();
`;

const pct=(a,p)=>{
  const sorted=a.slice().sort((a,b)=>a-b);
  return +(sorted[Math.max(0,Math.ceil(sorted.length*p)-1)]??0).toFixed(1);
};
const range=values=>[Math.min(...values),Math.max(...values)];
const signed=(value,max)=>Math.max(-max,Math.min(max,value));

// VOXEL_RACE_PACING=1 enables only this clean launcher branch. Courses are
// selected by VOXEL_RACE_PACING_TRACKS (comma-separated). FX uses the actual
// reduced-motion media preference; baseline currently has no dedicated Racing toggle.
// Optionally select VOXEL_RACE_PACING_RULES=classic|signature, Graphics preset 0..4
// (VOXEL_RACE_PACING_TIER), and independent VIEW 0..3 (VOXEL_RACE_PACING_VIEW).
// VOXEL_RACE_PACING_MATCH=1 measures Alpine to the same ~190m route marker.
// FX particles-low/particles-full use the actual Graphics option; off uses reduced motion.
export async function measureRacePacing({call,evaluate,wait,navigate,touch,seconds,errors}){
  const requested=(process.env.VOXEL_RACE_PACING_TRACKS||'lantern_market,skyline_hyper').split(',');
  if(!requested.length||requested.some(track=>!Object.hasOwn(profiles,track)))throw Error('Unknown Racing performance course');
  const fx=process.env.VOXEL_RACE_PACING_FX||'on';
  if(!['on','off','particles-low','particles-full'].includes(fx))throw Error('Unknown Racing FX test setting');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:fx==='off'?'reduce':'no-preference'}]});
  const rules=process.env.VOXEL_RACE_PACING_RULES||'classic',tier=process.env.VOXEL_RACE_PACING_TIER,view=process.env.VOXEL_RACE_PACING_VIEW;
  const selectedCar=process.env.VOXEL_RACE_PACING_CAR??'0';
  if(!/^\d{1,2}$/.test(selectedCar))throw Error('Select a Racing vehicle by its zero-based picker index');
  const matched=process.env.VOXEL_RACE_PACING_MATCH==='1';
  const particles=fx==='particles-low'?'Low':fx==='particles-full'?'Full':null;
  if(!['classic','signature'].includes(rules))throw Error('Unrecognized Racing ruleset');
  if(tier!=null&&!/^[0-4]$/.test(tier))throw Error('VOXEL_RACE_PACING_TIER requires a Graphics preset 0–4');
  if(view!=null&&!/^[0-3]$/.test(view))throw Error('VOXEL_RACE_PACING_VIEW requires a View preset 0–3');
  if(matched&&!requested.includes('skyline_hyper'))throw Error('Matched distance currently requires Alpine as one of the tracks');
  if(tier!=null||view!=null||particles){
    if(view!=null)await evaluate('localStorage.setItem("ve_render_dist",'+JSON.stringify(view)+')');
    if(tier!=null||particles){
      const settings=await evaluate('veRacePacing.settings('+(tier??'null')+')');
      if(particles)settings.particles=particles;
      await evaluate('localStorage.setItem("ve_graphics_v1",'+JSON.stringify(JSON.stringify(settings))+')');
    }
    await navigate();
  }
  const paths=[],folder=mkdtempSync(join(tmpdir(),'ve-race-pacing-'));
  const id=name=>'document.getElementById('+JSON.stringify(name)+')';
  const box=target=>evaluate('(()=>{const r='+target+'.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width}})()');
  const snapshot=async name=>{
    const shot=await call('Page.captureScreenshot',{format:'png'});
    writeFileSync(join(folder,name+'.png'),Buffer.from(shot.data,'base64'));
  };
  const press=async target=>{
    await evaluate(target+'.scrollIntoView({block:"center"})');
    const {x,y}=await box(target);
    if(touch){
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{
      for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,x,y});
    }
  };
  const until=async (expression,label)=>{
    const end=Date.now()+80000;
    while(Date.now()<end){
      if(errors.length)throw Error(errors.join('\n'));
      if(await evaluate(expression))return;
      await wait(170);
    }
    await snapshot(label+'-failure');throw Error('Timed out '+label+' ('+folder+')');
  };
  for(const [i,track] of requested.entries()){
    if(i>0)await navigate();
    await until('typeof veRacePacing!=="undefined"',track+'-init');
    await press(id('btn-start-racing'));
    await until(id('race-select-modal')+'.classList.contains("open")',track+'-picker');
    const choice=await evaluate('(()=>{const mode='+id('race-format')+',car='+id('race-car')+',rules='+id('race-ruleset')+';mode.value="Grand Prix";mode.dispatchEvent(new Event("change"));car.selectedIndex='+Number(selectedCar)+';if(car.selectedIndex<0)return null;car.dispatchEvent(new Event("change"));if(rules){rules.value='+JSON.stringify(rules)+';rules.dispatchEvent(new Event("change"));return rules.value;}return "classic";})()');
    if(choice!==rules)throw Error('Selected Racing ruleset was unavailable '+rules);
    await press(id('track-'+track));
    await until('veRacePacing.active&&veRacePacing.pose().track==='+JSON.stringify(track),track+'-start');
    const config={...profiles[track],markerM:matched&&track==='skyline_hyper'?190:0};
    const anchor=await evaluate('veRacePacing.anchor('+JSON.stringify(config)+')');
    await wait(2200);
    const joy=touch?await box(id('touch-joy')):null;
    let touchActive=false,steers=0,steps=0,worstOff=0,held=new Set();
    async function setKeys(wanted){
      for(const [letter,type] of [...held].filter(k=>!wanted.has(k)).map(k=>[k,'keyUp'])
        .concat([...wanted].filter(k=>!held.has(k)).map(k=>[k,'keyDown']))){
        await call('Input.dispatchKeyEvent',{type,code:'Key'+letter,key:letter.toLowerCase(),windowsVirtualKeyCode:letter.charCodeAt(0)});
      }
      held=wanted;
    }
    await evaluate('veRacePacing.begin()');
    const end=Date.now()+Math.max(config.markerM?18:6,seconds)*1000;
    try{
      while(Date.now()<end){
        const pose=await evaluate('veRacePacing.drive()');
        if(pose.locked)throw Error('Race ended during measured drive at '+track);
        if(pose.reached)break;
        steps++;worstOff=Math.max(worstOff,pose.off);
        const throttle=pose.speed<pose.desired-.6?1:pose.speed>pose.desired+3.4?-.65:0;
        if(touch){
          const steer=-signed(pose.turn*1.8,.89),radius=joy.w*.29;
          if(Math.abs(steer)>.10)steers++;
          const y=joy.y-throttle*radius*.86,x=joy.x+steer*radius;
          await call('Input.dispatchTouchEvent',{type:touchActive?'touchMove':'touchStart',touchPoints:[{id:1,x,y}]});
          touchActive=true;
        }else{
          const wanted=new Set();
          if(throttle>0)wanted.add('W');else if(throttle<0)wanted.add('S');
          if(Math.abs(pose.turn)>.052){wanted.add(pose.turn>0?'A':'D');steers++;}
          await setKeys(wanted);
        }
        await wait(72);
      }
    }finally{
      if(touch&&touchActive)await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      if(!touch)await setKeys(new Set());
    }
    const {data,moved,pose,graphics,composer,reducedMotion,lighting,viewTier,viewLabel,marker,reached,wheelFx}=await evaluate('veRacePacing.end()');
    await snapshot(track);
    const gaps=data.gaps.map(g=>g[0]),renders=data.renders;
    const medianSpeedKph=+(pct(data.speeds,.5)*3.6).toFixed(1);
    if(gaps.length<20||moved<35||steps<8||!steers||pose.rivals!==7||reducedMotion!==(fx==='off')||
      (tier!=null&&graphics.level!==Number(tier))||(view!=null&&viewTier!==Number(view))||
      (particles&&graphics.particles!==particles)||((particles==='Low'||fx==='off')&&wheelFx.visibleFrames)||
      (config.markerM&&(!reached||reached.overshootM>5||medianSpeedKph<config.target*3.6*.84||medianSpeedKph>config.target*3.6*1.15)))
      throw Error('Unqualified drive '+JSON.stringify({folder,pose,moved,steers,steps,reducedMotion,viewTier,marker,reached,medianSpeedKph,wheelFx}));
    paths.push({track,anchor,finish:pose,distanceM:+moved.toFixed(1),controllerSteps:steps,steeringSteps:steers,
      worstCenterOffset:+worstOff.toFixed(1),medianSpeedKph,marker,reached,
      graphics,viewTier,viewLabel,composer,reducedMotion,lighting,wheelFx,dprRange:range(data.dprs),frames:gaps.length,
      p50:pct(gaps,.50),p95:pct(gaps,.95),p99:pct(gaps,.99),maxMs:pct(gaps,1),
      hitches:gaps.filter(g=>g>50).length,over100ms:gaps.filter(g=>g>100).length,
      renderCpuP95:pct(renders,.95),drawCalls:pct(data.calls,.5),triangles:pct(data.tris,.5),
      programs:range(data.programs),loadPeaks:Object.fromEntries(['pending','queued','working'].map(k=>[k,Math.max(...data.loads.map(s=>s[k]))])),
      longTasks:data.tasks,fxSamples:data.fx,slowGaps:data.gaps.filter(g=>g[0]>50).slice(0,14)
        .map(([ms,at,previousRender,pending,queued])=>({ms,at,previousRender,pending,queued}))});
  }
  const proof={folder,format:'Grand Prix',rules,camera:'chase',fxOption:fx,matchedAlpine:matched,
    drive:touch?'trusted CDP joystick touches':'trusted CDP keyboard throttle/brake/steering',
    fixturePositionsBeforeDrive:true,paths};
  writeFileSync(join(folder,'report.json'),JSON.stringify(proof,null,2));
  return proof;
}
