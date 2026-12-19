import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {B} from './js/world.js';
import {METROPOLIS_TWIN_LIFT as definition,getMetropolisInteriorTerrain,getMetropolisInteriorBlock} from './js/metropolis-building-interiors.js';
import {createCreativeTowerLift,towerLandingClear,towerLiftBayReservation} from './js/creative-tower-lift.js';
import {furnish} from './js/room-details.js';

const real=(x,y,z)=>getMetropolisInteriorBlock(x,y,z,getMetropolisInteriorTerrain(x,z,true));
const isSolid=(x,y,z)=>![B.AIR,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES].includes(real(x,y,z));
const byId=id=>definition.stops.find(s=>String(s.id)===String(id));
const threshold=definition.shaft.thresholdZ;

test('all 27 real authoring stops have continuous hall support and standing headroom',()=>{
  assert.equal(definition.stops.length,27);
  for(const floor of definition.stops){
    assert.ok(towerLandingClear(definition,floor,isSolid),floor.label);
    assert.ok(floor.exit.z<threshold-.28,'detached passenger is outside the door sweep');
    const ruined=(x,y,z)=>x===20&&z===threshold&&y===floor.y-1?false:isSolid(x,y,z);
    assert.equal(towerLandingClear(definition,floor,ruined),false);
  }
});

test('live room fitter cannot turn the synthetic shaft wall into furniture blocking the call and exit',()=>{
  const {shaft}=definition;
  const cells=new Set(definition.stops.flatMap(f=>[f.y,f.y+1,f.y+2]));
  const read=(x,y,z)=>x>=shaft.minX&&x<shaft.maxX&&z===threshold&&cells.has(y)?B.STEEL:real(x,y,z);
  const reserves=towerLiftBayReservation(definition);
  assert.equal(reserves({x:20,y:21,z:28}),true);
  assert.equal(reserves({x:19,y:21,z:28}),false);
  assert.equal(reserves({x:20,y:21,z:27}),false);
  assert.equal(reserves({x:20,y:22,z:29}),false);
  const stockScene=new THREE.Scene(),fixedScene=new THREE.Scene();
  const stock=furnish(stockScene,read),fixed=furnish(fixedScene,read,null,reserves);
  function populate(room,floor){
    const hall={x:21,y:floor.y+.02,z:28};room.reset();
    for(let i=0;i<12;i++)room.update(hall,null,true,.06);
    room.physics.tick(hall,true,.04);
    return (...args)=>room.physics.blocked(...args);
  }
  for(const floor of definition.stops){
    if(['g','1','skybridge'].includes(floor.id))assert.equal(towerLandingClear(definition,floor,isSolid,populate(stock,floor)),false,'reproduces obstruction at '+floor.label);
    const repaired=populate(fixed,floor);
    assert.equal(towerLandingClear(definition,floor,isSolid,repaired),true,floor.label);
    assert.equal(repaired(shaft.x,floor.y+.05,threshold+.5,.94,2.8),false,'real interlock clearance');
  }
  assert.ok(fixedScene.getObjectByName('Interior fittings').children.some(mesh=>mesh.count>0),'unreserved rooms remain furnished');
});

class Node {
  constructor(){this.hidden=true;this.open=false;this.dataset={};this.children=[];this.handlers=new Map();this.textContent='';
    this.ownerDocument={createElement:()=>new Node()};}
  addEventListener(name,fn){this.handlers.set(name,fn);}
  fire(name='click'){this.handlers.get(name)?.({stopPropagation(){}});}
  append(...children){this.children.push(...children);}
  setAttribute(name,value){this[name]=value;}
  showModal(){this.open=true;}
  close(){this.open=false;}
}

