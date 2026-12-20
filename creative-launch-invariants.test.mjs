import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {B,CHUNK,PISTON_DIRS} from './js/world.js';
import {BR_MAPS,RACING_WORLD} from './js/custom-maps.js';
import {creativeExpandedConfig} from './js/creative-expanded-terrain.js';
import {creativePlayBounds,LEGACY_PLAY_BOUNDS,METROPOLIS_CREATIVE_BOUNDS} from './js/creative-expanded-bounds.js';
import {withCreativeMeridianShop,sameCreativeMeridianShop} from './js/meridian-shop-world.js';
import {LIGHTWORKS_SITE} from './js/metropolis-lightworks.js';
import {METROPOLIS_APRON_SITES,getMetropolisCreativeTerrain} from './js/metropolis-creative-apron.js';
import {getMetropolisInteriorTerrain,getMetropolisInteriorBlock} from './js/metropolis-building-interiors.js';
import {terrainFor} from './js/world-presets.js';
import {validateWorld} from './js/world-store.js';
import {slotKey} from './js/world-library.js';

const source=readFileSync(new URL('js/main.js',import.meta.url),'utf8');
function from(a,b){
  const first=source.indexOf(a),last=source.indexOf(b,first+1);
  assert.ok(first>=0&&last>first,'production integration section changed: '+a);
  return source.slice(first,last);
}
const code=[
  from('const CREATIVE_MAPS = [','function loadFailed(error)'),
  from('function activePlayBounds(){','function updateInfiniteChunks('),
  from('function savedWorldPlaying(){','function authoringHit(){'),
  from('async function loadSavedWorld()','if(sandboxSession)await loadSavedWorld();'),
  'globalThis.api={picker:openCreativeMapSelector,launch:launchCreativeSandbox,bounds:activePlayBounds,'
    +'isEditable:canEditWorld,loadSaved:loadSavedWorld,queueSave:queueAutoSave,save:saveWorldNow};'
].join('\n');
function node(){
  const classes=new Set();
  return {children:[],dataset:{},append(...children){this.children.push(...children);},replaceChildren(){this.children.length=0;},
    classList:{add(...entries){entries.forEach(key=>classes.add(key));},
      remove(...entries){entries.forEach(key=>classes.delete(key));},contains:key=>classes.has(key)}};
}
function harness(saved=null){
  const controls=new Map(),calls={activation:[],sandbox:[],metro:[],trains:0,redirects:[],storage:[],worker:[],saves:[],autosaves:[]};
  const element=id=>{
    if(!controls.has(id))controls.set(id,node());
    return controls.get(id);
  };
  const pawn={mode:'foot',gameMode:'creative',started:true,loading:false};
  const edits=new Map(),facings=new Map(),placed=new Set();
  const slot=slotKey('creative','b'.repeat(32));
  const context={
    BR_MAPS,RACING_WORLD,creativeExpandedConfig,creativePlayBounds,LEGACY_PLAY_BOUNDS,METROPOLIS_CREATIVE_BOUNDS,
    METROPOLIS_APRON_SITES,LIGHTWORKS_SITE,getMetropolisCreativeTerrain,getMetropolisInteriorTerrain,getMetropolisInteriorBlock,withCreativeMeridianShop,
    sandboxSession:!!saved,ruralWorld:false,activeCustomMap:null,creativeOpenTerrain:false,carArena:{active:false},
    state:pawn,document:{body:node(),getElementById:element,createElement:node,querySelector:()=>null},
    location:{pathname:'/play',assign:target=>calls.redirects.push(target)},
    brMatch:{active:false,stopMatch(){}},racingCtrl:{active:false,stopRace(){}},
    creativeSandbox:{active:false,stop(){this.active=false;},start(cfg){this.active=true;calls.sandbox.push(cfg);}},
    showLoader(){},restorePersonalCarAfterTrial(){},activateCustomWorldPack:async(cfg,options)=>{
      calls.activation.push([cfg,options]);context.activeCustomMap=cfg;
      context.creativeOpenTerrain=!!options?.creativeMetropolis;
    },
    wuwaMinimap:{async bakeMetropolisCreative(...args){calls.metro.push(args);}},
    loadFailed:error=>{throw error;},getFloorUnder:()=>22,enterMode:mode=>{pawn.mode=mode;},setGameMode(){},
    building:false,playModeSoundtrack(){},startExp:(_,ready)=>ready(),vehicleList:[{mesh:{visible:true}}],
    readyMetroRail(){calls.trains++;},resetCreativeRecovery(){},updateModeUI(){},updateScopeBtnUI(){},mapHints:{},
    crossing:false,needs:{ended:false},challenges:{active:false},riding:null,buildPending:false,blocked:()=>false,
    repository:null,saveBlocked:false,SAVE_KEY:slot,CHUNK,terrainFor,B,PISTON_DIRS,
    standardEarth:true,worldTemplate:null,terrainOptions:null,worldSeed:null,landscape:null,
    savedNavigation:null,getTerrainInfo:null,computeBlockWithInfo:null,getBiome:null,
    climate:{},restoreClimate:data=>data.climate??{},archiveState:null,readArchive:value=>value??{},
    savedMachines:null,fieldData:null,readFieldData:value=>value??{},savedResources:null,savedClaims:null,
    survivalData:null,readSurvival:()=>({log:{}}),survivalStats:null,survivalBonuses:()=>({}),
    pistonFacings:facings,modifiedBlocks:edits,overworldEdits:edits,placedTNTs:placed,
    roomDetails:{reset(){}},chunkWorkers:[{}],postAllWorkers:row=>calls.worker.push(row),
    clearTimeout(){},setTimeout:(callback,ms)=>{calls.autosaves.push({callback,ms});return calls.autosaves.length;},
    redstoneSys:null,craftSys:null,activeRealm:null,showPrompt(){},
    worldStore:async(key,size)=>{
      calls.storage.push({key,size});
      return {data:validateWorld(structuredClone(saved)),save:async(meta,count)=>calls.saves.push({meta,count})};
    },
    console
  };
  runInNewContext(code,context);
  return {context,api:context.api,state:pawn,edits,calls,element,slot};
}

