const cached=new WeakMap();
const put=(node,text)=>{if(node&&node.textContent!==text)node.textContent=text;};
const attr=(node,key,value)=>{
  if(node?.setAttribute&&node.getAttribute?.(key)!==value)node.setAttribute(key,value);
};
const clamp=n=>Math.min(100,Math.max(0,Math.round(Number(n)||0)));

function nodes(doc){
  if(!cached.has(doc))cached.set(doc,{
    hud:doc.getElementById('race-hud'),course:doc.getElementById('race-dash-course'),
    format:doc.getElementById('race-dash-format'),rules:doc.getElementById('race-dash-rules'),
    pace:doc.getElementById('race-speed-fill'),nitro:doc.getElementById('race-boost-txt'),
    meter:doc.getElementById('race-boost')?.parentElement
  });
  return cached.get(doc);
}

export function syncRaceDashboardContext(doc,{course,format,signature=false,solo=false}){
  const ui=nodes(doc),name=course||'Course';
  put(ui.course,name);
  attr(ui.course,'title',name);
  put(ui.format,format||'Race');
  put(ui.rules,signature?'Signature':'Classic');
  attr(ui.hud,'data-dash-solo',String(Boolean(solo)));
}

export function syncRaceDashboardInstruments(doc,{pace,nitro}){
  const ui=nodes(doc),velocity=clamp(pace)+'%',charge=clamp(nitro);
  if(ui.pace&&ui.pace.style.width!==velocity)ui.pace.style.width=velocity;
  put(ui.nitro,charge+'%');
  attr(ui.meter,'aria-valuenow',String(charge));
}
