import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brWeaponGlyph} from './js/br-weapon-hud.js';
import {createBrCombatShelf} from './js/br-hud-combat-shelf.js';

const read=f=>readFileSync(new URL(f,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const stock=read('js/gunplay-models.js').split('export const BR_WEAPONS = {')[1].split('export const BR_THROWABLES')[0];
const html=read('index.html'),css=read('br-hud-combat-shelf.css'),controller=read('js/br-match.js');
const ids=['primary1','primary2','sidearm','melee'];

test('every existing Battle Royale item gets a distinct original icon, and empty slots remain empty',()=>{
  const ids=[...stock.matchAll(/^  ([a-z][a-z0-9_]*): \{/gm)].map(match=>match[1]);
  assert.ok(ids.length>=14);
  for(const id of ['awp','akm','glock18','katana'])assert.ok(ids.includes(id));
  const shapes=ids.map(brWeaponGlyph);
  assert.equal(new Set(shapes).size,ids.length);
  assert.ok(shapes.every(path=>path.startsWith('M')&&/^[MLHVZmlhvz 0-9-]+$/.test(path)));
  assert.equal(brWeaponGlyph(undefined),'');
  assert.equal(brWeaponGlyph(null),'');
  assert.ok(brWeaponGlyph('unknown'));
});

function fake(children={}){
  const attrs=new Map(),properties=new Map(),classes=new Set();
  return {children,attrs,classes,writes:0,hidden:false,textContent:'',parentElement:null,
    style:{getPropertyValue:k=>properties.get(k)??'',setProperty:(k,v)=>properties.set(k,v),removeProperty:k=>properties.delete(k)},
    classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k)},
    querySelector:s=>children[s],
    getAttribute:k=>attrs.get(k)??null,
    setAttribute(k,v){attrs.set(k,v);this.writes++;}
  };
}
function tree(){
  const nodes={};
  for(const n of ['br-hp-txt','br-boost-txt','br-jetpack-txt','br-jetpack-wrap','br-ammo-readout','br-hp-fill','br-boost-fill',
    'br-jetpack-fill','br-armor-helm','br-armor-vest','br-armor-bag'])nodes[n]=fake();
  for(const n of ['br-hp-fill','br-boost-fill','br-jetpack-fill','br-armor-helm','br-armor-vest','br-armor-bag'])nodes[n].parentElement=fake();
  for(const n of ['first_aid','bandage','energy_drink'])nodes['br-med-'+n]=fake({b:fake()});
  nodes['br-throw-btn']=fake({span:fake(),b:fake()});
  for(const id of ids)nodes['br-slot-'+id]=fake({'.br-slot-icon path':fake(),'.br-slot-name':fake(),'[data-ammo-loaded]':fake(),'[data-ammo-reserve]':fake()});
  const shelf=createBrCombatShelf({getElementById:id=>nodes[id]},{
    weapons:{awp:{name:'AWP MAGNUM',magSize:5,ammo:'338'},akm:{name:'AKM ASSAULT',magSize:30,ammo:'762'},
      glock18:{name:'P18C AUTO PISTOL',magSize:17,ammo:'9mm'},katana:{name:'CARBON KATANA'}},
    rarities:{common:{color:'#ddd'}},throwables:{frag:{name:'Frag Grenade'},smoke:{name:'Smoke Grenade'}},meds:{bandage:{name:'Bandage'}}
  });
  return {shelf,nodes,slot:id=>nodes['br-slot-'+id],loadout:{hp:100,maxHp:100,boost:0,armor:{helmet:0,vest:0,backpack:1},
    activeSlot:'sidearm',slots:{primary1:{id:'awp',mag:4,rarity:'common'},primary2:null,
      sidearm:{id:'glock18',mag:12,rarity:'common'},melee:{id:'katana',rarity:'common'}},
    ammo:{'338':14,'9mm':34,'762':90},meds:{bandage:2},activeThrowable:'frag',throwables:{frag:1}}};
}

test('real shelf controller keeps weapon IDs and glyph updates and reports loaded vs reserve accurately',()=>{
  assert.match(controller,/combatShelf\.update\(loadout\)/);
  const {shelf,slot,loadout,nodes}=tree();
  const tick=()=>shelf.update(loadout);
  tick();
  const data=id=>['.br-slot-name','[data-ammo-loaded]','[data-ammo-reserve]'].map(q=>slot(id).children[q].textContent);
  assert.deepEqual(ids.map(data),[['AWP','4','14'],['Empty','—','—'],['P18C','12','34'],['Katana','—','—']]);
  const tester=slot('sidearm'),path=tester.children['.br-slot-icon path'];
  assert.ok(tester.classes.has('active'));
  assert.equal(tester.getAttribute('aria-pressed'),'true');
  assert.match(tester.getAttribute('aria-label'),/12 loaded, 34 reserve/);
  assert.equal(path.getAttribute('d'),brWeaponGlyph('glock18'));
  assert.equal(slot('primary2').getAttribute('data-kind'),'empty');
  loadout.slots.sidearm.mag=11;
  loadout.ammo['9mm']=29;
  tick();
  assert.deepEqual(data('sidearm'),['P18C','11','29']);
  assert.equal(path.writes,1,'ammo updates do not replace/rewrite the glyph');
  loadout.slots.primary1={id:'akm',mag:27,rarity:'common'};
  loadout.activeSlot='primary1';tick();
  assert.equal(slot('primary1').children['.br-slot-icon path'].getAttribute('d'),brWeaponGlyph('akm'));
  assert.deepEqual(data('primary1'),['AKM','27','90']);
  assert.equal(tester.getAttribute('aria-pressed'),'false');
  assert.match(nodes['br-ammo-readout'].textContent,/27 loaded, 90 reserve/);
  loadout.slots.primary1=null;tick();
  assert.equal(slot('primary1').children['.br-slot-icon path'].getAttribute('d'),'');
  assert.equal(nodes['br-ammo-readout'].textContent,'No weapon equipped');
});

test('health, boost, jet fuel, armor levels and consumables reflect their existing loadout values',()=>{
  const {shelf,nodes,loadout}=tree();
  shelf.update(loadout);
  assert.equal(nodes['br-jetpack-wrap'].hidden,true);
  Object.assign(loadout,{hp:26.2,boost:51,jetpack:{equipped:true,fuel:42.3},armor:{helmet:2,vest:3,backpack:4},activeThrowable:'smoke',throwables:{smoke:2}});
  shelf.update(loadout);
  assert.equal(nodes['br-hp-txt'].textContent,'27 HP');
  assert.equal(nodes['br-hp-fill'].style.width,'26%');
  assert.equal(nodes['br-hp-fill'].parentElement.getAttribute('aria-valuenow'),'26');
  assert.ok(nodes['br-hp-fill'].classes.has('critical'));
  assert.equal(nodes['br-boost-txt'].textContent,'51%');
  assert.equal(nodes['br-jetpack-wrap'].hidden,false);
  assert.equal(nodes['br-jetpack-txt'].textContent,'42%');
  assert.equal(nodes['br-armor-vest'].textContent,'L3');
  assert.equal(nodes['br-armor-helm'].parentElement.getAttribute('aria-label'),'Helmet level 2');
  assert.equal(nodes['br-armor-bag'].textContent,'L4');
  assert.equal(nodes['br-med-bandage'].children.b.textContent,'2');
  assert.match(nodes['br-throw-btn'].getAttribute('aria-label'),/Smoke Grenade, 2 available/);
  assert.equal(nodes['br-throw-btn'].children.b.textContent,'2');
  loadout.jetpack.equipped=false;shelf.update(loadout);
  assert.equal(nodes['br-jetpack-wrap'].hidden,true);
});

test('shelf keeps the four original button IDs, actual visible counters, and direction-aware phone clearance',()=>{
  const buttons=[...html.matchAll(/<button id="br-slot-(primary1|primary2|sidearm|melee)"[^>]*>(.*?)<\/button>/g)];
  assert.equal(buttons.length,4);
  for(const [,id,body] of buttons){
    assert.match(body,/<svg class="br-slot-icon" viewBox="0 0 38 13" aria-hidden="true" focusable="false">/,id);
    assert.match(body,/data-ammo-loaded/);
    assert.match(body,/data-ammo-reserve/);
  }
  assert.equal((html.match(/class="br-slot-icon"/g)||[]).length,4);
  for(const action of ['br-med-first_aid','br-med-bandage','br-med-energy_drink','br-throw-btn'])assert.match(html,new RegExp('id="'+action+'"'));
  assert.match(css,/min-height:44px!important/);
  assert.match(css,/--shelf-move:calc\(var\(--br-touch-stick/);
  assert.match(css,/mode-br\.pref-left:not\(\.in-vehicle\)/);
  assert.match(css,/orientation:portrait/);
  assert.doesNotMatch(css,/#touch-actions|#touch-joy|#br-heading|#minimap/);
});
