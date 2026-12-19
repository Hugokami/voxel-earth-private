import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {createPhantomPhase,phantomMayPhase,PHANTOM_PHASE} from './js/phantom-phase.js';
import {canSelectFleetVehicle,fleetVehicleLabel} from './js/economy-rules.js';
import {PHANTOM_SPEC} from './js/phantom-spec.js';
import {METROPOLIS_CREATIVE_BOUNDS,insidePlayBounds} from './js/creative-expanded-bounds.js';

const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
function track({left=3,right=4,boundary=40,shore=Infinity}={}){
  return {contains:(x,z)=>x>=-6&&x<=boundary&&Math.abs(z)<=8,
    floor:x=>x>=shore?null:20.02,
    overlaps:p=>p.x+1.05>left&&p.x-1.05<right&&Math.abs(p.z)<6};
}
const car=()=>({x:0,y:20.02,z:0});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('Phantom Phase is available only while driving this car in Creative free-drive',()=>{
  const good={id:'phantom',driving:true,creative:true,otherMode:false};
  assert.equal(phantomMayPhase(good),true);
  for(const change of [{id:'conceptx'},{id:null},{driving:false},{creative:false},{otherMode:true}]){
    assert.equal(phantomMayPhase({...good,...change}),false);
  }
});

test('Phase is a tap and a short drive interval through the same wall, not a teleport',()=>{
  const phase=createPhantomPhase(),pos=car(),world=track();
  assert.equal(phase.step(pos,.8,0,.04,world).handled,false);
  assert.equal(phase.start(pos,world),true);
  assert.deepEqual(pos,car(),'activation itself cannot move the car');
  assert.equal(phase.start(pos,world),false,'cannot stack or extend by holding');
  for(let i=0;i<8;i++){
    const x=pos.x;
    assert.equal(phase.step(pos,.8,0,.04,world).handled,true);
    assert.ok(pos.x-x<.81);
  }
  near(pos.x,6.4);assert.equal(world.overlaps(pos),false);
  for(let i=0;i<55;i++)phase.step(pos,0,0,.04,world);
  assert.equal(phase.state.mode,'cooldown');
  assert.equal(phase.start(pos,world),false);
  phase.tickCooldown(PHANTOM_PHASE.cooldown);
  assert.equal(phase.state.mode,'ready');
});

test('timing out in a wall reverses a supported path at a strict walkback budget',()=>{
  const phase=createPhantomPhase(),pos=car(),world=track({right:20});
  phase.start(pos,world);
  for(let i=0;i<10;i++)phase.step(pos,.52,0,.04,world);
  assert.equal(world.overlaps(pos),true);
  while(phase.state.mode==='active')phase.step(pos,0,0,.04,world);
  assert.equal(phase.state.mode,'returning');
  near(pos.x,5.2);
  let frames=0;
  while(phase.state.mode==='returning'&&frames++<30){
    const x=pos.x;
    phase.step(pos,2,2,.04,world);
    assert.ok(pos.x<=x&&x-pos.x<=PHANTOM_PHASE.returnSpeed*.04+1e-6);
    near(pos.z,0);
  }
  assert.equal(world.overlaps(pos),false);
  assert.equal(phase.state.mode,'cooldown');
  assert.ok(frames>1,'it does not snap to the prior clear position');
});

test('Phase still refuses water, map bounds, an already occupied starting pose, and endless solid travel',()=>{
  for(const [world,ceiling] of [[track({left:100,shore:3}),3],[track({left:100,boundary:4}),4]]){
    const pos=car(),phase=createPhantomPhase();
    assert.ok(phase.start(pos,world));
    for(let i=0;i<10;i++)phase.step(pos,.7,0,.04,world);
    assert.ok(pos.x<=ceiling);
    assert.ok(world.contains(pos.x,pos.z)&&Number.isFinite(world.floor(pos.x,pos.z,pos.y)));
  }
  const world=track({right:100}),phase=createPhantomPhase(),pos=car();
  assert.equal(phase.start({x:3,y:20.02,z:0},world),false);
  phase.start(pos,world);
  for(let i=0;i<12&&phase.state.mode==='active';i++)phase.step(pos,1.6,0,.04,world);
  assert.equal(phase.state.mode,'returning','maximum in-solid distance ends the ability early');
  assert.ok(pos.x<2+PHANTOM_PHASE.solidLimit);
});

