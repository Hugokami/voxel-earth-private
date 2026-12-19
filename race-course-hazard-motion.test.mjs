import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {
  COURSE_HAZARD_REVISION,COURSE_HAZARD_CUP_KEY,compileCourseHazards,firstCourseHazard,
  resolveCourseHazardMotion,noteCourseHazard,courseHazardSpeed,courseHazardGuidance,
  hazardRecordCourse,hazardCareerRevision,hazardPositionsAt
} from './js/race-course-hazards.js';
import {planCourseHazards} from './js/race-course-hazard-sites.js';
import {prepareCourse,advanceRival,rivalClearTempo} from './js/race-rivals.js';
import {planPixelBlink} from './js/pixel-blink.js';
import {circuitPoints} from './js/circuit-bed.js';
import {MOUNTAIN_TRACKS} from './js/custom-maps.js';
import {MARKET_TRACK} from './js/market-racing.js';
import {VOLCANIC_TRACK} from './js/volcanic-racing-world.js';
import {raceRecordCourse,createCinderTraction} from './js/cinder-racing.js';
import {paceKey,ghostRecordKey} from './js/race-pace.js';
import {createRacingController,RACE_TRACKS} from './js/racing-mode.js';
import {obstacleBestKey} from './js/race-obstacles.js';

const vec=(x,y,z)=>new T.Vector3(x,y,z);
const [hard]=compileCourseHazards([{id:0,x:3,z:100,side:1,middle:3,height:1.4,halfAcross:2,halfDepth:1,
  sample:{pos:vec(0,21,100),tan:vec(0,0,1),right:vec(1,0,0)},safeLane:-4}]);

test('a high-speed driving sweep stops at the real barrier in both directions and lets the driver slide away',()=>{
  const front=resolveCourseHazardMotion([hard],vec(3,21.06,92),vec(3,21.06,109));
  assert.ok(front&&front.z<96.81&&front.z>96.7);
  const reverse=resolveCourseHazardMotion([hard],vec(3,21.06,108),vec(3,21.06,89));
  assert.ok(reverse&&reverse.z>103.2&&reverse.z<103.27);
  const slide=resolveCourseHazardMotion([hard],vec(3,21.06,92),vec(-2,21.06,108));
  assert.ok(slide&&slide.x<-1.9&&slide.z<96.81,'side steering escapes without a reset');
  assert.equal(resolveCourseHazardMotion([hard],vec(-4,21.06,90),vec(-4,21.06,109)),null);
  assert.equal(resolveCourseHazardMotion([hard],vec(3,21.06,99),vec(3,21.06,91)),null,'rare overlap can back out');
  assert.ok(firstCourseHazard([hard],vec(3,21.06,99),vec(3,21.06,91),{strict:true}),'Blink may not start inside');
});

test('different-height courses or jumps clear the barrier; crossing its vertical face on descent still hits',()=>{
  assert.equal(resolveCourseHazardMotion([hard],vec(3,32,90),vec(3,32,109)),null);
  assert.equal(resolveCourseHazardMotion([hard],vec(3,17,90),vec(3,17,109)),null);
  assert.ok(resolveCourseHazardMotion([hard],vec(3,25,96.9),vec(3,21.06,101)),'descent intersecting the true occupied height');
  assert.equal(resolveCourseHazardMotion([hard],vec(3,23.5,90),vec(3,23.5,109)),null);
});

test('a held contact does not stack hit count; departing the footprint re-arms for a later lap',()=>{
  const state={hits:0,last:null},hit={section:hard};
  for(let i=0;i<60;i++){
    assert.equal(noteCourseHazard(state,hit,vec(3,21.06,96.7)),i===0);
    noteCourseHazard(state,null,vec(3,21.06,96.7));
  }
  assert.equal(state.hits,1);
  assert.equal(courseHazardSpeed(48,true),15);
  assert.equal(courseHazardSpeed(-23,false),-10);
  noteCourseHazard(state,null,vec(-4,21.06,112));
  assert.equal(noteCourseHazard(state,hit,vec(3,21.06,96.7)),true);
  assert.equal(state.hits,2);
});

