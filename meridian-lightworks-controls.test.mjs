import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createMeridianLightworksControls,lightworksFreightDefinition} from './js/meridian-lightworks-controls.js';
import {LIGHTWORKS_SITE as site,lightworksColumn,lightworksBlock} from './js/metropolis-lightworks.js';
import {B} from './js/world.js';
import {createPassengerElevator} from './js/passenger-elevator.js';

test('freight definition exactly fits the three surveyed stops, door and real authored shaft',()=>{
  const {shaft,stops}=lightworksFreightDefinition(site);
  assert.deepEqual([shaft.minX,shaft.maxX,shaft.minZ,shaft.maxZ,shaft.x,shaft.z,shaft.thresholdZ],[124,127,44,47,125.5,45.5,43]);
  assert.deepEqual(stops.map(f=>[f.id,f.y,f.call.x,f.call.z]),[['ground',18,125.5,42.5],['catwalk',25,125.5,42.5],['roof',33,125.5,42.5]]);
  const read=(x,y,z,ready)=>lightworksBlock(x,y,z,lightworksColumn(x,z,ready));
  for(const f of stops){
    for(const x of [124,125,126]){
      for(let dy=0;dy<3;dy++){
        assert.equal(read(x,f.y+dy,43,true),B.AIR,f.id+' real threshold aperture');
        assert.equal(read(x,f.y+dy,43,false),B.STEEL,f.id+' terrain seals if lift init fails');
        assert.equal(read(x,f.y+dy,45,true),B.AIR,f.id+' real unobstructed shaft');
      }
      assert.notEqual(read(x,f.y-1,42,true),B.AIR,f.id+' supported hall');
      assert.equal(read(x,f.y,42,true),B.AIR,f.id+' exit headroom');
      assert.equal(read(x,f.y+1,42,true),B.AIR);
    }
    assert.equal(read(123,f.y,45,true),B.STEEL);
    assert.equal(read(127,f.y,45,true),B.STEEL);
    assert.equal(read(125,f.y,47,true),B.STEEL);
  }
  assert.throws(()=>lightworksFreightDefinition({...site,freight:{...site.freight,maxX:128}}),TypeError);
  assert.throws(()=>lightworksFreightDefinition({...site,freight:{...site.freight,center:{x:126,z:45.5}}}),TypeError);
});

function button(){
  const attributes={},listeners={};
  return {hidden:true,attributes,listeners,textContent:'',dataset:{},
    addEventListener(k,fn){listeners[k]=fn;},
    setAttribute(k,v){attributes[k]=v;}};
}
function fixture(){
  const state={actor:{x:114.5,y:18,z:34.5,onGround:true,fly:false},enabled:true,available:true,clear:true,
    riding:false,moving:false,active:false};
  const ui={hud:button(),button:button(),label:button()},calls=[];
  const fakeLift={action(){calls.push('lift action');return state.riding;},
    tick(dt){calls.push(['lift tick',dt]);},resetSession(){calls.push('lift reset');},
    doorVoxel(){return 'door';},isDoorwayVoxel(){return true;},reservesBay(){return true;},
    floorSupport(){return 33;},ceilingStop(){return 35;},cabinBlocks(){return true;},
    snapshot(){return {currentFloor:'roof'};},
    get riding(){return state.riding;},get moving(){return state.moving;},get activeNearby(){return state.active;}};
  const art={group:{visible:true},update(dt,power){calls.push(['art',dt,power]);}};
  const options={site,actor:()=>state.actor,enabled:()=>state.enabled,available:()=>state.available,
    clearSwitch:(p,mount)=>state.clear&&p===state.actor&&mount===site.switch,
    createLift(def){state.construction=def;return fakeLift;},liftUi:Object.fromEntries(['hud','action','floors','panel','close','list','label','status'].map(key=>[key,button()])),
    switchUi:ui,art,onPower:b=>calls.push(['power',b])};
  const controller=createMeridianLightworksControls(options);
  return {controller,state,ui,calls,art,options};
}
const click=ui=>ui.button.listeners.click({stopPropagation(){}});
test('native E action and real button share one bounded switch, powers only decorative art and resets per launch',()=>{
  const {controller:c,state:s,ui,art,calls}=fixture();
  c.tick(.04);assert.equal(ui.hud.hidden,false);
  assert.equal(c.action(),true);assert.equal(c.snapshot().powered,true);
  assert.equal(ui.button.attributes['aria-pressed'],'true');
  assert.equal(ui.button.textContent,'Stop turbine');
  assert.equal(ui.hud.dataset.powered,'true');
  assert.deepEqual(calls.filter(x=>Array.isArray(x)&&x[0]==='power'),[['power',true]]);
  assert.ok(art.group.visible);
  click(ui);assert.equal(c.snapshot().powered,false);
  assert.equal(c.action(),true);
  s.available=false;
  assert.equal(c.action(),false);click(ui);assert.equal(c.snapshot().powered,true);
  c.tick(.04);assert.equal(ui.hud.hidden,true);
  s.available=true;s.clear=false;assert.equal(c.action(),false);click(ui);
  s.clear=true;s.actor.fly=true;assert.equal(c.action(),false);
  s.actor.fly=false;s.actor.onGround=false;assert.equal(c.action(),false);
  s.actor.onGround=true;s.actor.z=38;assert.equal(c.action(),false);
  s.actor.z=34.5;s.enabled=false;assert.equal(c.action(),false);
  c.resetSession();
  assert.equal(c.snapshot().powered,false);assert.equal(art.group.visible,false);
  assert.equal(ui.hud.hidden,true);
});

