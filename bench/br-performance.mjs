import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const meridianSites={
  'east-approach':[154.5,104.5,-Math.PI/2],
  'east-look':[181.5,104.5,-Math.PI/2],
  'east-district':[255.5,104.5,-Math.PI/2]
};
const seed=2028,crowdScale=.74;
const crowdPositions=[[14,-2],[14,2],[17,-2],[17,2],[20,-2],[20,2],[23,-2],[23,2],[26,-2],[26,2],[29,-2],[29,2]];

export function readCrowdCount(value,map){
  if(!value)return 0;
  if(map!=='cheminecraft'||!['29','33'].includes(value))throw Error('Crowd fixture requires Meridian and count 29 or 33');
  return +value;
}

function substitute(source,before,after){
  if(source.split(before).length!==2)throw Error('Missing unique crowd fixture anchor: '+before);
  return source.replace(before,after);
}

export function brPerfBotCountFixture(source,count){
  if(count===0||count===29)return source;
  if(count!==33)throw Error('Unsupported test-only robot count');
  return substitute(source,'botSys.spawnMatchBots(29, seed, mapCfg,true);','botSys.spawnMatchBots(33, seed, mapCfg,true);');
}

export function brPerfFixture(source,map,crowd=0,warmup=false,forceHDR=false){
  if(map==='cheminecraft'){
    const entry='const seed=1+Math.floor(Math.random()*99999);';
    if(source.split(entry).length!==2)throw Error('Cannot pin Meridian fixture match seed');
    source=source.replace(entry,'const seed='+seed+';');
  }
  if(crowd)source=substitute(source,'const brFrameBudget=createBrFrameBudget();',
    'const brFrameBudget={scale:'+crowdScale+',reset:()=>false,observe:()=>false};');
  return source+'\n'+brPerfSource+(warmup?'\n'+warmupSource:'')+
    (forceHDR?'\napplyQuality(preset(2,compactDevice),true);':'');
}

const warmupSource=`
window.veBRWarmup=[];
window.veBRCheckRematch=()=>{
  const result=document.getElementById("br-result-modal"),intro=document.getElementById("intro-overlay");
  brMatch.hurtPlayer(10000,false,state.px+1,state.pz,"REMATCH TEST","");
  const resultOpened=result.classList.contains("open"),play=document.getElementById("br-play-again");
  play.click();play.click();
  return {resultOpened,resultClosed:!result.classList.contains("open"),loading:intro.classList.contains("is-loading")&&!intro.classList.contains("hidden"),
    inputBlocked:blocked()&&!canBrFire(),launchHeld:brLaunchGate.pending,phase:brMatch.phase};
};
window.veBRRematchReady=()=>{
  const intro=document.getElementById("intro-overlay");
  return brMatch.phase==="plane"&&!brLaunchGate.pending&&!blocked()&&intro.classList.contains("hidden")&&!intro.classList.contains("is-loading");
};
{
  const unwrapped=renderer.render;
  renderer.render=function renderWithWarmupProof(s,c){
    const sample=s===scene&&s.getObjectByName('East Quay render warmup');
    if(!sample)return unwrapped.call(this,s,c);
    const before=[...camera.position.toArray(),...camera.quaternion.toArray()];
    const loader=document.querySelector('#intro-overlay');
    const proof={loader:loader.classList.contains('is-loading')&&!loader.classList.contains('hidden'),
      starting:brMatch.phase==='plane'&&brMatch.zone.waitLeft===35, detached:c!==camera,
      pipeline:composer?'hdr':'native',targetCorrect:composer?this.getRenderTarget()===composer.readBuffer:this.getRenderTarget()===null,
      skins:sample.children.filter(o=>o.isSkinnedMesh).map(o=>o.material.name),
      eye:sample.children.some(o=>o.isMesh&&!o.isSkinnedMesh&&o.material.name==="Mil_Suit_R5_Head"),
      opaqueAndGlass:sample.children.filter(o=>!o.isSkinnedMesh&&!o.isInstancedMesh&&o.material.name!=="Mil_Suit_R5_Head").map(o=>o.material.name),
      fitting:sample.children.some(o=>o.isInstancedMesh&&o.receiveShadow&&!!o.instanceColor),
      programsBefore:this.info.programs.length};
    const result=unwrapped.call(this,s,c);
    proof.programsAfter=this.info.programs.length;
    proof.cameraUntouched=before.every((n,i)=>n===[...camera.position.toArray(),...camera.quaternion.toArray()][i]);
    veBRWarmup.push(proof);return result;
  };
}`;