test('Pixel Blink cannot skip the same ordinary-race solid, and can still Blink up the marked bypass',()=>{
  const samples=Array.from({length:360},(_,idx)=>({idx,pos:vec(0,21,idx),tan:vec(0,0,1),right:vec(1,0,0),yaw:Math.PI}));
  const nearest=(x,z)=>samples[Math.max(0,Math.min(359,Math.round(z)))];
  const car={pos:vec(3,21.06,93.5),yaw:Math.PI,_splineIdx:94};
  const plain=planPixelBlink({car,samples,nearest,width:22});
  assert.equal(plain.distance,9);
  const blocked=planPixelBlink({car,samples,nearest,width:22,courseHazards:[hard]});
  assert.ok(blocked.distance<4&&blocked.to.z<96.8);
  car.pos.x=-4;
  assert.equal(planPixelBlink({car,samples,nearest,width:22,courseHazards:[hard]}).distance,9);
});

test('regular layout records split from legacy Blink and Signature; Cinder has its authored mechanics revision and Market keeps the old practice version',()=>{
  const legacy=raceRecordCourse(VOLCANIC_TRACK),newCourse=hazardRecordCourse(legacy,[hard]);
  assert.notEqual(newCourse,legacy);
  assert.equal(newCourse,'caldera_coast@'+VOLCANIC_TRACK.mechanicsRevision+'@'+COURSE_HAZARD_REVISION);
  assert.equal(hazardRecordCourse(legacy,[]),legacy);
  assert.equal(hazardCareerRevision('lava-1',[hard]),'lava-1 / '+COURSE_HAZARD_REVISION);
  assert.equal(hazardCareerRevision('lava-1',[]),'lava-1');
  assert.notEqual(COURSE_HAZARD_CUP_KEY,'ve_cup');
  for(const rules of ['blink','signature']){
    assert.notEqual(ghostRecordKey(legacy,'starter',rules),ghostRecordKey(newCourse,'starter',rules));
    assert.notEqual(paceKey(legacy,'starter','Time Attack',0,rules),paceKey(newCourse,'starter','Time Attack',0,rules));
  }
  assert.equal(obstacleBestKey('lantern_market','starter'),'ve_race_obstacle_blink_1:["lantern_market","starter"]');
});

const tracks=[...MOUNTAIN_TRACKS.slice(0,6),MARKET_TRACK,VOLCANIC_TRACK];
function model(track){
  const points=circuitPoints(track,T),n=points.length-1;
  const samples=points.slice(0,n).map((pos,idx)=>{
    const tan=new T.Vector3().subVectors(points[(idx+1)%n],points[(idx+n-1)%n]).normalize();
    const right=vec(-tan.z,0,tan.x).normalize();
    return {pos,idx,tan,right,yaw:Math.atan2(-tan.x,-tan.z)};
  });
  const course=prepareCourse(samples);
  const gates=track.points.map(([x,z,y])=>{
    const pos=vec(x,y,z);
    const sample=samples.reduce((a,s)=>Math.hypot(s.pos.x-x,s.pos.z-z)<Math.hypot(a.pos.x-x,a.pos.z-z)?s:a);
    return {...sample,pos};
  });
  course.hazards=compileCourseHazards(planCourseHazards(track,samples));
  return {course,gates};
}
function driver(s,lane=0,speed=44,cinder=false){
  return {id:1,speed,topSpeed:55,pos:s.pos.clone().addScaledVector(s.right,lane).add(vec(0,.08,0)),
    yaw:s.yaw,mesh:{rotation:{set(){}}},lane,laneOffset:lane,segment:0,wear:0,shift:{charge:0,time:0,uses:0},
    signature:null,lava:cinder?createCinderTraction():null,air:0,airVy:0,cp:1,lap:0,splineIdx:s.idx};
}

test('clean seeded rivals choose real bypasses on all eight authored circuits, including early Touge',()=>{
  for(const track of tracks){
    const {course,gates}=model(track);
    assert.equal(course.hazards.length,2,track.id);
    if(track.id==='ridge')assert.ok(hazardPositionsAt(course.hazards,gates[9]).length>0);
    for(const h of course.hazards){
      const start=course.samples[(h.warning+course.samples.length-3)%course.samples.length];
      const b=driver(start,h.side*3,38,track.id==='caldera_coast');
      let reacted=false,passed=false;
      for(let i=0;i<800;i++){
        const guide=courseHazardGuidance(course,b,track.width);
        if(guide?.lane*h.side<0)reacted=true;
        advanceRival(b,course,gates,[],{format:'Grand Prix'},.032,b.score??0,track.width,true);
        if(b.splineIdx>=h.index+3){passed=true;break;}
      }
      assert.ok(reacted&&passed,track.id+' obstruction '+h.id+' did not finish bypass');
      assert.equal(b.hazardHits??0,0,track.id+' clean seeded bypass clipped');
    }
  }
});

