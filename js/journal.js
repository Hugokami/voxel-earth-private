import {chapters,progress} from './field-log.js';
import {pieceName} from './equipment.js';
import {atlas} from './atlas.js';
import {townAt,localSite} from './rural-world.js';
import {earnedBadges} from './profile.js';
import {RESOURCE_DEFS} from './crafting.js';

export function renderLog(p,navigation,save,track){
  const log=p.log;
  const parent=document.getElementById('journal-log');
  const expanded=new Set(Array.from(parent.querySelectorAll('details[open] summary'),s=>s.textContent));
  parent.replaceChildren();
  function element(root,tag,text){
    const el=document.createElement(tag);el.textContent=text;root.append(el);return el;
  }
  function section(name){
    const details=element(parent,'details','');
    element(details,'summary',name);
    details.open=expanded.has(name);
    return details;
  }
  function point(root,where){
    const b=element(root,'button',where.name+' · '+Math.round(where.x)+', '+Math.round(where.z));
    b.onclick=()=>track(where);
  }
  if(!log.hidden){
    const help=section('First day');
    const checklist=[
      [log.resources.includes('wood'),'Gather logs. Open the workshop to craft sticks and a crafting table.'],
      [log.shelter,'Craft a sleeping bag with two sticks and one plank. Place it and use it.'],
      [Object.keys(p.fields).length,'Look at grass, open Garden and plant rye with two sticks.'],
      [p.outfit.length,'Build a smithing table at the workbench and make a copper helmet.']
    ];
    if(localSite(98,80))element(help,'p','Rumors from Willowbrook mention a brick court east of the ridge, a mine to the west, and a shipwreck northeast of the well.');
    for(const [done,text] of checklist)element(help,'p',(done?'✓ ':'○ ')+text);
    element(help,'button','Dismiss first-day guidance permanently').onclick=()=>{log.hidden=true;help.remove();save();};
  }
  const story=section('The Lost Civilization'),count=progress(p);
  for(const [i,[title,goal,text]] of chapters.entries()){
    if(i>count)break;
    element(story,'strong',(i+1)+' · '+title);
    element(story,'p',i<count?text:goal);
  }
  const places=section('Travel and settlements'),book=atlas(navigation);
  element(places,'p',book.visitedCount+' sectors visited · '+book.pins.length+' saved pins');
  if(!p.realm)for(const [id,town] of Object.entries(p.towns)){
    const [cx,cz]=id.split(',').map(Number);
    const {x,z,name}=townAt(cx*272,cz*272);
    point(places,{name,x,z});
    element(places,'p','Reputation '+town.rep+' · '+town.level+' / 3 projects');
  }
  if(!p.realm)for(const id of log.structures){
    const [x,z]=id.split(',').map(Number),site=localSite(x,z);
    if(site)point(places,{name:site.name,x:site.x,z:site.z+(site.kind==='wreck'?18:11)});
  }
  for(const entry of [...book.pins,...book.recent])point(places,entry);
  const records=section('Field records');
  for(const [title,list] of [
    ['Recipes crafted',log.recipes],['Resources found',log.resources.map(k=>RESOURCE_DEFS[k]?.name||k)],
    ['Creatures seen',log.creatures],['Equipment',p.outfit.map(g=>pieceName(g)+(g.equipped?' (worn)':''))],
    ['Achievements on this device',earnedBadges()]
  ]){
    element(records,'strong',title);element(records,'p',list.join(' · ')||'None yet');
  }
  const notes=section('Notes');
  const input=element(notes,'textarea','');
  input.value=log.notes;input.maxLength=4000;input.rows=5;
  input.setAttribute('aria-label','Notes for this world');
  input.placeholder='Leave yourself a note for next time';
  input.oninput=()=>{log.notes=input.value;save();};
}
