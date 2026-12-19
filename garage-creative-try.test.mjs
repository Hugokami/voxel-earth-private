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
