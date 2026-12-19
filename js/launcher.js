const $=id=>document.getElementById(id);
const modes={
  br:['btn-start','Pick a landing spot and outlast 29 rivals as the storm closes in.','Solo   ·   2 maps','Choose map','M2 12a10 10 0 0 1 20 0Q17 8 12 12 7 8 2 12Zm0 0 9 9h2l9-9m-10 0v9M7 10q0-5 5-8 5 3 5 8'],
  racing:['btn-start-racing','Chase your best time or take on the championship.','6 circuits   ·   9 events','Set up race','M4 22V4c6-6 10 5 17 0v11c-7 5-11-6-17 0M4 9c6-6 10 5 17 0M10 3v11m5-9v11'],
  creative:['btn-start-creative','Explore a map, fly or summon a vehicle. To build and save, open My Worlds.','Free roam   ·   4 worlds','Choose world','M12 1 22 6v12l-10 5-10-5V6Zm0 22V11L2 6m20 0-10 5M7 3.5l10 5V14'],
  arena:['car-arena-launch','Aim with your car and outscore five rivals in a short solo match.','Solo arcade · 2 weapons','Enter arena','M3 14v-4l3-4h12l3 4v4m-18 0h18m-16 0v3m14-3v3M7 11h2m6 0h2M9 2h6']
};
const retiredModes=new Set(['courier','courier-run','courier-van','hunt','landmark-hunt','landmark-haunt']);
export function stripRetiredModeLinks(url){
  let changed=false;
  for(const key of ['event','launch','world']){
    if(retiredModes.has(url.searchParams.get(key)?.trim().toLowerCase().replace(/[\s_]+/g,'-'))){
      url.searchParams.delete(key);
      changed=true;
    }
  }
  return changed;
}
function backdrop(el,key){el.dataset.world=key;}
const glyph=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
export function initLauncher(){
  $('cancel-load').onclick=()=>location.replace(location.pathname);
  const symbols=[
    'M3 14V9l3-5h12l3 5v9h-3v-2H6v2H3zm1-5h16M6 12h2m8 0h2',
    'M4 6h6m4 0h6M4 12h11m4 0h1M4 18h2m4 0h10M10 4v4m6 2v4M7 16v4',
    'M9 18V5l12-2v13M9 18c0 1.66-1.34 3-3 3s-3-1.34-3-3 1.34-3 3-3 3 1.34 3 3zm12-2c0 1.66-1.34 3-3 3s-3-1.34-3-3 1.34-3 3-3 3 1.34 3 3z',
    'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    'M3 19 8.5 9 13 16l3-5 5 8H3Zm4-12 3-4 3 4'
  ];
  document.querySelectorAll('.launch-tools button').forEach((btn,i)=>{
    if(symbols[i])btn.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[i]+'"/></svg>');
  });
  let active;
  const cards=Object.entries(modes);
  function show(key){
    if(!modes[key])key='br';
    if(key===active)return;
    active=key;
    const [id,summary]=modes[key],card=$(id);
    if(!card)return;
    backdrop($('intro-overlay'),key);
    const title=card.querySelector('strong').textContent;
    $('play-title').textContent=title;
    $('mode-facts').textContent=modes[key][2];
    $('mode-glyph').innerHTML=glyph(modes[key][4]);
    $('play-summary').textContent=summary;
    $('play-selected').querySelector('span').textContent=modes[key][3];
    for(const [world,[name]] of cards){
      $(name).classList.toggle('chosen',world===key);
      $(name).setAttribute('aria-current',String(world===key));
    }
  }
  for(const [key,[id]] of cards){
    const el=$(id);
    if(!el)continue;
    el.insertAdjacentHTML('afterbegin',glyph(modes[key][4]));
    el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show(key);});
    el.addEventListener('focus',()=>show(key));
    el.addEventListener('click',()=>show(key),true);
    el.addEventListener('keydown',e=>{
      const k=e.key;
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))return;
      const step=(k==='ArrowRight'||k==='ArrowDown'?1:-1);
      $(cards[(cards.findIndex(([m])=>m===key)+cards.length+step)%cards.length][1][0])?.focus();
      e.preventDefault();
    });
  }
  $('play-selected').onclick=()=>$(modes[active]?.[0]||'btn-start')?.click();
  for(const [id,trigger] of [['br-map-modal','btn-start'],['creative-map-modal','btn-start-creative'],['race-select-modal','btn-start-racing']]){
    const modal=$(id),close=modal.querySelector('button'),heading=modal.querySelector('h2');
    modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
    heading.id=id+'-heading';modal.setAttribute('aria-labelledby',heading.id);
    modal.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.stopPropagation();close.click();}
      if(e.key==='Tab'){
        const controls=modal.querySelectorAll('button:enabled,select:enabled'),last=controls[controls.length-1];
        if(e.shiftKey&&document.activeElement===close){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();close.focus();}
      }
    });
    new MutationObserver(()=>{
      if(modal.classList.contains('open'))close.focus({preventScroll:true});
      else if(!$('intro-overlay').matches('.hidden,.is-loading'))$(trigger).focus({preventScroll:true});
    }).observe(modal,{attributeFilter:['class']});
    modal.addEventListener('click',e=>{if(e.target===modal)close.click();});
  }
  let recent;
  try{recent=localStorage.getItem('ve_last_mode');}catch{}
  show(Object.hasOwn(modes,recent)?recent:'br');
}

export function showLoader(key,message,measured=false){
  const resolved=Object.hasOwn(modes,key)?key:'br';
  try{localStorage.setItem('ve_last_mode',resolved);}catch{}
  const intro=$('intro-overlay');
  backdrop(intro,resolved);
  const titleEl=$(modes[resolved][0])?.querySelector('strong');
  $('loader-title').textContent=titleEl?titleEl.textContent:(resolved==='racing'?'Racing':resolved==='creative'?'Creative Sandbox':'Battle Royale');
  $('loader-sub').textContent=message;
  $('loader-pct').textContent=measured?'0%':'';
  $('loader-bar-fill').style.width=measured?'0%':'32%';
  $('world-loader').classList.toggle('pending',!measured);
  intro.classList.remove('hidden');intro.classList.add('is-loading');
}
export function hideLoader(){
  $('intro-overlay').classList.remove('is-loading');
}
