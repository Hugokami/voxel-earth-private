import {syncBrWeaponGlyph} from './br-weapon-hud.js';

const SLOTS=[['primary1','Primary 1'],['primary2','Primary 2'],['sidearm','Sidearm'],['melee','Melee']];
const GEAR=[['helm','helmet','Helmet'],['vest','vest','Vest'],['bag','backpack','Backpack']];
const MEDS=['first_aid','bandage','energy_drink'];
const percent=n=>Math.max(0,Math.min(100,Math.round(Number(n)||0)));
const count=n=>Math.max(0,Math.round(Number(n)||0));
const text=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value;};
const attr=(node,key,value)=>{if(node&&node.getAttribute(key)!==value)node.setAttribute(key,value);};
const visible=(node,show)=>{if(node&&node.hidden===show)node.hidden=!show;};

function bar(fill,value){
  if(!fill)return;
  const size=value+'%';
  if(fill.style.width!==size)fill.style.width=size;
  attr(fill.parentElement,'aria-valuenow',String(value));
}

export function createBrCombatShelf(doc,{weapons,rarities,throwables,meds}){
  const id=name=>doc.getElementById(name);
  const slots=SLOTS.map(([key,label])=>{
    const button=id('br-slot-'+key);
    return {key,label,button,path:button?.querySelector('.br-slot-icon path'),name:button?.querySelector('.br-slot-name'),
      magazine:button?.querySelector('[data-ammo-loaded]'),reserve:button?.querySelector('[data-ammo-reserve]')};
  });
  const gear=GEAR.map(([short,key,label])=>({key,label,value:id('br-armor-'+short)}));
  const medsUI=MEDS.map(key=>{
    const button=id('br-med-'+key);
    return {key,button,counter:button?.querySelector('b')};
  });
  const hp=id('br-hp-fill'),hpText=id('br-hp-txt'),boost=id('br-boost-fill'),boostText=id('br-boost-txt');
  const jetWrap=id('br-jetpack-wrap'),jet=id('br-jetpack-fill'),jetText=id('br-jetpack-txt');
  const ammoReadout=id('br-ammo-readout'),throwButton=id('br-throw-btn'),throwLabel=throwButton?.querySelector('span'),throwCount=throwButton?.querySelector('b');

  return {
    update(loadout){
      const currentHp=Math.max(0,Math.ceil(loadout.hp)),energy=percent(loadout.boost);
      bar(hp,percent((loadout.hp/(loadout.maxHp||100))*100));
      hp?.classList.toggle('critical',loadout.hp<30);
      text(hpText,currentHp+' HP');
      bar(boost,energy);
      text(boostText,energy+'%');
      visible(jetWrap,Boolean(loadout.jetpack?.equipped));
      if(loadout.jetpack?.equipped){
        const fuel=percent(loadout.jetpack.fuel);
        bar(jet,fuel);
        text(jetText,fuel+'%');
      }

      for(const part of gear){
        const level=count(loadout.armor?.[part.key]);
        text(part.value,'L'+level);
        attr(part.value?.parentElement,'aria-label',part.label+' level '+level);
        attr(part.value?.parentElement,'data-level',String(level));
      }

      let activeDescription='No weapon equipped';
      for(const slot of slots){
        const item=loadout.slots?.[slot.key],weapon=item&&weapons[item.id];
        const active=loadout.activeSlot===slot.key;
        const kind=!weapon?'empty':weapon.magSize&&weapon.ammo?'firearm':'melee';
        const magazine=kind==='firearm'?count(item.mag):null;
        const reserve=kind==='firearm'?count(loadout.ammo?.[weapon.ammo]):null;
        const label=weapon?.name??'Empty';
        const short=kind==='melee'?'Katana':label.split(' ')[0];
        const status=kind==='firearm'?magazine+' loaded, '+reserve+' reserve':kind==='melee'?'Melee weapon':'Empty';
        const aria=slot.label+': '+(kind==='empty'?status:label+', '+status);
        if(slot.button){
          attr(slot.button,'data-kind',kind);
          attr(slot.button,'aria-pressed',String(active));
          attr(slot.button,'aria-label',aria);
          attr(slot.button,'title',aria);
          const color=weapon?rarities[item.rarity]?.color:null;
          if(slot.button.style.getPropertyValue('--br-slot-rarity')!==(color??'')){
            if(color)slot.button.style.setProperty('--br-slot-rarity',color);
            else slot.button.style.removeProperty('--br-slot-rarity');
          }
          slot.button.classList.toggle('active',active);
        }
        if(active)activeDescription=kind==='empty'?'No weapon equipped':label+', '+status;
        syncBrWeaponGlyph(slot.path,weapon?item.id:null);
        text(slot.name,short);
        text(slot.magazine,magazine===null?'—':String(magazine));
        text(slot.reserve,reserve===null?'—':String(reserve));
      }
      text(ammoReadout,activeDescription);

      for(const {key,button,counter} of medsUI){
        const value=count(loadout.meds?.[key]);
        text(counter,String(value));
        attr(button,'aria-label',(meds[key]?.name??key)+', '+value+' available');
      }
      const throwable=loadout.activeThrowable;
      const total=count(loadout.throwables?.[throwable]);
      const label=throwables[throwable]?.name??'Throwable';
      text(throwLabel,throwable??'Throw');
      text(throwCount,String(total));
      attr(throwButton,'aria-label',label+', '+total+' available');
    }
  };
}
