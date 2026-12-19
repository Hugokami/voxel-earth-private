import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {RACING_WORLD,MOUNTAIN_TRACKS} from './js/custom-maps.js';
import {MARKET_TRACK} from './js/market-racing.js';
import {VOLCANIC_RACING_WORLD as WORLD,VOLCANIC_TRACK as TRACK,VOLCANIC_TUNNEL as TUBE} from './js/volcanic-racing-world.js';
import {circuitPoints} from './js/circuit-bed.js';
import {addCinderRouteArt} from './js/cinder-race-art.js';
import {ghostRecordKey,paceKey} from './js/race-pace.js';
import {TRACK_SIGNATURES} from './js/race-signatures.js';
import {raceCourseFxProfile} from './js/race-course-fx.js';
import {
  raceWorldFor,raceWorldMatches,raceCourseSupportsFormat,raceRecordCourse,
  cinderChaseFraction,cinderShiftLane,cinderRivalLane,cinderContactFraction,
  createCinderChassis,tickCinderChassis,recoverCinderChassis
} from './js/cinder-racing.js';

test('only authored Cinder switches world and record revision, preserving legacy identity',()=>{
  assert.equal(raceWorldFor(TRACK),WORLD);
  assert.equal(raceWorldFor({...TRACK,mechanicsRevision:'changed'}),null);
  assert.equal(raceWorldFor({...TRACK,width:22}),null);
  assert.equal(raceWorldFor(null),null);
  const live={...WORLD,circuit:TRACK};
  assert.equal(raceWorldMatches(live,WORLD,TRACK),true);
  assert.equal(raceWorldMatches({...live,raceBed:''},WORLD,TRACK),false);
  assert.equal(raceWorldMatches({...live,packUrl:'other'},WORLD,TRACK),false);
  assert.equal(raceWorldMatches({...live,circuit:{...TRACK,mechanicsRevision:'wrong'}},WORLD,TRACK),false);
  assert.equal(raceWorldMatches({...RACING_WORLD,circuit:MARKET_TRACK},WORLD,TRACK),false);
  const key=raceRecordCourse(TRACK);
  assert.equal(key,'caldera_coast@lava-1');
  for(const format of ['Grand Prix','Time Attack','Championship','CheckPoint Rush','Hyperloop','Touge','Drift King','Endurance','Elimination']){
    assert.equal(raceCourseSupportsFormat(TRACK,format),['Grand Prix','Time Attack'].includes(format));
    for(const tr of [...MOUNTAIN_TRACKS,MARKET_TRACK]){
      assert.equal(raceWorldFor(tr),RACING_WORLD);
      assert.equal(raceRecordCourse(tr),tr.id);
      assert.equal(raceCourseSupportsFormat(tr,format),true);
    }
  }
  const records=[ghostRecordKey(key,'car'),ghostRecordKey(key,'car','signature'),ghostRecordKey(TRACK.id,'car'),
    paceKey(key,'car','Grand Prix','flying'),paceKey(key,'car','Grand Prix','flying','signature')];
  assert.equal(new Set(records).size,records.length);
  assert.ok(records.every(Boolean));
});

test('the lava hit stays proportional at different frame rates, including swept contact',()=>{
  for(const rate of [30,60,120]){
    const car=createCinderChassis();
    for(let i=0;i<rate;i++)assert.equal(tickCinderChassis(car,1/rate,162,1,162,1,true),false);
    assert.ok(Math.abs(car.hp-88)<1e-10);
    assert.equal(car.hot,true);
    tickCinderChassis(car,.05,162,1,162,1,false);
    assert.equal(car.hot,false);
    assert.ok(Math.abs(car.hp-88)<1e-10);
  }
  assert.equal(cinderContactFraction(158,0,164,0),.5);
  assert.equal(cinderContactFraction(166,0,166,0),0);
  assert.equal(cinderContactFraction(162,22,162,22),0);
  assert.equal(cinderContactFraction(153,1,153,21),0);
  const chassis=createCinderChassis();
  tickCinderChassis(chassis,4,162,0,162,0,true);
  assert.equal(chassis.hp,99.04,'a delayed frame cannot take multiple seconds of health');
  for(let i=0;i<104&&!tickCinderChassis(chassis,.08,162,0,162,0,true);i++){}
  assert.equal(chassis.hp,0);
  assert.equal(recoverCinderChassis(chassis),true);
  assert.deepEqual([chassis.hp,chassis.hot,chassis.recovered],[55,false,1]);
  assert.equal(recoverCinderChassis(chassis),false);
  assert.equal(createCinderChassis().hp,100);
});

test('Cinder paint follows the live deck, keeps the dry lane and marks the real exit',()=>{
  const points=circuitPoints(TRACK,T).slice(0,-1);
  const spline=points.map((pos,i)=>{
    const tan=points[(i+1)%points.length].clone().sub(points[(i+points.length-1)%points.length]).normalize();
    return {pos,tan,right:new T.Vector3(-tan.z,0,tan.x).normalize()};
  });
  const scene=new T.Scene();
  addCinderRouteArt(spline,scene,TRACK.width);
  const lava=scene.getObjectByName('Cinder lava runoff'),dry=scene.getObjectByName('Cinder dry route');
  assert.ok(lava.geometry.index.count>100);
  lava.geometry.computeBoundingBox();dry.geometry.computeBoundingBox();
  const bounds=lava.geometry.boundingBox;
  assert.equal(bounds.min.x,161);
  assert.ok(bounds.max.x>164.55&&bounds.max.x<=166);
  assert.ok(bounds.min.y>43.5&&bounds.max.y<50);
  assert.ok(dry.geometry.boundingBox.min.x<153);
  assert.equal(scene.getObjectByName('Cinder basalt tunnel lamps').count,16);
  const perk=TRACK_SIGNATURES[TRACK.id];
  assert.equal(perk.name,'Thermal Draft');
  assert.ok(TRACK.points[perk.gate][0]<TUBE.minX);
  assert.equal(TRACK.points[perk.gate][1],TUBE.centerZ);
  assert.equal(cinderShiftLane(11,{center:-4,halfWidth:2}).center,3.55);
  assert.equal(cinderRivalLane({pos:{x:156,z:2},tan:{z:1}},-3),2);
  assert.ok(raceCourseFxProfile(TRACK.id));
});

test('chase camera is not clipped in the bore but clears the actual wall and roof',()=>{
  const rock=(x,y,z)=>x>=TUBE.minX&&x<TUBE.maxX&&(y>=TUBE.roofY||z<TUBE.centerZ-TUBE.halfOpening||z>=TUBE.centerZ+TUBE.halfOpening);
  const eye={x:0,y:TUBE.deckY+1.5,z:82};
  assert.equal(cinderChaseFraction(eye,{x:15,y:59,z:82},rock),1);
  assert.equal(cinderChaseFraction({...eye,x:52},{x:62,y:82,z:82},rock),1);
  const high=cinderChaseFraction(eye,{x:12,y:79,z:82},rock);
  const side=cinderChaseFraction(eye,{x:13,y:62,z:100},rock);
  assert.ok(high>.4&&high<.79,high);
  assert.ok(side>.4&&side<.8,side);
});