test('the actual Phase button and keyboard branch use the gated ability; dismount cannot exit inside a wall',()=>{
  const events=new Map(),phaseText={textContent:''},attrs=new Map(),style=new Map();
  const button={dataset:{},style:{getPropertyValue:n=>style.get(n),setProperty:(n,v)=>style.set(n,v)},
    hidden:true,querySelector:()=>phaseText,getAttribute:n=>attrs.get(n),setAttribute:(n,v)=>attrs.set(n,v),
    addEventListener:(name,fn)=>events.set(name,fn)};
  const state={started:true,loading:false,invOpen:false,mode:'car',gameMode:'creative'};
  const vehicle={spec:{id:'phantom'},pos:car(),yaw:0};
  const phase=createPhantomPhase(),prompts=[],exits=[];
  const doc={getElementById:id=>id==='car-phase'?button:{open:false}};
  let safeInput=true,owned=true,creativeTrialAllowed=false;
  const context=createContext({createPhantomPhase,phantomPhase:phase,state,vehicles:{car:vehicle},PHANTOM_PHASE,
    phantomMayPhase,document:doc,THREE:{},ruralWorld:false,BR_CAR_FLEET:[],WATER_Y:17,activeCustomMap:null,
    brMatch:null,racingCtrl:null,raceLaunching:false,carArena:null,arenaLaunching:false,neighborhood:null,neighborhoodLoading:false,
    challenges:{active:false},driftRun:{active:false},fieldLife:{paused:()=>false},survivalWorld:{paused:()=>false},
    creativeTrialOffer:null,liveCreativeTrial:()=>creativeTrialAllowed,canRecoverCreativeCar:()=>false,visibleFleetCar:()=>owned,blocked:()=>!safeInput,audio:{init(){},playNoteBlock(){}},showPrompt:copy=>prompts.push(copy),
    activePlayBounds:()=>METROPOLIS_CREATIVE_BOUNDS,insidePlayBounds,creativeTerrainCovers:()=>true,
    isSolid:(_,y)=>y===19,boxCollidesWorld:(x,_,z)=>x>2&&x<10&&Math.abs(z)<5,
    enterMode:(...args)=>exits.push(args)});
  const span=(first,last)=>source.slice(source.indexOf(first),source.indexOf(last,source.indexOf(first)));
  runInContext(span('const phaseButton=','function updateCar(dt)'),context);
  runInContext(span("phaseButton.addEventListener('pointerdown'","document.getElementById('race-shift').addEventListener"),context);
  const key=span("  if(e.code==='KeyQ'","  if (racingCtrl?.active && e.code === 'KeyF')");
  const fireKey=()=>runInContext('(e=>{'+key+'})({code:"KeyQ",preventDefault(){},target:{closest(){return null}}})',context);
  const click=()=>events.get('click')({stopPropagation(){}});
  owned=false;click();assert.equal(phase.state.mode,'ready');owned=true;
  safeInput=false;click();assert.equal(phase.state.mode,'ready');safeInput=true;
  context.racingCtrl={active:true};fireKey();click();assert.equal(phase.state.mode,'ready');context.racingCtrl=null;
  fireKey();assert.equal(phase.state.mode,'active');assert.equal(button.hidden,false);
  runInContext('phantomPhase.step(vehicles.car.pos,4,0,.1,phantomWorld);requestVehicleExit()',context);
  assert.equal(exits.length,0);
  assert.equal(phase.state.mode,'returning');
  assert.match(prompts.at(-1),/backing out/i);
  for(let i=0;i<15;i++)runInContext('phantomPhase.step(vehicles.car.pos,0,0,.04,phantomWorld)',context);
  runInContext('requestVehicleExit()',context);
  assert.equal(exits[0][0],'foot');
  assert.ok(exits[0][2].y>20&&Math.abs(exits[0][2].z)<.01&&exits[0][2].x<2);
  phase.tickCooldown(PHANTOM_PHASE.cooldown);
  click();assert.equal(phase.state.mode,'active');
  phase.interrupt();phase.tickCooldown(PHANTOM_PHASE.cooldown);owned=false;
  context.creativeTrialOffer={id:'phantom'};
  click();assert.equal(phase.state.mode,'ready','an inactive trial does not grant Phase');
  creativeTrialAllowed=true;click();assert.equal(phase.state.mode,'active','the native button can Phase without any purchase in a live trial');
});

