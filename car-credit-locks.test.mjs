import {test} from 'node:test';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {career,savedCarOwnership} from './js/career.js';
import {canSelectFleetVehicle,ownsVehicle,equippedVehicleId,fleetVehicleLabel,vehicleCatalog} from './js/economy-rules.js';

const key='ve_challenges_v1';
const cars=Object.entries(vehicleCatalog).map(([id,offer])=>({id,name:offer.name,rank:'A'}));
const spec=id=>cars.find(car=>car.id===id);
function fixture(value={credits:20000}){
  const data=new Map([[key,JSON.stringify(value)]]),writes=[];
  const storage={getItem:k=>data.get(k)??null,setItem(k,v){writes.push(k);data.set(k,v);}};
  return {data,storage,writes,service:career(storage,()=>Date.UTC(2027,0,4))};
}

test('fresh personal choices lock every paid model until real purchase',()=>{
  const {service}=fixture();const start=service.load();
  assert.deepEqual(cars.filter(car=>canSelectFleetVehicle(car,start.career)).map(car=>car.id),['ferrari458']);
  assert.equal(service.order('car','porsche911'),false);
  assert.equal(service.buyVehicle('porsche911',14999),false);
  assert.equal(service.buyVehicle('porsche911',15000).credits,5000);
  assert.equal(service.buyVehicle('porsche911',15000),false);
  assert.deepEqual(service.load().career.vehiclePurchaseIds,['porsche911']);
  assert.ok(canSelectFleetVehicle(spec('porsche911'),service.load().career));
  assert.equal(canSelectFleetVehicle(spec('mclaren'),service.load().career),false);
});

test('v1 mixed entitlements are kept without retroactive charge; old histories cannot infer more access',()=>{
  const initial={credits:1513,levels:{plane:[2]},career:{vehicleCatalogVersion:1,migrated:true,
    vehiclesOwned:['ferrari458','porsche911','eclipse','phantom'],vehicleSelected:'porsche911',fleet:{car:'porsche911',plane:'viper'},
    cars:['MCLAREN P1','LAMBORGHINI AVENTADOR'],records:{road:43},tunes:{porsche911:1,mclaren:2},
    owned:[0,1],walletOwned:['prism'],walletStyles:{trail:'prism'},routeClaims:{hunt:85,courier:115}}};
  const {service,storage}=fixture(initial);
  const migrated=service.load(),c=migrated.career;
  assert.equal(c.vehicleCatalogVersion,2);
  assert.equal(migrated.credits,initial.credits);
  assert.deepEqual(migrated.levels,initial.levels);
  assert.deepEqual(c.vehiclesOwned,initial.career.vehiclesOwned);
  assert.deepEqual(c.vehiclePurchaseIds,['eclipse','phantom']);
  assert.equal(c.vehicleSelected,'porsche911');
  for(const field of ['fleet','cars','tunes','records','owned','walletOwned','walletStyles','routeClaims'])assert.deepEqual(c[field],initial.career[field]);
  assert.equal(ownsVehicle(c,'mclaren'),false);
  assert.equal(service.buyVehicle('porsche911',15000),false);
  assert.deepEqual(career(storage).load().career.vehiclePurchaseIds,['eclipse','phantom']);
});

test('Eclipse remains separately owned and shares its chassis only while equipped',()=>{
  const {service}=fixture({credits:305000});
  const bought=service.buyVehicle('eclipse',300000);
  assert.equal(canSelectFleetVehicle(spec('conceptx'),bought.career),false);
  assert.equal(ownsVehicle(bought.career,'conceptx'),false);
  const eclipse=service.order('car','eclipse').career;
  assert.equal(eclipse.fleet.car,'conceptx');
  assert.equal(equippedVehicleId(spec('conceptx'),eclipse),'eclipse');
  assert.equal(fleetVehicleLabel(spec('conceptx'),eclipse),'Eclipse Concept X');
  assert.equal(service.order('car','conceptx'),false);
  assert.equal(canSelectFleetVehicle(spec('conceptx'),service.order('car','ferrari458').career),false);
});


