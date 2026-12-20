import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import * as metro from './js/metropolis-rail.js';
import * as loop from './js/metropolis-loop.js';
import {B,computeBlockWithInfo,getTerrainInfo,getNextExpressStation,RAIL_STATIONS,NS_RAIL_STATIONS} from './js/world.js';

const stops=metro.metroStations(RAIL_STATIONS,NS_RAIL_STATIONS);
const block=(x,y,z)=>computeBlockWithInfo(x,y,z,getTerrainInfo(x,z));
const solid=(x,y,z)=>![B.AIR,B.WATER,B.RAIL,B.BOOST_RAIL,B.BRAKE_RAIL].includes(block(x,y,z));
const air=(x,y,z)=>block(x,y,z)===B.AIR;

test('all ten stock Metropolis platforms have a dry standing exit and open headroom',()=>{
  assert.equal(stops.length,10);
  for(const stop of stops){
    const p=metro.safeMetroPlatform(stop,solid,air);
    assert.ok(p,stop.name);
    assert.equal(p.y,stop.platformY+.08);
    assert.ok(metro.atMetroPlatform(stop,p));
    const other=stop.axis==='x'?{...p,z:88.5}:{...p,x:88.5};
    assert.equal(metro.atMetroPlatform(stop,other),false,'rail is not a platform');
    assert.equal(metro.atMetroPlatform(stop,{...p,y:p.y+7}),false);
  }
});

test('edits to the platform cannot produce an exit inside a block or unsupported fall',()=>{
  const stop=stops.find(s=>s.id==='downtown-central');
  const blocked=(x,y,z)=>x===34?false:air(x,y,z);
  const safe=metro.safeMetroPlatform(stop,solid,blocked);
  assert.ok(safe&&Math.abs(safe.x-34.5)>=2);
  assert.equal(metro.safeMetroPlatform(stop,()=>false,air),null);
  assert.equal(metro.safeMetroPlatform(stop,solid,()=>false),null);
});

function bridge(){
  const stock={train:true,axis:'x',dir:1,speed:0,wait:2,
    group:{position:{x:34,y:20.12,z:88.5},rotation:{y:0}},
    nextSt:getNextExpressStation('x',34,1)};
  const nodes=new Map(),listeners=new Map(),prompts=[];
  const node=id=>{
    if(!nodes.has(id))nodes.set(id,{id,hidden:true,dataset:{phase:'',station:''},classList:{contains:()=>false},textContent:'',
      addEventListener:(type,callback)=>listeners.set(id+':'+type,callback)});
    return nodes.get(id);
  };
  const stop=stops.find(s=>s.id==='downtown-central');
  const p=metro.metroPlatformPose(stop);
  const state={started:true,loading:false,invOpen:false,gameMode:'creative',mode:'foot',px:p.x,py:p.y,pz:p.z,flyMode:false};
  const ctx=createContext({ ...metro,...loop,RAIL_STATIONS,NS_RAIL_STATIONS,B,state,rollingStock:[stock],riding:null,
    standardEarth:true,activeCustomMap:null,creativeSandbox:{active:true},brMatch:null,racingCtrl:null,carArena:null,
    performance:{now:()=>0},blocked:()=>false,allowLightworksTravel:()=>true,getNextExpressStation,isSolid:solid,getBlock:block,
    document:{getElementById:node,querySelector:()=>null,body:{classList:{contains:()=>false}}},
    releaseControls:()=>{},updateModeUI:()=>{},updateScopeBtnUI:()=>{},showPrompt:text=>prompts.push(text),
    trainCamManual:false,stairOffset:0,enterMode:mode=>{state.mode=mode;return true;}
  });
  const src=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const start=src.indexOf('const metroStopList='),finish=src.indexOf('for(const train of standardEarth?',start);
  runInContext(src.slice(start,finish),ctx);
  return {ctx,state,stock,node,stop,p,src,prompts,run:expr=>runInContext(expr,ctx),
    click:()=>listeners.get('metro-train-action:click')({stopPropagation(){}})};
}

