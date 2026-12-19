import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const main=read('js/main.js'),travel=read('js/travel.js');
const between=(s,first,last)=>{
  const i=s.indexOf(first),j=s.indexOf(last,i);
  assert.ok(i>=0&&j>i,first);
  return s.slice(i,j);
};
const routeRadar=between(main,'  if (brMatch?.active || racingCtrl?.active || creativeSandbox?.active) wuwaMinimap?.update','  if (creativeSandbox?.active) {\n    const sbKey');
const collapsedRadar=between(main,'function updateRadar(','  const W = radarCvs.width')+'}\n';
const updateTravel=between(travel,'update(x,z,yaw,stage,incident=null) {','\n  }};')+'\n  }';

test('Arena never reaches the real Overworld chart and discovery writer; normal radar still does',()=>{
  const saved={'ve_navigation_v1':'charted','ve_profile_v1':'landmarks','ve_challenges_v1':'wallet','ve_car_arena_v1':'score','ve_ghost_apex':'ghost'};
  const before={...saved},writes=[],mapModes=[],visited=new Set(),discovered=new Set();
  const context=createContext({
    lastRadarMs:0,performance:{now:()=>250},radarCtx:{},minimapBoxEl:{classList:{contains:()=>true}},
    travel:null,focus:{x:17,z:28},headingYaw:0,carArena:{active:true},
    brMatch:null,racingCtrl:null,creativeSandbox:null,wuwaMinimap:{update:(...args)=>mapModes.push(args.at(-1))},
    state:{gameMode:'creative',harborJob:null},getBiome:()=> 'Overworld',landmarks:[{name:'Archive',x:20,z:25}],
    book:{visit(x,z){const key=x+','+z;if(visited.has(key))return false;visited.add(key);return true;},fog:false},
    persist(){saved.ve_navigation_v1='charted:'+[...visited];writes.push('chart');},
    award(key){saved.ve_profile_v1=key;writes.push('profile');},
    pin:null,job:null,field:null,player:null,dialog:{open:false},discovered,
    byId:()=>({textContent:''})
  });
  runInContext('travel={'+updateTravel+'};\n'+collapsedRadar,context);
  runInContext(routeRadar,context);
  assert.deepEqual(saved,before);
  assert.deepEqual(writes,[]);
  assert.equal(visited.size,0);
  assert.equal(discovered.size,0);
  context.carArena.active=false;
  runInContext(routeRadar,context);
  assert.deepEqual(writes,['chart','profile','chart']);
  assert.deepEqual([...discovered],['Archive']);
  assert.equal(saved.ve_challenges_v1,before.ve_challenges_v1);
  assert.equal(saved.ve_car_arena_v1,before.ve_car_arena_v1);
  assert.equal(saved.ve_ghost_apex,before.ve_ghost_apex);
  context.brMatch={active:true,district:'Oldvale'};
  runInContext(routeRadar,context);
  context.brMatch=null;
  context.racingCtrl={active:true,track:{name:'Cinder'}};
  runInContext(routeRadar,context);
  context.racingCtrl=null;
  context.creativeSandbox={active:true};
  runInContext(routeRadar,context);
  assert.deepEqual(mapModes,['Oldvale','Cinder','Overworld']);
});

test('Arena skips only its hidden generic car gauge and keeps dedicated live/result summaries',()=>{
  const calls=[];
  const gauge=between(main,"  if(!arena)updateGauge(boosting ? 'NITRO'","  return Math.abs(c.speed);\n}\n");
  const context=createContext({arena:true,boosting:false,sliding:false,c:{name:'Car',speed:12,spec:{topSpeed:30}},
    CAR_FLEET:[{topSpeed:30}],updateGauge:(...args)=>calls.push(args),nPct:100,brMatch:null,IS_MOBILE:true});
  runInContext(gauge,context);
  assert.equal(calls.length,0);
  context.arena=false;
  runInContext(gauge,context);
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],'Car');
  assert.match(main,/onUpdate:info=>carArenaUi\.update\(info\)/);
  assert.match(main,/carArenaUi\.showResults\(\{\.\.\.result,\.\.\.lastArenaSetup\}\)/);
});

test('the one Arena media query remains live and respects the in-game motion preference',()=>{
  const query={matches:false},preferences={reduced:false};
  const calls=[];
  const context=createContext({
    query,preferences,matchMedia:string=>{calls.push(string);return query;},
    carArena:null,scene:{},rules:{},createCarArenaMap:()=>({}),
    makeArenaRival:()=>{},releaseArenaRival:()=>{},releaseControls:()=>{},
    createCarArenaController:options=>options
  });
  const setup=between(main,'      const arenaMotionQuery=matchMedia(','\n      });\n    }')+'\n      });';
  runInContext(setup,context);
  const {reducedMotion}=context.carArena;
  assert.equal(reducedMotion(),false);
  query.matches=true;
  assert.equal(reducedMotion(),true);
  query.matches=false;preferences.reduced=true;
  assert.equal(reducedMotion(),true);
  preferences.reduced=false;
  assert.equal(reducedMotion(),false);
  assert.deepEqual(calls,['(prefers-reduced-motion: reduce)']);
});
