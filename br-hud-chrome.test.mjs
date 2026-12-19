import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
const top=read('br-hud-top.css'),tactical=read('tactical-ui.css');
const marker='/* BR overlay chrome: compact paint, unchanged thumb hit boxes and anchors. */';
const skin=tactical.slice(tactical.indexOf(marker));
const html=read('index.html');

test('BR status chrome shrinks and has no enclosing colored backdrop',()=>{
  assert.match(top,/#br-hud \.br-pill-row\{[^}]*min-height:27px[^}]*background:transparent!important[^}]*box-shadow:none!important/);
  assert.match(top,/\.br-status-count\{display:flex;align-items:center/);
  assert.match(top,/#br-hud \.br-pill-row #br-zone-val\{[^}]*overflow-wrap:anywhere/);
  assert.match(top,/#br-zone-val\[data-outside="true"\]\{color:#ffe0a1!important/);
  assert.doesNotMatch(top,/#wuwa|#br-live-map/);
});

test('BR-only visual skins are neutral alpha and cannot alter underlying input size or anchors',()=>{
  assert.ok(tactical.includes(marker));
  assert.match(skin,/^\/\* BR overlay chrome/);
  assert.match(skin,/#br-pack-panel\{background:rgba\(16,16,16,\.70\)!important/);
  assert.match(skin,/#br-pack-toggle::after\{[^}]*inset:5px;[^}]*pointer-events:none/);
  assert.match(skin,/button\.t-btn::after\{[^}]*inset:6px;[^}]*pointer-events:none/);
  assert.match(skin,/#t-atk::after\{inset:1\.5px/);
  const paintRules=[...skin.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([,selector])=>/#touch-joy|#touch-actions button\.t-btn|#br-pack-toggle/.test(selector)&&!/::| svg|t-lbl/.test(selector));
  assert.ok(paintRules.length>=3);
  for(const [,selector,body] of paintRules){
    assert.doesNotMatch(body,/(?:^|;)\s*(?:width|height|min-width|min-height|bottom|left|right|position|scale|transform|clip-path)\s*:/,selector);
  }
  assert.match(tactical,/--br-touch-tap:46px;[\s\S]*?--br-touch-fire:64px;/);
  assert.match(tactical,/#br-pack-toggle,#br-pack-close\{[^}]*min-width:44px;min-height:44px/);
});

test('the visible white Fire cartridge is decorative, scoped to BR foot play, and keeps the original action button',()=>{
  const match=html.match(/<button id="t-atk"[^>]*aria-label="Attack and Fire"[^>]*>(.*?)<\/button>/s);
  assert.ok(match);
  assert.match(match[1],/<svg viewBox="0 0 24 24"[\s\S]*?<svg class="br-compact-fire-icon"[^>]*aria-hidden="true" focusable="false"/);
  assert.match(skin,/#t-atk \.br-compact-fire-icon\{display:none\}/);
  assert.match(skin,/body\.mode-br:not\(\.in-vehicle\) #touch-actions #t-atk \.br-compact-fire-icon\{display:block;width:30px!important;height:30px!important;color:#fff/);
});
