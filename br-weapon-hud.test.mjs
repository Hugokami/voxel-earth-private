import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {brWeaponGlyph,syncBrWeaponGlyph} from './js/br-weapon-hud.js';

const read=f=>readFileSync(new URL(f,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const stock=read('js/gunplay-models.js').split('export const BR_WEAPONS = {')[1].split('export const BR_THROWABLES')[0];
const html=read('index.html'),css=read('tactical-ui.css'),controller=read('js/br-match.js');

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

test('the real HUD slot update reuses icons, follows equipment, and retains name, ammo, and selected state',()=>{
  const from=controller.indexOf('    // Weapon slots\n'),to=controller.indexOf('    const ammoRead',from);
  assert.ok(from>=0&&to>from);
  const markup=controller.slice(from,to);
  const ids=['primary1','primary2','sidearm','melee'];
  const slots=Object.fromEntries(ids.map(id=>{
    const label={},ammo={},style={},state={value:null,writes:0};
    const path={getAttribute:()=>state.value,setAttribute(name,val){assert.equal(name,'d');state.value=val;state.writes++;}};
    const cssClass=new Set();
    return [id,{label,ammo,style,state,cssClass,
      classList:{toggle(name,on){if(on)cssClass.add(name);else cssClass.delete(name);}},
      querySelector:selector=>({'.br-slot-icon path':path,'.br-slot-name':label,'.br-slot-ammo':ammo})[selector]}];
  }));
  const loadout={activeSlot:'sidearm',slots:{primary1:{id:'awp',mag:4,rarity:'common'},primary2:null,
    sidearm:{id:'glock18',mag:12,rarity:'common'},melee:{id:'katana',rarity:'common'}}};
  const runtime={document:{getElementById:id=>slots[id.replace('br-slot-','')]},
    loadout,BR_WEAPONS:{awp:{name:'AWP MAGNUM',magSize:5},akm:{name:'AKM ASSAULT',magSize:30},
      glock18:{name:'P18C AUTO PISTOL',magSize:17},katana:{name:'CARBON KATANA'}},
    RARITIES:{common:{color:'#ddd'}},getActiveWeapon:()=>loadout.slots[loadout.activeSlot],
    getMagCapacity:w=>({awp:5,akm:30,glock18:17})[w.id],syncBrWeaponGlyph};
  const tick=()=>runInNewContext('{\n'+markup+'\n}',runtime);
  tick();
  assert.deepEqual(ids.map(slot=>[slots[slot].label.textContent,slots[slot].ammo.textContent]),[
    ['AWP','4/5'],['EMPTY','--'],['P18C','12/17'],['CARBON','MELEE']]);
  assert.ok(slots.sidearm.cssClass.has('active'));
  assert.equal(slots.primary1.state.value,brWeaponGlyph('awp'));
  assert.equal(slots.primary2.state.value,'');
  loadout.slots.sidearm.mag=11;
  tick();
  assert.equal(slots.sidearm.ammo.textContent,'11/17');
  assert.equal(slots.sidearm.state.writes,1,'unchanged SVG should not be rewritten with every ammo update');
  loadout.slots.primary1={id:'akm',mag:27,rarity:'common'};
  loadout.activeSlot='primary1';tick();
  assert.equal(slots.primary1.state.value,brWeaponGlyph('akm'));
  assert.equal(slots.primary1.label.textContent,'AKM');
  assert.equal(slots.primary1.ammo.textContent,'27/30');
  assert.ok(slots.primary1.cssClass.has('active'));
  assert.ok(!slots.sidearm.cssClass.has('active'));
  loadout.slots.primary1=null;tick();
  assert.equal(slots.primary1.state.value,'');
  assert.equal(slots.primary1.label.textContent,'EMPTY');
});

test('only the four weapon controls gained decorative markup and keep their existing compact layout',()=>{
  const buttons=[...html.matchAll(/<button id="br-slot-(primary1|primary2|sidearm|melee)"[^>]*>(.*?)<\/button>/g)];
  assert.equal(buttons.length,4);
  for(const [,id,body] of buttons){
    assert.match(body,/<svg class="br-slot-icon" viewBox="0 0 38 13" aria-hidden="true" focusable="false">/,id);
    assert.match(body,/class="br-slot-name"/,id);
    assert.match(body,/class="br-slot-ammo"/,id);
  }
  assert.equal((html.match(/class="br-slot-icon"/g)||[]).length,4);
  assert.match(css,/#br-hud \.br-slot-icon\{[^\n]*height:11px[^\n]*pointer-events:none/);
  assert.match(css,/@media\(min-width:1000px\) and \(orientation:landscape\)\{[\s\S]*?\.br-slot-icon\{grid-row:1\/span 2;align-self:center;height:13px\}/);
  assert.match(css,/#br-hud \.br-slots-row button\{[^\n]*min-height:34px/);
  assert.match(css,/#br-hud \.br-slots-row button\{[^\n]*min-height:37px/);
});

test('portrait weapon cells keep the existing scroll strip and reserve clearance below ammo',()=>{
  const portrait=css.split('@media(orientation:portrait) and (max-width:680px){')[1]?.split('@media(')[0]??'';
  assert.ok(portrait.includes('.br-slots-row{padding-bottom:5px;margin-bottom:-5px}'));
  assert.ok(portrait.includes('.br-slots-row .br-slot{min-width:56px!important;padding-block:0!important}'));
  assert.ok(portrait.includes('line-height:10.5px!important'));
  assert.match(css,/\.br-slots-row\{display:flex;flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;/);
});
