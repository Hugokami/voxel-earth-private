import test from 'node:test';
import assert from 'node:assert/strict';
import {brFacadeShader} from './js/br-facade.js';

test('sealed exterior insert keeps original recess without emissive room or texture sampling',()=>{
  assert.match(brFacadeShader,/mix\(inside,sealed,aperture\)/);
  assert.match(brFacadeShader,/litPane=0\.0;/);
  assert.doesNotMatch(brFacadeShader,/\b(?:texture2D|texture|discard)\s*\(/);
});

test('repeated closed-shutter relief fades with projected footprint',()=>{
  assert.match(brFacadeShader,/slatFade=1\.0-smoothstep\(\.012,\.045,footprint\.y\)/);
  assert.match(brFacadeShader,/slatFade\*\(\.15\*relief-\.14\*slatShadow\)/);
});
