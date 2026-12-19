import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createTankRecoveryControls} from './js/tank-recovery-controls.js';

const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('./tactical-ui.css',import.meta.url),'utf8');
function input(extra={}){
 return {stopped:false,prevented:false,stopPropagation(){this.stopped=true;},preventDefault(){this.prevented=true;},...extra};
}
function fixture({mobile=false}={}){
 const open=new Set(),elements=new Map(),state={started:true,loading:false,mode:'tank',invOpen:false};
 let signal='edge',accept=true,writes=0,calls=0,blockedByOverlay=false,travel=false,lifePaused=false;
 function element(id){
  if(!elements.has(id)){
   const hooks={};let hidden=true;
   const t={hooks,addEventListener:(key,run)=>{hooks[key]=run;},textContent:'',
     get open(){return id==='travel-map'&&travel;},
     get hidden(){return hidden;},set hidden(v){hidden=v;writes++;},
     classList:{contains:k=>open.has(k),add:k=>open.add(k),remove:k=>open.delete(k)}};
   elements.set(id,t);
  }
  return elements.get(id);
 }
 const brMatch={active:true,phase:'combat'},creativeSandbox={active:false},activeTank={destroyed:false};
 const snippet=main.slice(main.indexOf('const tankRecoveryPauseMenu='),main.indexOf('\n});',main.indexOf('const tankRecoveryPauseMenu='))+4);
 assert.match(snippet,/tankRecoveryCue\(\)/);
 const get=runInNewContext(snippet+'\ntankRecoveryControls',{
  document:{getElementById:element},createTankRecoveryControls,IS_MOBILE:mobile,
  state,brMatch,creativeSandbox,activeTank,fieldLife:{paused:()=>lifePaused},survivalWorld:{paused:()=>false},
  blocked:()=>blockedByOverlay||open.has('open'),tankRecoveryCue:()=>signal,
  recoverActiveTank(){calls++;if(accept)signal='';return accept;}
 });
 return {element,open,state,brMatch,creativeSandbox,activeTank,get,writes:()=>writes,calls:()=>calls,
  set(v){signal=v;},deny(){accept=false;},block(v){blockedByOverlay=v;},travel(v){travel=v;},pauseLife(v){lifePaused=v;}};
}

test('an actual tank control state exposes a dedicated phone-sized button and keyboard hint without touching car or fire',()=>{
 const f=fixture(),cue=f.element('tank-recovery-cue'),button=f.element('tank-recover');
 assert.match(html,/<button id="tank-recover" type="button" aria-keyshortcuts="R"[^>]*>Recover tank<\/button>/);
 assert.match(css,/#tank-recover\{min-height:44px/);
 assert.match(css,/body:not\(\.in-tank\) #tank-recovery-cue/);
 assert.ok(main.indexOf("if (k === 'KeyR') { brMatch.startReload();")<main.indexOf("if(k==='KeyR'&&tankRecoveryControls.key(e))"));
 f.get.sync();
 assert.equal(cue.hidden,false);
 assert.equal(f.element('tank-recovery-hint').textContent,'Press R to recover');
 const prior=f.writes();
 f.get.sync();f.get.sync();
 assert.equal(f.writes(),prior,'skip writes when the state is unchanged');
 const p=input();button.hooks.pointerdown(p);assert.equal(p.stopped,true);
 assert.equal(f.calls(),0,'pointerdown is not a recovery action');
 const key=input();assert.ok(f.get.key(key));assert.equal(key.prevented,true);
 assert.equal(f.calls(),1);assert.equal(cue.hidden,true);
 assert.equal(f.get.key(input()),false,'a healthy tank is not a repeat teleport');
});

test('mobile cue and pause fallback only act for a reported problem and preserve modal state on failure',()=>{
 const f=fixture({mobile:true}),cue=f.element('tank-recovery-cue'),pause=f.element('qp-recover-tank');
 const info=f.element('tank-recovery-status');
 f.set('trapped');f.get.sync();
 assert.match(info.textContent,/Tank stuck.*Tap Recover tank/);
 f.open.add('open');f.get.sync();
 assert.equal(cue.hidden,true);assert.equal(pause.hidden,false);
 assert.equal(f.get.key(input()),false,'never trigger beneath the pause modal');
 assert.equal(f.element('tank-recover').hooks.click(input()),false);
 f.deny();
 assert.equal(pause.hooks.click(input()),false);
 assert.ok(f.open.has('open'),'failed move keeps pause');
 assert.equal(f.calls(),1,'actual backend received a request only after the modal closed');
 f.open.delete('open');f.set('');f.get.sync();
 assert.equal(cue.hidden,true);assert.equal(pause.hidden,true);
});

test('stale recovery controls do not intercept text editing, other modes, loading, transport, or overlays',()=>{
 const f=fixture();
 for(const reason of ['', 'invented']){
  f.set(reason);assert.equal(f.get.key(input()),false);
 }
 f.set('edge');
 for(const e of [{repeat:true},{ctrlKey:true},{altKey:true},{metaKey:true},{target:{closest:()=>true}}])
   assert.equal(f.get.key(input(e)),false);
 for(const mode of ['foot','car','plane','heli','boat']){
  f.state.mode=mode;assert.equal(f.get.key(input()),false);
 }
 f.state.mode='tank';f.state.loading=true;assert.equal(f.get.key(input()),false);f.state.loading=false;
 f.state.invOpen=true;assert.equal(f.get.key(input()),false);f.state.invOpen=false;
 f.travel(true);assert.equal(f.get.key(input()),false);f.travel(false);
 f.pauseLife(true);assert.equal(f.get.key(input()),false);f.pauseLife(false);
 f.block(true);assert.equal(f.get.key(input()),false);f.block(false);
 f.activeTank.destroyed=true;assert.equal(f.get.key(input()),false);f.activeTank.destroyed=false;
 for(const phase of ['plane','skydive','ended']){
  f.brMatch.phase=phase;assert.equal(f.get.key(input()),false);
 }
 assert.equal(f.calls(),0);
 f.brMatch.active=false;f.creativeSandbox.active=true;
 assert.equal(f.get.key(input()),true,'Creative sandbox tank can use the same safety-gated action');
 assert.equal(f.calls(),1);
});