function rig(){
  const ui=Object.fromEntries(['hud','action','floors','panel','close','list','label','status'].map(id=>[id,new Node()]));
  const scene=new THREE.Scene();
  const p={...byId('g').call,y:21,onGround:true,fly:false};
  const messages=[],arrivals=[];
  let enabled=true,available=true,gotActor=0,floorCut=null;
  const lift=createCreativeTowerLift({scene,definition,ui,actor:()=>{gotActor++;return {...p};},enabled:()=>enabled,
    available:()=>available,solid:(x,y,z)=>isSolid(x,y,z)&&!(floorCut===y&&z===threshold&&x===20),
    onCarry:y=>{p.y=y;},onExit:pose=>{Object.assign(p,pose);arrivals.push(pose);},prompt:text=>messages.push(text)});
  function wait(until,max=4000){for(let i=0;i<max;i++){lift.tick(.04);if(until(lift.snapshot()))return;}
    assert.fail('lift did not reach expected state: '+JSON.stringify(lift.snapshot()));}
  const level=id=>ui.list.children.find(b=>b.dataset.towerFloor===String(id));
  function enterGround(){
    ui.action.fire();
    wait(s=>s.phase==='open');
    assert.equal(lift.doorVoxel(20,21,threshold),false);
    assert.equal(lift.doorVoxel(20,109,threshold),true,'only adjacent shaft entrance opens');
    assert.equal(lift.action(),true);assert.match(messages.at(-1),/Walk into/);
    assert.equal(lift.riding,false);
    Object.assign(p,{x:definition.shaft.x,z:definition.shaft.z});lift.tick(.04);
    assert.equal(ui.action.textContent,'Board lift');ui.action.fire();
    assert.equal(lift.riding,true);assert.equal(ui.panel.open,true);
  }
  return {lift,ui,p,scene,arrivals,wait,level,enterGround,messages,
    enable(value){enabled=value;},available(value){available=value;},cut(y){floorCut=y;},get actorReads(){return gotActor;}};
}

test('real voxel hall, native-equivalent actions and Three cabin ride Ground to Skybridge',()=>{
  const r=rig(),{lift,p,scene,ui}=r;
  lift.tick(.04);assert.equal(ui.action.textContent,'Call lift');
  assert.equal(lift.doorVoxel(20,21,threshold),true);
  r.enterGround();
  assert.equal(lift.floorSupport(21,21,31,-.04),21);
  assert.ok(Math.abs(lift.ceilingStop(21,21,31,.6)-21.22)<1e-8);
  assert.equal(lift.cabinBlocks(21,21.5,31,.28,1.72,.28),true,'cannot enter shaft void above the physical ceiling');
  assert.equal(r.level('g').disabled,true);
  r.level('skybridge').fire();assert.equal(ui.panel.open,false);
  r.wait(s=>s.phase==='moving');
  assert.equal(lift.doorVoxel(20,21,threshold),true);
  assert.equal(lift.doorVoxel(21,109,threshold),true);
  assert.equal(lift.snapshot().door,0);
  const before=p.y;
  r.available(false);lift.tick(.24);assert.equal(p.y,before);r.available(true);
  r.wait(s=>s.phase==='open'&&s.currentFloor==='skybridge');
  const cabin=scene.getObjectByName('Twin Spires passenger cabin');
  assert.equal(cabin.position.y,109);assert.equal(p.y,109);
  assert.equal(lift.doorVoxel(20,109,threshold),false);
  assert.equal(lift.doorVoxel(20,21,threshold),true);
  assert.equal(ui.action.textContent,'Exit lift');ui.action.fire();
  assert.equal(lift.riding,false);assert.deepEqual(r.arrivals,[{...byId('skybridge').exit,y:109,floorId:'skybridge'}]);
  assert.ok(p.z<threshold-.28);
});

test('real structural obstruction seals a remote floor and the player can return',()=>{
  const r=rig(),{p,lift,ui}=r;
  lift.tick(.04);r.enterGround();r.level('skybridge').fire();
  r.wait(s=>s.phase==='moving');r.cut(108);
  r.wait(s=>s.phase==='closed'&&s.currentFloor==='skybridge');
  assert.equal(lift.doorVoxel(21,109,threshold),true);
  assert.equal(lift.riding,true);assert.equal(r.arrivals.length,0);
  assert.equal(p.y,109);assert.equal(ui.floors.hidden,false);
  ui.floors.fire();assert.equal(ui.panel.open,true);
  r.level('skybridge').fire();assert.match(ui.status.textContent,/blocked/);
  r.level('g').fire();r.wait(s=>s.phase==='open'&&s.y===21);ui.action.fire();
  assert.equal(r.arrivals[0].floorId,'g');
});

