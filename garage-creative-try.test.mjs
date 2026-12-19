import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {creativeCarOffers,garageCreativeTrialRoute} from './js/creative-test-cars.js';
import {canSelectFleetVehicle,ownsVehicle,vehicleCatalog} from './js/economy-rules.js';

const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
const offers=creativeCarOffers([
  {id:'ferrari458',name:'Ferrari'},{id:'porsche911',name:'Porsche'},
  {id:'conceptx',name:'Concept'},{id:'phantom',name:'Phantom'}
]);
const profile=()=>({vehiclesOwned:['ferrari458'],fleet:{car:'ferrari458'},vehicleSelected:'ferrari458',
  vehicleAppearance:{version:1,owned:['cobalt'],equipped:{paint:'cobalt',rims:'factory',stripe:'plain'}}});
test('Garage trial routes only exact locked offers from idle or safe live Creative, not a loaded save lobby',()=>{
  const kit=profile();
  assert.equal(garageCreativeTrialRoute(offers,'ferrari458',kit),null);
  assert.equal(garageCreativeTrialRoute(offers,'nonexistent',kit),null);
  assert.equal(garageCreativeTrialRoute(offers,'phantom',kit).kind,'picker');
  const edition=garageCreativeTrialRoute(offers,'eclipse',kit);
  assert.equal(edition.offer.id,'eclipse');
  assert.equal(edition.offer.stock.id,'conceptx');assert.equal(edition.offer.paint,vehicleCatalog.eclipse.paint);
  assert.equal(garageCreativeTrialRoute(offers,'eclipse',kit,{savedSession:true}),null);
  assert.equal(garageCreativeTrialRoute(offers,'eclipse',kit,{started:true,savedSession:true,creativeFoot:true}).kind,'world');
  assert.equal(garageCreativeTrialRoute(offers,'eclipse',kit,{started:true,savedSession:true}),null);
});

function harness(){
  const nodes=new Map(),loads=[],spawns=[],stops=[],revisions=[];
  function node(){
    const classes=new Set();
    return {children:[],dataset:{},textContent:'',classList:{add(...names){for(const name of names)classes.add(name);},
      remove(...names){for(const name of names)classes.delete(name);},contains:name=>classes.has(name)},
      replaceChildren(){this.children=[];},append(...kids){this.children.push(...kids);}};
  }
  for(const id of ['intro-overlay','creative-map-modal','creative-map-list','creative-map-title'])
    nodes.set(id,node());
  const state={started:false,loading:false,mode:'foot',gameMode:'creative',onGround:true,flyMode:false,px:4,py:21,pz:8,yaw:0};
  const kit=profile(),sandbox={active:false,
    start(map){this.active=true;revisions.push(map);},stop(){this.active=false;stops.push('creative');},
    async spawnAndEnterVehicle(kind,index,opts){spawns.push({kind,id:offers[index].id,opts:{...opts}});return true;}};
  const ctx=createContext({
    state,CREATIVE_CAR_FLEET:offers,garageCreativeTrialRoute,savedCarOwnership:()=>kit,
    sandboxSession:false,ruralWorld:false,crossing:false,riding:null,creativeTowerLiftTerrain:false,
    creativeTowerLift:null,brLaunchGate:{pending:false},brMatch:{active:false,stopMatch(){stops.push('br');}},
    racingCtrl:{active:false,stopRace(){stops.push('race');}},raceLaunching:false,carArena:null,arenaLaunching:false,
    challenges:{active:false},driftRun:{active:false},creativeSandbox:sandbox,
    getFloorUnder:()=>21,getBlock:()=>0,isSolid:()=>true,B:{WATER:7},
    safeGarageCreativeFoot:()=>state.mode==='foot'&&state.onGround&&!state.flyMode&&!ctx.riding,
    canTestDriveCars:()=>state.started&&!state.loading&&state.gameMode==='creative'&&(sandbox.active||ctx.sandboxSession),
    location:{assign(){throw Error('A Garage test must not replace or reload a current world');}},
    document:{getElementById:id=>nodes.get(id),createElement:node,body:node()},
    CREATIVE_MAPS:[{id:'open_world',name:'Metropolis',pois:[]},{id:'oldvale',name:'Oldvale',packUrl:'oldvale.vox',pois:[]}],
    mapHints:{},withCreativeMeridianShop:m=>m,restorePersonalCarAfterTrial:async()=>{},
    activateCustomWorldPack:async cfg=>{loads.push(cfg?.id??'metro');},wuwaMinimap:null,
    getMetropolisInteriorTerrain(){},getMetropolisInteriorBlock(){},getMetropolisCreativeTerrain(){},
    showLoader(){nodes.get('intro-overlay').classList.add('is-loading');},loadFailed:e=>{throw e;},
    enterMode:m=>{state.mode=m;},setGameMode:m=>{state.gameMode=m;},building:false,playModeSoundtrack(){},
    vehicleList:[],readyMetroRail(){},resetCreativeRecovery(){},updateModeUI(){},updateScopeBtnUI(){},
    showPrompt(){},startExp:(m,fn)=>{state.loading=true;ctx.ready=fn;}
  });
  const start=source.indexOf('let garageTrialMapPending='),end=source.indexOf('function loadFailed(',start);
  assert.ok(start>=0&&end>start);
  runInContext(source.slice(start,end),ctx);
  const run=x=>runInContext(x,ctx),choose=()=>nodes.get('creative-map-list').children[0];
  const reveal=()=>{state.loading=false;state.started=true;nodes.get('intro-overlay').classList.remove('is-loading');ctx.ready();};
  return {state,ctx,sandbox,run,choose,reveal,loads,spawns,stops,revisions,kit,nodes};
}
const settle=()=>new Promise(r=>setImmediate(r));

