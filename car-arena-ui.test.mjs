import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {CAR_ARENA_RECORD_KEY,carArenaBest,recordCarArenaBest,createCarArenaUi} from './js/car-arena-ui.js';

function memory(seed={}){
  const values=new Map(Object.entries(seed)), writes=[];
  return {values,writes,getItem:key=>values.get(key)??null,setItem:(key,value)=>{writes.push([key,value]);values.set(key,value);}};
}

test('Arcade bests use an isolated key and never migrate or rerank old scores',()=>{
  const legacy='{"version":1,"bests":{"arc":9,"pulse":8,"foam":7}}';
  const storage=memory({ve_race_times:'legacy',ve_world_profile:'wallet',ve_car_arena_v1:legacy});
  assert.equal(CAR_ARENA_RECORD_KEY,'ve_car_arena_arcade_v1');
  assert.equal(carArenaBest(storage,'pulse'),null);
  assert.deepEqual(recordCarArenaBest(storage,'pulse',2),{best:2,newBest:true});
  assert.deepEqual(recordCarArenaBest(storage,'pulse',2),{best:2,newBest:false});
  assert.deepEqual(recordCarArenaBest(storage,'pulse',1),{best:2,newBest:false});
  assert.deepEqual(recordCarArenaBest(storage,'foam',0),{best:0,newBest:true});
  assert.deepEqual(recordCarArenaBest(storage,'arc',10),{best:null,newBest:false});
  assert.deepEqual(recordCarArenaBest(storage,'pulse',3),{best:3,newBest:true});
  assert.equal(carArenaBest(storage,'arc'),null);
  assert.equal(carArenaBest(storage,'foam'),0);
  assert.equal(storage.getItem('ve_car_arena_v1'),legacy);
  assert.deepEqual([...new Set(storage.writes.map(([key])=>key))],[CAR_ARENA_RECORD_KEY]);
  assert.equal(storage.getItem('ve_race_times'),'legacy');
  assert.equal(storage.getItem('ve_world_profile'),'wallet');
});

test('unsafe, malformed or newer records never corrupt an existing save',()=>{
  for(const raw of ['not-json','{"version":2,"bests":{"arc":9}}','{"version":1,"bests":[]}','null']){
    const storage=memory({[CAR_ARENA_RECORD_KEY]:raw});
    assert.equal(carArenaBest(storage,'pulse'),null);
    assert.deepEqual(recordCarArenaBest(storage,'pulse',6),{best:null,newBest:false});
    assert.equal(storage.getItem(CAR_ARENA_RECORD_KEY),raw);
  }
  const storage=memory();
  for(const points of [-1,1.2,Infinity,NaN,'5',undefined])assert.equal(recordCarArenaBest(storage,'arc',points).newBest,false);
  for(const kit of [null,'constructor','__proto__','other'])assert.equal(recordCarArenaBest(storage,kit,5).newBest,false);
  assert.equal(storage.writes.length,0);
  assert.deepEqual(recordCarArenaBest({getItem:()=>null,setItem(){throw Error('blocked');}},'foam',4),{best:null,newBest:false});
});

const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('./launcher.css',import.meta.url),'utf8');