const brPerfSource=`
window.veBRPerf=(()=>{
  const data={events:[],shots:[],frames:[],cpu:[],matchCpu:[],calls:[],triangles:[],dprs:[],bots:[]};
  let last=0,crowdOn=false;
  const clip=new THREE.Vector3();
  const canvas=renderer.domElement,attack=document.getElementById('t-atk');
  function event(e){
    if(e.target!==canvas&&e.target!==attack)return;
    if(e.isTrusted&&brMatch?.phase==='combat')data.events.push([e.type,e.timeStamp,performance.now()]);
  }
  for(const type of ['pointerdown','pointerup','mousedown','mouseup'])window.addEventListener(type,event,true);
  const render=renderer.render;
  renderer.render=function(...args){
    // Isolate the main scene, not the compositor's fullscreen passes.
    const now=performance.now(),watch=brMatch?.phase==='combat'&&args[0]===scene;
    if(watch){if(last)data.frames.push(now-last);last=now;}
    const result=render.apply(this,args);
    if(watch){
      data.cpu.push(performance.now()-now);
      data.calls.push(this.info.render.calls);data.triangles.push(this.info.render.triangles);
      data.dprs.push(this.getPixelRatio());
      if(data.cpu.length%8===1){
        let alive=0,near=0,visible=0,close=0,inView=0,working=0;
        for(const b of brMatch.bots){
          if(!b.alive)continue;
          alive++;
          if(b.rig.root.visible)visible++;
          if(b.aboard)continue;
          const d2=(b.pos.x-state.px)**2+(b.pos.z-state.pz)**2;
          if(d2<=135**2)near++;
          if(crowdOn&&!b.skydiving&&d2<=42**2){
            close++;
            if(b.target)working++;
            if(b.rig.root.visible){
              clip.copy(b.pos);clip.y+=1;clip.project(camera);
              if(Math.abs(clip.x)<=1&&Math.abs(clip.y)<=1&&Math.abs(clip.z)<=1)inView++;
            }
          }
        }
        data.bots.push({alive,near,visible,close,inView,working});
      }
    }
    return result;
  };
  function instrument(){
    const eject=brMatch.ejectFromPlane;
    brMatch.ejectFromPlane=quick=>{
      if(!quick)return eject(quick);
      const random=Math.random;Math.random=()=>.18;
      try{return eject(quick);}finally{Math.random=random;}
    };
    const fire=brMatch.fireActiveWeapon;
    brMatch.fireActiveWeapon=(...args)=>{
      const start=performance.now(),fired=fire(...args);
      if(fired)data.shots.push([start,performance.now()]);
      return fired;
    };
    return true;
  }
  function clear(){for(const a of Object.values(data))a.length=0;last=0;}
  function pose(){
    const out={x:state.px,y:state.py,z:state.pz,yaw:state.yaw,pitch:state.pitch,hp:brMatch.loadout.hp,phase:brMatch.phase};
    if(crowdOn)Object.assign(out,{zonePhase:brMatch.zone.phase,shrinking:brMatch.zone.shrinking});
    return out;
  }
  function place(x,z,yaw){
    if(activeBrMap.id!=='cheminecraft'||brMatch.phase!=='combat'||state.mode!=='foot')throw Error('Meridian fixture requires a live on-foot match');
    const floor=brPackedFloor(x,z,22);
    if(floor!==20)throw Error('Expected Meridian street at y=20, got '+floor+' at '+[x,z]);
    Object.assign(state,{px:x,py:floor+.12,pz:z,yaw,pitch:-.02,vx:0,vy:0,vz:0,camFirstPerson:true});
    updateCamera(0);
    return pose();
  }
  async function crowd(count){
    const bots=brMatch.bots;
    if(bots.length!==count)throw Error('Expected '+count+' live scene actors, got '+bots.length);
    const ready=await Promise.all(bots.map(b=>b.rig.ready));
    if(ready.includes(false))throw Error('Crowd rig did not load');
    place(154.5,104.5,-Math.PI/2);
    const slots=${JSON.stringify(crowdPositions)},placed=[];
    let rng=0xdec032;
    Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
    for(const [i,b] of bots.entries()){
      const slot=i<8?slots[i]:i>=29?slots[i-29+8]:null;
      const x=slot?state.px+slot[0]:b.landingX,z=slot?state.pz+slot[1]:b.landingZ;
      const floor=slot?brPackedFloor(x,z,22):b.landingY;
      if(slot&&floor!==20)throw Error('Crowd slot is off supported road: '+[x,z,floor]);
      if(slot)placed.push({id:b.id,x,y:floor,z});
      const yaw=slot?Math.PI/2+.05*Math.sign(slot[1]):b.yaw;
      Object.assign(b,{alive:true,hp:1000,maxHp:1000,aboard:false,skydiving:false,vy:0,floor,yaw,
        cellX:undefined,cellZ:undefined,hitFlash:0,collapse:0,kick:0,stride:0,poseDelay:0,target:null,
        aiTimer:.02*(i%6),fireCd:.7+.05*(i%5),engageDelay:.75});
      b.pos.set(x,floor,z);b.rig.root.rotation.y=yaw;b.rig.root.visible=Boolean(slot);b.rig.chute.visible=false;
    }
    // Remove fixture deaths as a variable; movement, damage, FX and AI remain live.
    brMatch.loadout.hp=brMatch.loadout.maxHp=1000;
    state.timeOfDay=.34;
    const update=brMatch.update;
    brMatch.update=(...args)=>{
      const at=performance.now(),result=update(...args);
      data.matchCpu.push(performance.now()-at);
      return result;
    };
    crowdOn=true;
    return {expected:count,placed,healthReserve:1000,fixedSceneScale:${crowdScale},activeSimulation:true};
  }
  return {data,clear,instrument,pose,place,crowd,noLock(){canvas.requestPointerLock=undefined},get dpr(){return renderer.getPixelRatio()},get phase(){return brMatch?.phase},get mode(){return state.mode}};
})();
`;

