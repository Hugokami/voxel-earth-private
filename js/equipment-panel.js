import {armor,benches,capacity,costFor,equipmentStats,make,manage,maxLife,metals,pieceName,slots,stones} from './equipment.js';

function portrait(canvas,rows){
  const c=canvas.getContext('2d');
  c.clearRect(0,0,120,160);
  const worn=Object.fromEntries(rows.filter(g=>g.equipped).map(g=>[g.slot,g]));
  function block(x,y,w,h,color){
    c.fillStyle=color;c.fillRect(x,y,w,h);
    c.fillStyle='#0003';c.fillRect(x+w-4,y,4,h);c.fillRect(x,y+h-3,w,3);
    c.fillStyle='#ffffff38';c.fillRect(x,y,w,2);
  }
  function cloth(slot,base,x,y,w,h){
    const g=worn[slot];
    block(x,y,w,h,!g?base:!g.life?'#66565b':g.dye==='Natural'?metals[g.metal].tint:g.dye);
    if(g?.life)block(x,y+h-6,w,5,metals[g.metal].tint);
    if(g?.gem)block(x+4,y+4,5,5,({lapis:'#4c68ff',diamond:'#a2fbff',emerald:'#51f795'})[g.gem]);
  }
  c.fillStyle='#060e1f';c.beginPath();c.ellipse(60,146,48,7,0,0,7);c.fill();
  if(worn.back)cloth('back','',11,53,84,48);
  for(const x of [37,60]){
    cloth('legs','#344c70',x,94,22,36);cloth('feet','#69473a',x-1,127,24,18);
  }
  cloth('chest','#288f89',36,49,48,49);
  for(const x of [16,85]){
    cloth('chest','#288f89',x,51,19,31);block(x,82,19,18,'#d3956d');
  }
  block(36,91,48,7,'#554030');block(54,90,12,9,'#e8bc63');
  block(36,8,48,42,'#d3956d');cloth('head','#573730',33,4,54,18);
  for(const x of [42,66]){block(x,27,10,6,'#eee');block(x+3,27,5,6,'#233853');}
  block(54,40,12,4,'#894c38');
  if(worn.hand)cloth('hand','',82,76,32,37);
}
export function equipmentPanel(p,inventory,bench,refresh){
  if(document.getElementById('equipment'))return;
  const panel=document.createElement('dialog');
  panel.id='equipment';panel.className='settings-sheet';
  panel.setAttribute('aria-labelledby','gear-title');
  panel.innerHTML=`<form method="dialog"><button class="btn">Done</button></form>
    <h2 id="gear-title">Equipment</h2>
    <div class="kit-view"><aside><canvas width="120" height="160"></canvas><p></p></aside>
    <section><nav></nav><div></div><footer></footer></section></div>`;
  document.body.append(panel);
  const summary=panel.querySelector('aside p'),nav=panel.querySelector('nav'),body=panel.querySelector('section div');
  const footer=panel.querySelector('footer');
  const bag=inventory.bag;
  let slot='head',metal='copper',id=null;
  const describe=g=>g.slot==='back'?'+'+capacity(g)+' slots':armor(g)+'% guard · '+g.life+'/'+maxLife(g)+' condition'+(g.gem?' · '+stones[g.gem]:'');
  function add(parent,tag,text){
    const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
  }
  function button(target,text,fn,disabled=false){
    const b=add(target,'button',text);
    b.className='btn';b.disabled=disabled;
    b.onclick=()=>{if(panel.open&&b.isConnected){fn();render();}};
    return b;
  }
  function action(target,label,key,cost,locked=false){
    const price=Object.entries(cost??{});
    const suffix=price.map(([k,n])=>k+' '+(bag[k]||0)+'/'+n).join(' · ');
    button(target,label+(suffix?' · '+suffix:''),()=>{
      if(!manage(p,bag,id,key,bench,slot,metal))return;
      if(key==='make')id=p.serial;
      inventory.onResourcesChanged();
    },locked||price.some(([k,n])=>!(bag[k]>=n)));
  }
  function render(){
    nav.replaceChildren();body.replaceChildren();footer.replaceChildren();
    portrait(panel.querySelector('canvas'),p.outfit);
    const stats=equipmentStats(p.outfit);
    summary.textContent=stats.guard+'% guard · '+(27+stats.extra)+' slots'+(stats.set?' · '+stats.set+' set (+5%)':'');
    for(const [key,name] of Object.entries(slots)){
      const worn=p.outfit.find(g=>g.slot===key&&g.equipped);
      const b=button(nav,name+(worn?' · '+(worn.life?worn.metal:'broken'):''),()=>{slot=key;id=worn?.id;});
      b.setAttribute('aria-pressed',String(key===slot));
    }
    const owned=p.outfit.filter(g=>g.slot===slot);
    const current=owned.find(g=>g.equipped);
    const chosen=owned.find(g=>g.id===id)??current??owned[0];id=chosen?.id;
    if(owned.length){
      const select=add(body,'select','');select.setAttribute('aria-label','Owned '+slots[slot]);
      for(const g of owned)select.add(new Option((g.equipped?'Worn · ':'')+pieceName(g)+' #'+g.id,g.id));
      select.value=String(id);select.onchange=()=>{id=Number(select.value);render();};
      add(body,'p',describe(chosen));
      if(current&&chosen!==current)add(body,'p','Wearing '+describe(current));
      action(body,chosen.equipped?'Remove':'Equip','equip');
      if(!chosen.equipped&&p.facilities.includes('smith')){
        const confirm=add(body,'details','');
        add(confirm,'summary','Salvage item');
        action(confirm,'Dismantle #'+id+' for 1 '+chosen.metal,'salvage',null,bag[chosen.metal]>=999);
      }
      if(p.facilities.includes('loom'))action(body,'Change color','dye');
      if(p.facilities.includes('anvil')){
        const repair=costFor(chosen,'repair'),upgrade=costFor(chosen,'improve');
        if(repair)action(body,'Repair to '+maxLife(chosen),'repair',repair);
        if(upgrade)action(body,'Improve · +1% guard, +12 condition','improve',upgrade);
      }
      if(p.facilities.includes('altar')&&slot!=='back'){
        add(body,'p',chosen.gem?'Replacing the socket consumes the old gem.':'One enchantment socket');
        for(const [gem,name] of Object.entries(stones))if(gem!==chosen.gem)action(body,name,gem,costFor(chosen,gem));
      }
    }
    const required=slot==='back'?'loom':'smith';
    const preview=make(slot,metal,0);
    const materials=add(body,'select','');materials.setAttribute('aria-label','Material');
    for(const k of Object.keys(metals))materials.add(new Option(k,k));
    materials.value=metal;materials.onchange=()=>{metal=materials.value;render();};
    add(body,'p',pieceName(preview)+' · '+describe(preview));
    if(p.outfit.length>=64)add(body,'p','Equipment storage full.');
    else if(p.facilities.includes(required))action(body,'Make','make',costFor(preview,'make'));
    else add(body,'p','Requires '+benches[required].name);
    if(p.facilities.length<Object.keys(benches).length){
      add(footer,'p',bench?'Build a station':'Use a workbench to build stations');
      for(const [k,b] of Object.entries(benches))if(!p.facilities.includes(k))action(footer,b.name,k,b.cost,!bench);
    }
    add(footer,'p','Matching helmet, coat, greaves and boots grant 5% extra guard. Guard caps at 55%. Repair worn gear at the anvil.');
  }
  panel.onclose=()=>{panel.remove();refresh();};
  render();panel.showModal();
}
