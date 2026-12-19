import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {createControlTap,isControlCode} from './js/desktop-cursor.js';

const C='ControlLeft',R='ControlRight';
const event=(code,more={})=>({code,isTrusted:true,target:{closest:()=>null},...more});

test('a trusted bare Ctrl tap toggles on release; holds, chords, mouse use and menu focus do not',()=>{
  let now=0,count=0,available=true;
  const t=createControlTap({available:()=>available,toggle:()=>{count++;},now:()=>now});
  const down=(code=C,more={})=>t.keydown(event(code,more));
  const up=(code=C,more={})=>t.keyup(event(code,more));
  down();now+=90;assert.equal(up(),true);assert.equal(count,1);
  down(R);now+=100;assert.equal(up(R),true);assert.equal(count,2);
  down();now+=300;assert.equal(up(),false,'held Ctrl stays available for sprint');
  down();down('KeyR');up('KeyR');assert.equal(up(),false,'normal Ctrl+R');
  down('KeyW');down();up('KeyW');assert.equal(up(),false,'Ctrl tapped while already running');
  down();down(R);up(R,{ctrlKey:true});assert.equal(up(),false,'two controls are not a tap');
  down(C,{shiftKey:true});assert.equal(up(),false);
  down(C,{getModifierState:name=>name==='AltGraph'});assert.equal(up(),false);
  down();t.cancel();assert.equal(up(),false,'mouse input cancels a pending tap');
  down();available=false;assert.equal(up(),false,'cannot toggle after a modal opens');
  available=true;
  down(C,{isTrusted:false});assert.equal(up(C,{isTrusted:false}),false);
  down();t.reset();assert.equal(up(),false,'blur drops the pending held modifier');
  assert.equal(count,2);
});

