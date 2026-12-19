import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import * as T from 'three';
import {GLTFLoader} from './assets/three-r160/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './assets/three-r160/examples/jsm/libs/meshopt_decoder.module.js';
import {createRaceRivalFleet,RACE_RIVAL_SOURCES} from './js/race-rival-art.js';

const colors=[0x2563eb,0xf97316,0x9333ea,0x16a34a,0xeab308,0xdb2777,0x06b6d4];
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function compact({url,yawOffset}){
  const data=await readFile(new URL(url,import.meta.url));
  const raw=(await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')).scene;
  const root=new T.Group();root.add(raw);
  raw.rotation.y=yawOffset;
  const bounds=new T.Box3().setFromObject(root,true);
  const size=bounds.getSize(new T.Vector3());
  root.scale.setScalar(4.6/Math.max(size.x,size.z));
  return root;
}
function meshStats(root){
  let draws=0,triangles=0;
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    draws++;
    triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;
  });
  return {draws,triangles};
}
const proxy=root=>root.getObjectByName('Racing rival silhouette');
const detail=root=>root.getObjectByName('Racing rival compact detail');

test('the Racing grid reuses three compact stock silhouettes and distinct opaque liveries within a fixed render budget',async()=>{
  const sources=[];
  const fleet=createRaceRivalFleet({load:source=>{sources.push(source);return compact(source);}});
  await Promise.all([fleet.prepare(),fleet.prepare()]);
  assert.deepEqual(sources,RACE_RIVAL_SOURCES,'one preparation, never the external player GLB');
  const grid=colors.map((color,i)=>fleet.make(i,color));
  let raceTriangles=0,raceDraws=0;
  for(const [i,root] of grid.entries()){
    assert.equal(root.userData.raceRival.livery,colors[i]);
    assert.equal(root.userData.raceRival.variant,RACE_RIVAL_SOURCES[i%3].id);
    fleet.update(root,20**2);
    assert.equal(detail(root).visible,true);
    assert.equal(proxy(root).visible,false);
    const {draws,triangles}=meshStats(root);
    assert.ok(draws>=7&&draws<=8);
    assert.ok(triangles>19000&&triangles<=22000);
    detail(root).traverse(o=>{
      if(!o.isMesh)return;
      assert.equal(o.castShadow,false);
      assert.equal(o.material.transparent,false);
      assert.equal(o.material.transmission??0,0);
    });
    raceTriangles+=triangles;raceDraws+=draws;
  }
  assert.ok(raceDraws<=56&&raceTriangles<154000);
  const [a,b]=[grid[0],grid[3]];
  const paint=root=>detail(root).getObjectsByProperty('isMesh',true).find(m=>m.material.name==='arena-paint');
  assert.equal(paint(a).geometry,paint(b).geometry);
  assert.notEqual(paint(a).material,paint(b).material);
  assert.notEqual(paint(a).material.color.getHex(),paint(b).material.color.getHex());
  let geometryDisposal=0,materialDisposal=0;
  paint(a).geometry.addEventListener('dispose',()=>geometryDisposal++);
  paint(a).material.addEventListener('dispose',()=>materialDisposal++);
  fleet.release(a);fleet.release(a);
  assert.equal(materialDisposal,1);
  assert.equal(geometryDisposal,0);
  assert.equal(b.children.length,2);
});

test('Performance uses grounded four-draw proxies without requesting assets; distance transitions are hysteretic',async()=>{
  let low=true,requests=0;
  const fleet=createRaceRivalFleet({isLow:()=>low,load:async()=>{requests++;return new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());}});
  await fleet.prepare();
  assert.equal(requests,0);
  const profiles=colors.slice(0,3).map((color,i)=>fleet.make(i,color));
  const ids=[];
  for(const root of profiles){
    fleet.update(root,10);
    assert.equal(detail(root),undefined);
    const {draws,triangles}=meshStats(root);
    assert.equal(draws,4);
    assert.ok(triangles<900);
    const bounds=new T.Box3().setFromObject(root);
    assert.ok(bounds.min.y>=0&&bounds.min.y<.03);
    const size=bounds.getSize(new T.Vector3());
    assert.ok(size.x<=2.2&&size.z>=4.35&&size.z<4.6);
    ids.push(proxy(root).children[0].geometry.attributes.position.count+':'+size.y);
  }
  assert.equal(new Set(ids).size,3,'silhouettes retain different heights/shapes in Performance');
  low=false;await fleet.prepare();
  assert.equal(requests,3);
  assert.equal(detail(profiles[0]),undefined,'an already formed grid is never upgraded late');
  const rival=fleet.make(2,colors[2]);
  assert.ok(detail(rival));
  for(const [meters,near] of [[60,false],[51,true],[58,true],[64,true],[67,false],[60,false],[50,true]]){
    fleet.update(rival,meters**2);
    assert.equal(detail(rival).visible,near,meters+' meters');
    assert.equal(proxy(rival).visible,!near);
  }
  low=true;fleet.update(rival,1);assert.equal(proxy(rival).visible,true);
});

