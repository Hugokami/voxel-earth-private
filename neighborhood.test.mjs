import test from 'node:test';
import assert from 'node:assert/strict';
import {career} from './js/career.js';
import { B,getTerrainInfo,computeBlockWithInfo } from './js/world.js';
import { createRun, dispatch, spawn, modes, grade, bearing, readRecord, saveRecord } from './js/neighborhood-rules.js';
import {compassDirection,routes,routeSettings,dailyRoute,hasLearnedCourier,completeCourierIntro} from './js/neighborhood-rules.js';

test('courier clock waits for pickup and accepts only ordered stops once',()=>{
  const run=createRun('courier'), [first,second,third]=modes.courier.stops;
  run.tick(500);
  assert.equal(run.phase,'pickup');
  assert.equal(run.elapsed,0);
  assert.equal(run.interact(first),null);
  assert.equal(run.interact({...dispatch,y:dispatch.y+2}),null);
  assert.equal(run.interact(dispatch),dispatch);
  assert.deepEqual(run.targets(),[first]);
  assert.equal(run.interact(second),null);
  run.tick(5);run.interact(first);
  assert.equal(run.interact(first),null);
  run.interact(second);run.interact(third);
  assert.equal(run.phase,'complete');
  assert.equal(run.elapsed,5);
  assert.deepEqual(run.visited,['north','east','west']);
  run.tick(300);assert.equal(run.elapsed,5);
});
test('timeout locks a courier run and new attempt resets it',()=>{
  const run=createRun('courier');
  run.interact(dispatch);
  for(const invalid of [-5,NaN,Infinity])run.tick(invalid);
  assert.equal(run.elapsed,0);
  run.tick(76);
  assert.equal(run.phase,'timeout');
  assert.equal(run.elapsed,75);
  assert.equal(run.interact(modes.courier.stops[0]),null);
  assert.equal(createRun('courier').phase,'pickup');
});
test('landmark hunt is untimed and records all three in any order',()=>{
  const run=createRun('hunt'), [north,east,west]=run.targets();
  run.tick(86400);
  assert.equal(run.elapsed,0);
  run.interact(west);run.interact(north);
  assert.equal(run.interact(west),null);
  assert.deepEqual(run.targets(),[east]);
  run.interact(east);
  assert.equal(run.phase,'complete');
});
test('each mode keeps independent personal records; slower courier runs do not overwrite',()=>{
  const values=new Map(), store={getItem:key=>values.get(key)??null,setItem:(k,v)=>values.set(k,v)};
  assert.equal(readRecord(store,'courier'),null);
  assert.equal(saveRecord(store,'courier',29),true);
  assert.equal(saveRecord(store,'courier',40),false);
  assert.equal(saveRecord(store,'courier',20),true);
  assert.equal(saveRecord(store,'hunt',3),true);
  assert.equal(readRecord(store,'courier'),20);
  assert.equal(readRecord(store,'hunt'),3);
  assert.deepEqual([grade(24),grade(37),grade(60)],['Gold','Silver','Bronze']);
  assert.equal(saveRecord({getItem(){throw Error()}},'hunt',3),false);
});
test('bearing points at the target relative to the camera',()=>{
  const p={x:0,z:0};
  assert.equal(bearing(p,{x:0,z:-4},0),0);
  assert.equal(bearing(p,{x:4,z:0},0),Math.PI/2);
  assert.equal(bearing(p,{x:4,z:0},-Math.PI/2),0);
});
test('both downtown routes have continuous flat, unobstructed walking paths',()=>{
  const block=(x,y,z)=>computeBlockWithInfo(x,y,z,getTerrainInfo(x,z));
  function pavement(x,z){
    assert.ok(![B.AIR,B.WATER].includes(block(x,20,z)),'Ground at '+x+','+z);
    for(let y=21;y<=23;y++)assert.equal(block(x,y,z),B.AIR,'Clearance at '+x+','+y+','+z);
  }
  for(const legs of [[spawn,dispatch,...modes.courier.stops],[spawn,...modes.hunt.stops.toReversed()]]){
    for(let i=1;i<legs.length;i++){
      const a=legs[i-1],b=legs[i], steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z));
      for(let k=0;k<=steps;k++){
        const x=Math.floor(a.x+(b.x-a.x)*k/steps),z=Math.floor(a.z+(b.z-a.z)*k/steps);
        pavement(x,z);
      }
      for(let z=Math.floor(b.z)-1;z<=Math.floor(b.z)+1;z++)for(let x=Math.floor(b.x);x<=Math.floor(b.x)+3;x++)pavement(x,z);
    }
  }
});