class Element{
  constructor(){
    this.listeners={};this.attributes={};this.hidden=false;this.open=false;this.textContent='';
    this.styleValues=new Map();this.style={setProperty:(key,value)=>this.styleValues.set(key,value)};
  }
  addEventListener(name,fn){this.listeners[name]=fn;}
  fire(name,details={}){
    const event={stopped:false,prevented:false,stopPropagation(){this.stopped=true;},preventDefault(){this.prevented=true;},...details};
    this.listeners[name]?.(event);
    return event;
  }
  setAttribute(name,value){this.attributes[name]=value;}
  getAttribute(name){return this.attributes[name];}
  showModal(){this.open=true;this.openCount=(this.openCount??0)+1;}
  close(){this.open=false;}
  replaceChildren(...items){this.options=items;this.value='';}
}
function setup(held=false){
  const elements={};
  for(const [,id] of html.matchAll(/id="car-arena-([^"]+)"/g)){assert.ok(!elements[id]);elements[id]=new Element();}
  const events=[],storage=memory(),classes=new Set();
  const kits=['pulse','foam','scatter','lance'].map(value=>({value,checked:false}));
  elements.hud.hidden=true;
  elements.power.querySelector=()=>kits.find(kit=>kit.checked);
  elements.power.querySelectorAll=()=>kits;
  const doc={getElementById:key=>elements[key.slice(10)],createElement:()=>new Element(),
    body:{classList:{toggle(name,on){if(on)classes.add(name);else classes.delete(name);}}}};
  const note=key=>value=>events.push([key,value??null]);
  const ui=createCarArenaUi({doc,storage,onOpen:note('open'),onStart:note('start'),onPower:note('power'),onPowerHeld:held?note('hold'):undefined,
    onPause:note('pause'),onResume:note('resume'),onRetry:note('retry'),onMenu:note('menu')});
  return {elements,ui,storage,classes,events,kits};
}

test('native dialogs, one selected arcade weapon and safe result operations',()=>{
  const {ui,elements:e,storage,events,classes,kits}=setup();
  e.launch.fire('click');
  ui.openPicker({cars:[{name:'Roadster'},{name:'Van'}],activeCar:1,kit:'foam'});
  assert.equal(e.picker.open,true);
  assert.equal(e.car.value,'1');
  assert.equal(e.car.options[1].textContent,'Van');
  assert.deepEqual(kits.map(k=>k.checked),[false,true,false,false]);
  assert.equal(e.setup.fire('submit').prevented,true);
  assert.equal(e.picker.open,false);
  assert.deepEqual(events.slice(0,2),[['open',null],['start',{carIndex:1,kit:'foam'}]]);
  ui.showHud();
  assert.equal(classes.has('mode-car-arena'),true);
  assert.equal(e['action-name'].textContent,'Foam');
  e['pause-btn'].fire('click');
  ui.showPause();
  assert.equal(e.hud.hidden,true);
  assert.equal(e.pause.open,true);
  assert.equal(e.pause.fire('cancel').prevented,true);
  assert.deepEqual(events.slice(-2),[['pause',null],['resume',null]]);
  ui.showHud();
  ui.showResults({points:4,leaderPoints:6,completed:false});
  assert.equal(storage.writes.length,0);
  assert.equal(e['result-title'].textContent,'Match incomplete');
  assert.equal(e['result-points'].textContent,'4');
  assert.equal(e['result-leader'].textContent,'6');
  ui.showResults({points:4,leaderPoints:6});
  ui.showResults({points:4,leaderPoints:6});
  assert.equal(storage.writes.length,1);
  assert.equal(e['best-title'].textContent,'Foam arcade best');
  assert.equal(e['result-status'].textContent,'New personal best');
  e.retry.fire('click');
  assert.equal(e.results.open,false);
  assert.equal(classes.has('mode-car-arena'),false);
  assert.deepEqual(events.at(-1),['retry',null]);
  ui.openPicker({cars:[],activeCar:-1});
  assert.equal(e.start.disabled,true);
  e.setup.fire('submit');
  assert.equal(e.picker.fire('cancel').prevented,true);
  assert.equal(e.picker.open,false);
  assert.deepEqual(events.at(-1),['menu',null]);
});