test('the real Quick Creative chooser starts three packed aprons and the Metropolis generator exclusively',async()=>{
  const f=harness(),raw=[...BR_MAPS,RACING_WORLD],before=JSON.stringify(raw);
  f.api.picker();
  const ids=f.element('creative-map-list').children.map(card=>card.id);
  assert.deepEqual(ids,['creative-map-oldvale','creative-map-cheminecraft','creative-map-mountain_offroad','creative-map-open_world']);
  for(const [index,id] of ids.entries()){
    // A real pick dismisses the picker; select the next world through a newly opened list.
    f.api.picker();
    f.element('creative-map-list').children.find(card=>card.id===id).onclick();
    await new Promise(resolve=>setImmediate(resolve));
    const [cfg,options]=f.calls.activation[index];
    assert.equal(sameCreativeMeridianShop(cfg,undefined),index!==1,
      'only the built-in packed Meridian card requests the Shop');
    if(index<3){
      assert.equal(cfg.id,raw[index].id);
      assert.equal(cfg.packUrl,raw[index].packUrl);
      assert.equal(cfg.creativeApron.baseHalfX,raw[index].halfX);
      assert.equal(cfg.creativeApron.baseHalfZ,raw[index].halfZ);
      assert.equal(cfg.halfX,raw[index].halfX+64);
      assert.equal(cfg.halfZ,raw[index].halfZ+64);
      assert.equal(options,undefined);
      assert.equal(f.calls.metro.length,0);
      assert.equal(f.calls.sandbox[index],cfg);
      assert.notEqual(f.api.bounds(),LEGACY_PLAY_BOUNDS);
    }else{
      assert.equal(cfg,null);
      assert.equal(options.creativeMetropolis.terrain,getMetropolisInteriorTerrain);
      assert.equal(options.creativeMetropolis.block,getMetropolisInteriorBlock);
      assert.equal(options.creativeMetropolis.liftShaft,true,'only this built-in launch requests a prepared lift');
      assert.equal(options.creativeMetropolis.lightworks,true,'only the built-in Quick Metropolis route requests Lightworks');
      const [half,pois,terrain]=f.calls.metro[0];
      assert.equal(half,METROPOLIS_CREATIVE_BOUNDS.halfX);
      assert.equal(terrain,getMetropolisCreativeTerrain);
      for(const {name} of METROPOLIS_APRON_SITES)assert.ok(pois.some(p=>p.name===name));
      assert.ok(pois.some(p=>p.name===LIGHTWORKS_SITE.name&&p.x===LIGHTWORKS_SITE.x&&p.z===LIGHTWORKS_SITE.z),'publish only the surveyed visitor-side pin');
      assert.equal(f.calls.sandbox[index],null);
      assert.equal(f.api.bounds(),METROPOLIS_CREATIVE_BOUNDS);
    }
    assert.equal(f.api.isEditable(),false,'Quick Creative must not become world authoring');
    f.api.queueSave();
    assert.equal(await f.api.save(true),false);
  }
  assert.deepEqual([f.calls.storage.length,f.calls.saves.length,f.calls.autosaves.length,f.calls.trains],[0,0,0,1]);
  assert.equal(JSON.stringify(raw),before,'quick sessions never mutate BR/Racing descriptors');
  for(const map of raw)assert.equal(sameCreativeMeridianShop(map,undefined),true);
});

