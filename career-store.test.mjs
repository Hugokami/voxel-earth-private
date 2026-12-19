import {test} from 'node:test';
import assert from 'node:assert/strict';
import {career,tuneFleet} from './js/career.js';
const key='ve_challenges_v1';
function fixture(credits){
  const db=new Map([[key,JSON.stringify({credits,levels:{train:[1]}})]]);
  const storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  return {storage,service:career(storage),db};
}
test('upgrades use current wallet, reject stale quotes and cap after three levels',()=>{
  const {service,storage}=fixture(9600);
  const other=career(storage);
  assert.ok(service.order('tune','ferrari458',0));
  assert.equal(other.order('tune','ferrari458',0),false);
  for(const n of [1,2])assert.ok(other.order('tune','ferrari458',n));
  assert.equal(service.order('tune','ferrari458',3),false);
  const data=service.load();
  assert.equal(data.credits,0);
  assert.deepEqual(data.levels.train,[1]);
  const specs=[{id:'ferrari458',topSpeed:100,accel:10,statAcc:80}];
  for(let i=0;i<2;i++)tuneFleet(specs,data.career);
  assert.equal(specs[0].topSpeed,106);
  assert.equal(specs[0].accel,11.5);
});
test('starter kit charges once, survives rewards, reload and trim changes',()=>{
  const {service,storage}=fixture(7499);
  assert.equal(service.order('weapon','akm',0),false);
  service.award(151,{mode:'br',kills:0,rank:3});
  service.order('weapon','akm',4500,{scope:'red_dot'});
  assert.equal(service.order('weapon','akm',4500),false);
  service.order('weapon','akm',0,{scope:'scope_4x'});
  service.order('plane','viper');
  service.equip(1);
  service.award(250,{mode:'race',rank:1,car:'A',track:'B',discipline:'C',time:42,complete:true});
  const data=career(storage).load();
  assert.equal(data.credits,650);
  assert.equal(data.career.kits.akm.scope,'scope_4x');
  assert.equal(data.career.starter,'akm');
  assert.equal(data.career.fleet.plane,'viper');
  assert.equal(data.career.skin,1);
});
test('failed write leaves previous balance and inventory intact',()=>{
  const {service,storage,db}=fixture(5000),before=db.get(key);
  storage.setItem=()=>{throw Error('Quota');};
  assert.throws(()=>service.order('weapon','akm',4500));
  assert.equal(db.get(key),before);
});

test('route rewards credit only first medal and the improvement delta, with a single wallet',()=>{
  const {service,storage}=fixture(90);
  storage.setItem('ve_challenge_workshop',JSON.stringify({credits:10}));
  assert.equal(service.creditNeighborhood('courier',74).total,40);
  assert.equal(career(storage).creditNeighborhood('courier',42).total,0);
  assert.equal(service.creditNeighborhood('courier',35).total,35);
  assert.equal(service.creditNeighborhood('courier',23).total,40);
  assert.equal(service.creditNeighborhood('courier',12).total,0);
  assert.equal(service.creditNeighborhood('hunt',2),null);
  assert.equal(service.creditNeighborhood('hunt',3).total,85);
  assert.equal(career(storage).creditNeighborhood('hunt',3).total,0);
  assert.equal(service.creditNeighborhood('courier',76),null);
  assert.equal(service.creditNeighborhood('__proto__',3),null);
  assert.equal(service.load().credits,300);
  assert.equal(service.load().career.matches,0);
  assert.equal(service.load().career.races,0);
  assert.deepEqual(service.load().levels.train,[1]);
});
test('wallet purchases validate prices, persist equip, and never double-charge',()=>{
  const {service,storage}=fixture(11000);
  assert.equal(service.orderWalletItem('__proto__',0),false);
  assert.equal(service.orderWalletItem('dockrunner',0),false);
  assert.deepEqual(service.orderWalletItem('dockrunner',7500).career.walletStyles,{car:'dockrunner'});
  assert.equal(career(storage).orderWalletItem('dockrunner',7500),false);
  assert.equal(service.orderWalletItem('survey',8000),false);
  assert.equal(service.orderWalletItem('meridian',3500).credits,0);
  assert.deepEqual(service.orderWalletItem('dockrunner',0).career.walletStyles,{courier:'meridian'});
  assert.deepEqual(career(storage).orderWalletItem('dockrunner',0).career.walletStyles,{car:'dockrunner',courier:'meridian'});
  const settled=service.award(50,{mode:'br',rank:3,kills:0});
  assert.equal(settled.data.credits,50);
  assert.deepEqual(settled.data.career.walletOwned,['dockrunner','meridian']);
});
test('invalid saved wallet equipment does not grant ownership or consume currency',()=>{
  const {storage,service}=fixture(20);
  storage.setItem(key,JSON.stringify({credits:20,career:{walletOwned:['fake','survey'],walletStyles:{car:'dockrunner',plane:'survey',trail:'survey'}}}));
  assert.deepEqual(service.load().career.walletStyles,{plane:'survey'});
  assert.deepEqual(service.load().career.walletOwned,['survey']);
  assert.equal(service.load().credits,20);
});