test('results label the real match outcome before showing a single autofocus dialog',()=>{
  const {ui,elements:e,storage}=setup();
  ui.showHud();
  for(const [result,title] of [
    [{won:true,tie:false,reason:'target'},'Win'],
    [{won:false,tie:false,reason:'target'},'Loss'],
    [{won:false,tie:true,reason:'time'},'Draw (time expired)'],
    [{won:true,tie:false,reason:'time'},'Win (time expired)'],
    [{won:false,tie:false,reason:'time'},'Loss (time expired)'],
  ]){
    ui.showResults({points:3,leaderPoints:3,...result});
    assert.equal(e['result-title'].textContent,title);
    assert.equal(e['result-points'].textContent,'3');
    assert.equal(e['result-leader'].textContent,'3');
  }
  assert.equal(e.results.openCount,1);
  assert.equal(storage.writes.length,1);
  assert.match(html,/<dialog id="car-arena-results"[^>]*aria-labelledby="car-arena-result-title"/);
  assert.match(html,/<button[^>]*id="car-arena-retry"[^>]*autofocus/);
});

test('a second touch activates on pointerdown without propagating or double-firing; keyboard click still works',()=>{
  const {ui,elements:e,events}=setup();
  ui.showHud();
  const view={hp:23.1,maxHp:100,points:2,leaderPoints:3,secondsLeft:9.1,actionReady:true};
  ui.update(view);
  assert.equal(e.hp.textContent,'24 / 100');
  assert.equal(e.hp.getAttribute('data-low'),'true');
  assert.equal(e.time.textContent,'0:10');
  assert.equal(e.action.getAttribute('aria-disabled'),'false');
  const touch=e.action.fire('pointerdown',{pointerType:'touch',timeStamp:100,pointerId:2,isPrimary:false});
  assert.equal(touch.stopped,true);
  assert.equal(touch.prevented,true);
  e.action.fire('click',{pointerType:'touch',timeStamp:110,detail:1});
  e.action.fire('click',{timeStamp:115,detail:1});
  e.action.fire('click',{timeStamp:116,detail:0});
  assert.deepEqual(events,[['power',null],['power',null]]);
  ui.update({...view,respawnSeconds:1});
  assert.equal(e.action.getAttribute('aria-disabled'),'true');
  assert.equal(e.status.textContent,'Respawning');
  e.action.fire('click',{timeStamp:800,detail:0});
  ui.update({...view,respawnSeconds:0,shielded:true});
  assert.equal(e.status.textContent,'Spawn shield');
  ui.hide();
  e.action.fire('click',{timeStamp:900,detail:0});
  assert.equal(events.length,2);
});

