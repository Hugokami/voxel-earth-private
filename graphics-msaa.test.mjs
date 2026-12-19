import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeGraphics,preset,sceneSampleCount} from './js/graphics.js';

test('scene MSAA follows the chosen setting and hardware limit',()=>{
  assert.equal(sceneSampleCount(preset(0,true).samples,8),0);
  assert.equal(sceneSampleCount(preset(1,true).samples,8),0);
  assert.equal(sceneSampleCount(preset(2,false).samples,8),2);
  assert.equal(sceneSampleCount(preset(3,false).samples,8),4);
  assert.equal(sceneSampleCount('4x',2),2);
  assert.equal(sceneSampleCount('4x',0),0);
  assert.equal(sceneSampleCount('2x',undefined),0);
  assert.equal(sceneSampleCount('garbage',8),0);
});

test('a custom Native + bloom combination keeps native sample count',()=>{
  const g=normalizeGraphics({level:3,samples:'Native',bloom:'Soft'},true);
  assert.equal(g.bloom,'Soft');
  assert.equal(sceneSampleCount(g.samples,8),0);
});

test('vehicle transitions cannot dispose or resample the scene target',()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  assert.match(main,/sceneSampleCount\(graphics\.samples,renderer\.capabilities\.maxSamples\)/);
  assert.doesNotMatch(main,/syncVehicleSamples|composer\.readBuffer\.(?:samples\s*=|dispose\()/);
  assert.match(main,/if \(graphics\.bloom==='Off'&&!samples\) return \{comp:null\}/);
});