test('freight receives original world hooks, works independently, and owns all native collision delegation',()=>{
  const {controller:c,state:s,calls,options}=fixture();
  assert.equal(s.construction.ui,options.liftUi);
  assert.equal(c.floorSupport(),33);assert.equal(c.cabinBlocks(),true);assert.equal(c.doorVoxel(),'door');
  assert.equal(c.ceilingStop(),35);assert.equal(c.reservesBay(),true);
  assert.equal(c.isDoorwayVoxel(),true);assert.equal(c.snapshot().lift.currentFloor,'roof');
  s.actor.z=42.5;s.actor.x=125.5;s.riding=true;s.moving=true;
  assert.equal(c.riding,true);assert.equal(c.moving,true);assert.equal(c.action(),true);
  assert.equal(c.snapshot().powered,false,'freight motion cannot toggle the independent turbine');
  const before=calls.length;
  c.tick(.04);assert.ok(calls.slice(before).some(x=>Array.isArray(x)&&x[0]==='lift tick'));
  assert.throws(()=>createMeridianLightworksControls({...options,createLift:()=>({})}),TypeError);
});

test('native passenger machine rides real Lightworks Ground, Catwalk and Roof geometry',()=>{
  const definition=lightworksFreightDefinition(site);
  const {shaft,stops}=definition;
  const raw=(x,y,z)=>lightworksBlock(x,y,z,lightworksColumn(x,z,true));
  const clear=floor=>{
    for(let distance=0;distance<=3;distance+=.25)for(const dx of [-.28,0,.28]){
      const x=Math.floor(shaft.x+dx),z=Math.floor(floor.exit.z+distance);
      if(z<shaft.minZ&&[B.AIR,B.WATER,null].includes(raw(x,floor.y-1,z)))return false;
      if(raw(x,floor.y,z)!==B.AIR||raw(x,floor.y+1,z)!==B.AIR)return false;
    }
    return true;
  };
  let blockedRoof=false;
  const lift=createPassengerElevator({shaft,stops,initialFloor:'ground',speed:8.4,
    landingClear:floor=>clear(floor)&&!(blockedRoof&&floor.id==='roof'),doorwayClear:()=>true});
  const rest=()=>{for(let k=0;k<42;k++)lift.tick(.12);};
  assert.equal(lift.call('ground',stops[0].call),true);
  rest();assert.equal(lift.snapshot().door,1);
  assert.equal(lift.board({x:shaft.x,y:18,z:shaft.z}),true);
  assert.equal(lift.select('roof'),true);
  rest();assert.equal(lift.snapshot().y,33);
  blockedRoof=true;assert.equal(lift.exit(),null,'blocked roof does not eject the player');
  blockedRoof=false;assert.deepEqual(lift.exit(),{...stops[2].exit,floorId:'roof'});
  assert.equal(lift.board({x:shaft.x,y:33,z:shaft.z}),true);
  assert.equal(lift.select('catwalk'),true);
  rest();assert.equal(lift.snapshot().y,25);
  assert.deepEqual(lift.exit(),{...stops[1].exit,floorId:'catwalk'});
});

