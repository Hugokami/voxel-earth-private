import {realms,unlocked} from './realms.js';
import {expeditions} from './survival-rules.js';

export function gatewayUI(parent,p,active,go,track){
  const box=document.createElement('details');
  const heading=document.createElement('summary');
  heading.textContent=active?active.name+' · Return or track shrine':'Ancient gates · '+p.attuned.length+' / 5 shrines';
  box.append(heading);parent.prepend(box);
  const note=text=>{const line=document.createElement('p');line.textContent=text;box.append(line);};
  const button=(id,text,fn)=>{
    const el=document.createElement('button');el.id=id;el.textContent=text;el.onclick=fn;box.append(el);
  };
  if(active){
    box.open=true;
    note(active.tip);
    note(p.attuned.includes(active.id)?'Interact again to start a guardian trial. Reach each mint square before the pulse. Retreat at any time.':'Reach '+active.landmark+' and interact with the glowing altar. The journal can return you from anywhere.');
    button('realm-return','Return to the Overworld',()=>go(null));
    button('realm-track','Track '+active.landmark,()=>track({name:active.landmark,x:active.x,z:active.z-70}));
    return;
  }
  note('Each gate records your current position before departure. Return here through the Field Journal.');
  for(const r of realms){
    if(unlocked(p,r)){
      button('realm-'+r.id,'Enter '+r.name,()=>go(r.id));
      note(r.landmark+(p.guardians.includes(r.id)?' · Guardian cleared':p.attuned.includes(r.id)?' · Attuned':' · '+r.tip));
    }else note(r.name+' · '+(r.site?'Finish '+expeditions.find(s=>s.id===r.site).name:'Attune the first four shrines'));
  }
}

export function safeLanding(target,safe){
  for(let radius=0;radius<=4;radius++){
    for(let dx=-radius;dx<=radius;dx++)for(let dz=-radius;dz<=radius;dz++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==radius)continue;
      for(const dy of [0,1,-1,2,-2]){
        const pos=[target[0]+dx,target[1]+dy,target[2]+dz];
        if(safe(pos))return pos;
      }
    }
  }
  return null;
}

export function attune(profile,r,inventory,xp){
  if(!r||profile.realm!==r.id||profile.attuned.includes(r.id))return false;
  profile.attuned.push(r.id);
  inventory.addResource(r.material,3);
  xp(75);
  return true;
}