test('Arena accessibility structure and responsive targets are scoped to Arena',()=>{
  assert.match(html,/<button class="mode-card land-arena"[^>]*aria-controls="car-arena-picker"/);
  assert.match(html,/<dialog id="car-arena-picker"[^>]*aria-labelledby="car-arena-title"/);
  const radios=[...html.matchAll(/name="arena-power" type="radio" value="([^"]+)"/g)];
  assert.deepEqual(radios.map(r=>r[1]),['pulse','foam','scatter','lance']);
  assert.match(html,/<button type="button" id="car-arena-action"[^>]*aria-keyshortcuts="F"/);
  assert.match(html,/<div id="car-arena-status" role="status">/);
  assert.match(html,/<div id="car-arena-feedback" role="status" aria-atomic="true">/);
  assert.match(html,/<button[^>]*id="car-arena-action"[^>]*aria-label="Fire arcade weapon"[^>]*aria-describedby="car-arena-action-name car-arena-action-state"/);
  assert.match(css,/#car-arena-action\{[\s\S]*?min-width:102px;max-width:150px;min-height:54px/);
  assert.match(css,/#car-arena-hud\{[\s\S]*?pointer-events:none/);
  assert.match(css,/#car-arena-pause-btn,#car-arena-action\{[^}]*pointer-events:auto/);
  const arenaHide=css.match(/body\.mode-car-arena :is\(([^)]*#car-nitro[^)]*)\)\{display:none!important\}/)?.[1];
  assert.ok(arenaHide);
  assert.ok(!arenaHide.includes('#car-handbrake')&&!arenaHide.includes('#car-arena-action'));
  assert.match(css,/body\.mode-car-arena #touch-actions \.t-btn:not\(#t-brake\)/);
  assert.match(css,/\.arena-kit input:focus-visible\+span/);
  assert.match(css,/orientation:portrait[\s\S]*?world-strip\{display:grid;grid-template-columns:repeat\(2,/);
});

test('legacy Arc selection falls back to Pulse without writing records',()=>{
  const {ui,elements:e,events,storage,kits}=setup();
  ui.openPicker({cars:[{name:'Roadster'}],activeCar:0,kit:'arc'});
  assert.deepEqual(kits.map(k=>k.checked),[true,false,false,false]);
  e.setup.fire('submit');
  assert.deepEqual(events,[['start',{carIndex:0,kit:'pulse'}]]);
  assert.equal(storage.writes.length,0);
});

test('Fire and incoming feedback use real readiness, cooldown and directional copy',()=>{
  const {ui,elements:e,events}=setup();
  const base={hp:84,maxHp:100,points:0,secondsLeft:32};
  ui.showHud();
  ui.update({...base,cooldownSeconds:.36,feedback:{kind:'incoming',direction:'left',amount:16}});
  assert.equal(e['action-state'].textContent,'Reload 0.4 s');
  assert.equal(e.action.getAttribute('aria-disabled'),'true');
  assert.equal(e.feedback.getAttribute('data-kind'),'incoming');
  assert.equal(e.feedback.textContent,'Hit from left · −16 integrity');
  assert.equal(e.hp.getAttribute('data-hit'),'true');
  e.action.fire('click',{detail:0,timeStamp:11});
  assert.equal(events.length,0);
  ui.update({...base,actionReady:true,cooldownSeconds:0,feedback:{kind:'confirmed',disabled:true}});
  assert.equal(e['action-state'].textContent,'Ready');
  assert.equal(e.action.getAttribute('aria-disabled'),'false');
  assert.equal(e.feedback.textContent,'Rival disabled');
  assert.equal(e.hp.getAttribute('data-hit'),'false');
  ui.update({...base,actionReady:true,feedback:{kind:'pickup',pickup:'charge'}});
  assert.equal(e.feedback.textContent,'Quick Charge collected');
  assert.equal(e.feedback.getAttribute('data-kind'),'pickup');
  assert.equal(e.hp.getAttribute('data-hit'),'false');
  ui.update({...base,actionReady:true,shielded:true,feedback:null});
  assert.equal(e['action-state'].textContent,'Shielded');
  assert.equal(e.action.getAttribute('aria-disabled'),'true');
  assert.equal(e.feedback.textContent,'');
  ui.update({...base,respawnSeconds:1,actionReady:true});
  assert.equal(e['action-state'].textContent,'Respawning');
  ui.showPause();
  ui.update({...base,feedback:{kind:'incoming',direction:'rear',amount:7}});
  assert.equal(e.feedback.textContent,'');
  assert.equal(e.hp.getAttribute('data-hit'),'false');
});
test('active Guard remains legible after the pickup cue, independently of incoming hit feedback',()=>{
  const {ui,elements:e}=setup();
  const base={hp:94,maxHp:100,points:0,secondsLeft:42,actionReady:true};
  ui.showHud();
  ui.update({...base,guardSeconds:2.8,feedback:{kind:'pickup',pickup:'guard'}});
  assert.equal(e.guard.hidden,false);
  assert.equal(e.guard.textContent,'Guard 3s');
  assert.equal(e.feedback.textContent,'Guard collected');
  ui.update({...base,guardSeconds:1.73,feedback:null});
  assert.equal(e.guard.textContent,'Guard 2s');
  assert.equal(e.feedback.textContent,'');
  ui.update({...base,guardSeconds:.6,feedback:{kind:'incoming',direction:'right',amount:6}});
  assert.equal(e.guard.textContent,'Guard 1s');
  assert.equal(e.feedback.textContent,'Hit from right · −6 integrity');
  assert.equal(e.hp.getAttribute('data-hit'),'true');
  assert.equal(e.action.getAttribute('aria-disabled'),'false','Guard is not Spawn Shield');
  ui.update({...base,guardSeconds:0});
  assert.equal(e.guard.hidden,true);
  assert.equal(e.guard.textContent,'');
  ui.update({...base,guardSeconds:1,respawnSeconds:.5});
  assert.equal(e.guard.hidden,true);
  ui.update({...base,guardSeconds:1});
  ui.showPause();
  assert.equal(e.guard.hidden,true);
  assert.match(html,/<span id="car-arena-guard" hidden><\/span>/);
  assert.match(css,/#car-arena-hud:has\(#car-arena-guard:not\(\[hidden\]\)\)/);
});
test('Arena windup text is a non-interactive live status, separate from actual damage and Guard',()=>{
  const {ui,elements:e}=setup();
  ui.showHud();
  const view={actionReady:true,cooldownSeconds:0,threatWarning:true,guardSeconds:2,
    feedback:{kind:'incoming',direction:'left',amount:7}};
  ui.update(view);
  assert.equal(e.warning.textContent,'Rival preparing to fire');
  assert.equal(e.hp.getAttribute('data-hit'),'true');
  assert.equal(e.guard.textContent,'Guard 2s');
  ui.update({...view,threatWarning:false});
  assert.equal(e.warning.textContent,'');
  ui.update(view);
  ui.showPause();
  assert.equal(e.warning.textContent,'');
  ui.update(view);
  assert.equal(e.warning.textContent,'');
  assert.match(html,/<div id="car-arena-warning" role="status" aria-atomic="true"><\/div>/);
  assert.match(css,/#car-arena-warning:not\(:empty\)\{[^}]*pointer-events:none/);
});

test('Arena will not submit a locked Phantom and preserves the original index for owned and stock vehicles',()=>{
  const {ui,elements:e,events}=setup();
  const cars=[{id:'stock',name:'A'},{id:'phantom',name:'Phantom'},{id:'stock-b',name:'B'}];
  let owned=false;const canSelect=spec=>spec.id!=='phantom'||owned;
  ui.openPicker({cars,activeCar:1,canSelect});
  assert.equal(e.car.value,'0');assert.equal(e.car.options[1].disabled,true);
  assert.match(e.car.options[1].textContent,/Garage unlock required/);
  e.car.value='1';e.setup.fire('submit');assert.equal(events.length,0);
  e.car.value='2';e.setup.fire('submit');assert.deepEqual(events.at(-1),['start',{carIndex:2,kit:'pulse'}]);
  owned=true;ui.openPicker({cars,activeCar:1,canSelect});
  assert.equal(e.car.options[1].disabled,false);
  e.setup.fire('submit');assert.deepEqual(events.at(-1),['start',{carIndex:1,kit:'pulse'}]);
});

test('production held Fire supports a second touch, cancels correctly, and does not repeat through a fake click',()=>{
  const {ui,elements:e,events}=setup(true);
  ui.showHud();
  const view={hp:100,maxHp:100,points:0,secondsLeft:100,actionReady:false,cooldownSeconds:.8};
  ui.update(view);
  const active={pointerType:'touch',button:0,pointerId:2,isPrimary:false};
  const down=e.action.fire('pointerdown',active);
  assert.ok(down.stopped&&down.prevented);
  e.action.fire('pointerup',{pointerId:7});
  e.action.fire('click',{detail:1,pointerType:'touch'});
  e.action.fire('pointercancel',{pointerId:2});
  e.action.fire('lostpointercapture',{pointerId:2});
  assert.deepEqual(events,[['hold',true],['hold',false]]);
  e.action.fire('pointerdown',active);
  ui.showPause();
  assert.deepEqual(events.slice(-2),[['hold',true],['hold',false]]);
  ui.showHud();
  ui.update({...view,actionReady:true,chargePrimed:true});
  assert.equal(e['action-state'].textContent,'Charge primed');
  ui.update({...view,actionReady:true,feedback:{kind:'pad',pickup:'repair'}});
  assert.match(e.feedback.textContent,/Integrity full.*Repair stays available/);
  e.action.fire('click',{detail:0});
  assert.deepEqual(events.at(-1),['power',null]);
});

test('expanded stock choices select native radio values, display charge state, and retain independent bests',()=>{
  const {ui,elements:e,storage,events}=setup();
  const cars=[{name:'Roadster'}];
  assert.equal(recordCarArenaBest(storage,'foam',5).best,5);
  ui.openPicker({cars,activeCar:0,kit:'lance'});
  e.setup.fire('submit');
  assert.deepEqual(events.at(-1),['start',{carIndex:0,kit:'lance'}]);
  ui.showHud();
  ui.update({charging:true,actionReady:false,cooldownSeconds:2,hp:100});
  assert.equal(e['action-name'].textContent,'Arc Lance');
  assert.equal(e['action-state'].textContent,'Charging shot');
  assert.equal(e.action.getAttribute('aria-disabled'),'true');
  e.action.fire('click',{detail:0});
  assert.equal(events.filter(([name])=>name==='power').length,0);
  ui.showResults({points:2,completed:true});
  assert.equal(carArenaBest(storage,'lance'),2);
  assert.equal(carArenaBest(storage,'foam'),5);
  assert.equal(carArenaBest(storage,'scatter'),null);
  ui.openPicker({cars,activeCar:0,kit:'scatter'});
  e.setup.fire('submit');
  assert.deepEqual(events.at(-1),['start',{carIndex:0,kit:'scatter'}]);
  ui.showHud();
  assert.equal(e['action-name'].textContent,'Scatter Burst');
});

test('Momentum directions yield to combat warnings, hit feedback and spawn shield',()=>{
  const {ui,elements:e}=setup();
  ui.openPicker({cars:[{name:'Roadster'}],activeCar:0});
  ui.showHud();
  ui.update({momentumText:'Next: West gate',hp:96,actionReady:true});
  assert.equal(e.status.textContent,'Next: West gate');
  ui.update({momentumText:'Momentum',threatWarning:true,hp:96});
  assert.equal(e.status.textContent,'');
  assert.equal(e.warning.textContent,'Rival preparing to fire');
  ui.update({momentumText:'Momentum',hp:88,feedback:{kind:'incoming',direction:'rear',amount:8}});
  assert.equal(e.status.textContent,'');
  assert.match(e.feedback.textContent,/behind/);
  ui.update({momentumText:'Momentum',hp:100,shielded:true});
  assert.equal(e.status.textContent,'Spawn shield');
});


test('Arena deck paints bounded real recharge, primed and locked states without activating Fire',()=>{
  const {ui,elements:e,events}=setup();
  ui.openPicker({cars:[{name:'Roadster'}],activeCar:0,kit:'pulse'});
  ui.showHud();
  const state=options=>{ui.update({hp:99,secondsLeft:50,...options});return [
    e.action.getAttribute('data-charge'),e.action.styleValues.get('--arena-charge-fill')
  ];};
  assert.deepEqual(state({cooldownSeconds:.95}),['reload','0']);
  assert.deepEqual(state({cooldownSeconds:.36}),['reload','0.6']);
  assert.deepEqual(state({cooldownSeconds:.1}),['reload','0.9']);
  assert.deepEqual(state({actionReady:true,chargePrimed:true}),['primed','1']);
  assert.deepEqual(state({charging:true,cooldownSeconds:.37}),['charging','0']);
  assert.deepEqual(state({cooldownSeconds:900}),['reload','0']);
  assert.deepEqual(state({actionReady:true,respawnSeconds:2}),['locked','0']);
  assert.deepEqual(state({actionReady:true}),['ready','1']);
  ui.showPause();
  assert.equal(e.action.getAttribute('data-charge'),'locked');
  assert.equal(e.action.styleValues.get('--arena-charge-fill'),'0');
  assert.deepEqual(events,[]);
});

test('Arena deck gives distinct cues for the existing momentum route, burst and spawn shield',()=>{
  const {ui,elements:e}=setup();
  ui.showHud();
  ui.update({momentumText:'Next: East gate'});
  assert.equal(e.status.getAttribute('data-kind'),'route');
  assert.equal(e.status.textContent,'Next: East gate');
  ui.update({momentumText:'Momentum'});
  assert.equal(e.status.getAttribute('data-kind'),'boost');
  ui.update({momentumText:'Momentum',shielded:true});
  assert.equal(e.status.getAttribute('data-kind'),'shield');
  ui.hide();
  assert.equal(e.status.getAttribute('data-kind'),'');
});

test('dedicated Deck styles are loaded, preserve native Arena controls and separate the phone action targets',()=>{
  const deck=readFileSync(new URL('./car-arena-hud.css',import.meta.url),'utf8');
  const runtime=readFileSync(new URL('./bench/runtime.mjs',import.meta.url),'utf8');
  const deployment=readFileSync(new URL('./bench/vercel-build.mjs',import.meta.url),'utf8');
  assert.match(html,/href="\.\/car-arena-hud.css"/);
  assert.match(deck,/body\.mode-car-arena #car-arena-hud #car-arena-action \{[\s\S]*?width:124px;max-width:124px;min-width:124px;min-height:68px/);
  assert.match(deck,/body\.mode-car-arena #touch-actions #t-brake \{[\s\S]*?width:62px!important;height:50px!important;min-width:62px;min-height:50px/);
  const shared=readFileSync(new URL('./tactical-ui.css',import.meta.url),'utf8');
  assert.match(shared,/#touch-actions \{\s*right:.*!important;\s*bottom:.*!important;/);
  assert.match(deck,/body\.mode-car-arena #touch-actions \{\s*right:calc\(var\(--arena-deck-right\) \+ 134px\)!important;\s*bottom:var\(--arena-deck-base\)!important;/);
  assert.match(deck,/body\.mode-car-arena #veh-controls \{\s*right:calc\(var\(--arena-deck-right\) \+ 206px\)!important;/);
  assert.match(deck,/body\.mode-car-arena #veh-controls #car-handbrake \{\s*width:62px;height:50px;min-width:62px;min-height:50px/);
  assert.match(deck,/bottom:calc\(var\(--arena-deck-base\) \+ 138px\)!important;/);
  assert.match(deck,/right:calc\(var\(--arena-deck-right\) \+ 134px\)/);
  assert.match(deck,/\(orientation:portrait\)[\s\S]*?bottom:calc\(var\(--arena-deck-base\) \+ 78px\)/);
  assert.match(deck,/#car-arena-hud #car-arena-action \.arena-recharge i \{[\s\S]*?scaleX\(var\(--arena-charge-fill\)\)/);
  assert.match(html,/class="arena-recharge" aria-hidden="true"/);
  assert.match(runtime,/'car-arena-hud\.css'/);
  assert.match(deployment,/'car-arena-hud\.css'/);
  assert.doesNotMatch(deck,/#car-nitro|\.mode-br|\.mode-race|\.mode-creative/);
});

test('Arena chrome stays neutral and the touch joystick is an outlined transparent ring',()=>{
  const deck=readFileSync(new URL('./car-arena-hud.css',import.meta.url),'utf8');
  assert.match(deck,/--arena-deck-surface:#101010ad/);
  assert.match(deck,/body\.mode-car-arena #touch-joy \{[\s\S]*?border-radius:50%;[\s\S]*?background:transparent;box-shadow:none/);
  assert.match(deck,/#car-arena-guard:not\(\[hidden\]\) \{[\s\S]*?color:var\(--arena-deck-gold\)/);
  assert.match(deck,/\[data-charge=primed\] \.arena-recharge i \{background:var\(--arena-deck-gold\)/);
  assert.doesNotMatch(deck,/background:\s*#(?:101e26|21343d|1b2b34|443927)/);
});
