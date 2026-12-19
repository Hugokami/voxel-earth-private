import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ammoCap,consumeAmmo,createBRLoadout,pickupItem,startReload,tickReload} from './js/br-loadout.js';
import {brBackpackContents,createBrBackpack} from './js/br-backpack.js';

test('backpack reports all and only the live equipped slots, loaded ammo and separate reserve counts',()=>{
  const kit=createBRLoadout();
  const starter=brBackpackContents(kit);
  assert.deepEqual(starter.slots.map(w=>w.id),[undefined,undefined,'glock18','katana']);
  assert.equal(starter.slots[2].selected,true);
  assert.deepEqual(starter.slots[2].loaded,{rounds:17,capacity:17,ammo:'9mm'});
  assert.equal(starter.ammo.find(a=>a.id==='9mm').rounds,34);
  assert.equal(starter.slots[3].loaded,null);

  pickupItem(kit,{kind:'weapon',weaponId:'m416',rarity:'rare'},true);
  pickupItem(kit,{kind:'attachment',attId:'ext_mag'},true);
  pickupItem(kit,{kind:'ammo',ammo:'556',qty:25});
  pickupItem(kit,{kind:'ammo',ammo:'338',qty:5});
  pickupItem(kit,{kind:'ammo',ammo:'12ga',qty:6});
  pickupItem(kit,{kind:'armor',sub:'backpack',tier:2});
  pickupItem(kit,{kind:'armor',sub:'vest',tier:2});
  pickupItem(kit,{kind:'throwable',throwId:'smoke',qty:2});
  pickupItem(kit,{kind:'jetpack'});
  assert.equal(consumeAmmo(kit).ok,true);
  const unchanged=JSON.stringify(kit);
  const {slots,ammo,supplies,gear,tier}=brBackpackContents(kit);
  assert.equal(JSON.stringify(kit),unchanged,'inspection must not mutate gear or ammo');
  assert.equal(tier,2);
  assert.deepEqual(slots[0].loaded,{rounds:29,capacity:42,ammo:'5.56mm'});
  assert.deepEqual(slots[0].attachments,['Extended Mag']);
  assert.equal(slots[0].selected,true);
  assert.equal(slots[2].selected,false);
  assert.equal(slots[0].rarity,'RARE');
  assert.equal(ammo.length,6);
  assert.equal(ammo.find(a=>a.id==='556').rounds,55,'magazine count is not added to reserve');
  assert.equal(ammo.find(a=>a.id==='556').capacity,ammoCap(kit,'556'));
  assert.equal(ammo.find(a=>a.id==='338').rounds,5,'reserve for a weapon not owned is still carried');
  assert.equal(ammo.find(a=>a.id==='12ga').rounds,6);
  assert.ok(supplies.some(([id,n])=>id==='SMOKE GRENADE'&&n===2));
  assert.deepEqual(gear,[['Helmet','None'],['Vest','Lv 2 · 150 HP'],['Jetpack','100 / 100 fuel']]);
  assert.equal(startReload(kit),true);
  assert.equal(tickReload(kit,10),true);
  const after=brBackpackContents(kit);
  assert.equal(after.slots[0].loaded.rounds,42);
  assert.equal(after.ammo.find(a=>a.id==='556').rounds,42);
});

function fixtures(){
  const nodes=new Map(),captured=new Map();
  function element(name){
    return {name,dataset:{},attrs:{},events:{},style:{props:{},setProperty(k,v){this.props[k]=v;}},children:[],
      textContent:'',hidden:false,scrollTop:17,replaceCount:0,focusCount:0,
      append(...children){this.children.push(...children);},
      replaceChildren(...children){this.replaceCount++;this.children=children;},
      setAttribute(k,v){this.attrs[k]=v;},
      addEventListener(type,listener){this.events[type]=listener;},
      focus(){this.focusCount++;},
      contains(target){return target===this||this.children.some(child=>child.contains(target));}
    };
  }
  const ids=['br-pack-panel','br-pack-toggle','br-pack-close','br-pack-list','br-pack-level','br-pack-equipped','br-pack-ammo','br-pack-supplies','br-pack-gear'];
  for(const id of ids)nodes.set(id,element(id));
  const [panel,toggle,close,scroll,level,slots,ammo,supplies,gear]=ids.map(id=>nodes.get(id));
  panel.hidden=toggle.hidden=true;panel.append(close,scroll);
  toggle.attrs['aria-expanded']='false';
  const doc={getElementById:id=>nodes.get(id),pointerLockElement:null,createElement:element,createElementNS:(_ns,tag)=>element(tag),
    addEventListener:(name,fn)=>captured.set(name,fn)};
  const state={combat:false,blocked:false,releases:0,kit:createBRLoadout()};
  const ui=createBrBackpack({document:doc,loadout:()=>state.kit,available:()=>state.combat,blocked:()=>state.blocked,
    release:()=>state.releases++});
  const key=(code,mods={})=>{
    const event={code,key:code,target:{closest:()=>false},consumed:false,
      preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.consumed=true;},stopPropagation(){this.consumed=true;},...mods};
    captured.get('keydown')(event);return event;
  };
  return {doc,state,ui,panel,toggle,close,scroll,level,slots,ammo,supplies,gear,key};
}

