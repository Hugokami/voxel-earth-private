export const levels=['Performance','Balanced','High','Ultra','Cinematic'];
const storageKey='ve_graphics_v1';
const choices={
  limit:['Pixel ratio cap',[.75,.8,1,1.05,1.25,1.35,1.5,1.75,2,2.5]],
  shadows:['Shadows',['Off','Standard','Fine','Very fine']],
  bloom:['Bloom',['Off','Soft','Bright']],
  samples:['Scene antialiasing',['Native','2×','4×']],
  clouds:['Clouds',['Off','Sparse','Full']],
  waves:['Water motion',['Still','Gentle','Full']],
  reflections:['Water reflections',['Off','On']],
  particles:['Particles',['Low','Full']],
  fov:['Speed effects',['Fixed view','Dynamic view']]
};
export function preset(level,compact){
  const index=levels[level]?Number(level):compact?1:2;
  return {level:index,limit:(compact?[.75,1,1.25,1.5,2]:[.8,1.05,1.35,1.75,2.5])[index],
    shadows:['Off','Standard','Standard','Fine','Very fine'][index],
    samples:['Native','Native','2×','4×','4×'][index],
    bloom:['Off','Off','Soft','Soft','Bright'][index],
    clouds:index?'Full':'Sparse',waves:index?'Full':'Gentle',particles:index?'Full':'Low',
    reflections:'On',fov:'Dynamic view'};
}
export function normalizeGraphics(input,compact){
  const old=['low','med','high'].indexOf(String(input).toLowerCase());
  const config=preset(old>=0?old:Number.isInteger(input)?input:input?.level,compact);
  for(const [key,[,values]] of Object.entries(choices)){
    if(values.includes(input?.[key]))config[key]=input[key];
  }
  return config;
}
export function sceneSampleCount(selection,maxSamples){
  // Native stays on the renderer's own antialiasing path, not a second MSAA target.
  const normalized=typeof selection==='string'?selection.replace('\u00d7','x'):'';
  const requested=normalized==='4x'?4:normalized==='2x'?2:0;
  const supported=Number.isFinite(maxSamples)?Math.max(0,Math.floor(maxSamples)):0;
  return Math.min(requested,supported);
}
export function loadGraphics(compact){
  try{
    const raw=localStorage.getItem(storageKey);
    if(raw!==null)return normalizeGraphics(JSON.parse(raw),compact);
  }catch{}
  return preset(undefined,compact);
}
export function graphicsPanel(compact,current,apply){
  const panel=document.createElement('dialog');
  panel.className='settings-sheet';
  panel.id='graphics-panel';
  panel.innerHTML='<h2>Graphics</h2><p>Water, clouds and bloom apply in open worlds.</p>';
  const controls={};
  for(const [key,[title,options]] of Object.entries({level:['Preset',levels],...choices})){
    const label=document.createElement('label');
    label.textContent=title;
    const select=controls[key]=document.createElement('select');
    for(const value of options)select.add(new Option(value,value));
    label.append(select);panel.append(label);
  }
  const status=document.createElement('p');
  status.role='status';
  panel.append(status);
  let original;
  function display(config){
    for(const [key,select] of Object.entries(controls))select.value=key==='level'?levels[config.level]:config[key];
  }
  controls.level.onchange=()=>display(preset(controls.level.selectedIndex,compact));
  function preview(){
    const config={level:controls.level.selectedIndex};
    for(const key in choices)config[key]=controls[key].value;
    config.limit=Number(config.limit);
    apply(config);
    status.textContent='Preview active. Cancel restores previous settings.';
    return config;
  }
  function button(title,action){
    const btn=document.createElement('button');
    btn.className='btn';btn.textContent=title;btn.onclick=action;panel.append(btn);
  }
  button('Reset',()=>display(preset(undefined,compact)));
  button('Preview',preview);
  button('Cancel',()=>panel.close());
  button('Save',()=>{
    const config=preview();
    try{localStorage.setItem(storageKey,JSON.stringify(config));}
    catch{status.textContent='Storage unavailable. Preview works for this session.';return;}
    original=config;panel.close();
  });
  panel.onclose=()=>{if(original!==current())apply(original);};
  document.body.append(panel);
  document.getElementById('btn-qual').onclick=()=>{
    original=current();display(original);status.textContent='';panel.showModal();
  };
}
