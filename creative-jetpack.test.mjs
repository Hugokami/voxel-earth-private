import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCreativeJetpack} from './js/creative-jetpack.js';

test('Quick Creative stays unlimited without refilling or borrowing Battle Royale fuel',()=>{
  const jet=createCreativeJetpack();
  assert.equal(jet.state.equipped,true);
  for(let frame=0;frame<1200;frame++){
    assert.equal(jet.thrust(true,true),true);
    assert.equal(jet.state.fuel,100);
  }
  assert.equal(jet.thrust(false,true),false);
  assert.equal(jet.state.active,false);
});

test('stowing or suspending stops thrust immediately and requires a fresh hold',()=>{
  const jet=createCreativeJetpack();
  assert.equal(jet.thrust(true,true),true);
  assert.equal(jet.toggle(),false);
  assert.equal(jet.state.active,false);
  assert.equal(jet.thrust(true,true),false);
  assert.equal(jet.toggle(),true);
  assert.equal(jet.thrust(true,true),false);
  assert.equal(jet.thrust(false,true),false);
  assert.equal(jet.thrust(true,true),true);
  jet.suspend();
  assert.equal(jet.state.active,false);
  assert.equal(jet.thrust(true,true),false);
  jet.reset();
  assert.equal(jet.state.active,false);
  assert.equal(jet.thrust(true,true),true);
});

test('blocked and released Jetpack input never spills into standard Flight or transit',()=>{
  const jet=createCreativeJetpack();
  assert.equal(jet.thrust(false,true),false);
  assert.equal(jet.thrust(true,false),false);
  assert.equal(jet.thrust(true,true),false);
  assert.equal(jet.thrust(false,false),false);
  assert.equal(jet.thrust(true,true),true);
  assert.equal(jet.thrust(true,false),false);
  assert.equal(jet.state.active,false);
});

test('the Creative route uses Q and the real held button, not Jump or the BR fuel branch',()=>{
  const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
  const main=read('./js/main.js'),html=read('./index.html');
  const css=read('./creative-mode-hud.css'),sandbox=read('./js/creative-sandbox.js');
  assert.match(main,/if\(creativeJet\)creativeSandbox\.thrustJetpack\(keys\.KeyQ\|\|touchState\.jetpack,/);
  assert.match(main,/bindHold\('t-jetpack', 'jetpack'\)/);
  assert.match(main,/canUseJetpack:\(\)=>!riding&&!creativeTowerLift\?\.riding&&!lightworksRiding\(\)&&!document\.hidden/);
  assert.match(main,/function releaseControls\(\) \{[\s\S]*?if\(creativeSandbox\?\.active\)creativeSandbox\.suspendJetpack\(\)/);
  assert.match(main,/if \(creativeJet\) \{[\s\S]*?\} else if \(jp\?\.equipped\) \{\s*const dedicatedJet=Boolean\(keys\.KeyQ\|\|touchState\.jetpack\)/);
  assert.match(sandbox,/jetReady=\(onFoot=jetOnFoot\(\)\)=>onFoot&&!state\.flyMode&&!state\.swimming&&!dockOpen/);
  assert.match(html,/<button id="sb-jetpack-toggle"[^>]*aria-pressed="true"/);
  assert.match(html,/<small id="sb-jetpack-note">Unlimited<\/small>/);
  assert.match(css,/mode-creative\.sb-jet-ready:not\(\.in-vehicle\):not\(\.sb-airborne\) #touch-actions #t-jetpack/);
  assert.doesNotMatch(sandbox,/jetpack\.fuel\s*=/);
});
