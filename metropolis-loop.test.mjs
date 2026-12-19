import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metroStations} from './js/metropolis-rail.js';
import {B,computeBlockWithInfo,getTerrainInfo,RAIL_STATIONS,NS_RAIL_STATIONS} from './js/world.js';
import {METRO_COASTAL_BED_Y,METRO_LOOP_LENGTH,METRO_LOOP_HALF_WIDTH,LOOP_COACH_PITCH,metroLoopPose,metroLoopCurves,metroLoopArticulates,
  metroLoopDistance,metroLoopDistanceForX,metroLoopStops,metroLoopState,stepMetroLoop} from './js/metropolis-loop.js';

const stops=metroLoopStops(metroStations(RAIL_STATIONS,NS_RAIL_STATIONS));
const passable=new Set([B.AIR,B.WATER,B.RAIL,B.BRAKE_RAIL,B.BOOST_RAIL]);
const groundAt20=new Set([B.ASPHALT,B.CONCRETE,B.GRASS,B.SIDEWALK,B.DIRT,B.SAND]);
const cache=new Map();
function get(x,y,z){
  x=Math.floor(x);z=Math.floor(z);
  const key=x+','+z;
  if(!cache.has(key))cache.set(key,getTerrainInfo(x,z));
  return computeBlockWithInfo(x,y,z,cache.get(key));
}

test('one physical loop closes and continuously joins both existing straight rails',()=>{
  assert.ok(METRO_LOOP_LENGTH>2000&&METRO_LOOP_LENGTH<2200);
  for(const [x,dir,z] of [[-499,1,81.5],[425,1,81.5],[425,-1,88.5],[-499,-1,88.5]]){
    const distance=metroLoopDistanceForX(x,dir),p=metroLoopPose(distance);
    assert.ok(Math.abs(p.x-x)<1e-8&&Math.abs(p.z-z)<1e-8);
    assert.ok(Math.abs(p.dx-dir)<1e-8&&Math.abs(p.dz)<1e-8);
  }
  let prev=metroLoopPose(-.23);
  for(let d=0;d<METRO_LOOP_LENGTH;d+=.23){
    const p=metroLoopPose(d);
    assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<.231,'no pose jump at a joining track');
    assert.ok(p.dx*prev.dx+p.dz*prev.dz>.9998,'no snapped reversal');
    assert.equal(p.y,METRO_COASTAL_BED_Y+.12);
    prev=p;
  }
  const start=metroLoopPose(0),end=metroLoopPose(METRO_LOOP_LENGTH);
  assert.deepEqual(start,end);
  assert.ok(Math.hypot(prev.x-start.x,prev.z-start.z)<.231);
});

test('stock terrain has original rail foundations and clear space above the turnaround grading',()=>{
  const curves=metroLoopCurves(.4);
  assert.equal(curves.size,2);
  for(const [terminal,strip] of curves){
    let anchored=0;
    for(const {a,b,mid:p} of strip){
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.401);
      for(const off of [-2,-METRO_LOOP_HALF_WIDTH,0,METRO_LOOP_HALF_WIDTH,2]){
        const x=p.x-off*p.dz,z=p.z+off*p.dx;
        assert.ok(x>=-553&&x<480&&z>64&&z<106,'clear of expansion and stream boundary');
        for(let y=20;y<=24;y++){
          const id=get(x,y,z);
          assert.ok(passable.has(id)||(y===20&&groundAt20.has(id)),`${terminal} blocked by ${id} at ${x},${y},${z}`);
        }
      }
      for(let y=19;y>=3;y--)if(!passable.has(get(p.x,y,p.z))){anchored++;break;}
    }
    assert.equal(anchored,strip.length,'turn deck can be rooted with piers all along the route');
  }
  // In straight parts all four coaches retain the existing two rail lanes;
  // both tracks are continuously supported even beyond the old turning stops.
  for(let x=-499;x<425;x++)for(const z of [81.5,88.5]){
    assert.equal(get(x,19,z),B.CONCRETE);
    for(let y=21;y<=23;y++)assert.ok(passable.has(get(x,y,z)));
  }
});

test('the five different districts are all served once per lap, with safe spacing and no teleport',()=>{
  const fleet=[metroLoopState(34,1,stops,{dwell:12}),metroLoopState(-260,1,stops,{speed:14}),
    metroLoopState(280,-1,stops,{speed:14}),metroLoopState(-80,-1,stops,{speed:14})];
  const cycle=[];let lastWait=fleet[0].wait,lastWrap=fleet[0].distance,wraps=0;
  for(let i=0;i<30000;i++){
    for(const r of fleet){
      const from=r.distance;
      stepMetroLoop(r,stops,.04,fleet);
      assert.ok(metroLoopDistance(from,r.distance)<1.69,'physically moves at at most 42m/s');
    }
    const lead=fleet[0];
    if(lead.distance<lastWrap)wraps++;
    lastWrap=lead.distance;
    if(lead.wait>lastWait){
      const station=stops[(lead.next+stops.length-1)%stops.length];
      assert.equal(lead.distance,station.distance);assert.equal(lead.speed,0);cycle.push(station.id);
    }
    lastWait=lead.wait;
    for(const r of fleet)for(const other of fleet)if(r!==other){
      assert.ok(metroLoopDistance(r.distance,other.distance)>42.99999,'reference separation exceeds train length');
    }
  }
  assert.deepEqual(cycle.slice(0,5),['east-pier','sunrise-coast','west-harbor','west-village','downtown-central']);
  assert.ok(wraps>4,'continues past the western seam indefinitely');
});

test('curve fit leaves the stock coaches room and uses physical trailing pivots',()=>{
  assert.equal(metroLoopArticulates(metroLoopDistanceForX(34,1)),false);
  assert.equal(metroLoopArticulates(metroLoopDistanceForX(425,1)-5),true);
  assert.equal(metroLoopArticulates(METRO_LOOP_LENGTH+23),true,'trailing coaches still turning across the seam');
  for(const strip of metroLoopCurves(.8).values())for(const {from,to} of strip){
    const d=(from+to)/2,p=metroLoopPose(d);
    for(let j=1;j<4;j++){
      const q=metroLoopPose(d-j*LOOP_COACH_PITCH),before=metroLoopPose(d-(j-1)*LOOP_COACH_PITCH);
      assert.ok(Math.hypot(q.x-before.x,q.z-before.z)>5.73);
      assert.ok(Math.hypot(q.x-before.x,q.z-before.z)<=5.800001);
    }
    // Main-line clearance for the short coach and tapered noses: their local
    // extrema should never run into the western arcade, pier or shoreline.
    for(const [along,half] of [[-2.6,1.12],[2.6,1.12],[-6.7,.32],[6.7,.32]])for(const side of [-half,half]){
      const x=p.x+p.dx*along-p.dz*side,z=p.z+p.dz*along+p.dx*side;
      for(let y=21;y<=23;y++)assert.ok(passable.has(get(x,y,z)),`coach clips ${x},${y},${z}`);
    }
  }
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  assert.match(main,/metroLoopPose\(stock\.loop\.distance-i\*LOOP_COACH_PITCH\)/);
  assert.match(main,/if\(metroLoopArt\)metroLoopArt\.visible=metro;/);
});