test('actual launcher Garage handoff selects one exact car, waits for map readiness, and cancellation invalidates old buttons',async()=>{
  const h=harness(),before=JSON.stringify(h.kit);
  assert.equal(h.run('requestGarageCreativeTrial("phantom")'),true);
  const stale=h.choose();
  assert.match(h.nodes.get('creative-map-title').textContent,/Try Phantom in Creative/);
  h.run('closeCreativeMapSelector()');stale.onclick();
  await settle();assert.deepEqual(h.loads,[]);assert.deepEqual(h.spawns,[]);
  assert.equal(h.run('requestGarageCreativeTrial("eclipse")'),true);
  assert.equal(h.nodes.get('creative-map-modal').dataset.vehicleTrial,'eclipse');
  const pick=h.choose();pick.onclick();pick.onclick();
  await settle();
  assert.deepEqual(h.loads,['metro']);assert.deepEqual(h.spawns,[],'ground is not ready yet');
  assert.equal(h.run('requestGarageCreativeTrial("phantom")'),false,'cannot stack during loader');
  h.reveal();await settle();
  assert.deepEqual(h.spawns,[{kind:'car',id:'eclipse',opts:{stockOnly:true}}]);
  assert.equal(h.nodes.get('creative-map-modal').dataset.vehicleTrial,undefined);
  assert.equal(canSelectFleetVehicle({id:'conceptx'},h.kit),false,'returned Racing fleet still locks the shared chassis');
  assert.equal(ownsVehicle(h.kit,'eclipse'),false);
  assert.equal(JSON.stringify(h.kit),before,'no wallet or selected Garage car write');
});

test('actual named Creative tries in place without reloading, then rejects a riding or competitive session',async()=>{
  const h=harness(),before=JSON.stringify(h.kit);
  h.ctx.sandboxSession=true;h.state.started=true;
  assert.equal(h.run('requestGarageCreativeTrial("porsche911")'),true);await settle();
  assert.deepEqual(h.spawns,[{kind:'car',id:'porsche911',opts:{stockOnly:true}}]);
  assert.deepEqual(h.loads,[]);assert.deepEqual(h.revisions,[]);assert.deepEqual(h.stops,[]);
  assert.deepEqual([h.state.px,h.state.py,h.state.pz],[4,21,8]);
  assert.equal(canSelectFleetVehicle({id:'porsche911'},h.kit),false,'Racing and Arena ownership stays unowned');
  assert.equal(JSON.stringify(h.kit),before);
  h.ctx.riding={train:true};assert.equal(h.run('requestGarageCreativeTrial("eclipse")'),false);
  h.ctx.riding=null;h.ctx.racingCtrl.active=true;assert.equal(h.run('requestGarageCreativeTrial("eclipse")'),false);
  h.ctx.racingCtrl.active=false;h.state.gameMode='survival';assert.equal(h.run('requestGarageCreativeTrial("eclipse")'),false);
  assert.equal(h.spawns.length,1);
});