test('assisted Courier records are independent and compass legs have cardinal cues',()=>{
  const db=new Map(),storage={getItem:key=>db.get(key)??null,setItem:(key,value)=>db.set(key,value)};
  assert.ok(saveRecord(storage,'courier',30));
  assert.ok(saveRecord(storage,'courier',20,true));
  assert.equal(readRecord(storage,'courier'),30);
  assert.equal(readRecord(storage,'courier',true),20);
  assert.equal(compassDirection({x:0,z:0},{x:3,z:0}),'E');
  assert.equal(compassDirection({x:0,z:0},{x:-1,z:-1}),'NW');
});


test('first Courier pickup teaches the route without starting the clock',()=>{
  const run=createRun('courier','avenue',{tutorial:true});
  assert.equal(run.phase,'pickup');
  run.interact(dispatch);
  assert.equal(run.phase,'briefing');
  assert.equal(run.targets()[0].label,'East Signal Locker');
  run.tick(300);
  assert.equal(run.elapsed,0);
  assert.equal(run.interact(run.targets()[0]),null);
  assert.equal(run.interact(dispatch),dispatch);
  assert.equal(run.phase,'active');
  run.tick(5);
  assert.equal(run.elapsed,5);
  assert.equal(createRun('courier','avenue').interact(dispatch),dispatch);
  const storage=new Map(), db={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
  assert.equal(hasLearnedCourier(db),false);
  completeCourierIntro(db);
  assert.equal(hasLearnedCourier(db),true);
});
test('route rotation is stable within UTC days, each set covers all routes',()=>{
  const first=Date.parse('2027-01-02T00:00:00Z'),day=86400000;
  for(const mode of ['courier','hunt']){
    assert.equal(dailyRoute(mode,first),dailyRoute(mode,first+day-1));
    assert.notEqual(dailyRoute(mode,first),dailyRoute(mode,first+day));
    assert.deepEqual(new Set([0,1,2].map(n=>dailyRoute(mode,first+n*day))),new Set(routes.map(x=>x.id)));
  }
  assert.notEqual(dailyRoute('courier',first),dailyRoute('hunt',first));
});
test('new courses and Compass runs never overwrite existing Downtown records',()=>{
  const values=new Map([['ve_neighborhood_courier','29'],['ve_neighborhood_courier_assisted','21'],['ve_neighborhood_hunt','3']]);
  const store={getItem:key=>values.get(key)??null,setItem:(k,v)=>values.set(k,v)};
  assert.ok(saveRecord(store,'courier',28,false,'avenue'));
  assert.ok(saveRecord(store,'courier',18,true,'avenue'));
  assert.ok(saveRecord(store,'hunt',3,false,'northlink'));
  assert.equal(saveRecord(store,'courier',33,false,'avenue'),false);
  assert.equal(readRecord(store,'courier'),29);
  assert.equal(readRecord(store,'courier',true),21);
  assert.equal(readRecord(store,'courier',false,'avenue'),28);
  assert.equal(readRecord(store,'courier',true,'avenue'),18);
  assert.equal(readRecord(store,'hunt'),3);
  assert.equal(readRecord(store,'hunt',false,'northlink'),3);
  assert.equal(readRecord(store,'hunt',false,'avenue'),null);
});
test('all six authored route corridors and model footprints are clear at street level',()=>{
  const block=(x,y,z)=>computeBlockWithInfo(x,y,z,getTerrainInfo(x,z));
  const open=(x,z)=>{
    assert.ok(![B.AIR,B.WATER].includes(block(x,20,z)),'Ground at '+x+','+z);
    for(let y=21;y<=23;y++)assert.equal(block(x,y,z),B.AIR,'Clearance at '+x+','+y+','+z);
  };
  for(const route of routes){
    for(const mode of ['courier','hunt']){
      const configured=routeSettings(mode,route.id);
      const sites=mode==='hunt'&&route.id==='downtown'?configured.stops.toReversed():configured.stops;
      const points=mode==='courier'?[spawn,dispatch,...sites]:[spawn,...sites];
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z));
        for(let step=0;step<=n;step++)open(Math.floor(a.x+(b.x-a.x)*step/n),Math.floor(a.z+(b.z-a.z)*step/n));
        const ax=Math.floor(b.x+b.art[0]), az=Math.floor(b.z+b.art[1]);
        for(let z=az-1;z<=az+1;z++)for(let x=ax-1;x<=ax+1;x++)open(x,z);
      }
    }
  }
});