test('a look-alike packed Meridian descriptor outside the built-in chooser does not request the Shop',async()=>{
  const f=harness();
  const copy=creativeExpandedConfig(BR_MAPS.find(map=>map.id==='cheminecraft'));
  await f.api.launch(copy);
  assert.equal(f.calls.activation[0][0],copy);
  assert.equal(sameCreativeMeridianShop(copy,undefined),true);
});

test('an existing named Creative world restores and keeps its own editable save and legacy fence',async()=>{
  const saved={schema:1,mode:'creative',template:'Metropolis',generator:2,seed:5421,options:{interiors:1},
    edits:[['491,22,-478',B.BRICK],['-550,26,0',B.GLASS]],position:[492.5,23,-483.5,1,.15],home:[-131,24,55],
    pistonFacings:{'488,23,-477':2},navigation:{pins:[{x:40,z:13,name:'Own plot'}]},climate:{mode:'Clear'}};
  const before=structuredClone(saved),f=harness(saved);
  await f.api.loadSaved();
  assert.deepEqual(f.calls.storage,[{key:f.slot,size:CHUNK}]);
  assert.deepEqual([...f.edits.entries()],before.edits);
  assert.deepEqual([f.state.px,f.state.py,f.state.pz,f.state.yaw,f.state.pitch],before.position);
  assert.equal(f.context.getTerrainInfo(0,0).metropolisApron,undefined);
  assert.equal(f.api.bounds(),LEGACY_PLAY_BOUNDS);
  assert.equal(f.api.isEditable(),true);
  const restored=f.calls.worker.find(row=>row.type==='edits');
  assert.equal(JSON.stringify(restored.changes),JSON.stringify(before.edits));
  assert.deepEqual(f.calls.saves,[],'opening a slot does not migrate or write it');
  f.api.picker();
  await f.api.launch({id:'open_world'});
  await f.api.launch(creativeExpandedConfig(BR_MAPS.find(map=>map.id==='cheminecraft')));
  assert.deepEqual(f.calls.redirects,['/play','/play','/play']);
  assert.deepEqual([f.calls.activation.length,f.calls.metro.length,f.calls.sandbox.length],[0,0,0]);
  assert.equal(sameCreativeMeridianShop(f.context.activeCustomMap,undefined),true);
  assert.equal(f.api.isEditable(),true);
  assert.equal(await f.api.save(true),true);
  const {meta,count}=f.calls.saves[0];
  assert.equal(count,saved.edits.length);
  for(const field of ['schema','mode','template','seed','generator','options','navigation','position','home','pistonFacings'])
    assert.equal(JSON.stringify(meta[field]),JSON.stringify(saved[field]),field+' persisted without Quick Creative fields');
  assert.deepEqual(saved,before);
});