test('Garage mounts the free action before the stats, with a distinct 44px control outside the paid row',()=>{
  const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('./launcher.css',import.meta.url),'utf8');
  assert.match(html,/<div id="gar-rank-badge"[^>]*>[^<]+<\/div>\s*<\/div>\s*<section id="gar-trial-slot" hidden><\/section>\s*<section class="garage-specs" aria-label="Specifications">\s*<div class="gar-stat">/);
  assert.match(css,/#garage-modal #gar-try-creative\{[^}]*width:100%;max-width:100%;min-width:min\(44px,100%\);min-height:44px[^}]*background:linear-gradient\([^}]*\)!important/);
  assert.match(css,/#garage-modal\.challenge-picker #gar-trial-slot\{display:none\}/);
});

test('actual showroom renders the top action only when eligible and invalidates detached buttons even after returning to the car',()=>{
  const garage=readFileSync(new URL('./js/garage-showroom.js',import.meta.url),'utf8');
  const extract=garage.slice(garage.indexOf('  const trialSlot='),garage.indexOf('  let appearancePreview='));
  assert.ok(extract.includes('function shop()'));
  const makeNode=()=>({children:[],dataset:{},attrs:{},hidden:true,disabled:false,textContent:'',
    classList:new Set(),setAttribute(name,value){this.attrs[name]=value;},
    append(...children){for(const child of children){child.parentNode=this;this.children.push(child);}},
    replaceChildren(){for(const child of this.children)child.parentNode=null;this.children=[];}});
  const nodes=Object.fromEntries(['gar-trial-slot','garage-modal','gar-shop','gar-select-btn'].map(id=>[id,makeNode()]));
  const modal=nodes['garage-modal'],slot=nodes['gar-trial-slot'],row=nodes['gar-shop'];
  modal.classList.add('open');
  modal.classList.contains=name=>modal.classList.has(name);
  modal.classList.remove=name=>modal.classList.delete(name);
  modal.dataset.garageSurface='showroom';
  const selected=[],clears=[],carOffers=[{id:'porsche911',name:'Porsche'},{id:'ferrari458',name:'Ferrari'}];
  const data={credits:40000,career:{...profile(),tunes:{},kits:{}}};
  const ctx=createContext({
    document:{getElementById:id=>nodes[id],createElement:makeNode},
    garTab:'car',garIdx:0,garageCars:carOffers,planeFleet:[{id:'viper'}],
    career:()=>({load:()=>data}),localStorage:{},performance:{now:()=>10000},paidActionUnlock:0,phantomPreview:'ready',
    ownsVehicle,vehiclePrice:id=>vehicleCatalog[id]?.price,vehicleTunePrice:()=>1000,planeTunePrices:[1000],formatCredits:n=>n+' CR',
    creativeTrialRoute:()=>ctx.route,route:{kind:'picker'},accepted:false,
    onTryInCreative:id=>{selected.push(id);return ctx.accepted;},
    cancelAnimationFrame(){},garRaf:1,isMobile:true,garStage:{clear(){clears.push(true);}}
  });
  runInContext(extract,ctx);
  const render=()=>runInContext('shop()',ctx);
  render();
  const stale=slot.children[0];
  assert.equal(slot.hidden,false);
  assert.equal(stale.id,'gar-try-creative');
  assert.equal(stale.attrs['aria-label'],'Try Porsche in Creative');
  assert.equal(stale.attrs['aria-describedby'],slot.children[1].id);
  assert.equal(!!row.children.find(n=>n.id==='gar-buy'),true,'Buy is still in the paid row');
  assert.equal(!!row.children.find(n=>n.id==='gar-try-creative'),false);
  assert.equal(nodes['gar-select-btn'].disabled,true);
  ctx.garIdx=1;render();
  assert.equal(slot.hidden,true);assert.deepEqual(slot.children,[]);
  ctx.garIdx=0;ctx.garTab='plane';render();
  assert.equal(slot.hidden,true);
  ctx.garTab='car';ctx.route=null;render();
  assert.equal(slot.hidden,true,'an unavailable launch does not leave a prior action');
  ctx.route={kind:'world'};render();stale.onclick();
  assert.deepEqual(selected,[],'old matching selection button is detached');
  assert.match(slot.children[1].textContent,/this Creative world/);
  slot.children[0].onclick();
  assert.equal(slot.hidden,false,'rejected late policy checks refresh without leaving Garage');
  assert.equal(slot.children[0].disabled,false);
  ctx.accepted=true;slot.children[0].onclick();
  assert.equal(slot.hidden,true);assert.equal(modal.classList.has('open'),false);
  assert.deepEqual(selected,['porsche911','porsche911']);assert.equal(clears.length,1);
  modal.classList.add('open');modal.dataset.garageSurface='other';render();
  assert.equal(slot.hidden,true,'shared modal cannot render a showroom-only control');
});