const percentile=(s,p)=>{
  const arr=s.slice().sort((a,b)=>a-b);
  return +(arr[Math.max(0,Math.min(arr.length-1,Math.ceil(arr.length*p)-1))]??0).toFixed(1);
};
const median=s=>percentile(s,.50);
function summarize(site,start,end,s){
  const bot=(key,p)=>percentile(s.bots.map(item=>item[key]),p);
  return {
    site,start,end,fixturePlacement:site!=='drop',frameCount:s.frames.length,
    p50:median(s.frames),p95:percentile(s.frames,.95),p99:percentile(s.frames,.99),
    longFrames:s.frames.filter(n=>n>50).length,over100ms:s.frames.filter(n=>n>100).length,
    renderCpuP95:percentile(s.cpu,.95),medianDrawCalls:median(s.calls),medianTriangles:median(s.triangles),
    dpr:s.dprs.at(-1),dprRange:[Math.min(...s.dprs),Math.max(...s.dprs)],
    nearbyBotsMedian:bot('near',.5),nearbyBotsMax:bot('near',1),visibleBotsMedian:bot('visible',.5),
    aliveBotsMedian:bot('alive',.5)
  };
}

// VOXEL_BR_PERF=1 lets clean launcher QA profile without editing the staged runtime.
// Set VOXEL_BR_PERF_MAP=cheminecraft for both east approach posts, or set
// VOXEL_BR_PERF_SITE=drop|east-approach|east-look|east-district for a single probe.
// Set VOXEL_BR_PERF_CROWD=29 or 33 for a distinct fixed-scale lab comparison.
export async function measureBr({call,evaluate,wait,touch,seconds,errors}){
  const map=process.env.VOXEL_BR_PERF_MAP||'oldvale';
  if(!['oldvale','cheminecraft'].includes(map))throw Error('Unknown performance map '+map);
  const selection=process.env.VOXEL_BR_PERF_SITE;
  const crowd=readCrowdCount(process.env.VOXEL_BR_PERF_CROWD,map);
  if(crowd&&selection&&selection!=='crowd')throw Error('Crowd fixture cannot be combined with another site');
  const sites=crowd?['crowd']:selection?[selection]:map==='cheminecraft'?['east-approach','east-look']:['drop'];
  if(!crowd&&sites.some(site=>site!=='drop'&&(map!=='cheminecraft'||!Object.hasOwn(meridianSites,site))))throw Error('Unknown performance site '+selection);
  const folder=mkdtempSync(join(tmpdir(),'ve-br-perf-'));
  const id=name=>'document.getElementById('+JSON.stringify(name)+')';
  const point=target=>'(()=>{const r='+target+'.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()';
  const snapshot=async name=>{
    const shot=await call('Page.captureScreenshot',{format:'png'});
    writeFileSync(join(folder,name+'.png'),Buffer.from(shot.data,'base64'));
  };
  const press=async (target,hold=0)=>{
    const pt=await evaluate(point(target));
    if(touch){
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
      if(hold)await wait(hold);
      await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{
      await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...pt});
      if(hold)await wait(hold);
      await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...pt});
    }
  };
  const until=async expression=>{
    const end=Date.now()+80000;
    while(Date.now()<end){
      if(errors.length)throw Error(errors.join('\n'));
      if(await evaluate(expression))return;
      await wait(180);
    }
    await snapshot('failure');throw Error(folder+' timed out: '+expression);
  };
  await until('typeof veBRPerf!=="undefined"');
  await press(id('btn-start'));
  await until(id('br-map-modal')+'.classList.contains("open")');
  await press(id('br-map-'+map));
  await until('veBRPerf.phase==="plane"');
  const warmup=process.env.VOXEL_BR_WARMUP==='1'?await evaluate('veBRWarmup'):null;
  if(warmup){
    const proof=warmup[0];
    if(warmup.length!==1||!proof.loader||!proof.starting||!proof.detached||!proof.targetCorrect||!proof.cameraUntouched||
      (process.env.VOXEL_BR_WARMUP_HDR==='1'&&proof.pipeline!=='hdr')||
      !proof.eye||!proof.fitting||proof.skins.length!==3||!['paint','silver','rubber','glass','license','logo','tex_shiny'].every(name=>proof.opaqueAndGlass.includes(name)))
      throw Error('Missing East Quay warmup coverage '+JSON.stringify(warmup));
    await until('!document.querySelector("#intro-overlay").classList.contains("is-loading")');
  }
  await evaluate('veBRPerf.instrument()');
  if(!touch)await evaluate('veBRPerf.noLock()');
  await press(id('br-quickdrop-btn'));
  await until('veBRPerf.phase==="combat"&&veBRPerf.mode==="foot"&&!document.body.classList.contains("br-in-plane")');
  const samples=[];
  let crowdFixture=null;
  for(const site of sites){
    if(crowd){
      await evaluate('veBRPerf.place('+meridianSites['east-approach'].join(',')+')');
      await wait(2200);
      crowdFixture=await evaluate('veBRPerf.crowd('+crowd+')');
      await wait(1200);
    }else{
      if(site!=='drop')await evaluate('veBRPerf.place('+meridianSites[site].join(',')+')');
      await wait(2200);
    }
    const start=await evaluate('veBRPerf.pose()');
    await evaluate('veBRPerf.clear()');
    await wait(Math.max(3,seconds)*1000);
    const frames=await evaluate('veBRPerf.data'),end=await evaluate('veBRPerf.pose()');
    if(!frames.frames.length||end.phase!=='combat')throw Error('Lost playable live match during '+site);
    const sample=summarize(site,start,end,frames);
    if(crowd){
      const stat=(key,p)=>percentile(frames.bots.map(b=>b[key]),p);
      Object.assign(sample,{expectedBots:crowd,aliveBotsMin:stat('alive',0),
        closeActiveBotsMedian:stat('close',.50),closeOnscreenBotsMedian:stat('inView',.50),
        closeEngagedBotsMedian:stat('working',.50),matchUpdateCpuP95:percentile(frames.matchCpu,.95),
        worstFrameMs:percentile(frames.frames,1),meanFrameMs:+(frames.frames.reduce((a,b)=>a+b,0)/frames.frames.length).toFixed(1)});
      if(frames.bots.some(b=>b.alive!==crowd)||sample.closeActiveBotsMedian<crowdFixture.placed.length-1||
        sample.dprRange[0]!==sample.dprRange[1]||!frames.matchCpu.length||
        start.zonePhase!==0||end.zonePhase!==0||start.shrinking||end.shrinking){
        await snapshot('unqualified-crowd');throw Error('Unqualified crowd measurement '+JSON.stringify({sample,crowdFixture}));
      }
    }
    samples.push(sample);
    if(sites.length>1)await snapshot(site);
  }
  await evaluate('veBRPerf.clear()');
  await press(touch?id('t-atk'):'document.querySelector("#canvas-wrap canvas")',230);
  await wait(500);
  const first=await evaluate('veBRPerf.data');
  if(!first.events.length)throw Error('Did not dispatch actual gameplay input');
  if(!first.shots.length)throw Error('No starter action: '+JSON.stringify(first.events));
  const up=first.events.find(([type])=>type==='pointerup');
  const beforeRelease=Boolean(up&&first.shots[0][0]<up[2]);
  if(process.env.VOXEL_BR_ASSERT==='1'&&!beforeRelease)throw Error('Fire still depends on button release');
  await snapshot('playing');
  let rematch=null;
  if(process.env.VOXEL_BR_WARMUP_REMATCH==='1'){
    if(!warmup)throw Error('Rematch test requires VOXEL_BR_WARMUP=1');
    rematch=await evaluate('veBRCheckRematch()');
    if(!rematch.resultOpened||!rematch.resultClosed||!rematch.loading||!rematch.inputBlocked||!rematch.launchHeld||rematch.phase!=='ended')
      throw Error('Rematch result/loader/input state '+JSON.stringify(rematch));
    await until('veBRRematchReady()');
    await press(id('br-quickdrop-btn'));
    await until('veBRPerf.phase==="combat"');
    rematch.warmCount=await evaluate('veBRWarmup.length');
    rematch.quickdrop=true;
    if(rematch.warmCount!==2)throw Error('Expected exactly one warm pass for the rematch');
  }
  const {p50,p95,p99,frameCount,dpr,renderCpuP95,medianDrawCalls,medianTriangles,longFrames}=samples[0];
  return {
    folder,map,matchSeed:map==='cheminecraft'?seed:null,crowdFixture,warmup,rematch,samples,dpr,beforeRelease,frameCount,p50,p95,p99,
    renderCpuP95,medianDrawCalls,medianTriangles,longFrames,
    inputToFirstShot:+(first.shots[0][0]-first.events[0][1]).toFixed(1),
    eventHandlerToFirstShot:+(first.shots[0][0]-first.events[0][2]).toFixed(1),
    firstShotCost:+(first.shots[0][1]-first.shots[0][0]).toFixed(1),
    events:first.events.map(([type,ms])=>[type,+(ms-first.events[0][1]).toFixed(1)]),
    shots:first.shots.length
  };
}