test('late rival inside occupied lane cannot phase through, loses the same speed and later escapes',()=>{
  const {course,gates}=model(MARKET_TRACK),h=course.hazards[0];
  const start=course.samples[h.index-1];
  const b=driver(start,h.middle,48);
  for(let i=0;i<25&&!b.hazardHits;i++)advanceRival(b,course,gates,[],{format:'Grand Prix'},.032,b.score??0,MARKET_TRACK.width,true);
  assert.equal(b.hazardHits,1,'a bot with too little room should really clip');
  assert.ok(b.speed<=courseHazardSpeed(48,true));
  assert.ok(b.splineIdx<h.index,'collision cannot credit motion through the barrier');
  for(let i=0;i<220&&b.splineIdx<h.index+3;i++)
    advanceRival(b,course,gates,[],{format:'Grand Prix'},.032,b.score??0,MARKET_TRACK.width,true);
  assert.ok(b.splineIdx>=h.index+3,'bot can use the physical bypass without resetting position');
  assert.equal(b.hazardHits,1,'continuous collision does not artificially stack hit penalties');
});

test('Cinder rivals lose speed on the same lava and rejoin the dry line without resetting',()=>{
  const {course,gates}=model(VOLCANIC_TRACK);
  const sample=course.samples.find(s=>s.pos.x>155&&s.pos.z>-14&&s.pos.z<-11);
  assert.ok(sample);
  const dry=driver(sample,3,44,true),wet=driver(sample,-7,44,true);
  wet.hp=dry.hp=380;
  const target={format:'Grand Prix'},width=VOLCANIC_TRACK.width;
  let peakDragLoss=0,everHot=false,escaped=false;
  for(let i=0;i<65;i++){
    advanceRival(dry,course,gates,[],target,.032,dry.score??0,width,true);
    advanceRival(wet,course,gates,[],target,.032,wet.score??0,width,true);
    assert.equal(dry.lava.hot,false,'normal Cinder bypass must stay dry');
    assert.equal(wet.hp,380);
    if(i===4)assert.ok(wet.lava.hot&&wet.speed<20&&dry.speed>38);
    if(wet.lava.hot){everHot=true;peakDragLoss=Math.max(peakDragLoss,dry.speed-wet.speed);}
    else if(everHot)escaped=true;
    assert.ok(wet.splineIdx>=sample.idx,'no reset or artificial reverse progress');
    assert.equal(wet.cp,1,'heat does not change the pending checkpoint');
  }
  assert.ok(everHot&&escaped&&peakDragLoss>22&&wet.speed>23,{everHot,escaped,peakDragLoss,speed:wet.speed});
});

test('the modest clear-pace change fades before sharp corners and preserves their base response',()=>{
  assert.deepEqual(rivalClearTempo(0),{speed:1.055,response:1.74});
  assert.deepEqual(rivalClearTempo(.135),{speed:1,response:1.55});
  assert.ok(rivalClearTempo(.10).speed<1.025);
  assert.ok(.92*rivalClearTempo(0).speed<1,'unboosted clean straight still below the equivalent player class cap');
});

test('the rival tempo stays off in the full existing avoidance corridor without changing normal traffic steering',()=>{
  const samples=Array.from({length:220},(_,idx)=>({idx,pos:vec(0,21,idx),tan:vec(0,0,1),right:vec(1,0,0),yaw:Math.PI}));
  const course=prepareCourse(samples),gates=[samples[0],samples[100]],dt=.05;
  const base=target=>40+(target-40)*(1-Math.exp(-1.55*dt));
  const drive=(ahead,lateral=0,finished=false)=>{
    const b=driver(samples[25],0,40);
    const field=ahead===null?[]:[{pos:vec(lateral,21.08,25+ahead),finished}];
    advanceRival(b,course,gates,field,{format:'Grand Prix'},dt,0,20,true);
    return b;
  };
  for(const forward of [5,8,11.99]){
    const b=drive(forward);
    assert.equal(b.speed,base(55));
    assert.ok(b.lane>0,'prior avoidance steer holds');
  }
  assert.equal(drive(4).speed,base(55*.75),'prior close-car slowdown holds');
  const clear=drive(null).speed;
  assert.ok(clear>base(55));
  for(const b of [drive(12),drive(-5),drive(8,2.31),drive(8,0,true)])assert.equal(b.speed,clear);
});

