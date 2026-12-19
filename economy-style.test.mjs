import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {files} from './bench/runtime.mjs';

const css=readFileSync(new URL('./launcher.css',import.meta.url),'utf8');
const icons=['voxel-credit','wallet-fleet','wallet-tuning','wallet-cosmetics','wallet-kit'];
test('wallet has original, local and static vectors for currency and shop categories',()=>{
  for(const name of icons){
    const path='/assets/icons/'+name+'.svg';
    assert.ok(files.has(path),path);
    assert.ok(css.includes('url('+path.slice(1)+')'),path);
    const svg=readFileSync(new URL('.'+path,import.meta.url),'utf8');
    assert.match(svg,/<svg [^>]*viewBox="0 0 (?:48 48|24 24)"/);
    assert.doesNotMatch(svg,/<(?:script|foreignObject|animate|image)\b|\b(?:href|src)=/i);
  }
});

test('wallet prices use tabular numerals and the Garage purchase controls keep touch space',()=>{
  assert.match(css,/#career #wallet-total\{[^}]*white-space:nowrap[^}]*font-variant-numeric:tabular-nums/);
  assert.match(css,/#intro-overlay #ch-workshop b\{[^}]*font-variant-numeric:tabular-nums/);
  assert.match(css,/#garage-modal #gar-shop button\{[^}]*min-height:44px[^}]*background:linear-gradient\([^}]*\)!important/);
  assert.match(css,/#garage-modal #gar-shop button:disabled\{[^}]*opacity:1[^}]*background:#243141!important;color:#c2cedc!important/);
  assert.match(css,/#garage-modal:not\(\.challenge-picker\) \.gar-hud:has\(#gar-shop:not\(:empty\)\)\{scroll-padding-block-end:56px/);
  assert.match(css,/max-height:calc\(100dvh - max\(8px,env\(safe-area-inset-top\)\) - max\(8px,env\(safe-area-inset-bottom\)\)\)/);
});

test('generated shop art is decorative, with color fallbacks and the independent real preview',()=>{
  const asset='/assets/wallet/garage-credit-banner.webp';
  assert.ok(files.get(asset).size<25000);
  assert.match(css,/#career,#garage-modal\{--wallet-banner:url\(assets\/wallet\/garage-credit-banner\.webp\)\}/);
  assert.match(css,/#career #wallet-total\{[^}]*var\(--wallet-banner,none\)[^}]*no-repeat,#14273a/);
  assert.match(css,/#garage-modal #gar-shop:not\(:empty\)\{[^}]*var\(--wallet-banner,none\)[^}]*no-repeat,#192333/);
  const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  assert.match(html,/<canvas id="garage-canvas"><\/canvas>/);
});