test('same live button handler boards only a stopped local train and exits a later safe platform',()=>{
  const b=bridge(),status=b.node('metro-train-status'),button=b.node('metro-train-action');
  b.stock.wait=0;b.stock.speed=12;
  b.run('updateMetroTrainHud()');assert.equal(status.dataset.phase,'waiting');assert.ok(button.hidden);
  b.click();assert.equal(b.ctx.riding,null);
  b.stock.wait=3;b.stock.speed=0;b.state.pz=88.5;
  b.click();assert.equal(b.ctx.riding,null,'on the tracks is not on the platform');
  b.state.pz=b.p.z;
  b.run('updateMetroTrainHud()');assert.equal(status.dataset.phase,'boarding');assert.equal(button.textContent,'Board train');
  b.click();assert.equal(b.ctx.riding,b.stock);assert.equal(b.state.camFirstPerson,true);
  b.stock.wait=0;b.stock.speed=14;
  b.run('updateMetroTrainHud()');assert.equal(status.dataset.phase,'riding');assert.ok(button.hidden);
  b.click();assert.equal(b.ctx.riding,b.stock,'moving train refuses initial exit');
  b.stock.group.position.x=240;b.stock.wait=3;b.stock.speed=0;
  b.run('updateMetroTrainHud()');assert.equal(status.dataset.station,'east-pier');assert.equal(button.textContent,'Exit train');
  b.click();assert.equal(b.ctx.riding,null);assert.equal(b.state.px,240.5);assert.equal(b.state.py,21.08);assert.equal(b.state.pz,93.5);
});

test('station warp goes to a platform, never into a moving train, and does not leak to packed modes',()=>{
  const b=bridge();b.state.px=35;b.state.pz=109;b.state.py=19;
  assert.equal(b.run('warpToMetroStation()'),true);
  assert.equal(b.ctx.riding,null);assert.equal(b.state.px,b.p.x);assert.equal(b.state.pz,b.p.z);
  b.ctx.activeCustomMap={id:'oldvale'};
  assert.equal(b.run('warpToMetroStation()'),false);
  b.run('updateMetroTrainHud()');assert.equal(b.node('metro-train-status').dataset.phase,'');
  b.click();assert.equal(b.ctx.riding,null);
  b.ctx.activeCustomMap=null;b.ctx.brMatch={active:true};
  assert.equal(b.run('useMetroTrainAction()'),false);
});

test('the native E and touch routes prioritize either lift and otherwise still board a stopped Metro train',()=>{
  const {src}=bridge();
  const cut=(start,end)=>{
    const a=src.indexOf(start),b=src.indexOf(end,a);
    assert.ok(a>=0&&b>a,'both complete dispatch branches must exist');
    return src.slice(a,b);
  };
  const keyboard=cut("  if(k==='KeyE'&&!e.repeat&&creativeLightworksFreight","  if (k === 'KeyE' && !racingCtrl?.active)");
  const touch=cut("document.getElementById('t-act').addEventListener('click', () => {","  if(!doorAction.hidden){useDoor();return;}")
    .split(/\r?\n/).slice(1).join('\n');
  for(const [entry,code] of [['E key',keyboard],['touch Action',touch]]){
    for(const [lightworks,twin,expected] of [[false,false,'Metro'],[true,false,'Lightworks'],[false,true,'Twin']]){
      const b=bridge(),calls=[];
      b.ctx.creativeLightworksFreight=true;
      b.ctx.creativeTowerLiftTerrain=true;
      b.ctx.creativeLightworks={action:()=>{calls.push('Lightworks');return lightworks;}};
      b.ctx.creativeTowerLift={action:()=>{calls.push('Twin');return twin;}};
      b.run('(function(k,e){'+code+'})(\'KeyE\',{repeat:false})');
      assert.deepEqual(calls,lightworks?['Lightworks']:['Lightworks','Twin'],entry);
      assert.equal(b.ctx.riding,expected==='Metro'?b.stock:null,entry);
    }
  }
  const b=bridge();b.ctx.creativeLightworksFreight=true;
  b.ctx.creativeLightworks={action:()=>{assert.fail('holding E must not toggle Lightworks repeatedly');}};
  b.ctx.creativeTowerLiftTerrain=false;
  b.run('(function(k,e){'+keyboard+'})(\'KeyE\',{repeat:true})');
  assert.equal(b.ctx.riding,b.stock);
});
