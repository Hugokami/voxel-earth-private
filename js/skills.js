export const paths={
  mining:'1 more XP per ore harvest',
  exploration:'3% more walking speed',
  construction:'1 more reputation per village project',
  farming:'10% shorter orchard growth',
  survival:'8% slower hunger drain',
  crafting:'1 more stick per batch',
  trading:'10% shorter market restock',
  combat:'4% less damage from attacks',
  alchemy:'4 more HP per dressing',
  engineering:'10% faster processing time'
};
export const cap=3;
const keys=Object.keys(paths);
export const points=level=>Number.isSafeInteger(level)?Math.max(0,Math.min(keys.length*cap,level-1)):0;
export function readSkills(raw,level){
  let left=points(level);
  const result={};
  for(const key of keys){
    const n=raw?.[key];
    result[key]=Number.isInteger(n)?Math.max(0,Math.min(left,n,cap)):0;
    left-=result[key];
  }
  return result;
}
export const available=p=>points(p.level)-keys.reduce((n,k)=>n+p.skills[k],0);
export function train(p,key,step){
  if(!Object.hasOwn(paths,key)||![1,-1].includes(step))return false;
  if(step>0?(p.skills[key]>=cap||available(p)<1):!p.skills[key])return false;
  p.skills[key]+=step;
  return true;
}
export function skillsPanel(p,save){
  const panel=document.getElementById('skill-tree');
  panel.replaceChildren();
  const count=document.createElement('summary');
  panel.append(count);
  const controls=[];
  function sync(){
    const left=available(p);
    count.textContent='Skills · '+left+' available · Level '+p.level;
    for(const {key,rank,plus,minus} of controls){
      rank.textContent=p.skills[key]+' / '+cap;
      plus.disabled=!left||p.skills[key]>=cap;
      minus.disabled=!p.skills[key];
    }
  }
  const hint=document.createElement('p');
  hint.textContent='Earn one point per level after the first, up to 30. Refund ranks for free. Each rank grants the listed bonus. Running timers keep their deadline.';
  panel.append(hint);
  for(const [key,desc] of Object.entries(paths)){
    const row=document.createElement('div'),name=document.createElement('span'),rank=document.createElement('output');
    const label=document.createElement('b');label.textContent=key;
    name.append(label,document.createElement('br'),desc);
    function button(step){
      const b=document.createElement('button');
      b.className='btn';b.textContent=step>0?'+':'−';
      b.setAttribute('aria-label',(step>0?'Increase ':'Refund ')+key);
      b.onclick=()=>{if(train(p,key,step)){sync();save();}};
      return b;
    }
    const plus=button(1),minus=button(-1);
    row.append(name,minus,rank,plus);panel.append(row);
    controls.push({key,rank,plus,minus});
  }
  sync();
}
