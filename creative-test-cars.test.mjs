import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import assert from 'node:assert/strict';
import {creativeCarOffers,creativeCarSpec} from './js/creative-test-cars.js';
import {canSelectFleetVehicle,equippedVehicleId,ownsVehicle,soloVehicleSpec,fleetVehicleLabel,vehicleCatalog} from './js/economy-rules.js';
import {PHANTOM_SPEC} from './js/phantom-spec.js';
import {appearancePaintHex,equippedVehicleAppearance,stockAppearance} from './js/vehicle-appearance.js';

const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
function span(first,after){
  const a=source.indexOf(first),b=source.indexOf(after,a);
  assert.ok(a>=0&&b>a,first);
  return source.slice(a,b);
}
function runtime(){
  const state={started:true,loading:false,mode:'foot',gameMode:'creative',onGround:true,flyMode:false,px:0,py:21,pz:0,vy:0};
  const kit={fleet:{car:'porsche911'},vehicleSelected:'porsche911',vehiclesOwned:['porsche911'],
    tunes:{porsche911:2,phantom:3,eclipse:3},
    vehicleAppearance:{version:1,owned:['cobalt','gold','ivory'],equipped:{paint:'cobalt',rims:'gold',stripe:'ivory'}}};
  const requests=[],notices=[],writes=[];
  const actor={fallback:{visible:true},body:{add(){},remove(){}}};
  const bridge=createContext({state,vehicles:{car:actor},PHANTOM_SPEC,creativeCarOffers,creativeCarSpec,vehicleCatalog,
    canSelectFleetVehicle,equippedVehicleId,ownsVehicle,soloVehicleSpec,fleetVehicleLabel,savedCarOwnership:()=>kit,
    activeCarIdx:1,savedKit:()=>{writes.push('save');return kit;},
    creativeSandbox:{active:true,jetpack:{active:false}},savedWorldPlaying:()=>false,sandboxSession:false,ruralWorld:false,activeCustomMap:null,
    riding:null,creativeTowerLiftTerrain:false,creativeTowerLift:null,getBlock:()=>0,isSolid:()=>true,getFloorUnder:()=>21,B:{WATER:7},
    brLaunchGate:{pending:false},brMatch:null,racingCtrl:null,raceLaunching:false,
    carArena:null,arenaLaunching:false,challenges:{active:false},driftRun:{active:false},
    phantomPhase:{busy:false,interrupt(){}},getSavedPaintHex:()=>0x123456,batchConceptBody(){},
    appearancePaintHex,equippedVehicleAppearance,stockAppearance,applyVehicleAppearance:(model,hex,look)=>{model.paint=hex;model.look=look;},
    loadCachedGLB:(url,size,yaw,needed)=>new Promise((resolve,reject)=>{
      const model={url,traverse(){},getObjectByName(){}};
      requests.push({url,resolve:()=>resolve(needed()?model:null),reject});
    }),
    enterMode:mode=>{state.mode=mode;},updateModeUI(){},showPrompt:text=>notices.push(text),console:{warn(){}},
    document:{body:{classList:{remove(){}}}}});
  runInContext(span('const BR_CAR_FLEET = [','const PLANE_FLEET = [')+
    span('let creativeTrialOffer=null','async function equipPlaneSpec('),bridge);
  const run=script=>runInContext(script,bridge);
  const fit=id=>run('equipCreativeTrial(CREATIVE_CAR_FLEET.findIndex(car=>car.id==='+JSON.stringify(id)+'))');
  return {state,kit,requests,notices,writes,actor,bridge,run,fit};
}

test('Creative trials include every catalog offer; locked Editions ignore dormant upgrades and use explicit paint',()=>{
  const {run,kit}=runtime();
  const offers=Array.from(run('CREATIVE_CAR_FLEET'));
  assert.deepEqual(offers.map(x=>x.id),['ferrari458','porsche911','mclaren','mclarenGold','aventador','conceptx','eclipse','phantom']);
  const find=id=>offers.find(x=>x.id===id),eclipse=find('eclipse'),base=find('conceptx');
  assert.equal(find('mclarenGold').stock,find('mclaren').stock);
  assert.equal(find('mclarenGold').paint,vehicleCatalog.mclarenGold.paint);
  assert.equal(eclipse.stock,base.stock);
  assert.equal(eclipse.name,vehicleCatalog.eclipse.name);
  assert.equal(eclipse.paint,vehicleCatalog.eclipse.paint);
  assert.equal(creativeCarSpec(eclipse,kit,true),base.stock,'unowned Eclipse trial cannot use stale paid tunes');
  const owningEclipse={...kit,vehiclesOwned:[...kit.vehiclesOwned,'eclipse']};
  assert.ok(creativeCarSpec(eclipse,owningEclipse,true).accel>base.stock.accel);
  assert.equal(creativeCarSpec(base,{...owningEclipse,vehicleSelected:'eclipse'},true),base.stock);
});

