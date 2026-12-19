import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const html=read('./index.html'),css=read('./creative-mode-hud.css'),sandbox=read('./js/creative-sandbox.js');

test('Creative visuals ship after shared rules but do not select other modes or movement and map controls',()=>{
  const link='./creative-mode-hud.css';
  assert.ok(html.indexOf(link)>html.indexOf('./tactical-ui.css'));
  assert.equal(html.split('href="'+link+'"').length,2);
  assert.match(read('./bench/runtime.mjs'),/"creative-mode-hud.css"|'creative-mode-hud.css'/);
  assert.match(read('./bench/vercel-build.mjs'),/"creative-mode-hud.css"|'creative-mode-hud.css'/);
  const source=css.replace(/\/\*[\s\S]*?\*\//g,'');
  const ruleLines=source.split('\n').map(s=>s.trim()).filter(s=>s.includes('{')&&!s.startsWith('@media'));
  assert.ok(ruleLines.length>20);
  for(const rule of ruleLines)
    assert.match(rule,/^body\.(?:mode-creative\b|world-authoring:not\(\.rural-world\))/);
  // New Creative-only Jetpack intentionally reuses the pre-existing hold
  // button, without selecting other shared movement or map controls.
  for(const rule of ruleLines.filter(r=>r.includes('#touch-actions')))assert.match(rule,/#t-jetpack\b/);
  assert.doesNotMatch(source.replace(/#t-jetpack\b/g,''),/#minimap|#t-\w+|backdrop-filter:\s*blur/);
  assert.match(source,/--creative-control:\s*44px/);
});

test('Creative joystick policy is color/opacity only and chip fills are translucent neutrals',()=>{
  for(const [,declarations] of css.matchAll(/^body\.mode-creative [^{\n]*#touch-(?:joy|knob)[^{\n]*\{([^}]+)\}/gm)){
    for(const rule of declarations.split(';').map(s=>s.trim()).filter(Boolean))
      assert.match(rule,/^(?:background|border-color|box-shadow|opacity):/);
  }
  assert.match(css,/--creative-field:\s*#191919a1/);
  assert.match(css,/--creative-panel:\s*#1c1c1cd0/);
  assert.match(css,/text-shadow:\s*var\(--creative-shadow\)/);
});

test('Creative tools and transport retain the native control IDs and empty hidden state',()=>{
  for(const id of ['sb-compass','sb-fly-badge','sb-loadout','sandbox-toggle-btn','sandbox-dock-panel','sandbox-dock-body',
    'sb-close-btn','tower-lift-hud','tower-lift-action','tower-lift-floors','metro-train-status','metro-train-action']){
    assert.equal(html.split('id="'+id+'"').length,2,id);
  }
  for(const id of ['tower-lift-hud','tower-lift-action','tower-lift-floors','metro-train-status','metro-train-action'])
    assert.match(html,new RegExp('id="'+id+'"[^>]*\\bhidden\\b'));
  assert.match(css,/\.creative-travel\s*\{[\s\S]*?display:\s*grid/);
  assert.match(css,/\.creative-travel :is\(#tower-lift-hud,#metro-train-status\)\s*\{[\s\S]*?position:\s*static/);
  // A live Downtown toast was 46px tall. The toast starts at 52/101px
  // below the top inset; leave at least 8px before native travel controls.
  const travel=[...css.matchAll(/:has\(#prompt-banner\.show\)\s*\{--creative-travel-top:\s*calc\(var\(--creative-top\) \+ (\d+)px\)/g)]
    .map(m=>Number(m[1]));
  assert.deepEqual(travel.map((y,i)=>y-[52,101][i]-46),[8,9]);
  assert.match(html,/<button[^>]*id="sb-loadout"[^>]*aria-controls="sandbox-dock-panel"[^>]*aria-expanded="false"/);
  assert.match(html,/<button[^>]*id="sandbox-toggle-btn"[^>]*aria-controls="sandbox-dock-panel"[^>]*aria-expanded="false"/);
});

test('opening the Creative drawer reports both triggers expanded and preserves control release',()=>{
  const [start,end]=['  function setDockOpen(open) {','  const flightButton='];
  const opening=sandbox.slice(sandbox.indexOf(start),sandbox.indexOf(end));
  let releases=0,exits=0,syncs=0,openClass=false;
  const states=new Map(),document={
    pointerLockElement:{},
    exitPointerLock(){exits++;this.pointerLockElement=null;},
    getElementById(id){return id==='sandbox-dock'
      ?{classList:{toggle(name,value){assert.equal(name,'open');openClass=value;}}}
      :{setAttribute(name,value){assert.equal(name,'aria-expanded');states.set(id,value);}};}
  };
  const scope={dockOpen:false,document,releaseControls(){releases++;},updateJetpackHud(){syncs++;}};
  runInNewContext(opening+'\nsetDockOpen(true);',scope);
  assert.equal(releases,1);
  assert.equal(exits,1);
  assert.equal(openClass,true);
  assert.deepEqual([...states],[['sandbox-toggle-btn','true'],['sb-loadout','true']]);
  runInNewContext('setDockOpen(false);',scope);
  assert.equal(releases,1);
  assert.equal(openClass,false);
  assert.equal(syncs,2);
  assert.deepEqual([...states],[['sandbox-toggle-btn','false'],['sb-loadout','false']]);
});

test('all Creative categories keep their native selection and use the same pressed and visual state',()=>{
  const ids=['armory','vehicles','world','bots'];
  const markup=[...html.matchAll(/data-sbtab="([^"]+)"[^>]*aria-pressed="([^"]+)"/g)].map(s=>[s[1],s[2]]);
  assert.deepEqual(markup,ids.map((id,i)=>[id,String(i===0)]));
  const [start,end]=["  dockEl?.querySelectorAll('[data-sbtab]').forEach","  function start(mapCfg"];
  const bindings=sandbox.slice(sandbox.indexOf(start),sandbox.indexOf(end));
  const categories=ids.map(sbtab=>{
    const b={dataset:{sbtab},setAttribute(name,value){assert.equal(name,'aria-pressed');this.pressed=value;},
      addEventListener(name,fn){assert.equal(name,'click');this.click=fn;}};
    b.classList={toggle:(_,value)=>{b.active=value;}};
    return b;
  });
  let renders=0;
  const scope={activeTab:'armory',dockEl:{querySelectorAll:()=>categories},renderDock(){renders++;}};
  runInNewContext(bindings,scope);
  categories[2].click({stopPropagation(){}});
  assert.equal(scope.activeTab,'world');
  assert.equal(renders,1);
  assert.deepEqual(categories.map(b=>[b.active,b.pressed]),ids.map((_,i)=>[i===2,String(i===2)]));
});
