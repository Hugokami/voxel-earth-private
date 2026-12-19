import {AMMO_TYPES,ATTACHMENTS,BR_THROWABLES,BR_WEAPONS,RARITIES} from './gunplay-models.js';
import {ammoCap,getMagCapacity,MED_ITEMS} from './br-loadout.js';
import {brWeaponGlyph} from './br-weapon-hud.js';

const SLOTS=[['primary1','Primary 1'],['primary2','Primary 2'],['sidearm','Sidearm'],['melee','Melee']];
const AMMO_ORDER=['556','762','9mm','12ga','338','rocket'];
const count=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
const ns='http://www.w3.org/2000/svg';

export function brBackpackContents(loadout){
  const slots=SLOTS.map(([key,label])=>{
    const item=loadout.slots[key],spec=BR_WEAPONS[item?.id];
    if(!spec)return {key,label};
    return {
      key,label,id:spec.id,name:spec.name,selected:loadout.activeSlot===key,
      rarity:RARITIES[item.rarity]?.label,rarityColor:RARITIES[item.rarity]?.color,
      loaded:spec.magSize?{rounds:count(item.mag),capacity:getMagCapacity(item),ammo:AMMO_TYPES[spec.ammo]?.name}:null,
      attachments:Object.values(item.attachments??{}).map(id=>ATTACHMENTS[id]?.name).filter(Boolean)
    };
  });
  const ammo=AMMO_ORDER.map(id=>{
    const {name,color}=AMMO_TYPES[id];
    return {id,name,color,rounds:count(loadout.ammo[id]),capacity:ammoCap(loadout,id)};
  });
  const supplies=[...Object.entries(loadout.meds).map(([key,n])=>[MED_ITEMS[key]?.name,count(n)]),
    ...Object.entries(loadout.throwables).map(([key,n])=>[BR_THROWABLES[key]?.name,count(n)])
  ].filter(([name,n])=>name&&n>0);
  const gear=[['Helmet','helmet'],['Vest','vest']].map(([label,key])=>{
    const level=count(loadout.armor[key]),hp=count(Math.ceil(loadout.armor[key+'Hp']));
    return [label,level?'Lv '+level+' · '+hp+' HP':'None'];
  });
  if(loadout.jetpack?.equipped)gear.push(['Jetpack',count(Math.ceil(loadout.jetpack.fuel))+' / '+count(loadout.jetpack.maxFuel)+' fuel']);
  return {slots,ammo,supplies,gear,tier:count(loadout.armor.backpack)||1};
}

export function createBrBackpack({document:doc=document,loadout,available,blocked=()=>false,release}){
  const byId=id=>doc.getElementById(id);
  const panel=byId('br-pack-panel'),toggle=byId('br-pack-toggle'),closeButton=byId('br-pack-close');
  const scroll=byId('br-pack-list'),level=byId('br-pack-level'),weaponList=byId('br-pack-equipped');
  const ammunition=byId('br-pack-ammo'),supplies=byId('br-pack-supplies'),gear=byId('br-pack-gear');
  let last=null;
  const el=(tag,css,value)=>{
    const node=doc.createElement(tag);
    if(css)node.className=css;
    if(value!==undefined)node.textContent=value;
    return node;
  };
  function weapon(slot){
    const row=el('li','br-pack-weapon');row.dataset.slot=slot.key;
    if(slot.id)row.dataset.weapon=slot.id;
    if(slot.selected)row.dataset.selected='true';
    const title=el('div','br-pack-slot-label',slot.label);
    if(slot.selected)title.append(el('span','br-pack-active','Active'));
    row.append(title);
    if(!slot.id){row.append(el('p','br-pack-empty','Empty slot'));return row;}
    const heading=el('div','br-pack-weapon-name'),icon=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
    icon.setAttribute('viewBox','0 0 38 13');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
    path.setAttribute('d',brWeaponGlyph(slot.id));icon.append(path);heading.append(icon,el('strong','',slot.name));row.append(heading);
    const mag=slot.loaded;
    row.append(el('p','br-pack-mag',mag?mag.rounds+' / '+mag.capacity+' loaded'+(mag.ammo?' · '+mag.ammo:''):'No ammo required'));
    if(slot.rarity){
      const rarity=el('span','br-pack-rarity',slot.rarity);
      rarity.style.color=slot.rarityColor;
      row.append(rarity);
    }
    if(slot.attachments.length)row.append(el('small','br-pack-attachments',slot.attachments.join(' · ')));
    return row;
  }
  function line(name,value,id){
    const l=el('div','br-pack-line');if(id)l.dataset.ammo=id;
    l.append(el('dt','',name),el('dd','',value));return l;
  }
  function sync(){
    const canShow=Boolean(available());
    if(toggle.hidden!==!canShow)toggle.hidden=!canShow;
    if(!canShow){if(!panel.hidden)setOpen(false,false);return;}
    if(panel.hidden)return;
    const data=brBackpackContents(loadout()),stamp=JSON.stringify(data);
    if(stamp===last)return;
    last=stamp;
    level.textContent='Backpack Lv '+data.tier;
    weaponList.replaceChildren(...data.slots.map(weapon));
    ammunition.replaceChildren(...data.ammo.map(({id,name,color,rounds,capacity})=>{
      const row=line(name,rounds+' / '+capacity,id);
      row.dataset.empty=String(rounds===0);
      row.style.setProperty('--pack-ammo-color',color);
      return row;
    }));
    supplies.replaceChildren(...(data.supplies.length?data.supplies:[['No supplies carried','']]).map(([name,n])=>line(name,n)));
    gear.replaceChildren(...data.gear.map(([name,value])=>line(name,value)));
  }
  function setOpen(next,focus=true){
    if(next&&(!available()||blocked()))return false;
    if(panel.hidden===!next)return false;
    panel.hidden=!next;
    toggle.setAttribute('aria-expanded',String(next));
    toggle.setAttribute('aria-label',next?'Close backpack':'Open backpack');
    if(next){
      release?.();sync();scroll.scrollTop=0;
      if(focus&&!doc.pointerLockElement)closeButton.focus({preventScroll:true});
    }else if(focus&&!toggle.hidden)toggle.focus({preventScroll:true});
    return true;
  }
  toggle.addEventListener('click',()=>setOpen(panel.hidden));
  closeButton.addEventListener('click',()=>setOpen(false));
  doc.addEventListener('keydown',event=>{
    if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||
      event.target.closest?.('input,textarea,select,[contenteditable]')||blocked())return;
// Preserve native button activation and scroll keys without leaking play inputs.
    if((event.target===toggle&&!toggle.hidden&&['Space','Enter'].includes(event.code))||
      (!panel.hidden&&panel.contains(event.target)&&['Space','Enter','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(event.code))){
      event.stopPropagation();return;
    }
    if(event.code!=='KeyB'&&(event.key!=='Escape'||panel.hidden))return;
    if(setOpen(event.code==='KeyB'&&panel.hidden)){
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },true);
  return {sync,reset:()=>{setOpen(false,false);last=null;sync();}};
}
