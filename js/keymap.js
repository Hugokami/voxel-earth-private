const movement={KeyW:'Forward',KeyS:'Back',KeyA:'Left',KeyD:'Right'};
const world={...movement,Space:'Jump / ascend',ShiftLeft:'Shift',KeyE:'Interact',KeyI:'Inventory',KeyN:'Map',KeyV:'Camera',KeyR:'Recover / reset',KeyM:'Mute',KeyH:'Hide menus',KeyJ:'Journal / drift'};
const actions={
  creative:{...world,KeyG:'Flight',KeyB:'Build mode',KeyC:'Pick block'},
  survival:{...world,KeyF:'Field dressing'},
  car:{KeyA:'Left',KeyD:'Right',ShiftLeft:'Brace',KeyP:'Pause'},
  train:{...movement,KeyP:'Pause'},
  plane:{...movement,KeyA:'Left',KeyD:'Right',ArrowUp:'Up',ArrowDown:'Down',Space:'Special',KeyP:'Pause'},
  tower:{...movement,Tab:'Change view',KeyP:'Pause'}
};
const key='ve_keyboard_v1';
let bindings={};
const listeners=new Set();
const usable=code=>/^(Key[A-Z]|Arrow(Up|Down|Left|Right)|Space|Tab|ShiftLeft)$/.test(code);
export function rebind(table,mode,action,code){
  if(!Object.hasOwn(actions[mode],action)||!usable(code))return false;
  const mapping=table[mode]??={};
  const previous=Object.keys(mapping).find(k=>mapping[k]===action)??action;
  mapping[previous]=mapping[code]??code;
  mapping[code]=action;
  return true;
}
try{
  const saved=JSON.parse(localStorage.getItem(key));
  for(const mode in actions){
    const mapping=saved?.[mode];
    if(mapping&&typeof mapping==='object'&&Object.keys(mapping).every(k=>usable(k)&&Object.hasOwn(mapping,mapping[k]))&&
      new Set(Object.values(mapping)).size===Object.keys(mapping).length)bindings[mode]=mapping;
  }
}catch{}
export const mappedCode=(code,mode)=>bindings[mode]?.[code]??code;

const LABELS={Space:'SPACE',ShiftLeft:'SHIFT',Tab:'TAB',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'};
export function boundCode(action,mode,table=bindings){
  const mapping=table?.[mode];
  if(!mapping)return action;
  return Object.keys(mapping).find(k=>mapping[k]===action)??action;
}
export function keyLabel(action,mode,table=bindings){
  const code=boundCode(action,mode,table);
  return LABELS[code]??code.replace(/^Key/,'');
}
export function onKeymapChange(fn){
  listeners.add(fn);
  return ()=>listeners.delete(fn);
}

export function keyboardSettings(panel){
  const box=document.createElement('details');
  box.innerHTML='<summary>Keyboard shortcuts</summary><select class="btn" aria-label="Game mode"></select><div></div><output></output>';
  const [mode,list,status]=box.querySelectorAll('select,div,output');
  for(const [value,title] of Object.entries({creative:'Creative',survival:'Survival',car:'Dead Highway',train:'Last Express',plane:'Skyfall Rescue',tower:'Tower Defense'}))mode.add(new Option(title,value));
  let capture=null;
  function show(){
    capture=null;list.replaceChildren();status.textContent='';
    const table=bindings[mode.value]??{};
    for(const [action,label] of Object.entries(actions[mode.value])){
      const button=document.createElement('button');
      button.className='btn';
      button.textContent=label+' / '+keyLabel(action,mode.value,bindings);
      button.onclick=()=>{capture=action;status.textContent=label+' - press a letter, arrow, Space, left Shift or Tab. Assigned keys swap. Esc cancels.';};
      list.append(button);
    }
  }
  function save(){
    show();
    try{localStorage.setItem(key,JSON.stringify(bindings));}catch{status.textContent='Temporary settings only';}
    for(const fn of listeners)try{fn();}catch{}
  }
  mode.onchange=show;panel.addEventListener('close',show);
  box.ontoggle=show;
  window.addEventListener('keydown',e=>{
    if(!capture||!panel.open||!box.open||e.ctrlKey||e.metaKey||e.altKey)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.code==='Escape')show();
    else if(!e.repeat&&rebind(bindings,mode.value,capture,e.code))save();
  },true);
  panel.append(box);show();
  return ()=>{bindings={};save();};
}
