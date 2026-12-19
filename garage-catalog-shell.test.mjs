import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
const launcher=read('launcher.css'),markup=read('index.html');
const marker='/* Fleet showroom: warm graphite catalog, separate from the shared challenge picker. */';
const skin=launcher.slice(launcher.indexOf(marker));
const prefix='#garage-modal[data-garage-surface="showroom"]:not(.challenge-picker)';
const clamp=(lo,x,hi)=>Math.max(lo,Math.min(x,hi));

test('Garage catalog furniture applies only to the actual showroom, not the challenge picker or interactive shop',()=>{
  assert.ok(skin.startsWith(marker));
  const selectors=skin.split(/\r?\n/).map(s=>s.trim()).filter(s=>s.endsWith('{')&&!s.startsWith('@'));
  assert.ok(selectors.length>20);
  assert.ok(selectors.every(s=>s.startsWith(prefix)));
  assert.doesNotMatch(skin,/#career|#gar-shop|#gar-buy|#gar-select-btn|#gar-try-creative|#gar-custom-row|#gar-trial-slot|url\(/);
  assert.match(read('js/garage-showroom.js'),/modal\.dataset\.garageSurface='showroom'/);
  assert.match(markup,/<canvas id="garage-canvas"><\/canvas>/);
  assert.match(skin,/\.gar-canvas-wrap::after\{[^}]*pointer-events:none/);
  assert.match(skin,/\.gar-card\):focus-visible|\.\s*gar-card,#gar-close\):focus-visible/);
});

test('Garage catalog reflows without consuming the main preview and keeps interactive targets at least 44px',()=>{
  assert.match(skin,/grid-template-columns:clamp\(164px,18vw,250px\) minmax\(0,1fr\)/);
  assert.match(skin,/grid-template-columns:minmax\(0,1fr\) clamp\(247px,24vw,334px\)/);
  assert.match(skin,/grid-template-columns:clamp\(111px,18vw,182px\) minmax\(0,1fr\)/);
  assert.match(skin,/grid-template-columns:minmax\(0,1fr\) clamp\(181px,29vw,276px\)/);
  assert.match(skin,/grid-template-columns:minmax\(0,1fr\);grid-template-rows:minmax\(127px,\.96fr\) minmax\(0,1\.04fr\)/);
  assert.match(skin,/grid-template-areas:"title close" "tabs tabs"/);
  for(const selector of [/\.gar-tab\{[^}]*min-height:44px/,/#gar-close\{[^}]*min-height:44px/,/\.gar-card\{[^}]*min-height:44px/])assert.match(skin,selector);
  for(const w of [812,1280,1536]){
    const compact=w<900;
    const gutter=compact?6:clamp(8,w*.0105,16);
    const roster=compact?clamp(111,w*.18,182):clamp(164,w*.18,250);
    const details=compact?clamp(181,w*.29,276):clamp(247,w*.24,334);
    assert.ok(w-roster-details-4*gutter>w*.45,'canvas remains the largest lane at '+w);
  }
});

test('warm catalogue type retains contrast against its graphite surfaces',()=>{
  const shade=key=>skin.match(new RegExp('--garage-'+key+':#([\\da-f]{6})'))?.[1];
  const lum=hex=>{
    const [r,g,b]=hex.match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
  };
  for(const ink of [shade('ink'),shade('muted')])
    for(const background of [shade('panel'),'242221','312820'])assert.ok((lum(ink)+.05)/(lum(background)+.05)>=4.5);
});
