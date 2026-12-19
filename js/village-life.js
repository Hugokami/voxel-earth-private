import {award} from './profile.js';
import {B} from './world.js';
import {townAt} from './rural-world.js';
import {projects,projectCells,roster,schedule,season,orchardYield,walkRoute} from './settlements.js';

export function villageLife({profile,seed,clock,day,inventory,read,edited,write,mobs,xp,save,release,prompt,feed,hungry}){
  const panel=document.createElement('dialog');
  panel.id='village-panel';panel.className='settings-sheet';
  panel.setAttribute('aria-labelledby','village-title');
  panel.innerHTML='<form method="dialog"><button class="btn">Done</button></form><h2 id="village-title"></h2><p></p><section></section><output role="status"></output>';
  document.body.append(panel);
  const [title,summary,body,status]=panel.querySelectorAll('h2,p,section,output');
  let town=null,record=null,crew=[],timer=0,phase='',active=false,pos;
  const now=()=>clock().seconds;
  function openCell(x,z){
    const a=town.x+x,b=town.z+z,y=town.h;
    return ![B.WATER,B.AIR].includes(read(a,y,b))&&read(a,y+1,b)===B.AIR&&read(a,y+2,b)===B.AIR;
  }
  function update(focus,dt){
    pos=focus;
    timer-=dt;
    if(timer>0)return;
    timer=.45;
    const nearest=townAt(focus.x,focus.z);
    active=Math.hypot(focus.x-nearest.x,focus.z-nearest.z)<54;
    if(!active){town=null;return;}
    if(town?.id!==nearest.id){
      town=nearest;
      record=profile().towns[town.id]??={level:0,rep:0,tradeAt:0,harvestAt:0};
      crew=roster(town,seed);award('village');
      prompt(town.name+' · Visit the market by the well',3);save();
    }
    const period=schedule(day());
    for(const resident of crew){
      let m=mobs.mobs.find(m=>m.alive&&m.resident===resident.id);
      const [gx,gz]=resident[period];
      if(!m){
        if(mobs.mobs.length>=mobs.maxMobs-3||!openCell(gx,gz))continue;
        m=mobs.spawnMob('villager',town.x+gx+.5,town.z+gz+.5,town.h+1.02);
        if(!m)continue;
        m.resident=resident.id;m.name=resident.name+' · '+resident.job;m.loot=[];
      }
      const x=Math.floor(m.pos.x)-town.x,z=Math.floor(m.pos.z)-town.z;
      if(phase!==period||!m.path||(!m.path.length&&(x!==gx||z!==gz))||m.path.length&&!openCell(...m.path[0])||Math.hypot(m.pos.x-m.lastTownX,m.pos.z-m.lastTownZ)<.05&&m.path.length){
        m.path=walkRoute([x,z],[gx,gz],openCell);
      }
      m.lastTownX=m.pos.x;m.lastTownZ=m.pos.z;
      if(m.path.length&&m.path[0][0]===x&&m.path[0][1]===z)m.path.shift();
      const [a,b]=m.path[0]??[x,z];
      m.destination={x:town.x+a+.5,z:town.z+b+.5};
    }
    phase=period;
  }
  function context(){
    if(!active||Math.abs(pos.y-town.h-1)>3)return null;
    const dx=pos.x-town.x,dz=pos.z-town.z;
    if(Math.abs(dx)<9&&Math.abs(dz)<6)return town.name+' market';
    for(const m of mobs.mobs)if(m.alive&&m.resident&&Math.hypot(pos.x-m.pos.x,pos.z-m.pos.z)<3)return m.name;
    return null;
  }
  function message(text){status.textContent=text;}
  function button(label,action,disabled=false){
    const node=document.createElement('button');node.textContent=label;node.className='btn';node.disabled=disabled;
    node.onclick=action;body.append(node);
  }
  function note(text){
    const p=document.createElement('p');p.textContent=text;body.append(p);
  }
  function done(text,amount=0){
    if(amount)xp(amount);
    save();render();message(text);
  }
  function render(){
    const p=profile(),s=season(now(),p.seasonDays),idx=record.level,project=projects[idx];
    title.textContent=town.name;
    summary.textContent=s+' · Reputation '+record.rep+' / 100 · '+idx+' of 3 projects';
    body.replaceChildren();
    if(project){
      const gain=2+p.skills.construction;
      const rows=projectCells(town,idx);
      const blocked=()=>rows.some(([k])=>{
        const [x,y,z]=k.split(',').map(Number);
        return edited(k)||y>town.h&&read(x,y,z)!==B.AIR||
          Math.abs(pos.x-x-.5)<.9&&Math.abs(pos.z-z-.5)<.9&&y>=Math.floor(pos.y)&&y<pos.y+2;
      });
      const coords=rows.map(([k])=>k.split(',').map(Number));
      const range=i=>Math.min(...coords.map(c=>c[i]))+' to '+Math.max(...coords.map(c=>c[i]));
      note(project.title+' · '+project.benefit);
      note('Site X '+range(0)+' / Z '+range(2)+' · '+rows.length+' blocks');
      const price=Object.entries(project.cost).map(([k,n])=>k+' '+(inventory.bag[k]||0)+'/'+n).join(', ');
      const error=blocked()?'Site occupied or edited. Your blocks are protected.':record.rep<project.need?'Requires '+project.need+' reputation.':'';
      if(error)note(error);
      button('Build · '+price,()=>{
        if(record.level!==idx||record.rep<project.need||blocked()||!inventory.spend(project.cost))return;
        write(rows);record.level++;record.rep=Math.min(100,record.rep+gain);
        if(idx===1)record.harvestAt=now()+60*(1-.1*p.skills.farming);
        done(project.title+' complete · +'+gain+' reputation',20);
      },!!error||!inventory.canAfford(project.cost,false));
    }
    const wait=Math.ceil(record.tradeAt-now());
    const price=record.rep>=6?2:3;
    note('Market · '+(phase==='home'?'Opens at 06:00':wait>0?'New stock in '+wait+'s':'Open until 18:43'));
    function trade(label,cost,grant,allowed=()=>true){
      button(label,()=>{
        if(!allowed()||record.tradeAt>now()||phase==='home'||!inventory.spend(cost))return;
        record.tradeAt=now()+90*(1-.1*p.skills.trading);record.rep=Math.min(100,record.rep+1);grant();done('Trade completed · +1 reputation',5);
      },!allowed()||wait>0||phase==='home'||!inventory.canAfford(cost,false));
    }
    trade(price+' wood for 2 copper',{wood:price},()=>inventory.addResource('copper',2));
    if(idx)trade('2 cobble for a meal',{cobble:2},()=>feed(35),hungry);
    if(idx>=2){
      const amount=orchardYield(record,now(),p.seasonDays,p.frost);
      const irrigation=read(town.x+20,town.h,town.z+12)===B.WATER;
      const ready=amount&&irrigation;
      const delay=Math.ceil(record.harvestAt-now());
      note(!irrigation?'Repair the central water channel.':ready?'Apples ready':delay>0?'Orchard ripens in '+delay+'s':'Winter frost · build a glasshouse.');
      button('Harvest '+amount+' apples',()=>{
        if(!irrigation||!orchardYield(record,now(),p.seasonDays,p.frost)||p.apples+amount>99)return;
        p.apples+=amount;record.harvestAt=now()+(s==='Spring'?80:120)*(1-.1*p.skills.farming);
        done('Harvest stored',5);
      },!ready||p.apples+amount>99);
    }
    if(p.apples)button('Eat apple',()=>{if(p.apples&&feed(40)){p.apples--;done('Ate an apple');}},!hungry());
    note('Residents · '+({home:'Resting',work:'Working',square:'At the square'}[phase]));
    note(crew.map(r=>r.name+' ('+r.job+')').join(' · '));
    button('Season length · '+p.seasonDays+' days',()=>{p.seasonDays=({1:3,3:7,7:1})[p.seasonDays];done('Season length updated');});
    button('Frost penalties · '+(p.frost?'on':'off'),()=>{p.frost=!p.frost;done('Frost setting updated');});
  }
  function open(){
    if(!context())return false;
    release();if(document.pointerLockElement)document.exitPointerLock();
    message('');render();panel.showModal();panel.scrollTop=0;return true;
  }
  return {update,context,open};
}