test('mode and distance changes hide artwork and stop the elevator, never move another mode',()=>{
  const r=rig(),{lift,ui,scene,p}=r;
  lift.tick(.04);assert.equal(scene.getObjectByName('Twin Spires lift').visible,true);
  p.x+=160;lift.tick(.04);assert.equal(scene.getObjectByName('Twin Spires lift').visible,false);
  assert.equal(lift.activeNearby,false);assert.equal(ui.hud.hidden,true);
  Object.assign(p,{...byId('g').call,y:21});lift.tick(.04);r.enterGround();
  r.enable(false);lift.tick(.04);
  assert.equal(lift.riding,false);assert.equal(ui.panel.open,false);assert.equal(scene.getObjectByName('Twin Spires lift').visible,false);
  assert.equal(lift.action(),false);assert.equal(r.arrivals.length,0);
});

for(const control of ['desktop interaction','touch HUD button'])test(control+': opening and intentional exit show the right contextual cues',()=>{
  const r=rig(),{lift,p,ui}=r,skybridge=byId('skybridge');
  const press=control==='desktop interaction'?()=>lift.action():()=>ui.action.fire();
  lift.tick(.04);assert.equal(ui.action.textContent,'Call lift');
  press();lift.tick(.04);
  assert.equal(lift.snapshot().phase,'opening');
  assert.equal(ui.label.textContent,'Lift doors opening');
  assert.equal(ui.action.hidden,true);
  const motion=lift.snapshot();
  press();press();   // queued duplicate click or held interact key
  assert.deepEqual(lift.snapshot(),motion);
  assert.deepEqual(r.messages,[]);
  r.wait(s=>s.phase==='open');
  assert.equal(ui.label.textContent,'Walk into the cabin');
  Object.assign(p,{x:definition.shaft.x,z:definition.shaft.z});
  lift.tick(.04);assert.equal(ui.action.textContent,'Board lift');press();
  assert.equal(ui.panel.open,true);
  r.level('skybridge').fire();
  r.wait(s=>s.phase==='open'&&s.currentFloor==='skybridge');
  assert.equal(ui.action.textContent,'Exit lift');press();lift.tick(.04);
  assert.equal(lift.riding,false);
  assert.equal(p.z,skybridge.exit.z);
  assert.ok(p.z<threshold-.28);
  assert.equal(ui.hud.hidden,true,'exit does not immediately say to come back');
  assert.equal(ui.action.hidden,true);
  assert.equal(lift.action(),false,'nearby non-lift interactions can fall through');
  p.onGround=false;p.y+=.75;lift.tick(.04);
  p.onGround=true;p.y=skybridge.y;lift.tick(.04);
  assert.equal(ui.hud.hidden,true,'a hop in the same landing does not clear the exit latch');
  if(control==='desktop interaction'){
    p.z-=1.85;lift.tick(.04);
    Object.assign(p,skybridge.call,{y:skybridge.y});lift.tick(.04);
    assert.equal(ui.label.textContent,'Walk into the cabin','return to approach shows boarding instructions again');
  }
  // The touch case directly walks back into the cabin without a trip away.
  Object.assign(p,{x:definition.shaft.x,z:definition.shaft.z});
  lift.tick(.04);assert.equal(ui.action.textContent,'Board lift');press();
  assert.equal(lift.riding,true);
  assert.equal(ui.panel.open,true);
  ui.close.fire();
  assert.deepEqual(r.arrivals,[{...skybridge.exit,y:skybridge.y,floorId:'skybridge'}]);
});