test('a compact asset failure keeps the intended rival identity and playable lightweight shell',async()=>{
  const fleet=createRaceRivalFleet({load:async({id})=>{
    if(id==='porsche911')throw Error('offline');
    return new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
  }});
  await fleet.prepare();
  const rival=fleet.make(1,colors[1]);
  fleet.update(rival,0);
  assert.equal(rival.userData.raceRival.variant,'porsche911');
  assert.equal(detail(rival),undefined);
  assert.equal(meshStats(rival).draws,4);
  assert.ok(detail(fleet.make(2,colors[2])));
});

test('the real Racing launcher awaits compact preparation before gameplay and never sends the BR player model loader to Racing',async()=>{
  const main=(await readFile(new URL('./js/main.js',import.meta.url),'utf8')).replace(/\r\n/g,'\n');
  const racing=(await readFile(new URL('./js/racing-mode.js',import.meta.url),'utf8')).replace(/\r\n/g,'\n');
  const launch=main.slice(main.indexOf('async function launchRace('),main.indexOf('const neighborhoodPlayer='));
  const prepare=launch.indexOf('racingCtrl.prepareRivals(tr,format)'),start=launch.indexOf("startExp('car'");
  assert.ok(prepare>=0&&start>prepare,'rival assets are requested before starting the race');
  const factory=main.slice(main.indexOf('async function prepareRacing()'),main.indexOf('async function prepareRacing()')+800);
  assert.match(factory,/loadRivalModel:async/);
  assert.doesNotMatch(factory,/_loadBrCarGLB/);
  assert.match(racing,/setupRace\(track,format\).grid>1\?rivalFleet.prepare/);
  const motionAt=racing.indexOf('  function moveRaceField('),updateAt=racing.indexOf('  function update(dt, time, playerCar, throttlePressed)');
  const hudAt=racing.indexOf('  let raceGoal=',updateAt);
  assert.ok(motionAt>=0&&updateAt>motionAt&&hudAt>updateAt);
  const motion=racing.slice(motionAt,updateAt),update=racing.slice(updateAt,hudAt);
  assert.match(motion,/const provisional=sectorScore\(course,gates,playerCar,playerLap,playerCp,playerCar\._splineIdx\)/);
  assert.match(motion,/b\.contactActive=advanceRival\(b,course,gates,bots,event,dt,provisional,width,true\)/);
  assert.match(motion,/if\(b\.contactActive\)[\s\S]*?stageRaceBody\(body,b,b\.lastPosition\)[\s\S]*?resolveRaceContacts\(contactField,dt\)/);
  const step=update.indexOf('const drivenTo=moveRaceField(dt,playerCar)');
  const gate=update.indexOf('gateFraction(previous,drivenTo,gate,track.width)');
  const score=update.indexOf('scoreRivalMotion(b,course,gates,event,track.width,b.lastPosition,contact.gatePoint)');
  const art=update.indexOf('rivalFleet.update(b.mesh,b.pos.distanceToSquared(playerCar.pos))');
  assert.ok(step>=0&&gate>step&&score>gate&&art>score,'resolve motion before gates, and feed art the scored pose');
  assert.doesNotMatch(racing,/models=models.then/);
});

test('slow fleet streaming cannot hold Racing at its loader or swap art on a formed grid',async()=>{
  let complete;
  const pending=new Promise(resolve=>{complete=resolve;});
  const fleet=createRaceRivalFleet({startupBudgetMs:8,load:()=>pending.then(()=>new T.Group().add(new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial())))});
  await fleet.prepare();
  const roundOne=fleet.make(0,colors[0]);
  assert.equal(detail(roundOne),undefined);
  complete();
  await fleet.prepare();
  fleet.update(roundOne,0);
  assert.equal(detail(roundOne),undefined);
  assert.ok(detail(fleet.make(0,colors[0])));
});
