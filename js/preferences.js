import {keyboardSettings} from './keymap.js';
import {getAimSensitivity,setAimSensitivity} from './reticle.js';

const defaults={rivals:100,camera:100,deadZone:9,size:100,opacity:100,invert:false,left:false,
  reduced:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false,
  large:false,diagnostics:false};
const labels={rivals:'Island rival pace (%)',camera:'Camera speed',deadZone:'Movement dead zone',size:'Thumbstick size',
  opacity:'Control opacity',invert:'Invert camera Y',left:'Left-handed controls',
  reduced:'Reduce motion and flashes',large:'Large text',diagnostics:'Show diagnostics'};
const ranges={rivals:[75,125],camera:[25,200],deadZone:[0,35],size:[80,125],opacity:[40,100]};
export const preferences={...defaults};
try{
  const saved=JSON.parse(localStorage.getItem('ve_controls_v1'));
  for(const key in defaults){
    if(ranges[key]){
      const [min,max]=ranges[key];
      if(Number.isFinite(saved?.[key]))preferences[key]=Math.min(max,Math.max(min,saved[key]));
    }else if(typeof saved?.[key]==='boolean')preferences[key]=saved[key];
  }
}catch{}
export function installPreferences(audio,custom,release){
  const byId=id=>document.getElementById(id);
  const panel=document.createElement('dialog');
  panel.className='settings-sheet';panel.id='preferences-panel';
  panel.setAttribute('aria-labelledby','controls-heading');
  panel.innerHTML='<form method="dialog"><button class="btn">Done</button></form><h2 id="controls-heading">Controls and sound</h2>';
  document.body.append(panel);
  const status=document.createElement('output');
  status.id='diagnostics';document.body.append(status);
  function apply(){
    const root=document.body;
    for(const key of ['left','reduced','large'])root.classList.toggle('pref-'+key,preferences[key]);
    root.style.setProperty('--pad-scale',preferences.size/100);
    root.style.setProperty('--pad-alpha',preferences.opacity/100);
    status.hidden=!preferences.diagnostics;
  }
  apply();
  const updates=[];
  function control(title,object,key,range,change){
    const label=document.createElement('label'),text=document.createElement('span');
    const input=document.createElement('input');
    input.type=range?'range':'checkbox';
    if(range)[input.min,input.max]=range;
    const sync=()=>{
      if(range)input.value=object[key];else input.checked=object[key];
      text.textContent=title+(range?' · '+object[key]+'%':'');
    };
    input.oninput=()=>{object[key]=range?input.valueAsNumber:input.checked;change();sync();};
    updates.push(sync);label.append(text,input);panel.append(label);
  }
  const aim={value:35};
  control('Aim speed',aim,'value',[10,150],()=>{
    const v=setAimSensitivity(aim.value/100);
    byId('aim-sens-slider').value=v;byId('aim-sens-val').textContent=v.toFixed(2)+'×';
  });
  function save(){
    apply();
    try{localStorage.setItem('ve_controls_v1',JSON.stringify(preferences));}catch{}
  }
  for(const key in defaults)control(labels[key],preferences,key,ranges[key],save);
  const heading=document.createElement('h3');heading.textContent='Sound mix';panel.append(heading);
  const mixLabels={master:'Master',music:'Music',ambient:'Weather and creatures',engine:'Engines',effects:'Effects',ui:'Menu sounds'};
  for(const key in audio.mix)control(mixLabels[key],audio.mix,key,[0,100],()=>audio.saveMix());
  const resetKeyboard=keyboardSettings(panel);
  const reset=document.createElement('button');
  reset.textContent='Reset controls and sound';reset.className='btn';
  reset.onclick=()=>{
    resetKeyboard();Object.assign(preferences,defaults);
    for(const key in audio.mix)audio.mix[key]=key==='ui'?70:100;
    aim.value=35;setAimSensitivity(.35);
    byId('aim-sens-slider').value=.35;byId('aim-sens-val').textContent='0.35×';
    save();audio.saveMix();updates.forEach(fn=>fn());
  };
  panel.append(reset);
  byId('btn-preferences').onclick=()=>{
    release();
    if(document.pointerLockElement)document.exitPointerLock();
    aim.value=Math.round(getAimSensitivity()*100);
    updates.forEach(fn=>fn());panel.showModal();panel.scrollTop=0;
  };
  document.addEventListener('click',e=>{
    if(!e.target.closest('button'))return;
    if(e.isTrusted)audio.init();
    audio.click();
  },true);
  let resumeMusic=false;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      release();
      resumeMusic=!custom.paused;
      if(resumeMusic)custom.pause();
      audio.ctx?.suspend().catch(()=>{});
    }else{
      audio.ctx?.resume().catch(()=>{});
      if(resumeMusic)custom.play().catch(()=>{});
      resumeMusic=false;
    }
  });
  let frames=0,start=0;
  return (now,pending)=>{
    if(status.hidden||document.hidden){start=0;frames=0;return;}
    if(!start){start=now;return;}
    frames++;
    if(now-start<600)return;
    const frame=(now-start)/frames;
    status.textContent=Math.round(1000/frame)+' FPS · '+frame.toFixed(1)+' ms · '+pending+' chunks pending'+
      (performance.memory?' · '+Math.round(performance.memory.usedJSHeapSize/1048576)+' MiB JS':'');
    start=now;frames=0;
  };
}
