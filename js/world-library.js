import {worldStore,worldLibrary,labelSlot,validateBackup} from './world-store.js';
import {templates,terrainFor,landOptions} from './world-presets.js';
import {CHUNK,H} from './world.js';

export function slotKey(mode,id){
  if(id&&/^[a-f0-9]{32}$/.test(id))return 'world-'+mode+'-'+id;
  return mode==='survival'?'voxel_earth_rural_v1':'voxel_earth_save_v1';
}
export function worldSlotUrl(location,slot){
  const url=new URL(location.pathname,location.origin);
  if(slot.mode==='survival')url.searchParams.set('world','survival');
  if(slot.id)url.searchParams.set('slot',slot.id);
  url.searchParams.set('launch',slot.mode);
  return url;
}
const hex=arr=>Array.from(arr,n=>n.toString(16).padStart(2,'0')).join('');
async function digest(data){
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)))));
}
export async function exportWorld(data){
  const manifest={format:'Voxel Earth',version:1,height:H,chunk:CHUNK,world:data};
  return {...manifest,checksum:await digest(manifest)};
}
export async function readBackup(file){
  if(file.size>64*1024*1024)throw Error('Backup exceeds 64 MiB');
  let data=JSON.parse(await file.text());
  if(data?.format==='Voxel Earth'){
    const {checksum,...body}=data;
    if(body.version!==1||body.height!==H||body.chunk!==CHUNK)throw Error('Unsupported world format');
    if(checksum!==await digest(body))throw Error('Checksum mismatch. The backup has changed.');
    data=body.world;
  }
  if(!['creative','survival'].includes(data?.mode))throw Error('Unknown world type');
  return validateBackup(data,data.mode);
}
export async function createSlot(name,data){
  if(!name.trim())throw Error('Enter a world name');
  const id=hex(crypto.getRandomValues(new Uint8Array(16)));
  const key=slotKey(data.mode,id);
  const repo=await worldStore(key,CHUNK);
  try{
    const {edits,...meta}=data;
    await repo.save(meta,edits.length,edits);
  }finally{repo.close();}
  const check=await worldStore(key,CHUNK);
  try{
    if(check.data?.edits.length!==data.edits.length||check.data?.mode!==data.mode)throw Error('Could not verify the new world');
  }finally{check.close();}
  await labelSlot(id,name,data.mode);
  return id;
}
export function installLibrary(){
  const panel=document.createElement('dialog');
  panel.className='settings-sheet';panel.id='world-library';panel.setAttribute('aria-labelledby','library-title');
  panel.innerHTML=`<form method="dialog"><button class="btn">Close</button></form>
    <h2 id="library-title">Survival &amp; My Worlds</h2>
    <p>Choose Willowbrook to gather, craft and explore in Survival. Choose a Creative world to build and save freely.</p>
    <label>Saved worlds<select id="slots"></select></label>
    <button class="btn" id="slot-play">Play</button><button class="btn" id="slot-copy">Duplicate</button>
    <button class="btn" id="slot-rename">Rename</button>
    <label>World name<input id="slot-name" maxlength="48" placeholder="New world"></label>
    <h3>Create a separate world</h3>
    <label>Landscape<select id="slot-template"></select></label>
    <label>Seed<input id="slot-seed" type="number" min="0" max="4294967295"></label>
    <div id="custom-land">
      <label>Weather<select id="slot-weather"><option>Natural</option><option>Clear</option><option>Rain</option></select></label>
    </div>
    <canvas id="slot-map" width="144" height="48" aria-label="Terrain height preview" style="width:100%;image-rendering:pixelated"></canvas>
    <button class="btn" id="slot-new">Create</button>
    <label>Import backup<input type="file" id="slot-file" accept=".json,application/json"></label>
    <button class="btn" id="slot-import" disabled>Import as new world</button>
    <p id="slot-message" role="status"></p>`;
  document.body.append(panel);
  const el=id=>panel.querySelector('#'+id);
  const list=el('slots'),title=el('slot-name'),type=el('slot-template'),seed=el('slot-seed'),status=el('slot-message');
  let slots=[],candidate=null,busy=false;
  for(const name of [...templates,'Survival'])type.add(new Option(name,name));
  const inputs={};
  for(const [key,[label,min,max,value]] of Object.entries(landOptions)){
    const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
    input.type=key.startsWith('spawn')?'number':'range';
    input.id='slot-'+key;input.min=min;input.max=max;input.value=value;
    out.value=value;
    input.addEventListener('input',()=>out.value=input.value);
    row.append(label,out,input);el('custom-land').append(row);inputs[key]=input;
  }
  function options(){
    const settings={version:2,weather:el('slot-weather').value};
    for(const [key,input] of Object.entries(inputs))settings[key]=input.valueAsNumber;
    return settings;
  }
  function draw(){
    const map=el('slot-map'),ctx=map.getContext('2d');
    const custom=type.value==='Custom';
    el('custom-land').hidden=!custom;
    seed.disabled=type.value===templates[0];
    map.hidden=seed.disabled||type.value==='Survival';
    if(map.hidden)return;
    let land;
    try{land=terrainFor(type.value,Number(seed.value),custom?options():undefined);}
    catch(e){status.textContent=e.message;map.hidden=true;return;}
    status.textContent='';
    for(let x=0;x<144;x++)for(let z=0;z<48;z++){
      const c=land.terrain((x-72)*2+Math.floor(land.spawn[0]),(z-24)*2+Math.floor(land.spawn[2]));
      ctx.fillStyle=c.gap?'#142138':c.road?'#334658':c.rise?'#b1cde5':c.ruin?'#c8a875':c.h<=16?'#267ab1':c.tree?'#195b4a':'hsl(145 36% '+Math.min(86,c.h*1.9)+'%)';
      ctx.fillRect(x,z,1,1);
    }
    ctx.fillStyle='#fff';ctx.fillRect(71,23,2,2);
  }
  async function refresh(selected){
    slots=[{mode:'creative',name:'Voxel Earth'},{mode:'survival',name:'Willowbrook'},...await worldLibrary()];
    list.replaceChildren(...slots.map((s,i)=>new Option(s.name+' · '+s.mode,i)));
    const index=selected?slots.findIndex(s=>s.id===selected):1;
    list.selectedIndex=Math.max(0,index);list.onchange();
  }
  function action(fn){
    return async()=>{
      if(busy)return;
      busy=true;status.textContent='';
      try{await fn(slots[list.selectedIndex]);}
      catch(e){status.textContent=e.message;}
      finally{busy=false;}
    };
  }
  list.onchange=()=>{
    const slot=slots[list.selectedIndex];
    title.value=slot.name;el('slot-rename').disabled=!slot.id;
  };
  const _wo=document.getElementById('worlds-open');if(_wo)_wo.onclick=action(async()=>{
    panel.showModal();seed.value=crypto.getRandomValues(new Uint32Array(1))[0];draw();
    for(const id of ['slot-play','slot-copy','slot-rename','slot-new'])el(id).disabled=true;
    await refresh();el('slot-play').disabled=el('slot-copy').disabled=el('slot-new').disabled=false;
  });
  for(const node of [type,seed,...Object.values(inputs)])node.oninput=draw;
  el('slot-play').onclick=action(slot=>{location.assign(worldSlotUrl(location,slot));});
  el('slot-rename').onclick=action(async slot=>{
    await labelSlot(slot.id,title.value,slot.mode);await refresh(slot.id);
  });
  async function add(data,name){
    const id=await createSlot(name,data);
    await refresh(id);status.textContent='Saved separately. Select Play to enter.';
  }
  el('slot-copy').onclick=action(async slot=>{
    const repo=await worldStore(slotKey(slot.mode,slot.id),CHUNK);
    try{
      if(!repo.data)throw Error('Save this world before duplicating it.');
      await add({...repo.data,mode:slot.mode,schema:1},slot.name+' copy');
    }finally{repo.close();}
  });
  el('slot-new').onclick=action(async()=>{
    const survival=type.value==='Survival';
    if(!seed.disabled&&(!seed.value||!seed.checkValidity()))throw Error('Choose a whole seed between 0 and 4294967295.');
    const template=survival?undefined:type.value;
    const data={schema:1,mode:survival?'survival':'creative',edits:[],template,
      seed:seed.disabled?null:Number(seed.value),generator:seed.disabled?1:2,
      options:template==='Custom'?options():template==='Metropolis'?{interiors:1}:undefined};
    if(data.options){terrainFor(template,data.seed,data.options);data.raining=data.options.weather==='Rain';}
    if(survival){data.villageGeneration=3;data.needs={keep:false};}
    await add(data,title.value===slots[list.selectedIndex].name?type.value+' '+(slots.length-1):title.value);
  });
  el('slot-file').onchange=action(async()=>{
    candidate=null;el('slot-import').disabled=true;
    const file=el('slot-file').files[0];if(!file)return;
    candidate=await readBackup(file);
    title.value=file.name.replace(/\.json$/i,'').slice(0,48);
    status.textContent=candidate.mode+' · '+candidate.edits.length+' edited blocks · '+(candidate.seed??'Original terrain');
    el('slot-import').disabled=false;
  });
  el('slot-import').onclick=action(async()=>{
    if(!candidate)return;
    await add(candidate,title.value);
    candidate=null;el('slot-file').value='';el('slot-import').disabled=true;
  });
}
