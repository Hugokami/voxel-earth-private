// Verified disposable loopback only. The fixture moves the actual Creative car into real water; no world edits.
const probe='window.veCreativeWaterProof';
const focus='ve_challenges_v1';
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const requireThat=(ok,label,details)=>{if(!ok)throw Error(label+': '+JSON.stringify(details));};
function installCreativeWaterProof(){
  if(location.hostname!=='127.0.0.1')throw Error('Creative water probe is loopback only');
  const waterY=()=>activeCustomMap?.waterY??WATER_Y;
  const creative=()=>state.gameMode==='creative'&&!racingCtrl?.active&&!brMatch?.active&&!carArena?.active;
  const events=[];
  for(const type of ['pointerdown','click'])addEventListener(type,e=>{
    const id=e.target.closest?.('#creative-recover-car,#qp-recover-car')?.id;
    if(id&&events.length<12)events.push({id,type,device:e.pointerType??null,trusted:e.isTrusted});
  },true);
  addEventListener('keydown',e=>{
    if(e.code==='KeyR'&&events.length<12)events.push({type:e.type,code:e.code,trusted:e.isTrusted});
  },true);
  const waterAt=(x,z)=>getBlock(x,waterY(),z)===B.WATER||getBlock(x,waterY()-1,z)===B.WATER;
  const describe=()=>{
    const c=vehicles.car,{x,y,z}=c.pos;
    const floor=getFloorUnder(x,z,y+.5);
    const drySupport=[-1,0,1].every(dx=>[-1,0,1].every(dz=>
      !waterAt(x+dx,z+dz)&&Math.abs(getFloorUnder(x+dx,z+dz,y+.5)-floor)<=1.01));
    return {creative:creative(),started:state.started&&!state.loading,mode:state.mode,id:c.spec.id,
      alive:!c.destroyed,model:!!c.modelNode?.visible&&!c.fallback?.visible,visible:c.mesh.visible,
      x,y,z,seated:state.mode==='car'&&currentVehicle()===c,hp:c.hp,speed:c.speed,sea:waterY(),floor,
      water:waterAt(x,z),drySupport,inside:boxCollidesWorld(x,y+.35,z,1.05,1.35),
      rivals:!!carArena?.active,race:!!racingCtrl?.active,br:!!brMatch?.active,
      trial:typeof liveCreativeTrial==='function'&&!!liveCreativeTrial()};
  };
  function placeWet(){
    const initial=describe();
    if(!initial.creative||!initial.started||initial.mode!=='car'||!initial.trial||
       initial.water||!initial.drySupport)throw Error('Need an active test-drive car already parked on bona-fide dry ground');
    let site=null;
    for(let r=4;r<=170&&!site;r+=4){
      for(let ix=-r;ix<=r&&!site;ix+=4)for(let iz=-r;iz<=r&&!site;iz+=4){
        if(Math.max(Math.abs(ix),Math.abs(iz))!==r)continue;
        const x=Math.floor(initial.x+ix)+.5,z=Math.floor(initial.z+iz)+.5;
        if(![-1,0,1].every(dx=>[-1,0,1].every(dz=>
          getBlock(x+dx,waterY()-1,z+dz)===B.WATER&&
          getFloorUnder(x+dx,z+dz,waterY())<=waterY()-1)))continue;
        site={x,z,y:waterY()-.75,distance:Math.hypot(ix,iz)};
      }
    }
    if(!site)throw Error('No bona-fide flooded terrain nearby: '+JSON.stringify(initial));
    releaseControls();
    const c=vehicles.car;
    c.pos.set(site.x,site.y,site.z);
    c.speed=c.steer=c.airVy=0;
    return {initial,site,wet:describe()};
  }
  window.veCreativeWaterProof={describe,placeWet,events:()=>events.slice()};
}
export const creativeWaterProofSource='\n('+installCreativeWaterProof.toString()+')();\n';