test('every supported West floor has an occluded hall marker even with the cabin parked at Ground',()=>{
  const {lift,p,scene,ui}=rig();
  const marker=scene.getObjectByName('Twin Spires hall lift marker');
  assert.equal(marker.isInstancedMesh,true);
  assert.equal(marker.count,11,'one small batch, not a light or separate signs on every deck');
  assert.equal(marker.material.depthTest,true);
  assert.equal(marker.material.isMeshBasicMaterial,true);
  assert.equal(scene.getObjectByName('Twin Spires passenger cabin').position.y,byId('g').y);
  for(const floor of definition.stops){
    Object.assign(p,{x:21.5,z:26.5,y:floor.y});lift.tick(.04);
    assert.equal(marker.visible,true,floor.label);
    assert.equal(marker.position.y,floor.y);
    assert.match(ui.label.textContent,/cyan door frame in south hall/);
    assert.equal(ui.action.hidden,true);
    assert.equal(lift.action(),false);
    assert.ok(towerLandingClear(definition,floor,isSolid));
    assert.equal(lift.doorVoxel(21,floor.y,threshold),true);
    for(let z=26;z<threshold;z++)assert.equal(isSolid(21,floor.y+1,z),false,'real sightline to lift marker');
    scene.updateMatrixWorld(true);
    assert.ok(new THREE.Raycaster(new THREE.Vector3(21,floor.y+1.92,26.5),new THREE.Vector3(0,0,1),0,3)
      .intersectObject(marker,false).length>0,'visible trim in the actual hall');
    const markerMatrix=new THREE.Matrix4();
    for(let i=0;i<marker.count;i++){
      marker.getMatrixAt(i,markerMatrix);
      const top=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5))
        .applyMatrix4(markerMatrix).max.y;
      assert.ok(top<2,'Crown roof is preserved above standing-height marker');
    }
  }
  Object.assign(p,{...byId('26').call,y:byId('26').y});lift.tick(.04);
  assert.equal(ui.action.textContent,'Call lift','same local callable range on upper deck');
  assert.equal(ui.action.hidden,false);
  ui.action.fire();
  assert.equal(lift.snapshot().targetFloor,'26','neither marker nor local press requires cabin already present');
  assert.equal(lift.snapshot().currentFloor,null);
  assert.equal(lift.doorVoxel(21,175,threshold),true,'wayfinding never opens an unserved door');
});

test('East floors and the real Skybridge show truthful connecting routes without remote controls',()=>{
  const {lift,p,scene,ui,enable,available}=rig();
  const marker=scene.getObjectByName('Twin Spires hall lift marker');
  const cases=[
    ['g',30.5,26.5,'use the west entrance'],
    ['1',30.5,26.5,'stairs down to Ground'],
    ['12',30.5,26.5,'stairs up to Skybridge'],
    ['skybridge',30.5,26.5,'cross the Skybridge west'],
    ['skybridge',25.5,25.5,'cross the Skybridge west'],
    ['26',30.5,26.5,'stairs down to Skybridge']
  ];
  for(const [id,x,z,copy] of cases){
    const y=byId(id).y;Object.assign(p,{x,y,z});lift.tick(.04);
    assert.equal(isSolid(Math.floor(x),y-1,Math.floor(z)),true,'fixture is on actual floor');
    assert.equal(isSolid(Math.floor(x),y,Math.floor(z)),false);
    assert.equal(ui.label.textContent,'West lift · '+copy,id);
    assert.equal(ui.hud.hidden,false);
    assert.equal(ui.action.hidden,true,'east side cannot call a lift through the wall');
    assert.equal(lift.action(),false);
    assert.equal(marker.visible,false,'no placeholder frame in the tower with no landing');
  }
  Object.assign(p,{x:25.5,y:byId('12').y,z:25.5});lift.tick(.04);
  assert.equal(ui.hud.hidden,true,'upper gap is not a supported lift approach');
  Object.assign(p,{x:16.5,y:21,z:25.5});lift.tick(.04);
  assert.equal(ui.hud.hidden,true,'public street does not acquire persistent instructions');
  Object.assign(p,{x:21.5,y:21,z:26.5});available(false);lift.tick(.04);
  assert.equal(ui.hud.hidden,true,'blocked UI still hides guide');
  available(true);lift.tick(.04);
  assert.equal(ui.hud.hidden,false);
  enable(false);lift.tick(.04);
  assert.equal(ui.hud.hidden,true);
  assert.equal(marker.visible,false);
});
