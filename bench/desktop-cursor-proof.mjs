// Local verification only. Observe real browser lock transitions; do not alter input state.
const p='window.veDesktopCursorProof';
const s=p+'.state()';
const q=x=>'document.querySelector('+JSON.stringify(x)+')';
const assert=(ok,what,value)=>{if(!ok)throw new Error(what+': '+JSON.stringify(value));};
function installDesktopCursorProof(){
  if(location.hostname!=='127.0.0.1')throw Error('Desktop cursor proof is loopback only');
  const canvas=renderer.domElement;
  const lockAttempts=[];
  const native=canvas.requestPointerLock?.bind(canvas);
  if(native)canvas.requestPointerLock=(...args)=>{
    const attempt={focus:document.hasFocus(),active:navigator.userActivation?.isActive,
      fullscreen:!!document.fullscreenElement,native:true};
    lockAttempts.push(attempt);
    let result;
    try{result=native(...args);}
    catch(error){attempt.error=error.name+': '+error.message;throw error;}
    result?.then(()=>{attempt.success=true;},error=>{attempt.error=error.name+': '+error.message;});
    return result;
  };
  function get(){
    const n=document.getElementById('desktop-cursor-status');
    return {desktop:!IS_MOBILE,started:state.started&&!state.loading,mode:state.mode,game:state.gameMode,
      canvasLocked:document.pointerLockElement===canvas,anyLocked:!!document.pointerLockElement,
      free:document.body.classList.contains('desktop-cursor-free'),status:n?.innerText?.trim()??null,hold:state.holdBtn,
      blocks:modifiedBlocks.size,recoil:creativeSandbox?.recoil??0,scoped:!!creativeSandbox?.scoped,yaw:state.yaw,pitch:state.pitch,
      pause:!!document.getElementById('quick-pause-modal')?.classList.contains('open'),focus:document.hasFocus(),activation:navigator.userActivation?.isActive,dragging,roadActive:!!roadCombat.active};
  }
  const events=[];
  for(const name of ['pointerlockchange','pointerlockerror','keydown','keyup','mousedown','mouseup'])document.addEventListener(name,e=>{
    if(events.length>=120||(!['pointerlockchange','pointerlockerror','mousedown','mouseup'].includes(name)&&
       !['ControlLeft','ControlRight','KeyC','Escape'].includes(e.code)))return;
    const entry={name,code:e.code,button:e.button,canvas:e.target===canvas,trusted:e.isTrusted};
    queueMicrotask(()=>events.push({...entry,...get()}));
  },true);
  window.veDesktopCursorProof={state:get,attempts:()=>lockAttempts.slice(),events:()=>events.slice(),clear:()=>{events.length=0;},spot:()=>{
    const r=canvas.getBoundingClientRect();
    for(const px of [.5,.42,.58,.33,.67])for(const py of [.45,.55,.38,.62]){
      const x=r.left+px*r.width,y=r.top+py*r.height;
      if(document.elementFromPoint(x,y)===canvas)return {x,y};
    }
    return null;
  }};
}
export const desktopCursorProofSource='\n('+installDesktopCursorProof.toString()+')();\n';
export async function proveDesktopCursor({call,evaluate,waitFor,wait,shot,touch,base,verified}){
  assert(!touch&&verified===true&&/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base??''),'Desktop cursor needs a verified disposable loopback desktop',base);
  const read=()=>evaluate(s);
  const pressKey=(type,code,key,vk,modifiers=0)=>call('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode:vk,modifiers,
    location:code==='ControlLeft'?1:0});
  const ctrl=(type)=>pressKey(type,'ControlLeft','Control',17,type==='rawKeyDown'?2:0);
  const ctrlTap=async()=>{await ctrl('rawKeyDown');await ctrl('keyUp');};
  async function mouse(x,y,button='left',hold=0){
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
    await call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button,buttons:button==='left'?1:2,clickCount:1});
    if(hold)await wait(hold);
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button,buttons:0,clickCount:1});
  }
  async function click(sel){
    await waitFor('!!'+q(sel));
    const at=await evaluate('(()=>{const n='+q(sel)+',r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;'+
      'return n.contains(document.elementFromPoint(x,y))?{x,y}:null})()');
    assert(at,'Expected visible UI button',sel);await mouse(at.x,at.y);
  }
  await call('Page.bringToFront');
  await waitFor('typeof '+p+'?.state==="function"');
  await click('#btn-start-creative');await click('#creative-map-open_world');
  await waitFor(s+'.desktop&&'+s+'.started&&'+s+'.game==="creative"&&'+s+'.mode==="foot"',350);
  const center=await evaluate(p+'.spot()');
  assert(center,'No hit-testable renderer canvas in Creative');
  await mouse(center.x,center.y);
  try{await waitFor(s+'.canvasLocked',30);}
  catch(error){throw Error(error.message+' '+JSON.stringify({attempts:await evaluate(p+'.attempts()'),state:await read(),trace:await evaluate(p+'.events()')}));}
  await evaluate(p+'.clear()');
  await ctrlTap();
  await waitFor(s+'.free&&!'+s+'.anyLocked',35);
  const free=await read();
  assert(free.status&&/ctrl/i.test(free.status),'Released cursor lacks a visible Ctrl hint',free);
  await shot?.('creative-desktop-cursor-free');
  await ctrl('rawKeyDown');await wait(480);await ctrl('keyUp');await wait(120);
  assert((await read()).free&&!(await read()).anyLocked,'A Ctrl hold unexpectedly relocked the cursor',await read());
  await ctrl('rawKeyDown');
  await pressKey('rawKeyDown','KeyC','c',67,2);
  await pressKey('keyUp','KeyC','c',67,2);
  await ctrl('keyUp');await wait(100);
  assert((await read()).free&&!(await read()).anyLocked,'A Ctrl shortcut unexpectedly relocked the cursor',await read());
  await click('#btn-quick-pause');
  await waitFor(s+'.pause');
  await ctrlTap();await wait(130);
  assert((await read()).pause&&!(await read()).anyLocked,'Ctrl captured mouse while Pause was open',await read());
  await click('#qp-resume');
  await waitFor('!'+s+'.pause');
  const pausedResume=await read();
  assert(!pausedResume.anyLocked,'Resume silently recaptured released cursor',pausedResume);
  await ctrlTap();
  try{await waitFor(s+'.canvasLocked&&!'+s+'.free',35);}
  catch(error){throw Error(error.message+' '+JSON.stringify({attempts:await evaluate(p+'.attempts()'),state:await read(),trace:await evaluate(p+'.events()')}));}
  await ctrlTap();
  await waitFor(s+'.free&&!'+s+'.anyLocked',35);
  const before=await read(),target=await evaluate(p+'.spot()');
  assert(target,'No free-cursor canvas target');
  await evaluate(p+'.clear()');
  await mouse(target.x,target.y,'right');
  assert(!(await read()).anyLocked&&(await read()).blocks===before.blocks&&(await read()).scoped===before.scoped,'Free right click edited world or captured cursor',await read());
  await mouse(target.x,target.y,'left',300);
  await waitFor(s+'.canvasLocked&&!'+s+'.free',35);
  const after=await read(),trace=await evaluate(p+'.events()');
  assert(after.blocks===before.blocks&&trace.some(e=>e.name==='mousedown'&&e.canvas&&e.button===0&&e.trusted)&&
    !trace.some(e=>e.name==='mousedown'&&e.hold===0||e.recoil>before.recoil+.001),
    'First click after free cursor either edited terrain, failed trust, or armed gameplay',{before,after,trace});
  // Chrome headless CDP may not simulate the browser-level Escape handling at all.
  await pressKey('rawKeyDown','Escape','Escape',27);await pressKey('keyUp','Escape','Escape',27);await wait(350);
  const esc=await read();
  return {desktop:true,ctrlTapReleaseRelock:true,holdComboIgnored:true,menuGuard:true,freeClicksDidNotArm:true,
    escapeCaptureExited:!esc.anyLocked,escapePauseOpened:esc.pause,
    escapeLimit:esc.anyLocked?'CDP did not produce a native browser Escape unlock; verify on physical desktop.':null,trace};
}
