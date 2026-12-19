// VOXEL_RACE_COURSE_PROOF=1 node bench/run.mjs clean desktop|touch
// Add VOXEL_RACE_SIGNATURE=1, VOXEL_RACE_SCENERY=1, VOXEL_REDUCED_MOTION=1 as appropriate.
// VOXEL_RACE_ABILITIES=1 checks real activation with scripted charging; VOXEL_RACE_ONLY limits course IDs.
// Only exact local test mode is instrumented; reports identify scripted placements.
// Local Chrome regression. Instrumentation is appended only to loopback module responses.
export const raceCourseProofSource = '\nwindow.raceCourseProof={get race(){return racingCtrl},get car(){return vehicles.car},get scene(){return scene}};';
const modes={ridge:'Touge',aurora:'Hyperloop'};
const cars=['ferrari458','porsche911','mclaren','aventador','conceptx'];
const authoredGates={apex_gp:10,neon_tokyo:10,harbor_drift:10,skyline_hyper:10,ridge:11,aurora:8,lantern_market:11};
const ids=['apex_gp','neon_tokyo','harbor_drift','skyline_hyper','ridge','aurora','lantern_market'];
const modal=id=>'document.getElementById('+JSON.stringify(id)+')?.classList.contains("open")';
const timer='document.getElementById("race-time-val").textContent';
const assert=(pass,message)=>{if(!pass)throw Error(message);};

function installGateProof() {
  const {race,car}=window.raceCourseProof;
  window.raceProofCourse=async(kind)=>{
    const {track}=race, path=race.getTrackSplinePoints();
    if(kind==='baseline'||kind==='compare'){
      const {paceKey,ghostRecordKey}=await import('/js/race-pace.js');
      const carId=car.spec.id;
      const classic=[ghostRecordKey(track.id,carId),paceKey(track.id,carId,'Grand Prix',0),paceKey(track.id,carId,'Grand Prix',1)];
      if(kind==='baseline'){
        const splits=track.points.map((_,i)=>(i+1)*4);
        const values=[[[0,1,1,1,0],[8,2,2,2,0]],splits,splits].map(value=>JSON.stringify(value));
        classic.forEach((key,i)=>localStorage.setItem(key,values[i]));
        window.raceProofRecords={classic,values};
        return {car:carId};
      }
      const {values}=window.raceProofRecords;
      return {classicUnchanged:classic.every((key,i)=>localStorage.getItem(key)===values[i]),
        signaturePace:[0,1].some(lap=>!!localStorage.getItem(paceKey(track.id,carId,'Grand Prix',lap,'signature')))};
    }
    if(kind==='path'){
      let maxStep=0;
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i];
        if(!a.every(Number.isFinite)||!b.every(Number.isFinite))throw Error('Non-finite path');
        maxStep=Math.max(maxStep,Math.hypot(a[0]-b[0],a[1]-b[1]));
      }
      return {gates:track.points.length,samples:path.length,maxStep,width:track.width};
    }
    const [{circuitPoints},T]=await Promise.all([import('/js/circuit-bed.js'),import('three')]);
    const points=circuitPoints(track,T).slice(0,-1);
    async function chargeAbility(wantsCourse){
      const [{TRACK_SIGNATURES,carSignature},{shiftLane},{marketShiftLane},{RACE_TRACKS}]=await Promise.all([
        import('/js/race-signatures.js'),import('/js/track-rewards.js'),import('/js/market-racing.js'),import('/js/racing-mode.js')]);
      const rule=TRACK_SIGNATURES[track.id],courseIndex=RACE_TRACKS.findIndex(t=>t.id===track.id);
      for(let n=0;n<track.points.length&&!race.locked;n++){
        const p=race.nextCheckpoint,k=track.points.indexOf(p);
        const lane=track.id==='lantern_market'?marketShiftLane(k):shiftLane(k,track.points.length,track.width,courseIndex);
        const skipCourse=!wantsCourse&&k===rule.gate;
        const {pos,tangent,right}=prepare(p,2.5,{center:lane?.center||0,speed:32,braking:skipCourse});
        car.pos.copy(pos).addScaledVector(right,lane?.center||0).addScaledVector(tangent,2.5);
        race.update(.28,0,car,false);
        const s=race.signatureState;
        if(s?.charge===2&&s.trackReady===wantsCourse){
          return {name:wantsCourse?rule.name:carSignature(car.spec.id).ability.name,gate:k,state:s,car:car.spec.id};
        }
      }
      return {missing:wantsCourse?'course':'car',state:race.signatureState};
    }
    if(kind==='course'||kind==='car')return chargeAbility(kind==='course');
    function prepare(p,back,{center=0,speed=0,braking=false}={}){
      const [x,z,y]=p,pos=new T.Vector3(x,y,z);
      let idx=0;
      const distance=p=>Math.hypot(p.x-x,p.z-z);
      for(let i=1;i<points.length;i++)if(distance(points[i])<distance(points[idx]))idx=i;
      const tangent=points[(idx+1)%points.length].clone().sub(points[(idx-1+points.length)%points.length]);
      tangent.y=0;tangent.normalize();
      const right=new T.Vector3(-tangent.z,0,tangent.x);
      car.speed=speed;car.yaw=car.travelYaw=Math.atan2(-tangent.x,-tangent.z);
      car._splineIdx=idx;car.airVy=0;car.braking=braking;car.steer=0;car.boosting=false;
      car.pos.copy(pos).addScaledVector(right,center).addScaledVector(tangent,-back);
      race.update(.025,0,car,false);
      return {pos,tangent,right};
    }
    if(kind==='stage'){
      const p=race.nextCheckpoint;
      prepare(p,5);
      window.raceProofGate=p;
      return true;
    }
    let progress=0;
    const cap=track.points.length*track.laps+2;
    while(!race.locked&&progress<cap){
      const p=race.nextCheckpoint,{pos,tangent}=prepare(p,2.5);
      car.pos.copy(pos).addScaledVector(tangent,2.5);
      race.update(race.rules==='signature'?.48:.13,0,car,false);
      if(race.nextCheckpoint===p&&!race.locked)throw Error('Live checkpoint refused forward crossing on '+track.id);
      progress++;
    }
    return {progress};
  };
}

