import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const html=read('./index.html'),css=read('./launcher.css'),main=read('./js/main.js');
const bindings=main.slice(main.indexOf('function bindHold('),main.indexOf("document.getElementById('veh-exit').addEventListener"));

function harness(){
  const buttons=new Map(),timers=new Map();
  let seq=0,blocked=false;
  const controller={active:true,locked:false};
  const state={brake:false,handbrake:false,nitro:false};
  const doc={getElementById(id){
    if(!buttons.has(id)){
      const listeners=new Map(),classes=new Set(),captures=new Set();
      buttons.set(id,{
        addEventListener(name,listener){listeners.set(name,[...(listeners.get(name)??[]),listener]);},
        hasPointerCapture(id){return captures.has(id);},
        setPointerCapture(id){captures.add(id);},
        classList:{contains:name=>classes.has(name),add:name=>classes.add(name),remove:name=>classes.delete(name)},
        emit(name,props={}){
          const event={pointerId:1,detail:0,key:'',isTrusted:true,stopPropagation(){this.stopped=true;},...props};
          for(const listener of listeners.get(name)??[])listener(event);
          return event;
        }
      });
    }
    return buttons.get(id);
  }};
  assert.ok(bindings.includes("bindHold('race-brake','brake')"));
  runInNewContext(bindings,{document:doc,touchState:state,racingCtrl:controller,blocked:()=>blocked,
    setTimeout(fn,ms){timers.set(++seq,{fn,ms});return seq;},clearTimeout(id){timers.delete(id);}});
  return {state,controller,brake:doc.getElementById('race-brake'),drift:doc.getElementById('car-handbrake'),
    timers,setBlocked:value=>{blocked=value;},finishTap(){for(const [id,{fn}] of timers){timers.delete(id);fn();}}};
}

test('the Racing Brake and Drift controls use different held inputs and cancel independently',()=>{
  const {state,brake,drift}=harness();
  assert.equal(brake.emit('pointerdown').stopped,true);
  assert.equal(brake.hasPointerCapture(1),true);
  assert.deepEqual(state,{brake:true,handbrake:false,nitro:false});
  drift.emit('pointerdown',{pointerId:2});
  assert.deepEqual(state,{brake:true,handbrake:true,nitro:false});
  brake.emit('pointercancel');
  assert.deepEqual(state,{brake:false,handbrake:true,nitro:false});
  drift.emit('lostpointercapture',{pointerId:2});
  assert.deepEqual(state,{brake:false,handbrake:false,nitro:false});
  brake.emit('pointerdown');
  brake.emit('pointerup');
  assert.equal(state.brake,false);
  assert.match(main,/const stop = keys.KeyX \|\| touchState.brake/);
  assert.match(main,/raceSlideIntent\(c.speed,steerIn,handbrake,c.drift,stop,c.raceSlide\)/);
});

test('accessible activation brakes briefly without intercepting physical touches or leaking across modes',()=>{
  const demo=harness(),{state,brake,timers,controller}=demo;
  brake.emit('click',{detail:1,pointerType:'touch'});
  assert.equal(state.brake,false);
  assert.equal(brake.emit('keydown',{key:' '}).stopped,true);
  brake.emit('click');
  assert.equal(state.brake,true);
  assert.equal([...timers.values()][0].ms,200);
  demo.finishTap();
  assert.equal(state.brake,false);
  assert.equal(state.handbrake,false);
  brake.emit('click');
  brake.emit('pointerdown');
  demo.finishTap();
  assert.equal(state.brake,true,'expiration of an activation tap does not release an active hold');
  brake.emit('pointerup');
  assert.equal(state.brake,false);
  controller.active=false;
  brake.emit('click');
  assert.equal(state.brake,false);
  controller.active=true;
  controller.locked=true;
  brake.emit('click');
  assert.equal(state.brake,false);
  controller.locked=false;
  demo.setBlocked(true);
  brake.emit('click');
  assert.equal(state.brake,false);
});

test('Racing-only mobile markup labels both pedals and reserves clearance above them',()=>{
  const brake=html.match(/<button id="race-brake"[^>]*>([\s\S]*?)<\/button>/)?.[0];
  assert.ok(brake?.includes('type="button" aria-label="Brake"'));
  assert.match(html,/<span class="v-ctrl-lbl race-drift-caption">DRIFT<\/span>/);
  assert.match(css,/#race-brake,#car-handbrake \.race-drift-caption\{display:none\}/);
  assert.match(css,/body\.mode-race\.in-car #race-brake\{display:flex/);
  assert.match(css,/body\.mode-race\.in-car #veh-controls :is\(#car-nitro,#race-brake,#car-handbrake\)\{\s*min-width:44px;min-height:44px/);
  assert.match(css,/body\.mode-race\.in-car #race-brake\{grid-area:2\/1\}/);
  assert.match(css,/body\.mode-race\.in-car #car-handbrake\{grid-area:2\/2\}/);
  assert.match(css,/var\(--race-pedal-bottom\) \+ var\(--race-pedal\) \+ var\(--race-pedal\) \+ var\(--race-pedal-gap\) \+ 10px/);
  assert.match(css,/body\.mode-race\.in-car #touch-actions\{display:none!important\}/);
  assert.match(main,/bindHold\('t-brake', 'brake'\)/);
});
