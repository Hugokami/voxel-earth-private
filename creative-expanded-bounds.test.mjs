import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {BR_MAPS,RACING_WORLD} from './js/custom-maps.js';
import {LEGACY_PLAY_BOUNDS,METROPOLIS_CREATIVE_BOUNDS,creativePlayBounds,
  clampPlayAxis,insidePlayBounds,allowPlayChunk} from './js/creative-expanded-bounds.js';

const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8').replaceAll('\r\n','\n');
test('all built-in maps expand every edge without narrowing the former shared fence',()=>{
  for(const map of [...BR_MAPS,RACING_WORLD,null]){
    const b=creativePlayBounds(map),expected=map?560:640;
    assert.deepEqual(b,{halfX:expected,halfZ:expected});
    for(const [x,z] of [[-expected,0],[expected,0],[0,-expected],[0,expected],[-expected,-expected]]){
      assert.equal(insidePlayBounds(b,x,z),true);
      assert.equal(insidePlayBounds(b,x,z,1.1),false);
    }
    for(const x of [-expected-2,expected+2]){
      assert.equal(insidePlayBounds(b,x,0),false);
      assert.equal(insidePlayBounds(b,0,x),false);
      assert.equal(clampPlayAxis(x,b.halfX),Math.sign(x)*expected);
      assert.equal(clampPlayAxis(x,b.halfZ),Math.sign(x)*expected);
    }
    assert.equal(creativePlayBounds(map),b,'no per-frame bound allocation');
  }
});
test('actual main selects bounds only for quick Creative, not saved worlds, Survival or other modes',()=>{
  const scope=source.match(/^function activePlayBounds\(\)\s*\{[^]*?\n\}/m)?.[0];
  assert.ok(scope);
  const state={creativeSandbox:{active:true},LEGACY_PLAY_BOUNDS,creativePlayBounds,
    activeCustomMap:null,creativeOpenTerrain:true,sandboxSession:false,ruralWorld:false,brMatch:null,racingCtrl:null,carArena:null};
  const selected=overrides=>runInNewContext(scope+'\nactivePlayBounds();',{...state,...overrides});
  assert.equal(selected({}),METROPOLIS_CREATIVE_BOUNDS);
  const pack={...BR_MAPS[0],creativeApron:{revision:1}};
  assert.equal(selected({activeCustomMap:pack,creativeOpenTerrain:false}),creativePlayBounds(pack));
  for(const overrides of [{sandboxSession:true},{ruralWorld:true},{brMatch:{active:true}},
    {racingCtrl:{active:true}},{carArena:{active:true}},{creativeSandbox:null},
    {creativeOpenTerrain:false},{activeCustomMap:BR_MAPS[0]}]){
    assert.equal(selected(overrides),LEGACY_PLAY_BOUNDS);
  }
});
test('streaming reaches the four Creative edges without increasing the configured local radius',()=>{
  for(const [bounds,p] of [[creativePlayBounds(BR_MAPS[1]),35],[METROPOLIS_CREATIVE_BOUNDS,40]]){
    const rad=8;
    for(const [x,z] of [[-p,0],[p,0],[0,-p],[0,p],[p+rad,0],[-p-rad,0],[0,p+rad],[0,-p-rad]]){
      assert.equal(allowPlayChunk(bounds,x,z,rad),true);
    }
    assert.equal(allowPlayChunk(bounds,p+rad+1,0,rad),false);
    assert.equal(allowPlayChunk(bounds,0,-p-rad-1,rad),false);
  }
  assert.equal(allowPlayChunk(LEGACY_PLAY_BOUNDS,35,-35,56),true);
  assert.equal(allowPlayChunk(LEGACY_PLAY_BOUNDS,36,0,56),false);
  assert.match(source,/dx\*dx \+ dz\*dz > rad\*rad/);
  assert.match(source,/allowPlayChunk\(bounds,ncx,ncz,rad,CHUNK\)/);
});
test('foot, mounted vehicles, tanks, Phantom, recovery and map travel share the selected fence',()=>{
  assert.match(source,/state\.px=clampPlayAxis\(state\.px,playable\.halfX\)/);
  assert.match(source,/state\.pz=clampPlayAxis\(state\.pz,playable\.halfZ\)/);
  assert.match(source,/curVeh\.pos\.x=clampPlayAxis\(curVeh\.pos\.x,playable\.halfX\)/);
  assert.match(source,/curVeh\.pos\.z=clampPlayAxis\(curVeh\.pos\.z,playable\.halfZ\)/);
  assert.match(source,/const tankWorld=\{\s*contains\(x,z,inset\)\{[\s\S]*?return brMapContains\(activeCustomMap,x,z,inset\);[\s\S]*?return insidePlayBounds\(activePlayBounds\(\),x,z,inset\)&&creativeTerrainCovers\(x,z\)/);
  assert.match(source,/insidePlayBounds\(activePlayBounds\(\),x,z,1\.1\)&&creativeTerrainCovers\(x,z\)/);
  assert.match(source,/bounds!==LEGACY_PLAY_BOUNDS&&!insidePlayBounds\(bounds,x,z,1\.1\)/);
  assert.match(source,/bounds!==LEGACY_PLAY_BOUNDS&&!insidePlayBounds\(bounds,x\+\.5,z\+\.5,1\.1\)/);
});