export async function proveRaceCourses({call,evaluate,wait,press,shot,waitFor,touch,signature,reduced,scenery,abilities,only}){
  const rows=[];
  const chosen=only?only.split(',').map(id=>id.trim()).filter(Boolean):ids;
  assert(chosen.length&&new Set(chosen).size===chosen.length&&chosen.every(id=>ids.includes(id)),'Invalid course subset');
  const variants=new Set();
  const live='window.raceCourseProof';
  const realMove=async(exerciseGate=false)=>{
    const before=await evaluate(live+'.car.pos.toArray()');
    const distance='Math.hypot('+live+'.car.pos.x-('+before[0]+'),'+live+'.car.pos.z-('+before[2]+'))';
    let moved;
    if(touch){
      const point=await evaluate('(()=>{const n=document.getElementById("touch-joy"),r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,drag:r.height*.4,usable:r.width>0&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}})()');
      assert(point.usable,'Touch throttle not reachable');
      const {x,y,drag}=point;
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      try{
        await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-drag}]});
        if(exerciseGate)await waitFor(live+'.race.nextCheckpoint!==window.raceProofGate',65);
        else await waitFor(distance+'>1&&'+live+'.car.speed>1',65);
        moved=await evaluate(live+'.car.pos.toArray()');
      }finally{await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    }else{
      const send=type=>call('Input.dispatchKeyEvent',{type,key:'w',code:'KeyW',windowsVirtualKeyCode:87});
      await send('keyDown');
      try{
        if(exerciseGate)await waitFor(live+'.race.nextCheckpoint!==window.raceProofGate',65);
        else await waitFor(distance+'>1&&'+live+'.car.speed>1',65);
        moved=await evaluate(live+'.car.pos.toArray()');
      }finally{await send('keyUp');}
    }
    const dist=Math.hypot(moved[0]-before[0],moved[2]-before[2]);
    assert(dist>.10,'Input increased speed but did not move car');
    return Math.round(dist*100)/100;
  };
  const sceneProof=()=>evaluate('(()=>{ const {race,scene}=raceCourseProof; const trail=scene.getObjectByName("Pixel Shift trail"),props=trail?.parent; '+
    'const arch=scene.getObjectByName("Racing checkpoint arch"); let meshes=0,instances=0; props?.traverse(n=>{if(n.isMesh){meshes++;instances+=n.isInstancedMesh?n.count:1;}}); '+
    'return {props:props?.children.length||0,meshes,instances,bots:race.bots.length,arch:!!arch?.visible,archCount:scene.children.filter(n=>n.name==="Racing checkpoint arch").length,reduced:race.reducedMotion,rules:race.rules,signature:race.signatureState??null};})()');
  const setup=async(id,format,useSignature,carIndex)=>{
    await waitFor(modal('race-select-modal'));
    const cfg=await evaluate('('+((id,format,signature,carIndex)=>{
      const mode=document.getElementById('race-format');
      mode.value=format;mode.dispatchEvent(new Event('change',{bubbles:true}));
      const rule=document.getElementById('race-ruleset');
      if(signature&&(!rule||!Array.from(rule.options).some(o=>o.value==='signature')))return false;
      let classicHeight=null;
      if(rule){
        if(signature){
          rule.value='classic';rule.dispatchEvent(new Event('change',{bubbles:true}));
          classicHeight=document.getElementById('track-'+id)?.getBoundingClientRect().height??null;
        }
        rule.value=signature?'signature':'classic';rule.dispatchEvent(new Event('change',{bubbles:true}));
      }
      const car=document.getElementById('race-car');
      if(carIndex!==null){car.value=String(carIndex);car.dispatchEvent(new Event('change',{bubbles:true}));}
      const card=document.getElementById('track-'+id);
      card?.scrollIntoView({block:'center'});
      const badge=card?.querySelector('.race-track-perk'),detail=card?.querySelector('small');
      const visible=node=>Boolean(node&&getComputedStyle(node).display!=='none'&&node.getBoundingClientRect().height>0);
      return card?{card:card.innerText,car:document.getElementById('race-rules').textContent,
        accessible:card.getAttribute('aria-label'),classicHeight,height:card.getBoundingClientRect().height,
        compact:matchMedia('(pointer:coarse),(max-height:500px)').matches,badge:badge?.textContent??null,
        badgeVisible:visible(badge),badgeFits:Boolean(badge&&badge.scrollWidth<=badge.clientWidth+1),detailVisible:visible(detail)}:null;
    }).toString()+')('+[id,format,useSignature,carIndex].map(v=>JSON.stringify(v)).join(',')+')');
    assert(cfg,id+' course/ruleset missing from picker');
    await press('track-'+id);
    await waitFor(live+'.race?.track?.id==='+JSON.stringify(id)+'&&'+live+'.race.active&&!'+live+'.race.locked&&parseFloat('+timer+')>0',300);
    return cfg;
  };
  const gateHelper='('+installGateProof.toString()+')();';
  const runProof=kind=>evaluate(gateHelper+' window.raceProofCourse('+JSON.stringify(kind)+')');
  const scriptedFinish=()=>runProof('finish');
  const fire=async()=>{
    if(touch)await press('race-shift');
    else for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,code:'KeyF',key:'f',windowsVirtualKeyCode:70});
  };
  const activate=async(kind,id)=>{
    const charged=await runProof(kind);
    assert(charged.name,id+' could not charge '+kind+' ability: '+JSON.stringify(charged));
    const label='document.getElementById("race-shift").getAttribute("aria-label")';
    assert((await evaluate(label)).includes(charged.name),id+' HUD is missing '+charged.name);
    await waitFor('document.getElementById("race-shift").dataset.state==="ready"',40);
    await fire();
    await waitFor(live+'.race.signatureState.active==='+JSON.stringify(charged.name),18);
    await fire();
    assert(await evaluate(live+'.race.signatureState.uses===1'),id+' duplicate activation');
    return charged;
  };
  await press('btn-start-racing');
  await waitFor(modal('race-select-modal'));
  if(abilities)assert(signature&&await evaluate('document.getElementById("race-ruleset")?.value==="classic"'),'Signature proof requires visibly default Classic');
  const cards=await evaluate('Array.from(document.querySelectorAll("#race-track-list .race-track-btn"),n=>n.id.slice(6))');
  assert(cards.length===ids.length&&ids.every(id=>cards.includes(id)),'Expected exactly the seven known courses: '+JSON.stringify(cards));
  await shot('race-course-picker');
  for(const id of chosen){
    const useSignature=signature;
    const format=signature?'Grand Prix':modes[id]||'Grand Prix';
    const carIndex=abilities?ids.indexOf(id)%cars.length:null;
    const chooser=await setup(id,format,useSignature,carIndex);
    if(useSignature){
      assert(chooser.badge&&chooser.accessible?.includes(chooser.badge.slice(6)),id+' Signature information not accessible');
      assert(chooser.compact?chooser.badgeVisible&&chooser.badgeFits&&!chooser.detailVisible:!chooser.badgeVisible&&chooser.detailVisible,
        id+' wrong Signature description/compact perk presentation: '+JSON.stringify(chooser));
      if(chooser.compact)assert(chooser.classicHeight!==null&&Math.abs(chooser.height-chooser.classicHeight)<=1,
        id+' compact perk changed track button height: '+JSON.stringify(chooser));
    }else assert(!chooser.badge,id+' Classic card unexpectedly has a Signature perk');
    const before=await sceneProof();
    if(abilities){
      const baseline=await runProof('baseline');
      assert(baseline.car===cars[carIndex],id+' actual car mismatches picker choice');
      assert(await evaluate('!!'+live+'.scene.getObjectByName("Signature road diamond")'),id+' missing rendered Signature gate cue');
    }
    assert(before.arch&&before.archCount===1&&before.meshes>0,id+' missing rendered checkpoint/route');
    assert(before.reduced===reduced,id+' motion media query not respected by controller');
    if(signature)assert(before.rules===(useSignature?'signature':'classic'),id+' wrong active ruleset');
    if(useSignature)assert(before.signature&&before.signature.uses===0,id+' missing clean Signature session');
    const path=await evaluate(gateHelper+' window.raceProofCourse("path")');
    assert(path.gates===authoredGates[id],id+' authored gate count changed: '+path.gates+' != '+authoredGates[id]);
    assert(path.samples>=90&&path.maxStep>0&&path.maxStep<path.width,id+' disconnected gameplay path: '+JSON.stringify(path));
    const tag=await evaluate('(()=>{const {scene}=raceCourseProof,groups=[];scene.traverse(o=>{if(o.name.startsWith("Course scenery: "))groups.push(o);});const o=groups[0];return o?{id:o.userData.courseId,style:o.userData.styleId,count:o.children.length,groups:groups.length,kinds:o.userData.landmarkKinds}:null;})()');
    if(scenery||tag){
      assert(tag?.id===id&&tag.style&&tag.count>0&&tag.groups===1&&!variants.has(tag.style),id+' missing/repeated scenery or previous course group leaked');
      variants.add(tag.style);
    }
    before.landmark=tag;
    await shot(id+'-reveal');
    const gridInputM=await realMove();
    await press('btn-quick-pause');
    await waitFor(modal('quick-pause-modal'));
    const stopped=await evaluate(timer);
    await wait(850);
    assert(stopped===await evaluate(timer),id+' race clock advanced under pause');
    await press('qp-resume');
    await waitFor('!'+modal('quick-pause-modal')+'&&'+timer+'!=='+JSON.stringify(stopped));

    let drivenGateM=null;
    if(id==='apex_gp'){
      await evaluate(gateHelper+' window.raceProofCourse("stage")');
      drivenGateM=await realMove(true);
      await shot(id+'-real-input-gate');
    }
    const courseAbility=abilities?await activate('course',id):null;
    if(courseAbility){
      assert(chooser.card.includes(courseAbility.name),id+' picker misses named course perk');
      await shot(id+'-course-ability');
    }
    const finish=await scriptedFinish();
    assert(finish.progress>0,id+' could not advance scripted gates');
    await waitFor(modal('race-result-modal'));
    await shot(id+'-result');
    await press('race-play-again');
    await waitFor(live+'.race?.track?.id==='+JSON.stringify(id)+'&&'+live+'.race.active&&!'+live+'.race.locked&&'+live+'.scene.getObjectByName("Racing checkpoint arch")?.visible&&!'+modal('race-result-modal')+'&&parseFloat('+timer+')>0',300);
    const again=await sceneProof();
    assert(again.archCount===1&&['props','meshes','instances','bots'].every(k=>before[k]===again[k]),
      id+' race-owned scene counts changed on rematch: '+JSON.stringify({before,again}));
    if(useSignature)assert(again.signature?.uses===0&&!again.signature?.active,id+' Signature run state leaked into rematch');
    const carAbility=abilities&&ids.indexOf(id)<cars.length?await activate('car',id):null;
    if(carAbility){
      assert(chooser.car.includes(carAbility.name),id+' picker misses named car perk');
      await shot(id+'-car-ability');
    }
    await scriptedFinish();
    await waitFor(modal('race-result-modal'));
    const records=abilities?await runProof('compare'):null;
    if(records)assert(records.classicUnchanged&&records.signaturePace,id+' Classic records changed or Signature pace missing');
    rows.push({id,format,rules:useSignature?'signature':'classic',gridInputM,drivenGateM,
      scriptedGates:finish.progress,path,before,rematch:again,courseAbility,carAbility,records});
    console.error('Course proof passed: '+id+' / '+format+' / '+(useSignature?'Signature':'Classic'));
    if(id!==chosen.at(-1))await press('race-change-track');
  }
  return {courses:rows,touchEmulation:touch,reducedMotion:reduced,signature,sceneryRequired:scenery,abilities:!!abilities,
    scripted:'Course finishes and the Apex gate approach position are scripted; all picker clicks and throttle are CDP keyboard/pointer or touch input. This is not an unscripted full race.'};
}