test('real runtime Ctrl release frees canvas; relock click is inert and browser Ctrl+R is not Recover',async()=>{
  const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const span=(first,after)=>{
    const a=source.indexOf(first),b=source.indexOf(after,a);
    assert.ok(a>=0&&b>a,first);return source.slice(a,b);
  };
  const attach=()=>{const events={};return {events,addEventListener(type,fn,options){events[type+(options===true?'Capture':'')]=fn;}};};
  const el={hidden:true,textContent:''},classes=new Set();
  const overlays=new Set();
  const doc=Object.assign(attach(),{hidden:false,activeElement:null,querySelector:selector=>[...overlays].some(open=>selector.includes(open))?{}:null,
    getElementById:id=>id==='desktop-cursor-status'?el:{open:false},
    body:{classList:{contains:c=>classes.has(c),toggle(c,on){if(on)classes.add(c);else classes.delete(c);}}},
    exitPointerLock(){doc.pointerLockElement=null;doc.events.pointerlockchange();}});
  let look=0,shots=0,requested=0,released=0,prevent=0,recover=0,deny=true,now=0,pending=null,delayCapture=false;
  const canvas=Object.assign(attach(),{isConnected:true,requestPointerLock(){
    requested++;
    if(deny)return Promise.reject(Error('browser denied keyboard relock'));
    const grant=()=>{doc.pointerLockElement=canvas;doc.events.pointerlockchange();};
    if(delayCapture)return new Promise(resolve=>{pending=()=>{grant();resolve();};});
    grant();return Promise.resolve();
  }});
  doc.pointerLockElement=canvas;
  const win=attach(),keys={};
  const ctx=createContext({document:doc,window:win,renderer:{domElement:canvas},IS_MOBILE:false,
    state:{started:true,mode:'foot',gameMode:'creative',holdBtn:-1},carArena:null,arenaLaunching:false,
    racingCtrl:null,raceLaunching:false,challenges:{active:false},riding:false,crossing:false,needs:{ended:false},
    brMatch:null,creativeSandbox:null,ruralWorld:false,sandboxSession:false,savedWorldPlaying:()=>false,cmdBar:{classList:{contains:()=>false}},fieldLife:{paused:()=>false},survivalWorld:{paused:()=>false},
    blocked:()=>false,createControlTap,isControlCode,performance:{now:()=>now},mappedCode:code=>code,
    releaseControls(){released++;ctx.dragging=false;ctx.state.holdBtn=-1;},keys,
    roadCombat:{active:false},metroRailEnabled:()=>true,audio:{init(){}},primaryAction:()=>{shots++;},pickBlockUnderCrosshair:()=>{shots++;},
    canBrFire:()=>false,applyLookDelta:()=>{look++;},clearBrMousePress(){},brPressBuffer:{clear(){}},brMousePending:false,
    dragging:false,dragDist:0,lastMX:0,lastMY:0,bumpInput:0,canRecoverCreativeCar:()=>true,recoverCreativeCar:()=>{recover++;}});
  runInContext(span('const desktopCursorStatus=','window.addEventListener(\'keyup\', (e) => { keys[')+
    span("document.addEventListener('pointerlockchange'","renderer.domElement.addEventListener('pointerdown'"),ctx);
  const key=(code,more={})=>event(code,{preventDefault(){prevent++;},...more});
  const tap=()=>{
    win.events.keydownCapture(key(C,{ctrlKey:true}));
    now+=90;
    win.events.keyupCapture(key(C));
  };
  tap();
  assert.equal(doc.pointerLockElement,null);
  assert.equal(classes.has('desktop-cursor-free'),true);
  assert.match(el.textContent,/Cursor free/);
  const mouse=(button)=>({button,isTrusted:true,movementX:5,movementY:6,target:canvas,
    preventDefault(){prevent++;}});
  canvas.events.mousedown(mouse(2));win.events.mouseup(mouse(2));
  win.events.mousemove(mouse(0));
  assert.deepEqual([shots,look,requested],[0,0,0]);
  win.events.keydown(key('KeyR',{ctrlKey:true}));
  assert.deepEqual([recover,prevent],[0,0]);
  tap();await Promise.resolve();
  assert.equal(requested,1,'second trusted Ctrl asks immediately');
  assert.equal(classes.has('desktop-cursor-free'),true,'browser denial leaves usable free cursor');
  deny=false;
  canvas.events.mousedown(mouse(0));win.events.mouseup(mouse(0));
  assert.equal(doc.pointerLockElement,canvas);
  assert.equal(classes.has('desktop-cursor-free'),false);
  assert.equal(shots,0,'the successful canvas relock click is not gameplay');
  win.events.mousemove(mouse(0));assert.equal(look,1);
  win.events.keydown(key('KeyW',{ctrlKey:true}));assert.equal(keys.KeyW,true,'held Ctrl movement still feeds sprint');
  ctx.state.mode='car';
  win.events.keydown(key('KeyR',{ctrlKey:true}));assert.equal(recover,0);
  win.events.keydown(key('KeyR'));assert.equal(recover,1,'plain R still recovers the Creative car');
  assert.ok(released>=3);

  ctx.state.mode='foot';tap();
  assert.equal(classes.has('desktop-cursor-free'),true);
  for(const selector of ['#train-list-modal.open','#tactical-map-modal.open','#creative-map-modal.open']){
    overlays.add(selector);tap();canvas.events.mousedown(mouse(0));
    assert.equal(requested,2,selector+' is never captured behind');assert.equal(doc.pointerLockElement,null);
    overlays.delete(selector);
  }
  delayCapture=true;tap();assert.equal(requested,3);
  overlays.add('#train-list-modal.open');pending();await Promise.resolve();
  assert.equal(doc.pointerLockElement,null,'queued grant is refused if a menu opened in flight');
  assert.equal(classes.has('desktop-cursor-free'),true);
  overlays.clear();delayCapture=false;
  ctx.riding={train:true};runInContext('paintDesktopCursor()',ctx);
  assert.equal(el.hidden,true,'cursor hint is hidden on board');
  tap();assert.equal(requested,3,'train rejects keyboard capture');
  canvas.events.mousedown(mouse(1));win.events.mouseup(mouse(1));
  canvas.events.mousedown({...mouse(0),clientX:10,clientY:10});
  win.events.mousemove({...mouse(0),clientX:20,clientY:20});win.events.mouseup(mouse(0));
  canvas.events.mousedown(mouse(2));win.events.mouseup(mouse(2));
  assert.equal(look,2,'train camera accepts drag');
  assert.equal(shots,0,'train clicks cannot arm gameplay, even after drag or middle click');
  assert.equal(requested,3,'train click cannot recapture');
  ctx.riding=null;runInContext('paintDesktopCursor()',ctx);
  assert.equal(el.hidden,false,'free-cursor hint is restored on the platform');
  assert.match(span('function updateModeUI() {','let brCarSafe='),/if\(!IS_MOBILE\)paintDesktopCursor\(\);/);
});
