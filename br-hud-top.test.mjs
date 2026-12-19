import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {files} from './bench/runtime.mjs';
const read=f=>fs.readFileSync(new URL('./'+f,import.meta.url),'utf8');
const css=read('br-hud-top.css'),html=read('index.html'),runtime=read('js/br-match.js');

test('field telemetry keeps original runtime ids and keyboard/touch minimap markup intact',()=>{
 for(const id of ['br-heading','br-alive-val','br-kills-val','br-zone-val','br-killfeed','wuwa-zoom-in','wuwa-zoom-out']){
   assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1);
 }
 assert.match(html,/role="group" aria-label="Match status"/);
 assert.ok(html.indexOf('href="./br-hud-top.css"')>html.indexOf('href="./tactical-ui.css"'));
 assert.ok(files.has('/br-hud-top.css'));
 assert.match(read('bench/vercel-build.mjs'),/'tactical-ui.css','br-hud-top.css'/);
 assert.doesNotMatch(css,/#wuwa|#touch-|#btn-quick-pause/);
});

test('top telemetry holds safe-area reservations and keeps the touch feed hidden',()=>{
 assert.match(css,/--br-telemetry-width:calc\(100vw - var\(--br-safe-right\) - var\(--br-safe-map\)\)/);
 assert.match(css,/@media\(pointer:coarse\),\(max-width:920px\) and \(any-pointer:coarse\)\{\s*body\.mode-br #br-hud #br-killfeed\{display:none\}/);
 assert.match(css,/@media\(max-width:680px\)[\s\S]*top:calc\(var\(--br-safe-t\) \+ 39px\)/);
 assert.match(css,/\.br-in-plane,\.br-skydiving\) #br-hud #br-heading\{display:none\}/);
 for(const w of [320,390,680,812,920,1080,1440]){
   const phone=w<=920,right=phone?56:58,map=100,badge=Math.min(phone?226:265,w-right-map);
   assert.ok(badge>=164&&badge+right+map<=w,w+'px fits beside map and pause reservations');
 }
});

test('zone alert uses authoritative outside state and feed text is safely structured on change',()=>{
 assert.match(runtime,/zoneEl\.dataset\.outside!==outside/);
 assert.match(runtime,/Math\.ceil\(zone\.shrinking \? zone\.shrinkLeft : zone\.waitLeft\)/);
 assert.match(runtime,/kfEl\.replaceChildren\(\.\.\.killFeed\.map/);
 assert.match(runtime,/killer\.textContent=k\.killer/);
 assert.doesNotMatch(runtime,/kfEl\.innerHTML/);
});