test('Fragile only damages cargo during a live job; soft steps and repeated contact are safe',()=>{
  const run=createRun('courier','downtown',{job:'fragile',tutorial:true});
  assert.equal(run.impact(8,18),0);
  run.interact(dispatch);
  assert.equal(run.impact(8,18),0);
  run.interact(dispatch);
  assert.equal(run.impact(3.8,8.6),0,'Normal movement or a flat jump should not damage cargo');
  assert.equal(run.impact(5.8,0),6);
  assert.equal(run.integrity,94);
  run.tick(.6);
  assert.equal(run.impact(5.8,0),0,'Holding into the same wall cannot drain condition');
  run.impact(0,0);run.tick(.15);
  assert.ok(run.impact(8,0)>0);
  run.impact(0,0);run.tick(.6);
  assert.ok(run.impact(0,18)>0);
  for(const stop of run.settings.stops)run.interact(stop);
  assert.equal(run.phase,'complete');
  assert.equal(run.medal(),'Bronze');
  assert.equal(run.walletScore(),75);
  assert.equal(run.impact(15,25),0,'Cargo cannot change after delivery');
  assert.equal(run.score(),run.integrity);
});
test('Express gives longer routes a fair but shorter clock and uses speed for medals',()=>{
  const downtown=createRun('courier','downtown',{job:'express'});
  const avenue=createRun('courier','avenue',{job:'express'});
  assert.ok(avenue.settings.seconds>downtown.settings.seconds);
  assert.ok(avenue.settings.seconds<routeSettings('courier','avenue').seconds);
  downtown.interact(dispatch);downtown.tick(downtown.settings.gold-1);
  assert.equal(downtown.medal(),'Gold');
  downtown.tick(2);assert.equal(downtown.medal(),'Silver');
  downtown.tick(40);assert.equal(downtown.phase,'timeout');
  assert.throws(()=>createRun('courier','downtown',{job:'__proto__'}),RangeError);
});
test('Multi-drop lets players finish the same route in a different order but never count a stop twice',()=>{
  const run=createRun('courier','downtown',{job:'multidrop'});
  run.interact(dispatch);
  const all=run.targets();
  assert.equal(all.length,3);
  run.tick(19);
  for(const stop of [...all].reverse()){
    assert.equal(run.interact(stop),stop);
    assert.equal(run.interact(stop),null);
  }
  assert.equal(run.phase,'complete');
  assert.equal(run.medal(),'Gold');
  assert.equal(run.score(),19);
  assert.equal(run.walletScore(),24);
});
test('job records preserve Classic keys and separate routes and Compass attempts',()=>{
  const values=new Map([['ve_neighborhood_courier','23'],['ve_neighborhood_courier_avenue_assisted','29']]);
  const store={getItem:key=>values.get(key)??null,setItem:(k,v)=>values.set(k,v)};
  assert.ok(saveRecord(store,'courier',92,false,'downtown','fragile'));
  assert.ok(saveRecord(store,'courier',99,true,'downtown','fragile'));
  assert.ok(saveRecord(store,'courier',38,false,'avenue','express'));
  assert.ok(saveRecord(store,'courier',30,false,'avenue','multidrop'));
  assert.equal(saveRecord(store,'courier',90,false,'downtown','fragile'),false);
  assert.equal(saveRecord(store,'courier',45,false,'avenue','express'),false);
  assert.ok(saveRecord(store,'courier',98,false,'downtown','fragile'));
  assert.equal(readRecord(store,'courier'),23);
  assert.equal(readRecord(store,'courier',true,'avenue'),29);
  assert.equal(readRecord(store,'courier',false,'avenue','fragile'),null);
  assert.equal(readRecord(store,'courier',true,'downtown','fragile'),99);
  assert.equal(readRecord(store,'courier',false,'downtown','fragile'),98);
  assert.equal(readRecord(store,'courier',false,'avenue','express'),38);
  assert.equal(readRecord(store,'courier',false,'avenue','multidrop'),30);
});

test('optional Courier jobs share a single first-medal Wallet award',()=>{
  const values=new Map(), storage={getItem:key=>values.get(key)??null,setItem:(k,v)=>values.set(k,v)};
  const first=createRun('courier','avenue',{job:'fragile'});
  first.interact(dispatch);
  for(const stop of first.settings.stops)first.interact(stop);
  const second=createRun('courier','northlink',{job:'express'});
  second.interact(dispatch);second.tick(12);
  for(const stop of second.settings.stops)second.interact(stop);
  assert.equal(first.medal(),'Gold');assert.equal(second.medal(),'Gold');
  assert.equal(career(storage).creditNeighborhood('courier',first.walletScore()).total,115);
  assert.equal(career(storage).creditNeighborhood('courier',second.walletScore()).total,0);
});
