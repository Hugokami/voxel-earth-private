import {test} from 'node:test';
import assert from 'node:assert/strict';
import {career} from './js/career.js';
import {vehicleCatalog,vehiclePrice,vehicleTunePrice,ownsVehicle,canSelectFleetVehicle,soloVehicleSpec,formatCredits,matchCredits} from './js/economy-rules.js';

const key='ve_challenges_v1';
function fixture(value={credits:0}){
  const data=new Map([[key,JSON.stringify(value)]]);
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  return {data,storage,service:career(storage,()=>Date.UTC(2027,0,4))};
}
const race=(receipt='race-00001',options={})=>({receipt,mode:'race',finished:true,rank:1,time:86,car:'PORSCHE 911 GT3',track:'Test Circuit',discipline:'Grand Prix',complete:true,...options});
const br=(options={})=>({receipt:'br-000001',mode:'br',finished:true,combat:true,combatTime:90,time:108,rank:12,kills:0,...options});

test('full matches pay 1,000 plus performance; genuine short runs still pay; quit and idle losses do not',()=>{
  assert.equal(matchCredits(race()),1250);
  assert.equal(matchCredits(race('race-00002',{solo:true,time:25})),800);
  assert.equal(matchCredits(race('race-00002',{solo:true,time:59})),1000);
  assert.equal(matchCredits(race('race-00002',{finished:false})),0);
  assert.equal(matchCredits(race('race-00002',{time:0})),0);
  assert.equal(matchCredits(race('race-00002',{rank:9})),0);
  assert.equal(matchCredits(race('race-00002',{complete:false})),1250,'Recovered full finish pays without a clean record');
  assert.equal(matchCredits(br()),1000);
  assert.equal(matchCredits(br({rank:1,kills:29})),1350);
  assert.equal(matchCredits(br({combat:false,rank:1})),0);
  assert.equal(matchCredits(br({combatTime:12})),0);
  assert.equal(matchCredits(br({combatTime:20})),400);
  assert.equal(matchCredits(br({combatTime:31,rank:9})),1050);
  assert.equal(matchCredits(br({combatTime:30,rank:20,kills:2})),1040);
});

test('one real receipt settles once across reload; invalid or partial finishes do not advance full-match bonuses',()=>{
  const {service,storage}=fixture({credits:11,levels:{train:[1]}});
  const recovered=race('test-receipt-1',{complete:false});
  assert.equal(service.award(999999,recovered).total,1250,'Controller-provided amount is not relied on');
  const reload=career(storage,()=>Date.UTC(2027,0,4));
  assert.equal(reload.award(1,recovered).total,0);
  assert.equal(reload.award(999,race('test-receipt-2',{finished:false})).total,0);
  assert.equal(reload.award(1,br({receipt:'test-receipt-3',combatTime:21})).total,400);
  assert.equal(reload.load().career.daily,1);
  assert.equal(reload.award(1,br({receipt:'test-receipt-4'})).total,1250);
  const saved=reload.load();
  assert.equal(saved.credits,2911);
  assert.deepEqual(saved.levels.train,[1]);
  assert.deepEqual(saved.career.records,{});
  assert.equal(saved.career.races,1);assert.equal(saved.career.matches,2);
  assert.deepEqual(saved.career.matchReceipts,['test-receipt-1','test-receipt-3','test-receipt-4']);
});

test('preserves old balance, history and dormant tunes without turning usage or selection into ownership',()=>{
  const {service}=fixture({credits:1234,levels:{train:[2]},career:{migrated:true,fleet:{car:'porsche911',plane:'viper'},
    cars:['MCLAREN P1'],tunes:{aventador:2,conceptx:0},skin:1,owned:[0,1],
    walletOwned:['prism'],walletStyles:{trail:'prism'},routeClaims:{courier:115,hunt:85}}});
  const first=service.load();
  assert.equal(first.credits,1234);
  assert.deepEqual(first.career.vehiclesOwned,['ferrari458']);
  assert.equal(first.career.vehicleSelected,'ferrari458');
  assert.equal(first.career.fleet.car,'ferrari458');
  assert.deepEqual(first.career.cars,['MCLAREN P1']);
  assert.deepEqual(first.career.tunes,{aventador:2,conceptx:0});
  assert.equal(service.order('tune','aventador',2),false);
  assert.equal(first.career.fleet.plane,'viper');
  assert.deepEqual(first.career.walletStyles,{trail:'prism'});
  assert.deepEqual(first.career.owned,[0,1]);
  assert.equal(service.creditNeighborhood('courier',20).total,0);
  service.award(1,race('drive-a-loaner',{car:'HYPER CONCEPT X'}));
  assert.equal(ownsVehicle(service.load().career,'conceptx'),false,'A historical or newly recorded name never grants ownership');
});