test('McLaren Gold Edition is independent of the existing car and shares stock pace',()=>{
  const {service}=fixture({credits:110000});
  const id='mclarenGold', price=vehicleCatalog[id].price;
  assert.equal(price,75000);
  assert.ok(price>vehicleCatalog.mclaren.price);
  const before=service.load().career;
  assert.equal(ownsVehicle(before,id),false);
  assert.equal(service.order('car',id),false);
  assert.equal(service.buyVehicle(id,price).credits,110000-price);
  assert.equal(service.buyVehicle(id,price),false);
  assert.equal(ownsVehicle(service.load().career,'mclaren'),false);
  const selected=service.order('car',id).career;
  assert.equal(selected.fleet.car,'mclaren');
  assert.equal(equippedVehicleId(spec('mclaren'),selected),id);
  assert.equal(fleetVehicleLabel(spec('mclaren'),selected),'McLaren P1 Gold Edition');
  assert.equal(service.order('car','mclaren'),false);
  assert.equal(canSelectFleetVehicle(spec('mclaren'),service.order('car','ferrari458').career),false);
});

test('live personal read notices purchases without writing from HUD checks',t=>{
  const {storage,data,writes}=fixture({credits:15000});
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;});
  assert.equal(canSelectFleetVehicle(spec('porsche911'),savedCarOwnership()),false);
  assert.deepEqual(writes,[]);
  data.set(key,JSON.stringify({credits:0,career:{vehicleCatalogVersion:2,vehiclePurchaseIds:['porsche911']}}));
  assert.equal(canSelectFleetVehicle(spec('porsche911'),savedCarOwnership()),true);
  assert.deepEqual(writes,[]);
});

test('real Creative spawn entry refuses calls outside Creative and never drives a previous model when fitting fails',async t=>{
  const vendor=new URL('./assets/three-r160/build/three.module.js',import.meta.url).href;
  const hooks=registerHooks({resolve(specifier,ctx,next){
    // This route does not spawn performers; avoid its unrelated asset preload without a browser.
    if(specifier==='./performer.js')return {url:'data:text/javascript,export function performer(){throw new Error(%22Unexpected actor creation%22)}',shortCircuit:true};
    if(specifier==='three')return {url:vendor,shortCircuit:true};
    if(specifier.startsWith('three/addons/'))return {url:new URL('./assets/three-r160/examples/jsm/'+specifier.slice(13),import.meta.url).href,shortCircuit:true};
    return next(specifier,ctx);
  }});
  t.after(()=>hooks.deregister());
  const {createCreativeSandboxController}=await import('./js/creative-sandbox.js');
  const node={addEventListener(){},setAttribute(){},querySelectorAll(){return [];},classList:{toggle(){}}};
  globalThis.document={body:node,getElementById:()=>node};t.after(()=>{delete globalThis.document;});
  const chosen=[],prompts=[];let creativeAllowed=false,fit=false;
  const vehicle={name:'unchanged',speed:4,mesh:{visible:false},pos:{set(){this.moved=true;}}};
  let parks=0,entered=0;
  const controller=createCreativeSandboxController({vehicles:{car:vehicle},carFleet:cars,planeFleet:[],
    state:{px:0,pz:0,yaw:0},canTestDriveCars:()=>creativeAllowed,
    equipCarSpec:async i=>{chosen.push(i);return fit;},
    sandboxParking(){parks++;return {x:6,z:4,yaw:0};},groundY:()=>10,
    showPrompt:message=>prompts.push(message),enterMode:()=>{entered++;}});
  assert.equal(await controller.spawnAndEnterVehicle('car',1),false);
  assert.deepEqual(chosen,[]);assert.equal(parks,0);assert.deepEqual(prompts,[]);
  creativeAllowed=true;
  assert.equal(await controller.spawnAndEnterVehicle('car',1),false);
  assert.deepEqual(chosen,[1]);assert.equal(parks,1);
  assert.equal(entered,0);assert.equal(vehicle.speed,4);assert.equal(vehicle.pos.moved,undefined);
  fit=true;
  assert.equal(await controller.spawnAndEnterVehicle('car',1),true);
  assert.equal(entered,1);assert.equal(vehicle.speed,0);assert.equal(vehicle.pos.moved,true);
});

test('Garage marks actual driving disabled and BR continues using its separate five-car field fleet',()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const garage=readFileSync(new URL('./js/garage-showroom.js',import.meta.url),'utf8');
  const css=readFileSync(new URL('./launcher.css',import.meta.url),'utf8');
  assert.match(garage,/go\.disabled=car&&\(!owned\|\|modelMissing\)/);
  assert.match(garage,/'LOCKED · BUY FIRST'/);
  assert.match(css,/#garage-modal #gar-select-btn:disabled\{background:#243245/);
  assert.match(main,/carFleet:\s*BR_CAR_FLEET/);
  assert.match(main,/v===vehicles\.car&&!brMatch\?\.active&&!currentPersonalCarAllowed\(\)/);
});