test('production equip uses exact Eclipse paint, read-only restore of entitled saved car, and cannot leak on failed or stale loads',async()=>{
  const {state,kit,requests,writes,actor,bridge,run,fit}=runtime(),before=JSON.stringify(kit);
  assert.equal(await run('equipCarSpec(4)'),false,'normal bridge still rejects the paid Concept X');
  writes.length=0;
  const early=fit('conceptx'),later=fit('eclipse');
  assert.equal(requests.length,2);
  assert.equal(requests[0].url,requests[1].url,'same GLB for two distinguishable offers');
  requests[1].resolve();
  assert.equal(await later,true);
  requests[0].resolve();
  assert.equal(await early,false,'slower Concept X cannot repaint the Eclipse');
  assert.equal(actor.name,'Eclipse Concept X');
  assert.equal(actor.modelNode.paint,vehicleCatalog.eclipse.paint);
  assert.deepEqual(actor.modelNode.look,stockAppearance,'unowned edition does not inherit optional paid car looks');
  assert.equal(run('activeCarIdx'),1,'persisted personal index remains the Porsche');

  const failed=fit('phantom');requests[2].reject(Error('offline'));
  assert.equal(await failed,false);
  assert.equal(actor.name,'Eclipse Concept X','failed trial leaves previous working car alone');
  assert.equal(run('creativeTrialOffer.id'),'eclipse');

  const pending=fit('phantom');
  state.mode='car';bridge.creativeSandbox.active=false;bridge.brLaunchGate.pending=true;
  assert.equal(run('currentPersonalCarAllowed()'),false,'borrowed car is denied even before timed mode restore');
  const restore=run('restorePersonalCarAfterTrial()');
  requests[3].resolve();
  assert.equal(await pending,false,'leaving Creative cancels a pending Phantom model');
  requests[4].resolve();
  await restore;
  assert.equal(state.mode,'foot');
  assert.equal(actor.spec.id,'porsche911');
  assert.match(actor.modelNode.url,/porsche/);
  assert.equal(actor.modelNode.paint,0x2563eb);
  assert.deepEqual(actor.modelNode.look,{paint:'cobalt',rims:'gold',stripe:'ivory'});
  assert.equal(run('creativeTrialOffer'),null);
  assert.deepEqual(writes,[],'trial and normal restore only peek at account progress');
  assert.equal(JSON.stringify(kit),before);
  assert.equal(canSelectFleetVehicle({id:'phantom'},kit),false);
});

test('named Creative worlds can request the same cars without admitting Survival or a competitive session',async()=>{
  const {bridge,run,fit,requests}=runtime();
  bridge.creativeSandbox.active=false;
  bridge.savedWorldPlaying=()=>true;bridge.sandboxSession=true;
  const trial=fit('phantom');requests[0].resolve();
  assert.equal(await trial,true);
  bridge.ruralWorld=true;assert.equal(run('liveCreativeTrial()'),false);
  assert.equal(await fit('eclipse'),false);
  bridge.ruralWorld=false;bridge.raceLaunching=true;
  assert.equal(await fit('eclipse'),false);
  bridge.raceLaunching=false;bridge.carArena={active:true};
  assert.equal(await fit('eclipse'),false);
  bridge.carArena=null;bridge.challenges.active=true;
  assert.equal(await fit('eclipse'),false);
  bridge.challenges.active=false;bridge.driftRun.active=true;
  assert.equal(await fit('eclipse'),false);
  assert.equal(requests.length,1);
  const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  assert.match(html,/id="qp-test-drive"[^>]+hidden/);
  assert.match(source,/testDrivePause\.hidden=!sandboxSession\|\|ruralWorld/);
  assert.match(html,/<dialog id="creative-test-drive-dialog"/);
});

test('Garage-only stock fitting ignores existing paint, rims, stripes and tuning and cancels if no longer on foot',async()=>{
  const {state,requests,writes,actor,bridge,run}=runtime();
  bridge.sandboxSession=true;
  const first=run('equipCreativeTrial(1,{stockOnly:true})');
  requests[0].resolve();assert.equal(await first,true);
  assert.equal(run('vehicles.car.spec===CAR_FLEET[1]'),true,'no owned tuning in a Garage trial');
  assert.equal(actor.modelNode.paint,0xcc1818);
  assert.deepEqual(actor.modelNode.look,stockAppearance);
  assert.deepEqual(writes,[]);

  const pending=run('equipCreativeTrial(4,{stockOnly:true})');
  state.mode='car';requests[1].resolve();
  assert.equal(await pending,false,'leaving the on-foot context cancels a late model fit');
  assert.equal(actor.spec.id,'porsche911');
  assert.equal(actor.modelNode.paint,0xcc1818);
});

test('a pending Garage trial cannot install a model after boarding, flight, takeoff or a move away',async()=>{
  for(const [name,interrupt] of [
    ['train',h=>{h.bridge.riding={train:true};}],
    ['lift',h=>{h.bridge.creativeTowerLiftTerrain=true;h.bridge.creativeTowerLift={riding:true};}],
    ['Creative flight',h=>{h.state.flyMode=true;}],
    ['jetpack',h=>{h.bridge.creativeSandbox.jetpack.active=true;}],
    ['jump off the ground',h=>{h.state.onGround=false;h.state.vy=4;}],
    ['walking away',h=>{h.state.px=4;}],
    ['Racing starts loading',h=>{h.bridge.raceLaunching=true;}]
  ]){
    const h=runtime(),before=JSON.stringify(h.kit);
    const pending=h.run('equipCreativeTrial(4,{stockOnly:true})');
    assert.equal(h.requests.length,1,name);
    interrupt(h);
    h.requests[0].resolve();
    assert.equal(await pending,false,name);
    assert.equal(h.actor.modelNode,undefined,name);
    assert.equal(h.run('creativeTrialOffer'),null,name);
    assert.equal(JSON.stringify(h.kit),before,name);
    assert.deepEqual(h.writes,[],name);
  }
});
