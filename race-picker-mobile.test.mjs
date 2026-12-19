import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {racePicker} from './js/race-picker.js';
import {MOUNTAIN_TRACKS} from './js/custom-maps.js';
import {MARKET_TRACK} from './js/market-racing.js';
import {TRACK_SIGNATURES} from './js/race-signatures.js';

const tracks=[...MOUNTAIN_TRACKS.slice(0,6),MARKET_TRACK];
const cars=[{id:'porsche911',name:'Trail car'}];
class Element {
  constructor(tag){
    this.tagName=tag;
    this.children=[];
    this.attrs={};
    this.dataset={};
    this.style={};
    this.value='';
    this.classList={add(){},remove(){}};
  }
  append(...entries) {
    for(const entry of entries){
      if(typeof entry!=='string')entry.parentElement=this;
      this.children.push(entry);
    }
  }
  replaceChildren(...entries){this.children=[];this.append(...entries);}
  get length(){return this.children.length;}
  add(option){this.append(option);if(!this.value)this.value=option.value;}
  closest(){return this.parentElement;}
  setAttribute(name,value){this.attrs[name]=String(value);}
  getAttribute(name){return this.attrs[name]??null;}
}
function fixture(t) {
  const modal=new Element('section'),options=new Element('section');
  const mode=new Element('select'),car=new Element('select'),rules=new Element('p'),list=new Element('section');
  modal.id='race-select-modal';mode.id='race-format';car.id='race-car';rules.id='race-rules';list.id='race-track-list';
  options.append(mode,car);modal.append(options,rules,list);
  const find=(id,node=modal)=>node.id===id?node
    :node.children.filter(entry=>typeof entry!=='string').map(entry=>find(id,entry)).find(Boolean);
  const mocks={
    document:{getElementById:id=>find(id),createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)},
    localStorage:{getItem:()=>null},
    Option:class extends Element {constructor(text,value){super('option');this.textContent=text;this.value=value;}},
  };
  const baseline=Object.fromEntries(Object.keys(mocks).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  for(const [key,value] of Object.entries(mocks))Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
  t.after(()=>{for(const [key,descriptor] of Object.entries(baseline)){
    if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
  }});
  return {mode,list,find};
}
const badgeFor=card=>card.children.find(child=>child.className==='race-track-perk');

test('the real picker provides one short visual label and one full accessible name for each Signature course',t=>{
  const {list}=fixture(t);
  racePicker(tracks,cars,0,()=>{},'signature');
  assert.equal(list.length,7);
  for(const card of list.children){
    const id=card.id.slice(6),spec=TRACK_SIGNATURES[id],badge=badgeFor(card);
    assert.equal(card.dataset.coursePerk,'true');
    assert.equal(badge.tagName,'span');
    assert.equal(badge.textContent,'Perk: '+spec.name);
    assert.equal(badge.getAttribute('aria-hidden'),'true');
    assert.equal(card.children.filter(child=>child.className==='race-track-perk').length,1);
    assert.ok(card.getAttribute('aria-label').includes(card.children[0].textContent));
    assert.ok(card.getAttribute('aria-label').includes(spec.name)&&card.getAttribute('aria-label').includes(spec.detail));
    assert.ok(card.children.find(child=>child.tagName==='small').textContent.includes(spec.detail));
  }
});

test('Classic, excluded race formats and toggling back never keep stale compact perk chips',t=>{
  const {list,find,mode}=fixture(t);
  racePicker(tracks,cars,0,()=>{});
  assert.ok(list.children.every(card=>!badgeFor(card)&&!card.dataset.coursePerk&&!card.getAttribute('aria-label')));
  const rules=find('race-ruleset');
  rules.value='signature';rules.onchange();
  assert.ok(list.children.every(card=>badgeFor(card)));
  mode.value='Touge';mode.onchange();
  assert.equal(list.length,1);
  assert.equal(list.children[0].id,'track-ridge');
  assert.equal(badgeFor(list.children[0]),undefined);
  mode.value='Time Attack';mode.onchange();
  assert.ok(list.children.every(card=>badgeFor(card)));
  rules.value='classic';rules.onchange();
  assert.ok(list.children.every(card=>!badgeFor(card)));
});

test('compact picker CSS exposes only the short nonwrapping visual perk without overriding Classic height',()=>{
  const css=readFileSync(new URL('./launcher.css',import.meta.url),'utf8').replaceAll('\r\n','\n');
  const compact=css.match(/@media\(pointer:coarse\),\(max-height:500px\)\s*\{([\s\S]*?)\n\}/)?.[1];
  assert.ok(compact,'coarse pointers and short viewports both use the compact picker');
  assert.match(css,/#race-select-modal \.race-track-perk\{display:none\}/);
  assert.match(compact,/#race-select-modal \.race-track-btn small\{display:none\}/);
  assert.match(compact,/#race-select-modal \.race-track-perk\{display:block;[^}]*11px\/1/);
  assert.match(compact,/\.race-track-perk\{max-width:100%;[^}]*text-overflow:ellipsis;white-space:nowrap\}/);
  assert.match(compact,/\.race-track-btn\[data-course-perk\]\{gap:1px;padding-block:5px!important\}/);
  assert.match(compact,/\.race-track-btn\{min-height:44px;padding:7px/);
});

test('the Race picker visibly locks Phantom and keeps original fleet indices before and after purchase',async t=>{
  const {list,find}=fixture(t), choices=[...cars,{id:'phantom',name:'Phantom'},{id:'conceptx',name:'Concept X'}];
  let owned=false;const launches=[],canSelect=spec=>spec.id!=='phantom'||owned;
  const show=()=>racePicker(tracks,choices,1,(...args)=>launches.push(args),'classic',{canSelect});
  show();
  const select=find('race-car');
  assert.equal(select.value,'0');assert.equal(select.children[1].disabled,true);
  assert.match(select.children[1].textContent,/Garage unlock required/);
  select.value='1';await list.children[0].onclick();assert.equal(launches.length,0);
  select.value='2';await list.children[0].onclick();assert.equal(launches[0][2],2);
  owned=true;show();
  assert.equal(select.value,'1');assert.equal(select.children[1].disabled,false);
  await list.children[0].onclick();assert.equal(launches[1][2],1);
  owned=false;show();racePicker(tracks,choices,1,()=>{},'classic',{canSelect:()=>false});
  assert.ok(list.children.every(card=>card.disabled));
});
