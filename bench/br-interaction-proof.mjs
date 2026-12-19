// Verification only: append to /js/main.js on the guarded, byte-verified local launcher.
export const brInteractionFixtureSource=`
window.veBrInteraction=(()=>{
  const entryId='br-vehicle-entry', door={x:142.5,y:28,z:-138.5,width:5};
  let target=null,ra=0,savedDestroyed=null;
  function ui(id){
    const el=document.getElementById(id),r=el?.getBoundingClientRect(),style=el&&getComputedStyle(el);
    const shown=Boolean(el&&!el.hidden&&r.width&&r.height&&style.visibility==='visible'&&style.display!=='none');
    const hit=shown?document.elementFromPoint(r.x+r.width/2,r.y+r.height/2):null;
    return {shown,label:el?.getAttribute('aria-label')||el?.textContent.trim()||'',copy:el?.textContent.trim()||'',
      reachable:Boolean(el&&hit&&(el===hit||el.contains(hit))),box:r?[r.x,r.y,r.width,r.height]:null};
  }
  const distance=v=>v?Math.hypot(v.pos.x-state.px,v.pos.z-state.pz):null;
  const m=new THREE.Matrix4();
  function panel(){
    const mesh=scene.getObjectByName('Sliding entry doors');
    if(!mesh)return {mesh:false,drawn:false,leaves:0};
    let leaves=0;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);const a=m.elements;
      // Ordinary door's centered, full-height sliding panel; skip posts, trim and header.
      if(Math.abs(a[12]-door.x)<door.width/2&&Math.abs(a[14]-door.z)<.04&&
        a[13]>door.y+1&&a[13]<door.y+2.4&&a[0]>.20&&a[5]>2&&a[10]>.11&&a[10]<.16)leaves++;
    }
    return {mesh:true,drawn:mesh.visible,leaves};
  }
  function snapshot(){return {
    phase:brMatch?.active?brMatch.phase:null,creative:Boolean(creativeSandbox?.active),racing:Boolean(racingCtrl?.active),
    mode:state.mode,ready:state.started&&!state.loading,paused:blocked(),position:[state.px,state.py,state.pz],
    range:distance(target),target:target?{name:target.name,type:target.type,destroyed:target.destroyed}:null,
    seated:target!==null&&state.mode!=='foot'&&currentVehicle()===target,
    entry:ui(entryId),oldEnter:ui('t-act'),manual:ui('door-action'),panel:panel(),
    normalDistance:state.pz-door.z
  };}
  function floor(x,z,ref){
    const h=getFloorUnder(x,z,ref);
    const dry=h>(activeCustomMap?.waterY??WATER_Y)+.45;
    return dry&&!boxCollidesWorld(x,h+.02,z,.28,1.72)?h:null;
  }
  function place(x,z,yaw,ref){
    if(!state.started||state.loading||state.mode!=='foot'||blocked()||
      !(brMatch?.phase==='combat'||creativeSandbox?.active))throw Error('Pose fixture must start on foot in an active map');
    const y=floor(x,z,ref);
    if(y===null||Math.abs(y-ref)>1.1)throw Error('Interaction anchor has no valid body clearance '+[x,z,ref,y]);
    releaseControls();
    Object.assign(state,{px:x,py:y+.02,pz:z,yaw,pitch:0,onGround:true,vx:0,vy:0,vz:0,slideTimer:0,flyMode:false});
    return [x,y,z];
  }
  function stageVehicle(){
    if(brMatch?.phase!=='combat')throw Error('Vehicle fixture needs live BR combat');
    const candidates=brMatch.vehicles.filter(v=>v.type==='car'&&!v.destroyed&&v.mesh?.visible);
    for(const v of candidates)for(let i=0;i<16;i++){
      const angle=i*Math.PI/8, dx=Math.sin(angle),dz=Math.cos(angle),at=r=>[v.pos.x+dx*r,v.pos.z+dz*r];
      const all=[...brMatch.vehicles,...vehicleList];
      if([2.8,4,5.25,6.5,8.3,9.5].some(r=>{
        const [x,z]=at(r),y=floor(x,z,v.pos.y);
        return y===null||Math.abs(y-v.pos.y)>.85||all.some(w=>w!==v&&!w.destroyed&&w.mesh?.visible&&Math.abs(w.pos.y-y)<5.5&&
          Math.hypot(w.pos.x-x,w.pos.z-z)<8);
      }))continue;
      const [x,z]=at(3.1);place(x,z,angle,v.pos.y);target=v;return snapshot();
    }
    throw Error('No valid authored vehicle corridor with a quiet foot approach');
  }
  function invalidTarget(value){
    if(!target)throw Error('Missing test vehicle');
    if(value){savedDestroyed=target.destroyed;target.destroyed=true;}
    else if(savedDestroyed!==null){target.destroyed=savedDestroyed;savedDestroyed=null;}
  }
  function stageDoor(delta=2.6,lateral=0,direction=0){
    place(door.x+lateral,door.z+delta,direction,door.y);return snapshot();
  }
  function voxelBarrier(lateral=0){
    const eye=new THREE.Vector3(state.px,state.py+.78,state.pz);
    const towards=new THREE.Vector3(door.x+lateral,door.y+.78,door.z+.16).sub(eye);
    const len=towards.length(),hit=traceVoxels(eye,towards.normalize(),len-.025);
    return {distance:len,hit:hit?.hit??null};
  }
  function sampleDoor(ms=1200){
    cancelAnimationFrame(ra);
    return new Promise(resolve=>{
      const data=[],start=performance.now();
      function onFrame(){
        const now=performance.now(),p=panel();data.push({at:now-start,leaves:p.leaves,normalDistance:state.pz-door.z});
        if(now-start>=ms)resolve(data);else ra=requestAnimationFrame(onFrame);
      }
      ra=requestAnimationFrame(onFrame);
    });
  }
  return {snapshot,stageVehicle,invalidTarget,stageDoor,voxelBarrier,sampleDoor};
})();
`;

