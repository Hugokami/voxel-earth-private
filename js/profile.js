const prefix='ve_player_v1.';
const rewards={
  landmark:['Discover a landmark',25],village:['Discover a settlement',25],
  shelter:['Set a bed or camp',25],rescue:['Recover your lost pack',50],
  builder:['Complete a selection edit',25],architect:['Edit 1,000 blocks at once',75]
};
for(const [id,name] of Object.entries({car:'Dead Highway',train:'Last Express',plane:'Skyfall Rescue',tower:'Tower Defense'})){
  rewards[id]=[name+' - clear a stage',25];
  rewards[id+'Clean']=[name+' - finish a stage at full health without taking damage',50];
  rewards[id+'Win']=[name+' - complete the campaign',100];
}
export function createProfile(storage,generate=()=>crypto.randomUUID()){
  const memory=new Map();
  let temporary=!storage;
  function get(k){
    try{return storage?.getItem(prefix+k)??memory.get(k);}catch{temporary=true;return memory.get(k);}
  }
  function put(k,v){
    memory.set(k,v);
    try{storage?.setItem(prefix+k,v);}catch{temporary=true;}
  }
  const id=get('id')||generate();
  if(!get('id'))put('id',id);
  function award(event){
    if(!Object.hasOwn(rewards,event)||get(event))return 0;
    put(event,new Date().toISOString());
    return rewards[event][1];
  }
  function snapshot(){
    let xp=0;
    const events=Object.entries(rewards).map(([key,[title,value]])=>{
      const earned=!!get(key);
      if(earned)xp+=value;
      return {key,title,value,earned};
    });
    const colors=['#ffbf56','#78ead3','#a6bfff','#edaaff'];
    const level=1+Math.floor(xp/100);
    return {id,xp,level,events,temporary,colors:colors.slice(0,level),color:colors[Math.min(level-1,Number(get('color'))||0)]??colors[0]};
  }
  return {award,snapshot,select(index){if(snapshot().colors[index])put('color',String(index));}};
}
let storage;
try{storage=localStorage;}catch{}
const player=createProfile(storage,()=>crypto.randomUUID?.()??crypto.getRandomValues(new Uint32Array(4)).join('-'));
export const award=player.award;
export const earnedBadges=()=>player.snapshot().events.filter(e=>e.earned).map(e=>e.title);
export function installProfile(){
  const sheet=document.createElement('dialog');
  sheet.className='settings-sheet';sheet.id='player-profile';
  sheet.innerHTML='<form method="dialog"><button class="btn">Done</button></form><h2>Player profile</h2><p></p><progress max="100"></progress><h3>Workshop badge</h3><div></div><h3>Achievements</h3><ol></ol>';
  document.body.append(sheet);
  function draw(){
    const {id,xp,level,events,temporary,colors,color}=player.snapshot();
    sheet.querySelector('p').textContent='Level '+level+' / '+xp+' XP / '+(temporary?'Session only':'Local player '+id.slice(0,8));
    sheet.querySelector('progress').value=xp%100;
    const palette=sheet.querySelector('div'),list=sheet.querySelector('ol');
    palette.replaceChildren();list.replaceChildren();
    colors.forEach((c,i)=>{
      const b=document.createElement('button');
      b.className='btn';b.style.color=c;b.textContent=['Amber','Mint','Ice','Orchid'][i];
      b.setAttribute('aria-pressed',String(c===color));
      b.onclick=()=>{player.select(i);draw();};
      palette.append(b);
    });
    if(level<4)palette.append(' Next color at level '+(level+1));
    const badge=document.querySelector('#ch-workshop b');if(badge)badge.style.color=color;
    for(const {earned,title,value} of events.sort((a,b)=>b.earned-a.earned)){
      const row=document.createElement('li');
      row.textContent=title+' / '+value+' XP'+(earned?' / Earned':'');
      if(earned)row.style.color=color;
      list.append(row);
    }
  }
  draw();
  return ()=>{draw();sheet.showModal();sheet.scrollTop=0;};
}
