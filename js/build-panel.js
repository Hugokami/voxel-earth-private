import {blueprint,decodeBlueprint,shelf,selectionLinks,relocated,mergeWindows} from './blueprints.js';
import {bounds,cells,paste} from './build-tools.js';
import {B,BUILD_CATALOG} from './world.js';

export function installBuilder({target,read,windows,commit,save,closeInventory,preview,undo}){
  const dialog=document.createElement('dialog');
  dialog.className='settings-sheet';
  dialog.id='build-panel';
  dialog.innerHTML=`<h2>Build tools</h2>
    <p>Look at a block and set each corner, or type X, Y, Z. Use the destination for paste and move.</p>
    <label><button class="btn" data-mark="a">Corner A</button><input id="corner-a"></label>
    <label><button class="btn" data-mark="b">Corner B</button><input id="corner-b"></label>
    <label><button class="btn" data-mark="to">Destination</button><input id="corner-to"></label>
    <label>Operation<select id="build-op"></select></label>
    <details id="blueprints">
      <summary>Blueprint library</summary>
      <p>Copy a selection, then save it here. Load or import to preview a paste in any Creative world.</p>
      <label>Saved builds<select id="bp-list"></select></label>
      <button class="btn" id="bp-load">Load</button>
      <button class="btn" id="bp-import">Import file</button>
      <input id="bp-file" type="file" accept=".json" hidden>
      <label>Name<input id="bp-name" maxlength="48"></label>
      <button class="btn" id="bp-save">Save clipboard</button>
      <button class="btn" id="bp-export">Export file</button>
      <output id="bp-info" role="status"></output>
    </details>
    <label id="material-row">Material<select id="build-block"></select></label>
    <label id="replace-row">Replace only<select id="build-match"></select></label>
    <div id="transform-options">
      <label>Turn<select id="build-turn"><option>0°</option><option>90°</option><option>180°</option><option>270°</option></select></label>
      <label>Mirror east/west<input id="build-mirror" type="checkbox"></label>
      <label>Paste empty space<input id="build-air" type="checkbox"></label>
    </div>
    <p role="status" id="build-count"></p>
    <button class="btn" id="build-close">Close</button>
    <button class="btn" id="build-preview">Preview</button>
    <button class="btn" id="build-apply" disabled>Confirm</button>`;
  document.body.append(dialog);
  const el=id=>dialog.querySelector('#'+id);
  const op=el('build-op'),material=el('build-block'),match=el('build-match'),status=el('build-count');
  const confirm=el('build-apply');
  for(const name of ['Fill','Hollow','Replace','Sphere','Cylinder','Line','Copy','Paste','Cut','Move'])op.add(new Option(name,name));
  for(const item of [{name:'Air',id:B.AIR},...BUILD_CATALOG]){
    if(item.id<0||item.weaponId||item.id===B.TRANSIT)continue;
    for(const select of [material,match])select.add(new Option(item.name,item.id));
  }
  material.value=String(B.OAK_PLANK);
  let clip=null,revision=0,proposal=null;
  function reset(){
    revision++;proposal=null;confirm.disabled=true;preview(null);
    el('material-row').style.display=['Copy','Paste','Move','Cut'].includes(op.value)?'none':'flex';
    el('replace-row').style.display=op.value==='Replace'?'flex':'none';
    el('transform-options').hidden=!['Paste','Move'].includes(op.value);
    status.textContent=clip?'Clipboard · '+clip.size.join(' × '):'Preview before applying edits.';
  }
  const list=el('bp-list'),name=el('bp-name'),info=el('bp-info');
  const report=e=>{info.textContent=e.message;};
  async function refresh(selected){
    const names=await shelf('list');
    list.replaceChildren(...names.map(n=>new Option(n,n)));
    if(selected)list.value=selected;
    el('bp-load').disabled=!names.length;
  }
  el('blueprints').ontoggle=()=>{if(el('blueprints').open)refresh().catch(report);};
  function load(data){
    if(!data)throw Error('Choose a saved build.');
    clip=data;name.value=data.name;op.value='Paste';reset();
    info.textContent=data.name+' · '+data.size.join(' × ')+' · '+data.links.length/2+' links. Choose a destination and preview.';
  }
  el('bp-load').onclick=async()=>{try{load(await shelf('load',list.value));}catch(e){report(e);}};
  el('bp-import').onclick=()=>el('bp-file').click();
  el('bp-file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(file)try{load(await decodeBlueprint(file));}catch(err){report(err);}
  };
  for(const action of ['save','export'])el('bp-'+action).onclick=async()=>{
    try{
      if(!clip)throw Error('Copy a selection first.');
      const data=await blueprint(name.value,clip);
      if(action==='save'){
        await shelf('save',data);await refresh(data.name);
        info.textContent='Saved '+data.name+' on this device.';
      }else{
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
        a.download=data.name.replace(/[^a-z0-9 _-]/gi,'_')+'.blueprint.json';a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      }
    }catch(e){report(e);}
  };
  const coords=id=>{
    const parts=el('corner-'+id).value.trim().split(/[ ,]+/);
    if(parts.length!==3||parts.some(x=>!/^[-+]?\d+$/.test(x)))throw Error('Enter X, Y, Z for '+id.toUpperCase());
    return parts.map(Number);
  };
  for(const btn of dialog.querySelectorAll('[data-mark]'))btn.onclick=()=>{
    const hit=target();
    if(!hit){status.textContent='Aim at a nearby block first.';return;}
    el('corner-'+btn.dataset.mark).value=(btn.dataset.mark==='to'?hit.place??hit.hit:hit.hit).join(', ');
    reset();
  };
  dialog.oninput=reset;
  dialog.onclose=reset;
  let busy=false,cancelled=false;
  const close=el('build-close');
  close.onclick=()=>{if(busy)cancelled=true;else dialog.close();};
  dialog.oncancel=e=>{if(busy){e.preventDefault();if(!close.disabled)cancelled=true;}};
  function progress(done,total,rollback=false){
    const saving=done===total;
    close.disabled=rollback||saving;
    status.textContent=saving?'Saving changes…':(rollback?'Restoring ':'Building ')+Math.floor(done*100/total)+'%';
    return !cancelled;
  }
  el('build-preview').onclick=async()=>{
    reset();
    const token=revision,kind=op.value;
    try{
      const edits=new Map();
      let source=clip,box,remove=[],insert=[];
      if(kind!=='Paste'){
        const a=coords('a'),b=coords('b');
        box=bounds(a,b);
        const copying=['Copy','Cut','Move'].includes(kind);
        source={size:box.size,cells:[]};
        let n=0;
        for(const local of cells(box,kind,a.map((v,i)=>v>b[i]))){
          const point=local.map((v,i)=>box.min[i]+v);
          const [id,dir,meta]=read(point);
          if(id===B.TRANSIT&&!copying)throw Error('Use Cut to remove both linked transit windows.');
          if(copying)source.cells.push([...local,id,dir,meta?{...meta}:null]);
          const next=copying?B.AIR:Number(material.value);
          if(kind!=='Copy'&&id!==next&&(kind!=='Replace'||id===Number(match.value))){
            const facing=next===B.PISTON||next===B.STICKY_PISTON?2:null;
            edits.set(point.join(','),[next,facing,null]);
          }
          if(++n%2048===0){
            status.textContent='Checking '+n.toLocaleString()+' cells…';
            await new Promise(requestAnimationFrame);
            if(token!==revision)return;
          }
        }
        if(copying){
          source.links=selectionLinks(source,box.min,windows());
          if(kind!=='Copy')remove=relocated(source,box.min,0,false);
        }
      }
      if(kind==='Paste'||kind==='Move'){
        if(!source)throw Error('Copy a selection first.');
        const result=paste(source,coords('to'),el('build-turn').selectedIndex,el('build-mirror').checked,el('build-air').checked);
        box=result.box;
        insert=relocated(source,coords('to'),el('build-turn').selectedIndex,el('build-mirror').checked);
        const vacated=new Set(remove.map(p=>[p.x,p.y,p.z].join(',')));
        for(const [key,...value] of result.output){
          if(!vacated.has(key)&&read(key.split(',').map(Number))[0]===B.TRANSIT)throw Error('Destination contains a transit window.');
          edits.set(key,value);
        }
      }
      mergeWindows(windows(),remove,insert);
      proposal={kind,source,remove,insert,changes:Array.from(edits,([key,row])=>[key,...row])};
      preview(box);
      status.textContent=box.size.join(' × ')+' · '+(kind==='Copy'?box.volume:edits.size).toLocaleString()+' cells · '+kind;
      confirm.disabled=kind!=='Copy'&&!edits.size;
    }catch(error){status.textContent=error.message;}
  };
  confirm.onclick=async()=>{
    const token=revision,plan=proposal;
    if(!plan||busy)return;
    busy=true;cancelled=false;close.textContent='Cancel edit';
    const controls=[...dialog.querySelectorAll('button,input,select')].filter(c=>c!==close&&!c.disabled);
    for(const c of controls)c.disabled=true;
    try{
      if(plan.changes.length>4096&&!await save())throw Error('Backup failed. No changes applied.');
      if(revision!==token||!dialog.open||cancelled)throw Error('Cancelled before editing.');
      if(plan.changes.length)await commit(plan.changes,mergeWindows(windows(),plan.remove,plan.insert),progress);
      if(['Copy','Cut'].includes(plan.kind))clip=plan.source;
      if(plan.kind==='Copy')op.value='Paste';
      dialog.close();
    }catch(error){status.textContent=error.message;}
    finally{
      busy=false;close.textContent='Close';close.disabled=false;
      for(const c of controls)c.disabled=false;
      confirm.disabled=!dialog.open||!proposal;
    }
  };
  document.getElementById('btn-redo').onclick=()=>undo(true);
  document.getElementById('btn-builder').onclick=()=>{
    closeInventory();
    const hit=target();
    if(hit)for(const key of ['a','b','to']){
      const input=el('corner-'+key);
      if(!input.value)input.value=(key==='to'?hit.place??hit.hit:hit.hit).join(', ');
    }
    reset();dialog.showModal();
  };
}
