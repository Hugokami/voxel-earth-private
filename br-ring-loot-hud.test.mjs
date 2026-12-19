import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {Vector3} from './assets/three-r160/build/three.module.js';
import {brRingGuide,syncBrRingGuide} from './js/br-ring-guide.js';
import {FieldGrid,fieldReachDistance} from './js/field-grid.js';

const ring=(x,z,r)=>({x,z,r});
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8').replaceAll('\r\n','\n');

test('offscreen safe ring guides to the edge, with map-relative bearing and wrapping',()=>{
  const zone={cur:ring(240,0,40),next:ring(235,0,23)};
  assert.deepEqual(brRingGuide(zone,0,0,0,164),
    {kind:'safe',metres:200,degrees:90,direction:'right'});
  assert.deepEqual(brRingGuide(zone,0,0,-Math.PI/2,164),
    {kind:'safe',metres:200,degrees:0,direction:'ahead'});
  assert.deepEqual(brRingGuide(zone,0,0,Math.PI*1.49,164),
    {kind:'safe',metres:200,degrees:358,direction:'ahead'});
  assert.equal(brRingGuide(zone,0,0,0,200),null,'zoomed-out minimap already shows the edge');
  assert.equal(brRingGuide(zone,235,0,0,164),null,'already inside both boundaries');
});

test('next-ring cue applies only while current ring is safe and its next edge is offscreen',()=>{
  const zone={cur:ring(0,0,410),next:ring(-240,0,28)};
  assert.deepEqual(brRingGuide(zone,0,0,0,164),
    {kind:'next',metres:212,degrees:270,direction:'left'});
  assert.equal(brRingGuide(zone,-50,0,0,164),null,'no duplicate cue when shrinking edge enters map');
  assert.equal(brRingGuide({cur:ring(0,0,160),next:ring(130,0,25)},-171,0,0,164),null,
    'a visible current boundary takes priority over destination');
  assert.equal(brRingGuide(zone,NaN,0,0,164),null);
  assert.equal(brRingGuide(zone,0,0,0,0),null);
});

test('the ring chip updates accessible relative bearing without live-region churn',()=>{
  const attrs=new Map(),label={textContent:''},arrow={style:{rotate:''}};
  const chip={hidden:true,firstElementChild:arrow,lastElementChild:label,
    getAttribute:key=>attrs.get(key),setAttribute:(key,value)=>attrs.set(key,value)};
  const guide={kind:'safe',metres:201,degrees:135,direction:'behind right'};
  syncBrRingGuide(chip,guide);
  assert.equal(chip.hidden,false);
  assert.match(label.textContent,/Safe ring.*201 m/);
  assert.equal(arrow.style.rotate,'135deg');
  assert.equal(attrs.get('aria-label'),'Safe ring, 201 metres behind right');
  chip.setAttribute=()=>assert.fail('same compass state should not rewrite the accessible text');
  syncBrRingGuide(chip,guide);
  syncBrRingGuide(chip,null);
  assert.equal(chip.hidden,true);
});

test('manual taps recheck the current physical reach and sight, not the row snapshot',()=>{
  const item={id:1,x:1.6,y:2,z:-1.5};
  const grid=new FieldGrid();
  grid.add(item);
  const ctx=createContext({
    active:true,phase:'combat',state:{mode:'foot',px:0,py:2,pz:0},loadout:{hp:100},
    fieldReachDistance,lootItems:[item],eye:new Vector3(),toward:new Vector3(),walled:false,
    menuOpen:false,mapOpen:false,rayCount:0,caught:[],
  });
  runInContext(`
    function raycastDir(origin,direction,len){rayCount++;return walled?{origin,direction,len}:null}
    function competitionBlocked(){return menuOpen}
    const document={getElementById:()=>({classList:{contains:()=>mapOpen}})};
    function collectLootItem(item,manual){caught.push({item,manual})}
  `,ctx);
  const source=read('js/br-match.js');
  const start=source.indexOf('  function lootInSight(');
  const end=source.indexOf('  function updateLoot(',start);
  assert.ok(start>0&&end>start);
  runInContext(source.slice(start,end),ctx);

  assert.deepEqual(grid.nearby(0,2,0,()=>true),[item]);
  ctx.state.px=-4;
  runInContext('tapNearbyLoot(lootItems[0])',ctx);
  assert.equal(ctx.rayCount,0,'stale row outside horizontal reach is rejected before ray');
  ctx.state.px=0;ctx.state.py=4;
  runInContext('tapNearbyLoot(lootItems[0])',ctx);
  assert.equal(ctx.rayCount,0,'captured item on another floor is rejected');
  ctx.state.py=2;ctx.walled=true;
  runInContext('tapNearbyLoot(lootItems[0])',ctx);
  assert.equal(ctx.rayCount,1);
  assert.equal(ctx.caught.length,0,'a wall that now blocks the row forbids pickup');
  ctx.walled=false;
  for(const change of [
    'state.mode="car"','state.mode="foot";mapOpen=true','mapOpen=false;menuOpen=true',
    'menuOpen=false;loadout.hp=0','loadout.hp=100;phase="plane"','phase="combat";active=false'
  ]){
    runInContext(change+';tapNearbyLoot(lootItems[0])',ctx);
    assert.equal(ctx.caught.length,0,change);
  }
  runInContext('active=true;tapNearbyLoot({...lootItems[0]});lootItems[0].taken=true;tapNearbyLoot(lootItems[0])',ctx);
  assert.equal(ctx.caught.length,0,'replacement and already-taken rows are rejected');
  runInContext('lootItems[0].taken=false;tapNearbyLoot(lootItems[0])',ctx);
  assert.equal(ctx.caught.length,1);
  assert.equal(ctx.caught[0].item,item);
  assert.equal(ctx.caught[0].manual,true);
});

test('discovery and the trusted button use the same reach and LOS without changing auto-pick',()=>{
  assert.equal(fieldReachDistance({x:3,y:1.65,z:0},0,0,0),9);
  assert.equal(fieldReachDistance({x:3,y:1.651,z:0},0,0,0),Infinity);
  assert.equal(fieldReachDistance({x:3.1,y:0,z:0},0,0,0),Infinity);
  const source=read('js/br-match.js');
  assert.match(source,/grid\.nearby\(state\.px,state\.py,state\.pz,lootInSight\)/);
  assert.match(source,/if\(canAutoPickup\(loadout,it\.item\)\)collectLootItem\(it,false\)/);
  assert.match(source,/b\.onclick=\(\)=>tapNearbyLoot\(it\)/);
  const css=read('tactical-ui.css');
  assert.match(css,/body\.mode-br[\s\S]+#br-loot-strip button\{\s*display:flex[^}]+min-height:44px/);
  assert.match(css,/body\.mode-br\.pref-left #br-hud #br-loot-strip\{/);
  const map=read('js/minimap-wuwa.js');
  assert.match(map,/br\?\.active&&br\.phase==='combat'\s*\? brRingGuide\(br\.zone,fx,fz,rot,\(half-1\)\/pxPerWorld\)/);
});