test('real backpack DOM lifecycle: trusted route handlers, live cached updates, and reset across phases',()=>{
  const h=fixtures();
  h.ui.sync();
  assert.equal(h.toggle.hidden,true);
  assert.equal(h.key('KeyB').consumed,false);
  assert.equal(h.slots.replaceCount,0);
  h.state.combat=true;h.ui.sync();
  assert.equal(h.toggle.hidden,false);
  assert.equal(h.slots.replaceCount,0,'no closed panel content construction');
  h.state.blocked=true;h.toggle.events.click();
  assert.equal(h.panel.hidden,true);
  h.state.blocked=false;
  assert.equal(h.key('KeyB',{ctrlKey:true}).consumed,false);
  assert.equal(h.key('KeyB',{target:{closest:()=>true}}).consumed,false);
  assert.equal(h.key('KeyB').consumed,true);
  assert.equal(h.toggle.attrs['aria-expanded'],'true');
  assert.equal(h.state.releases,1);
  assert.equal(h.close.focusCount,1);
  assert.equal(h.scroll.scrollTop,0);
  assert.equal(h.panel.hidden,false);
  assert.equal(h.slots.children.length,4);
  assert.equal(h.ammo.children.length,6);
  assert.equal(h.slots.children[2].dataset.weapon,'glock18');
  assert.equal(h.slots.children[2].dataset.selected,'true');
  assert.match(h.slots.children[2].children[2].textContent,/17 \/ 17 loaded/);
  assert.equal(h.ammo.children.find(n=>n.dataset.ammo==='9mm').children[1].textContent,'34 / 260');
  for(let tick=0;tick<10;tick++)h.ui.sync();
  assert.equal(h.slots.replaceCount,1,'no unchanged DOM churn from ordinary BR sync');
  pickupItem(h.state.kit,{kind:'ammo',ammo:'9mm',qty:20});
  h.ui.sync();
  assert.equal(h.ammo.children.find(n=>n.dataset.ammo==='9mm').children[1].textContent,'54 / 260');
  assert.equal(h.key('Space',{target:h.close}).prevented,undefined,'native Close activation is preserved');
  assert.ok(h.key('Escape').consumed);
  assert.equal(h.panel.hidden,true);
  assert.equal(h.toggle.attrs['aria-expanded'],'false');
  assert.equal(h.toggle.focusCount,1);
  h.toggle.events.click();h.state.combat=false;h.ui.reset();
  assert.equal(h.toggle.hidden,true);
  assert.equal(h.panel.hidden,true);
  h.state.kit=createBRLoadout();h.state.combat=true;h.ui.sync();
  h.doc.pointerLockElement={};
  const closeBefore=h.close.focusCount;
  h.toggle.events.click();
  assert.equal(h.close.focusCount,closeBefore,'leave the existing locked keyboard look state alone');
  assert.equal(h.ammo.children.find(n=>n.dataset.ammo==='9mm').children[1].textContent,'34 / 260');
  h.close.events.click();assert.equal(h.panel.hidden,true);
});

test('BR-only integration exposes labelled actions and supports both browser and in-game reduced motion',()=>{
  const page=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('./tactical-ui.css',import.meta.url),'utf8');
  const controller=readFileSync(new URL('./js/br-match.js',import.meta.url),'utf8');
  assert.match(page,/<section id="br-pack-panel" aria-labelledby="br-pack-title" hidden>/);
  assert.match(page,/<button type="button" id="br-pack-toggle"[^>]*aria-controls="br-pack-panel"[^>]*>/);
  assert.match(page,/class="br-pack-flap"/);
  assert.match(css,/#br-pack-toggle,#br-pack-close\{[^}]*min-width:44px;min-height:44px/);
  assert.match(css,/@media\(prefers-reduced-motion:no-preference\)\{\s*body:not\(\.pref-reduced\) #br-pack-panel:not\(\[hidden\]\)\{animation:br-pack-unzip \.18s/);
  assert.match(controller,/loadout:\(\)=>loadout,available:\(\)=>active&&phase==='combat'/);
  assert.match(controller,/phase = 'ended';\s*backpack\.reset\(\);/);
  assert.match(controller,/phase = 'idle';\s*backpack\.reset\(\);/);
});

test('Bag is a dedicated BR input, outside the weapon shelf, with a mirrored movement-side rail',()=>{
  const page=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('./tactical-ui.css',import.meta.url),'utf8');
  const hud=page.slice(page.indexOf('<div id="br-hud">'),page.indexOf('<div id="race-hud">'));
  const start=hud.indexOf('<button type="button" id="br-pack-toggle"');
  assert.ok(start>0&&start<hud.indexOf('<section id="br-pack-panel"')&&start<hud.search(/<div class="br-bottom(?:[ "])/));
  assert.equal((page.match(/id="br-pack-toggle"/g)||[]).length,1);
  assert.match(css,/#br-hud>#br-pack-toggle\{[^}]*pointer-events:auto/);
  assert.match(css,/body\.mode-br\.pref-left #br-hud>#br-pack-toggle\{left:auto;right:var\(--hud-right/);
  assert.match(css,/@media\(pointer:coarse\) and \(orientation:landscape\)\{\s*body\.mode-br #br-hud>#br-pack-toggle\{bottom:calc\(var\(--br-touch-floor/);
  assert.match(css,/body\.mode-br\.pref-left #br-hud\{--br-pack-left:var\(--br-pack-actions\);--br-pack-right:var\(--br-pack-movement\)\}/);
  assert.match(css,/max-height:min\(540px,max\(0px,calc\(100dvh - var\(--br-pack-top\) - var\(--br-pack-clear-bottom\)\)\)\)/);
});
