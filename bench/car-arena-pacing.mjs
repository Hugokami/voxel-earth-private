// Local, opt-in scene timing only. The launcher and trusted input stay in car-arena-proof.mjs.
// App source runs unchanged; bench/run may append arenaPacingSource only after byte verification.
function instrumentArenaScene(renderer,scene){
  const now=()=>performance.now();
  let run=null;
  const recordTasks=entries=>{
    if(run)for(const e of entries)if(e.startTime>=run.start)
      run.tasks.push({at:e.startTime-run.start,ms:e.duration});
  };
  const canObserve=typeof PerformanceObserver!=='undefined'&&
    PerformanceObserver.supportedEntryTypes?.includes('longtask');
  const observer=canObserve?new PerformanceObserver(list=>recordTasks(list.getEntries())):null;
  observer?.observe({type:'longtask'});

  const render=renderer.render;
  let rendering=false;
  renderer.render=function(...args){
    if(rendering||!run||scene!==args[0])return render.apply(this,args);
    rendering=true;
    const t=now(),elapsed=t-run.start,last=run.frames.at(-1);
    try{
      const result=render.apply(this,args);
      const cpu=now()-t;
      if(run.frames.length>=3600)throw Error('Arena sample exceeded 3600 frames');
      const {calls,triangles}=this.info.render;
      run.frames.push({at:elapsed,gap:last?elapsed-last.at:null,cpu,calls,triangles,
        dpr:this.getPixelRatio(),geometries:this.info.memory?.geometries??null,programs:this.info.programs?.length??null});
      // The adapter must be a cheap read of live game state, not a scene traversal.
      if(elapsed>=run.nextSample){
        run.nextSample=elapsed+100;
        const s=run.snapshot();
        const player=s?.player, rivals=s?.rivals;
        if(typeof s?.active!=='boolean'||!Number.isFinite(player?.x)||!Number.isFinite(player?.z)||
          !Array.isArray(rivals)||rivals.some(r=>typeof r.alive!=='boolean'||
            (r.alive&&(!Number.isFinite(r.x)||!Number.isFinite(r.z)))))
          throw Error('Arena performance adapter returned invalid live state');
        const live=rivals.filter(r=>r.alive);
        run.samples.push({at:elapsed,x:player.x,z:player.z,active:s.active,rivalSlots:rivals.length,
          live:live.length+1,nearby:live.filter(r=>Math.hypot(player.x-r.x,player.z-r.z)<=run.nearMeters).length,
          respawns:s.respawns??null,fx:s.fx?.visible??null,reduced:s.fx?.reducedMotion??null});
        if(run.settings===null)run.settings=s.settings??null;
      }
      return result;
    }finally{rendering=false;}
  };
  return {
    begin(label,snapshot,nearMeters){
      if(run)throw Error('Arena performance window already open');
      if(typeof snapshot!=='function'||!Number.isFinite(nearMeters)||nearMeters<=0)
        throw Error('Arena performance requires a snapshot function and positive cluster radius');
      // Discard observer entries left over from another named window.
      observer?.takeRecords();
      run={label,snapshot,nearMeters,start:now(),frames:[],samples:[],marks:[],tasks:[],nextSample:0,settings:null};
    },
    mark(name){
      if(!run)throw Error('No open Arena performance window');
      run.marks.push({name,at:now()-run.start});
    },
    end(){
      if(!run)throw Error('No open Arena performance window');
      if(observer)recordTasks(observer.takeRecords());
      const {label,nearMeters,start,frames,samples,marks,tasks,settings}=run;run=null;
      return {label,nearMeters,ms:now()-start,frames,samples,marks,settings,longTasks:canObserve?tasks:null};
    },
    cancel(){run=null;}
  };
}

export const arenaPacingSource='\nwindow.veArenaPacing=('+instrumentArenaScene.toString()+')(renderer,scene);\n';