test('ownership guards protect all actual pickers and do not add a Phantom to BR drops',()=>{
  assert.match(source,/const CAR_FLEET=\[\.\.\.BR_CAR_FLEET,PHANTOM_SPEC\]/);
  assert.match(source,/if\(!canSelectFleetVehicle\(stock,kit\)\)return false/);
  assert.match(source,/findIndex\(x=>x\.id===initialKit\.fleet\?\.car&&canSelectFleetVehicle/);
  assert.match(source,/carFleet: BR_CAR_FLEET,\n  loadCarGLB: _loadBrCarGLB/);
  assert.match(source,/if\(raceLaunching[^\n]*!visibleFleetCar\(CAR_FLEET\[car\]\)\)return false/);
  assert.match(source,/if\(arenaLaunching[^\n]*!visibleFleetCar\(CAR_FLEET\[carIndex\]\)[^\n]*return false/);
});

test('Race and Arena open the real mixed fleet with reliable locks and stable car indices',async()=>{
  const opened={};
  let kit={vehiclesOwned:[],vehicleSelected:'ferrari458'};
  const tracks=[{}],launchRace=()=>{};
  const context=createContext({PHANTOM_SPEC,creativeCarOffers:()=>[],canSelectFleetVehicle,fleetVehicleLabel,savedCarOwnership:()=>kit,
    sandboxSession:false,arenaLaunching:false,state:{loading:false},carArena:null,lastArenaSetup:null,activeCarIdx:5,
    carArenaUi:{openPicker:opts=>{opened.arena=opts;}},prepareRacing:async()=>tracks,launchRace,
    racePicker:(tracks,cars,activeCar,launch,rules,{canSelect})=>{opened.race={tracks,cars,activeCar,launch,rules,canSelect};}});
  const span=(first,after)=>{
    const start=source.indexOf(first),end=source.indexOf(after,start);
    assert.ok(start>=0&&end>start,first);return source.slice(start,end);
  };
  runInContext(span('const BR_CAR_FLEET = [','const PLANE_FLEET = ['),context);
  runInContext(span('function openCarArena(){','function pauseCarArena(){'),context);
  runInContext(span('async function openRaceSelector(','async function launchRace('),context);
  const open=async()=>{
    runInContext('openCarArena()',context);
    await runInContext('openRaceSelector("signature")',context);
  };
  await open();
  const expected=['ferrari458','porsche911','mclaren','aventador','conceptx','phantom'];
  for(const {cars,canSelect,activeCar} of Object.values(opened)){
    assert.deepEqual(Array.from(cars,car=>car.id),expected);
    assert.equal(activeCar,5);
    assert.deepEqual(Array.from(cars).filter(canSelect).map(car=>car.id),['ferrari458']);
  }
  assert.equal(opened.race.rules,'signature');
  assert.equal(opened.race.launch,launchRace);
  kit={vehiclesOwned:['porsche911','eclipse','phantom'],vehicleSelected:'eclipse'};
  await open();
  for(const {cars,canSelect} of Object.values(opened)){
    assert.deepEqual(Array.from(cars).filter(canSelect).map(car=>car.id),['ferrari458','porsche911','conceptx','phantom']);
    assert.equal(cars[4].name,'Eclipse Concept X');
    assert.equal(cars[5],PHANTOM_SPEC);
  }
  kit={...kit,vehicleSelected:'porsche911'};
  await open();
  for(const {cars,canSelect} of Object.values(opened)){
    assert.equal(canSelect(cars[4]),false,'owned Eclipse does not become an unlocked base Concept X');
    assert.equal(cars[4].name,'HYPER CONCEPT X');
  }
});