test('Garage ownership, equip and per-vehicle tunes never charge twice, and competitive specs stay stock',()=>{
  const {service,storage}=fixture({credits:320000,career:{migrated:true}});
  assert.equal(service.order('car','porsche911'),false);
  assert.equal(service.order('tune','porsche911',0),false);
  assert.equal(service.buyVehicle('porsche911',1000),false);
  assert.equal(service.buyVehicle('__proto__',0),false);
  const bought=service.buyVehicle('porsche911',15000);
  assert.equal(bought.credits,305000);
  assert.equal(career(storage).buyVehicle('porsche911',15000),false);
  assert.equal(service.order('car','porsche911').career.fleet.car,'porsche911');
  const tuned=service.order('tune','porsche911',0);
  assert.equal(tuned.credits,302750);
  assert.equal(service.order('tune','porsche911',0),false);
  const stock={id:'porsche911',topSpeed:60,accel:28.5,statAcc:83};
  assert.equal(soloVehicleSpec(stock,tuned.career).topSpeed,61.2);
  assert.equal(stock.topSpeed,60);
  assert.equal(service.buyVehicle('eclipse',300000).credits,2750);
  const owned=service.order('car','eclipse').career;
  assert.equal(owned.vehicleSelected,'eclipse');assert.equal(owned.fleet.car,'conceptx');
  assert.equal(ownsVehicle(owned,'conceptx'),false,'Collector and base are separate grants');
});

test('approved car prices format exactly and no complete tuning path costs more than the car',()=>{
  assert.deepEqual(Object.keys(vehicleCatalog).map(vehiclePrice),[0,15000,55000,55000,100000,180000,300000,500000]);
  for(const [id,car] of Object.entries(vehicleCatalog)){
    const costs=[0,1,2].map(i=>vehicleTunePrice(id,i));
    assert.ok(costs.every(n=>n>0&&n<(car.tuneBasis??car.price)));
    assert.ok(costs.reduce((a,b)=>a+b)<(car.tuneBasis??car.price));
  }
  assert.equal(formatCredits(300000),'300,000 CR');
});

test('Phantom requires a real 500,000 CR purchase; legacy names, preferences, tunes and participation do not grant it',()=>{
  const {service,storage}=fixture({credits:510000,career:{migrated:true,
    fleet:{car:'phantom'},vehicleSelected:'phantom',cars:['PHANTOM','MCLAREN P1'],tunes:{phantom:1,aventador:2}}});
  const spec={id:'phantom'}, first=service.load();
  assert.equal(first.credits,510000);
  assert.equal(ownsVehicle(first.career,'mclaren'),false);assert.equal(ownsVehicle(first.career,'aventador'),false);
  assert.equal(first.career.vehicleSelected,'ferrari458');
  assert.equal(first.career.fleet.car,'ferrari458');
  assert.equal(first.career.tunes.phantom,1,'Dormant metadata does not grant ownership or permit tuning');
  assert.equal(ownsVehicle(first.career,'phantom'),false);
  assert.equal(canSelectFleetVehicle(spec,{vehiclesOwned:{phantom:true}}),false);
  assert.equal(canSelectFleetVehicle(spec,first.career),false);
  assert.equal(canSelectFleetVehicle({id:'conceptx'},first.career),false);
  assert.equal(service.order('car','phantom'),false);
  assert.equal(service.order('tune','phantom',1),false);
  assert.equal(service.buyVehicle('phantom',499999),false);
  assert.equal(service.buyVehicle('phantom',500000).credits,10000);
  const reload=career(storage);
  assert.equal(reload.buyVehicle('phantom',500000),false);
  assert.equal(reload.order('car','phantom').career.fleet.car,'phantom');
  assert.ok(canSelectFleetVehicle(spec,reload.load().career));
  assert.equal(reload.load().credits,10000);
  assert.equal(vehicleTunePrice('phantom',0),75000);
  assert.equal(vehicleTunePrice('phantom',1),125000);
  assert.equal(vehicleTunePrice('phantom',2),200000);
  assert.equal(fixture({credits:499999}).service.buyVehicle('phantom',500000),false);
});