const n=x=>+x.toFixed(1);
const finite=values=>values.filter(Number.isFinite);
function stats(values){
  const sorted=finite(values).sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const p=q=>n(sorted[Math.ceil(sorted.length*q)-1]);
  return {p50:p(.5),p95:p(.95),p99:p(.99),max:n(sorted.at(-1))};
}
const range=values=>{
  const valid=finite(values);
  return valid.length?[Math.min(...valid),Math.max(...valid)]:null;
};

export function summarizeArenaWindow(raw){
  const {frames,samples,marks,longTasks}=raw;
  if((frames?.length??0)<12||(samples?.length??0)<2)throw Error('Arena performance sample too short');
  if(samples.some(s=>!s.active||s.rivalSlots!==5))
    throw Error('Arena pacing requires an active six-slot match throughout the window');
  const gaps=finite(frames.map(f=>f.gap)),live=samples.map(s=>s.live),near=samples.map(s=>s.nearby);
  const hitches=frames.flatMap((f,i)=>f.gap>=50?[{
    at:n(f.at),ms:n(f.gap),precedingRenderCpuMs:n(frames[i-1].cpu),
    precedingPrograms:frames[i-1].programs,programs:f.programs
  }]:[]);
  const programs=frames.filter(f=>Number.isFinite(f.programs));
  return {
    label:raw.label,elapsedMs:n(raw.ms),frames:frames.length,sceneFrameMs:stats(gaps),
    hitches:{gte50:gaps.filter(value=>value>=50).length,gte100:gaps.filter(value=>value>=100).length,
      largest:hitches.sort((a,b)=>b.ms-a.ms).slice(0,5)},
    renderCpuMs:stats(frames.map(f=>f.cpu)),drawCalls:stats(frames.map(f=>f.calls)),
    triangles:stats(frames.map(f=>f.triangles)),residentGeometries:range(frames.map(f=>f.geometries)),dpr:range(frames.map(f=>f.dpr)),
    programs:programs.length?{start:programs[0].programs,end:programs.at(-1).programs,
      max:Math.max(...programs.map(f=>f.programs))}:null,
    settings:raw.settings,liveCars:range(live),nearbyRivals:{radiusM:raw.nearMeters,
      range:range(near),samplesWithThreeOrMore:near.filter(n=>n>=3).length,samples:near.length},
    respawns:range(samples.map(s=>s.respawns)),visibleFx:range(samples.map(s=>s.fx)),
    reducedMotion:[...new Set(samples.map(s=>s.reduced).filter(v=>typeof v==='boolean'))],
    path:{start:[n(samples[0].x),n(samples[0].z)],end:[n(samples.at(-1).x),n(samples.at(-1).z)],
      sampledDistanceM:n(samples.slice(1).reduce((m,s,i)=>m+Math.hypot(s.x-samples[i].x,s.z-samples[i].z),0))},
    marks:marks.map(m=>{const f=frames.find(f=>f.at>=m.at);
      return {name:m.name,atMs:n(m.at),nextSceneFrameMs:f?n(f.at-m.at):null};}),
    longTasks:longTasks?.map(task=>({at:n(task.at),ms:n(task.ms)}))??null
  };
}

// snapshotSource is a trusted bench JS *function expression*, not application/user text.
// exercise drives only native launcher/browser controls and may mark externally observed actions.
// Prefer one named window at a time; capture screenshots after stopping the sample.
export async function profileArenaWindow({evaluate,label,snapshotSource,exercise,nearMeters=10}){
  await evaluate('veArenaPacing.begin('+JSON.stringify(label)+',('+snapshotSource+'),'+JSON.stringify(nearMeters)+')');
  const mark=name=>evaluate('veArenaPacing.mark('+JSON.stringify(name)+')');
  let exercised,raw;
  try{exercised=await exercise({mark});raw=await evaluate('veArenaPacing.end()');}
  catch(err){await evaluate('veArenaPacing.cancel()').catch(()=>{});throw err;}
  return {exercised,...summarizeArenaWindow(raw)};
}