test('normal live Time Attack rejects dirty saves, writes clean layout keys, and reopens the right ghost',()=>{
  const scene=new T.Scene(),ui={},store=new Map(),settled=[];
  globalThis.matchMedia=()=>({matches:true});
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const ctx={fillRect(){},fillText(){},scale(){},beginPath(){},arc(){},fill(){},stroke(){},
    moveTo(){},lineTo(){},closePath(){},createLinearGradient:()=>({addColorStop(){}})};
  globalThis.Path2D=class {};
  globalThis.document={createElement:()=>({getContext:()=>ctx}),getElementById:id=>ui[id]??={
    dataset:{},style:{setProperty(){}},setAttribute(){},classList:{remove(){},add(){}},querySelector(){return null;}
  }};
  const ctrl=createRacingController({scene,groundY:()=>20,audio:{},spawnParticle(){},showPrompt(){},
    awardCredits:(value,info)=>{settled.push({value,info});return '+'+value+' CR';}});
  const t=MARKET_TRACK, index=RACE_TRACKS.findIndex(p=>p.id===t.id), {gates}=model(t);
  const spec={id:'ferrari458',topSpeed:59,nitroCap:1};
  const car={spec,pos:new T.Vector3(),mesh:new T.Group(),nitroLight:{intensity:0},name:'F458'};
  const tape=JSON.stringify([[0,0,22,0,0],[60,1,22,1,0]]),pace=JSON.stringify(gates.map((_,i)=>4+i*2));
  for(const rules of ['blink','signature']){
    store.set(ghostRecordKey(t.id,spec.id,rules),tape);
    store.set(paceKey(t.id,spec.id,'Time Attack',0,rules),pace);
  }
  store.set('ve_cup','{"next":1,"points":[12,9,7,5,4,3,2,1]}');
  const old=new Map(store);
  const tick=dt=>ctrl.update(dt,0,car,false);
  const setup=()=>{ctrl.startRace(index,car,'Time Attack');tick(3.4);};
  function finish(){
    for(const k of [...gates.keys()].slice(1).concat(0)){
      const g=gates[k];car.yaw=car.travelYaw=g.yaw;car._splineIdx=g.idx;
      car.pos.copy(g.pos).addScaledVector(g.tan,-2);tick(.25);
      car.pos.addScaledVector(g.tan,4);tick(.25);
    }
    assert.ok(ctrl.locked);
  }
  setup();
  assert.equal(ctrl.hazardRevision,COURSE_HAZARD_REVISION);
  assert.equal(ctrl.courseHazards.length,2);
  assert.equal(scene.getObjectByName('Personal best ghost'),undefined);
  const regular=hazardRecordCourse(t.id,ctrl.courseHazards);
  const newGhost=ghostRecordKey(regular,spec.id,'blink');
  const newPace=paceKey(regular,spec.id,'Time Attack',0,'blink');
  const h=ctrl.courseHazards[0];
  car.pos.copy(h.sample.pos).addScaledVector(h.sample.right,h.middle).addScaledVector(h.sample.tan,-8);car.pos.y+=.06;
  car.speed=46;car.yaw=car.travelYaw=h.sample.yaw;car._splineIdx=h.index;
  ctrl.applyTrackPhysics(car,.05,h.sample.tan.x*16,h.sample.tan.z*16,false);
  assert.equal(ctrl.hazardHits,1);
  assert.ok(car.speed<=15);
  assert.ok(car.pos.clone().sub(h.sample.pos).dot(h.sample.tan)<-2.5);
  finish();assert.equal(store.has(newGhost),false);assert.equal(store.has(newPace),false);
  assert.equal(settled.at(-1).info.complete,false);
  assert.ok(settled.at(-1).value>0,'a clipped finish is still an ordinary credited race');
  for(const [key,value] of old)assert.equal(store.get(key),value);
  setup();finish();
  assert.ok(store.has(newGhost)&&store.has(newPace));
  assert.equal(settled.at(-1).info.complete,true);
  assert.equal(settled.at(-1).info.recordRevision,COURSE_HAZARD_REVISION);
  setup();
  assert.ok(scene.getObjectByName('Personal best ghost'));
  ctrl.stopRace();
  ctrl.startRace(index,car,'Time Attack','signature');tick(3.4);
  assert.equal(ctrl.rules,'signature');assert.equal(scene.getObjectByName('Personal best ghost'),undefined);
  finish();assert.ok(store.has(ghostRecordKey(regular,spec.id,'signature')));
  assert.ok(store.has(paceKey(regular,spec.id,'Time Attack',0,'signature')));
  for(const [key,value] of old)assert.equal(store.get(key),value);
  ctrl.stopRace();
});
