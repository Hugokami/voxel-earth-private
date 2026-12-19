export const slots={head:'Helmet',chest:'Coat',legs:'Greaves',feet:'Boots',hand:'Offhand',back:'Backpack'};
export const metals={
  copper:{tint:'#d78a51',life:24,guard:3},
  iron:{tint:'#aabfca',life:48,guard:5},
  steel:{tint:'#759acf',life:80,guard:7}
};
export const stones={diamond:'Ward · 2% attack resistance',lapis:'Tide · 10% slower air loss',emerald:'Stride · 2% movement speed'};
export const benches={
  loom:{name:'Loom',cost:{wood:4,stick:4}},
  smith:{name:'Smithing table',cost:{wood:4,copper:2}},
  anvil:{name:'Anvil',cost:{iron:5,cobble:4}},
  altar:{name:'Enchanting altar',cost:{diamond:1,lapis:3,glass:4}}
};
export const grade=['Plain','Fine','Masterwork'];
export const dyes=['Natural','#7dd6be','#dd7976','#c2a1ff'];
export const maxLife=g=>metals[g.metal].life+g.quality*12;
export const armor=g=>g.slot==='back'?0:metals[g.metal].guard+g.quality+(g.gem==='diamond'?2:0);
export const capacity=g=>g.slot==='back'?9*(Object.keys(metals).indexOf(g.metal)+1):0;
export const pieceName=g=>grade[g.quality]+' '+g.metal+' '+slots[g.slot].toLowerCase();
export function restoreOutfit(raw){
  const rows=[],ids=new Set(),worn=new Set();
  for(const g of Array.isArray(raw)?raw:[]){
    if(!g||!Object.hasOwn(slots,g.slot)||!Object.hasOwn(metals,g.metal)||
       !Number.isSafeInteger(g.id)||g.id<1||ids.has(g.id))continue;
    ids.add(g.id);
    const row={id:g.id,slot:g.slot,metal:g.metal,quality:[0,1,2].includes(g.quality)?g.quality:0,
      gem:Object.hasOwn(stones,g.gem)?g.gem:null,dye:dyes.includes(g.dye)?g.dye:dyes[0],
      equipped:g.equipped===true&&!worn.has(g.slot)};
    row.life=Number.isInteger(g.life)?Math.min(maxLife(row),Math.max(0,g.life)):0;
    if(row.equipped)worn.add(row.slot);
    rows.push(row);
  }
  return rows;
}
export function equipmentStats(rows){
  const active=rows.filter(g=>g.equipped&&g.life>0);
  const suit=active.filter(g=>!['hand','back'].includes(g.slot));
  const set=suit.length===4&&suit.every(g=>g.metal===suit[0].metal)?suit[0].metal:null;
  let guard=set?5:0,air=1,speed=0,extra=0;
  for(const g of active){
    guard+=armor(g);extra+=capacity(g);
    if(g.gem==='lapis')air-=.1;
    if(g.gem==='emerald')speed+=.02;
  }
  return {guard:Math.min(55,guard),air,speed,extra,set};
}
export function wear(rows){
  const broken=[];
  for(const g of rows)if(g.equipped&&g.life>0&&g.slot!=='back'&&--g.life===0)broken.push(slots[g.slot]);
  return broken;
}
export function make(slot,metal,id){
  return {id,slot,metal,quality:0,gem:null,dye:dyes[0],equipped:false,life:metals[metal].life};
}
export function costFor(g,action){
  if(action==='make')return {[g.metal]:({head:3,chest:5,legs:4,feet:2,hand:3,back:2})[g.slot],wood:g.slot==='back'?6:1};
  if(action==='repair'&&g.life<maxLife(g))return {[g.metal]:1,coal:1};
  if(action==='improve'&&g.quality<2&&g.slot!=='back')return {[g.metal]:2,gold:g.quality+1};
  if(Object.hasOwn(stones,action)&&g.slot!=='back'&&g.gem!==action)return {[action]:1,lapis:action==='lapis'?2:1};
}
export function manage(p,bag,id,action,bench,slot,metal){
  const pay=cost=>{
    if(!cost||Object.entries(cost).some(([k,n])=>!(bag[k]>=n)))return false;
    for(const [k,n] of Object.entries(cost))bag[k]-=n;
    return true;
  };
  if(Object.hasOwn(benches,action)){
    if(!bench||p.facilities.includes(action)||!pay(benches[action].cost))return false;
    p.facilities.push(action);return true;
  }
  if(action==='make'){
    if(!Object.hasOwn(slots,slot)||!Object.hasOwn(metals,metal)||p.outfit.length>=64||
        !p.facilities.includes(slot==='back'?'loom':'smith')||p.serial>=Number.MAX_SAFE_INTEGER)return false;
    const g=make(slot,metal,p.serial+1);
    if(!pay(costFor(g,action)))return false;
    p.serial++;p.outfit.push(g);return true;
  }
  const g=p.outfit.find(row=>row.id===id);
  if(!g)return false;
  if(action==='salvage'){
    if(g.equipped||!p.facilities.includes('smith')||(bag[g.metal]||0)>=999)return false;
    p.outfit.splice(p.outfit.indexOf(g),1);
    bag[g.metal]=(bag[g.metal]||0)+1;return true;
  }
  if(action==='equip'){
    for(const row of p.outfit)if(row.slot===g.slot&&row!==g)row.equipped=false;
    g.equipped=!g.equipped;return true;
  }
  if(action==='dye'){
    if(!p.facilities.includes('loom'))return false;
    g.dye=dyes[(dyes.indexOf(g.dye)+1)%dyes.length];return true;
  }
  if(!p.facilities.includes(Object.hasOwn(stones,action)?'altar':'anvil')||!pay(costFor(g,action)))return false;
  if(action==='repair')g.life=maxLife(g);
  else if(action==='improve'){g.quality++;g.life+=12;}
  else g.gem=action;
  return true;
}