const fixture='veBrInteraction';
const state=fixture+'.snapshot()';
const preview=state+'.entry.shown';
const noEnter='!'+preview+'&&(!'+state+'.oldEnter.shown||!/^enter\\b/i.test('+state+'.oldEnter.copy))';
async function keystroke(call,code,key){
  for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode:key.toUpperCase().charCodeAt(0)});
}
async function walk({call,evaluate,waitFor,touch},forward,goal){
  if(touch){
    const p=await evaluate(`(()=>{const r=document.getElementById('touch-joy').getBoundingClientRect();
      return {id:1,x:r.x+r.width/2,y:r.y+r.height/2+${forward?-0.16:0.16}*r.width}})()`);
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
    try{await waitFor(goal,45);}finally{await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  }else{
    const code=forward?'KeyW':'KeyS',key=forward?'w':'s',event={code,key,windowsVirtualKeyCode:key.toUpperCase().charCodeAt(0)};
    await call('Input.dispatchKeyEvent',{type:'keyDown',...event});
    try{await waitFor(goal,45);}finally{await call('Input.dispatchKeyEvent',{type:'keyUp',...event});}
  }
}

export async function verifyBrEntryInPlane({waitFor,shot}){
  await waitFor(state+'.phase==="plane"&&'+noEnter);
  await shot('br-entry-plane-none');
}

// Invoke after the normal local Oldvale map selector and real Quick Drop or manual drop.
export async function verifyBrVehicleEntry(ctx){
  const {call,evaluate,wait,waitFor,shot,press,touch}=ctx;
  await waitFor(state+'.phase==="combat"',350);
  const start=await evaluate(fixture+'.stageVehicle()');
  await waitFor(preview+'&&'+state+'.entry.reachable');
  const shown=await evaluate(state);
  if(!shown.entry.label.toLowerCase().includes(shown.target.name.toLowerCase())||
    touch&&(shown.entry.box[2]<44||shown.entry.box[3]<44))throw Error('Unclear or undersized BR entry '+JSON.stringify(shown.entry));
  await shot('br-entry-near');
  await walk(ctx,false,state+'.range>8.1');
  await waitFor(noEnter+'&&'+state+'.mode==="foot"');
  if(touch===false)await keystroke(call,'KeyE','e');
  await wait(250);
  const away=await evaluate(state);
  if(away.mode!=='foot'||away.range<=8.1)throw Error('Failed trusted walk away or boarded beyond range');
  await shot('br-entry-away');
  await walk(ctx,true,state+'.range<4.2&&'+preview);
  await waitFor(preview+'&&'+state+'.entry.reachable');
  await evaluate(fixture+'.invalidTarget(true)');
  try{await waitFor(noEnter+'&&'+state+'.target.destroyed');}
  finally{await evaluate(fixture+'.invalidTarget(false)');}
  await waitFor(preview);
  await press('btn-quick-pause');await waitFor(state+'.paused&&'+noEnter);
  await shot('br-entry-paused');
  await press('qp-resume');await waitFor('!'+state+'.paused&&'+preview);
  if(touch)await press('br-vehicle-entry');
  else await keystroke(call,'KeyE','e');
  await waitFor(state+'.seated&&'+noEnter);
  await shot('br-entry-seated');
  const seated=await evaluate(state);
  if(touch)await press('veh-exit');
  else await keystroke(call,'KeyE','e');
  await waitFor(state+'.mode==="foot"');
  return {start:start.position,near:shown.range,away:away.range,vehicle:seated.target.name,
    trustedInput:touch?'emulated touch':'keyboard',destroyedHidden:true,pauseHidden:true,seatedHidden:true};
}

export async function verifyBrDoorApproach(ctx){
  const {call,evaluate,wait,waitFor,shot,press,touch}=ctx;
  await waitFor(state+'.phase==="combat"',350);
  await evaluate(fixture+'.stageDoor(1.5,3.22)');
  const solid=await evaluate(fixture+'.voxelBarrier(2.32)');
  if(!solid.hit||solid.distance>=1.8)throw Error('Expected a real adjacent voxel jamb within nominal approach distance '+JSON.stringify(solid));
  await waitFor(state+'.panel.drawn&&'+state+'.panel.leaves===2');
  const behind=await evaluate(fixture+'.sampleDoor(700)');
  if(behind.some(p=>p.leaves!==2))throw Error('Door opened on the blocked side of the jamb');
  await shot('br-door-behind-jamb');
  await evaluate(fixture+'.stageDoor()');
  await waitFor(state+'.panel.drawn&&'+state+'.panel.leaves===2');
  await shot('br-door-before');
  // Stop before the old door-occupancy radius (0.55m) so the old safeguard cannot pass.
  await walk(ctx,true,state+'.normalDistance<1.38');
  const opened=await evaluate(fixture+'.sampleDoor(900)');
  if(!opened.length||opened.at(-1).leaves!==0||opened.some(s=>s.normalDistance<=.65))
    throw Error('Trusted approach did not clear the doors before occupancy '+JSON.stringify(opened.at(-1)));
  if(opened.some((s,i)=>i&&s.leaves>opened[i-1].leaves))throw Error('Door panels reappeared during approach');
  await shot('br-door-open');
  await waitFor(state+'.manual.shown&&/close door/i.test('+state+'.manual.label)');
  if(touch)await press('door-action');else await keystroke(call,'KeyE','e');
  await waitFor(state+'.panel.leaves===2');
  const closed=await evaluate(fixture+'.sampleDoor(1000)');
  if(closed.some(p=>p.leaves!==2))throw Error('Manual close reopened before moving away');
  await shot('br-door-manual-choice');
  await walk(ctx,false,state+'.normalDistance>2.6');
  await wait(250);
  await walk(ctx,true,state+'.normalDistance<1.38');
  await waitFor(state+'.panel.leaves===0');
  await shot('br-door-reapproach');
  return {openedBeforeOldOccupancy:true,manualCloseHeld:true,rearmedOnRealApproach:true,realVoxelJamb:solid.hit,door:await evaluate(state+'.position')};
}

export async function verifyCreativeDoorManualOnly(ctx){
  const {call,evaluate,waitFor,shot,press,touch}=ctx;
  await waitFor(state+'.creative&&'+state+'.mode==="foot"&&!'+state+'.paused');
  await evaluate(fixture+'.stageDoor()');
  await waitFor(state+'.panel.drawn&&'+state+'.panel.leaves===2');
  await walk(ctx,true,state+'.normalDistance<1.38');
  const trace=await evaluate(fixture+'.sampleDoor(750)');
  if(trace.some(p=>p.leaves!==2||p.normalDistance<=.65)||await evaluate(preview))
    throw Error('BR interaction was applied to Creative, or Creative sample entered the door footprint');
  await waitFor(state+'.manual.shown&&/open door/i.test('+state+'.manual.label)');
  if(touch)await press('door-action');else await keystroke(call,'KeyE','e');
  await waitFor(state+'.panel.leaves===0');
  await shot('creative-door-manual-only');
  return {noBrEntry:true,doorStayedManual:true};
}

export async function verifyRacingBrInteractionAbsent({waitFor,shot}){
  // Creative still has manual doors; Racing must not expose either BR control.
  await waitFor(state+'.racing&&!'+preview+'&&!'+state+'.manual.shown');
  await shot('race-no-br-interaction');
}