export async function proveCreativeWater({call,evaluate,navigate,waitFor,wait,shot,touch,base,verified,phantomLayout=false}){
  requireThat(verified===true&&/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base??''),'Requires verified fresh loopback profile',base);
  requireThat(!phantomLayout||touch,'Phantom layout proof requires mobile touch emulation');
  const s=probe+'.describe()',control='#creative-recover-car',carId=phantomLayout?'phantom':'porsche911';
  const point=sel=>'(()=>{const n='+q(sel)+';if(!n)return null;const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,w:r.width,h:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom,hit:n.contains(document.elementFromPoint(x,y))&&!n.disabled};})()';
  const cue='(()=>{const n=document.getElementById("creative-recovery-cue"),m=document.getElementById("creative-recovery-message");'+
    'if(!n||!m)return null;const r=m.getBoundingClientRect();return {shown:!n.hidden&&r.width>0&&r.height>0&&'+
    'getComputedStyle(m).visibility==="visible"&&getComputedStyle(m).display!=="none",text:m.innerText.trim(),reason:n.dataset.reason};})()';
  const absent=async label=>requireThat(!await evaluate(point(control)+'?.hit||'+cue+'?.shown'),label,await evaluate(cue));
  const touchEvent=(type,touchPoints)=>call('Input.dispatchTouchEvent',{type,touchPoints});
  const key=(type,k)=>call('Input.dispatchKeyEvent',{type,key:k.toLowerCase(),code:'Key'+k,windowsVirtualKeyCode:k.charCodeAt(0)});
  async function tap(sel){
    await waitFor('!!'+q(sel));
    await evaluate(q(sel)+'.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');
    await waitFor(point(sel)+'?.hit',60);
    const {x,y}=await evaluate(point(sel));
    if(touch){await touchEvent('touchStart',[{x,y,id:1}]);await touchEvent('touchEnd',[]);}
    else for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  }
  await waitFor('typeof '+probe+'?.describe==="function"');
  const save='JSON.parse(localStorage.getItem('+JSON.stringify(focus)+'))';
  const snapshot='(()=>{const d='+save+';return {credits:d.credits,career:d.career,arena:localStorage.getItem("ve_car_arena_arcade_v1")};})()';
  await evaluate('(()=>{const d='+save+';if(location.origin!=='+JSON.stringify(base)+'||!d?.career||d.credits!==0||d.career.races||d.career.matches||d.career.vehiclesOwned?.some(id=>id!=="ferrari458")||localStorage.getItem("ve_car_arena_arcade_v1"))throw Error("Not a disposable local profile");'+
    'd.credits=15021;d.career.records.qaWaterSentinel=42;localStorage.setItem('+JSON.stringify(focus)+',JSON.stringify(d));localStorage.setItem("ve_car_arena_arcade_v1",JSON.stringify({version:1,bests:{pulse:4}}));})()');
  await navigate();
  const initial=await evaluate(snapshot);
  const same=async label=>{const now=await evaluate(snapshot);requireThat(JSON.stringify(now)===JSON.stringify(initial),label,{initial,now});};
  await absent('Recover exposed at inactive launcher');
  await tap('#btn-start-creative');
  await tap('#creative-map-open_world');
  await waitFor(s+'.creative&&'+s+'.started&&'+s+'.mode==="foot"',350);
  await absent('Recover exposed on foot');
  await tap('#sandbox-toggle-btn');
  await tap('[data-sbtab="vehicles"]');
  await tap('#sandbox-dock-body [data-vehicle-id="'+carId+'"]');
  await waitFor(s+'.mode==="car"&&'+s+'.trial&&'+s+'.model&&'+s+'.drySupport',220);
  await absent('Recovery cue exposed while on ordinary dry ground');
  await wait(2200); // Beyond stuck-arm interval; idle must not produce a cue.
  await absent('Ordinary dry idle triggered a false recovery cue');
  const placement=await evaluate(probe+'.placeWet()');
  requireThat(placement.wet.water&&placement.wet.floor<=placement.wet.sea-1&&!placement.wet.drySupport,'Fixture not genuinely flooded',placement);
  await waitFor(point(control)+'?.hit&&'+cue+'?.shown',80);
  const visibleCue=await evaluate(cue),hit=await evaluate(point(control));
  requireThat(visibleCue.reason==='water'&&visibleCue.text===(touch?'Tap Recover car':'Press R to recover'),
    'Wrong device-specific recovery prompt or cause',visibleCue);
  if(touch)requireThat(hit.hit&&hit.w>=44&&hit.h>=44,'Recover button is blocked or undersized',hit);
  let phantomControls=null;
  if(phantomLayout){
    const cueBox=await evaluate('(()=>{const r=document.querySelector("#creative-recovery-cue").getBoundingClientRect();'+
      'return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};})()');
    const phase=await evaluate(point('#car-phase')),nitro=await evaluate(point('#car-nitro'));
    const safeAbove=(a,b)=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top-4;
    requireThat(cueBox.bottom>cueBox.top&&phase?.hit&&nitro?.hit&&
      safeAbove(cueBox,phase)&&safeAbove(cueBox,nitro)&&safeAbove(hit,phase)&&safeAbove(hit,nitro),
      'Creative Recovery cue overlaps or blocks Phase or Nitro',{cueBox,hit,phase,nitro});
    phantomControls={cueBox,phase,nitro};
    await shot?.('creative-phantom-wet-recover-phase-nitro');
  }
  await shot?.('creative-wet-car-recovery-available');
  if(touch)await tap(control);
  else {await key('keyDown','R');await key('keyUp','R');}
  await waitFor(s+'.mode==="car"&&'+s+'.drySupport&&!'+s+'.water&&!'+s+'.inside',80);
  await wait(300);
  const dry=await evaluate(s),evidence=await evaluate(probe+'.events()');
  requireThat(evidence.some(e=>e.trusted&&(touch?e.id===control.slice(1)&&e.type==='pointerdown'&&e.device==='touch':
    e.type==='keydown'&&e.code==='KeyR')),'No trusted device-specific Recover input observed',evidence);
  requireThat(dry.id===carId&&dry.alive&&dry.visible&&dry.model&&dry.trial&&dry.creative&&
    !dry.race&&!dry.br&&!dry.rivals&&dry.hp===placement.initial.hp&&dry.floor>dry.sea&&
    Math.abs(dry.y-dry.floor)<.5&&dry.seated,
    'Dry recovery did not preserve the actual seated player/model/mode',dry);
  await absent('Recovery cue did not clear on dry terrain');
  await shot?.('creative-car-recovered-dry');
  const move=async forward=>{
    try{
      if(touch){
        const p=await evaluate(point('#touch-joy'));
        requireThat(p?.hit,'Joystick blocked after recovery',p);
        const i={x:p.x,y:p.y,id:1};
        await touchEvent('touchStart',[i]);
        await touchEvent('touchMove',[{...i,y:i.y+(forward?-1:1)*p.h*.23}]);
      }else await key('keyDown',forward?'W':'S');
      await wait(900);
    }finally{
      if(touch)await touchEvent('touchEnd',[]);
      else await key('keyUp',forward?'W':'S');
    }
    return evaluate(s);
  };
  let moved=await move(true);
  if(Math.hypot(moved.x-dry.x,moved.z-dry.z)<1) moved=await move(false);
  requireThat(moved.mode==='car'&&!moved.water&&Math.hypot(moved.x-dry.x,moved.z-dry.z)>=1,
    'Car did not respond to real driving controls on recovered ground',{dry,moved});
  await wait(1900);
  await absent('Recovery cue returned from stale stuck time on dry ground');
  await same('Current balance, ownership, records, or saved selection changed');
  await navigate();
  await same('Creative recovery modified persistent saves across reload');
  await absent('Recover cue leaked into fresh launcher');
  return {fixture:'Only the initial car position was scripted; flooded voxels, trusted input and recovery are production.',
    touch:!!touch,cue:visibleCue,hit,phantomControls,wet:placement.site,dry,postDriveMeters:Math.hypot(moved.x-dry.x,moved.z-dry.z),events:evidence,savesUnchanged:true};
}
