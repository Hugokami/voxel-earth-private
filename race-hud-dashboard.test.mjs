import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {syncRaceDashboardContext,syncRaceDashboardInstruments} from './js/race-hud-dashboard.js';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const make=()=>{
  const attrs=new Map();
  return {textContent:'',style:{},writes:0,getAttribute:k=>attrs.get(k)??null,
    setAttribute(k,v){attrs.set(k,v);this.writes++;}};
};
function ui(){
  const list=Object.fromEntries(['race-hud','race-dash-course','race-dash-format','race-dash-rules','race-speed-fill','race-boost-txt','race-boost'].map(key=>[key,make()]));
  list['race-boost'].parentElement=make();
  return {list,doc:{getElementById:id=>list[id]}};
}

test('the live racing dashboard names the actual course, event and rules, including solo runs',()=>{
  const {list,doc}=ui();
  syncRaceDashboardContext(doc,{course:'Cinder Isle',format:'Grand Prix',signature:true,solo:false});
  assert.equal(list['race-dash-course'].textContent,'Cinder Isle');
  assert.equal(list['race-dash-course'].getAttribute('title'),'Cinder Isle');
  assert.equal(list['race-dash-format'].textContent,'Grand Prix');
  assert.equal(list['race-dash-rules'].textContent,'Signature');
  assert.equal(list['race-hud'].getAttribute('data-dash-solo'),'false');
  syncRaceDashboardContext(doc,{course:'Midnight Market',format:'Time Attack',solo:true});
  assert.equal(list['race-dash-rules'].textContent,'Classic');
  assert.equal(list['race-hud'].getAttribute('data-dash-solo'),'true');
  assert.equal(list['race-dash-format'].textContent,'Time Attack');
  assert.match(read('./js/racing-mode.js'),/syncRaceDashboardContext\(document,\{course:track\.name,format:event\.format,signature:Boolean\(signature\),solo:event\.solo/);
});

test('speed rail and nitro text use real shared car measurements, reset and avoid redundant DOM writes',()=>{
  const {list,doc}=ui();
  syncRaceDashboardInstruments(doc,{pace:-12,nitro:140});
  assert.equal(list['race-speed-fill'].style.width,'0%');
  assert.equal(list['race-boost-txt'].textContent,'100%');
  assert.equal(list['race-boost'].parentElement.getAttribute('aria-valuenow'),'100');
  syncRaceDashboardInstruments(doc,{pace:77.7,nitro:36.1});
  assert.equal(list['race-speed-fill'].style.width,'78%');
  assert.equal(list['race-boost-txt'].textContent,'36%');
  syncRaceDashboardInstruments(doc,{pace:77.7,nitro:36.1});
  assert.equal(list['race-boost'].parentElement.writes,2);
  assert.match(read('./js/main.js'),/syncRaceDashboardInstruments\(document,\{pace:Math\.abs\(c\.speed\)\/cs\.topSpeed\*100,nitro:nPct\}/);
  assert.match(read('./js/racing-mode.js'),/syncRaceDashboardInstruments\(document,\{pace:0,nitro:100\}\)/);
});

test('the dashboard leaves gameplay and existing control IDs in place and uses a dedicated mobile-safe layout',()=>{
  const markup=read('./index.html'),css=read('./race-hud-dashboard.css');
  for(const id of ['race-dial','race-speed','race-boost','race-shift','race-shift-meter','race-shift-copy','track-reset',
    'race-pos-val','race-lap-val','race-goal','race-split','race-time-val','race-brake','car-handbrake','car-nitro','touch-joy']){
    assert.equal(markup.split('id="'+id+'"').length,2,id);
  }
  assert.match(css,/--race-dash-right:calc\(max\(12px,env\(safe-area-inset-right\)\) \+ 78px\)/);
  assert.match(css,/bottom:calc\(116px \+ env\(safe-area-inset-bottom\)\)/);
  assert.match(css,/orientation:landscape/);
  assert.match(css,/orientation:portrait/);
  assert.doesNotMatch(css,/#track-reset|body\.mode-br|body\.mode-car-arena|body\.mode-creative/);
  const ringRules=[...css.matchAll(/body\.mode-race #touch-(?:joy|knob)[^{}]*\{([^{}]*)\}/g)];
  assert.equal(ringRules.length,3);
  for(const [,declarations] of ringRules){
    const properties=declarations.split(';').map(value=>value.trim().split(':')[0]).filter(Boolean);
    assert.ok(properties.every(property=>['background','border','box-shadow'].includes(property)),properties.join(','));
  }
});