test('native Quick Creative advertises its surveyed supported public courtyard marker, never the shaft',()=>{
  const {x,z}=site;
  const read=(x,y,z)=>lightworksBlock(Math.floor(x),y,Math.floor(z),lightworksColumn(Math.floor(x),Math.floor(z)));
  for(const dx of [-.28,.28])for(const dz of [-.28,.28]){
    assert.equal(read(x+dx,17,z+dz),B.SIDEWALK);
    assert.equal(read(x+dx,18,z+dz),B.AIR);
    assert.equal(read(x+dx,19,z+dz),B.AIR);
  }
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  assert.match(main,/id: 'open_world'[\s\S]*?\{ name:LIGHTWORKS_SITE\.name,x:LIGHTWORKS_SITE\.x,z:LIGHTWORKS_SITE\.z/);
  assert.match(main,/k==='KeyE'&&!e\.repeat&&creativeLightworksFreight&&creativeLightworks\?\.action\(\)/);
  assert.match(main,/getElementById\('t-act'\)\.addEventListener\('click',[\s\S]*?if\(creativeLightworksFreight&&creativeLightworks\?\.action\(\)\)return;/);
});

test('a carried passenger cannot reset, warp, switch vehicle or toggle free flight through secondary inputs',async()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const chunk=(left,right)=>main.slice(main.indexOf(left),main.indexOf(right,main.indexOf(left)+left.length));
  const seat={active:true},messages=[],at={mode:'foot',gameMode:'creative',px:125.5,py:25,pz:45.5};
  const bounds={};let transfer;let reads=0;
  const api=runInNewContext([
    chunk('function allowLightworksTravel(){','let activeCustomMap'),
    chunk('function enterMode(newMode,','let promptTimer'),
    chunk('function resetCurrent() {',"document.getElementById('btn-cam')"),
    chunk('async function teleportLandmark(tag)','const harborCells'),
    chunk('function warpToMetroStation(','function useMetroTrainAction'),
    chunk('async function warpPoint(','const travel ='),
    '({allowLightworksTravel,enterMode,resetCurrent,teleportLandmark,warpToMetroStation,warpPoint})'
  ].join('\n'),{
    lightworksRiding:()=>seat.active,showPrompt:text=>messages.push(text),state:at,
    ruralWorld:false,standardEarth:true,metroRailEnabled:()=>{reads++;return true;},
    activePlayBounds:()=>bounds,LEGACY_PLAY_BOUNDS:bounds,PACK_DEFS:{one:{x0:0,z0:0,x1:20,z1:20}},
    ensureCityPack:()=>new Promise(resolve=>{transfer=resolve;}),
  });
  assert.equal(api.allowLightworksTravel(),false);
  assert.equal(api.enterMode('car'),false);
  assert.equal(api.resetCurrent(),false);
  assert.equal(api.warpToMetroStation(),false);
  assert.equal(reads,0,'do not inspect platform or reload/reset from inside lift');
  await assert.rejects(api.warpPoint({x:4,z:4},()=>true),/Exit the Lightworks lift/);
  await api.teleportLandmark('home');
  seat.active=false;assert.equal(api.allowLightworksTravel(),true,'normal outside travel remains available');
  const pending=api.warpPoint({x:4,z:4},()=>true);
  assert.equal(typeof transfer,'function','outside travel reaches its ordinary asynchronous pack load');
  seat.active=true;transfer(true);
  await assert.rejects(pending,/Exit the Lightworks lift/);
  assert.deepEqual(at,{mode:'foot',gameMode:'creative',px:125.5,py:25,pz:45.5});
  assert.ok(messages.length>=4);
  const sandbox=readFileSync(new URL('./js/creative-sandbox.js',import.meta.url),'utf8');
  assert.match(sandbox,/flightButton\.onclick=.*&&canUseFlight\(\).*state\.flyMode/);
  assert.match(sandbox,/makeBtn\(.*FREE FLIGHT[\s\S]*?if\(!canUseFlight\(\)\)return;/);
  assert.match(main,/if \(k === 'Space' && state\.gameMode==='creative'[^\r\n]+!lightworksRiding\(\)/);
  assert.match(main,/getElementById\('t-up'\)\?\.addEventListener\('pointerdown'[\s\S]*?if \(state\.mode !== 'foot' \|\| state\.gameMode !== 'creative'\|\|lightworksRiding\(\)\) return;/);
});
