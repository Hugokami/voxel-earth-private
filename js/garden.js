import {Extrusion} from './profile-geometry.js';
import * as THREE from 'three';
import {readFields,crops,soil,conditions,improvements,grow,harvest} from './fields.js';

export function garden({scene,profile,read,inventory,clock,wet,refresh,feed,experience}){
  const mesh=new THREE.InstancedMesh(new Extrusion(),new THREE.MeshLambertMaterial(),64*32);
  const matrix=new THREE.Matrix4(),color=new THREE.Color();
  mesh.count=0;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  let next=0;
  function render(f){
    const box=(x,y,z,w,h,d,c)=>{
      matrix.makeScale(w,h,d);matrix.setPosition(f.x+x,f.y+1+y,f.z+z);
      mesh.setMatrixAt(mesh.count,matrix);mesh.setColorAt(mesh.count++,color.setHex(c));
    };
    box(.5,.035,.5,.98,.07,.98,0x67452f);
    for(const z of [.05,.95])box(.5,.07,z,.98,.14,.08,0xa07447);
    const stage=Math.floor(f.progress*4),height=.1+stage*.13;
    for(const x of [.18,.48,.78])for(const z of [.24,.53,.76]){
      const h=height*(.75+x*.3);
      box(x,.07+h/2,z,.07,h,.07,stage===4&&f.crop==='grain'?0xc28a32:0x559e48);
      box(x+.04,.07+h,z,.16,.1,.1,stage===4?crops[f.crop].color:0xa6d354);
    }
    if(f.canopy){
      for(const x of [.055,.945])for(const z of [.06,.94])box(x,.68,z,.06,1.36,.06,0x699197);
      for(const z of [.06,.5,.94])box(.5,1.36,z,.96,.05,.09,0xa7e6ef);
    }
    if(f.hive){
      box(.85,.32,.8,.26,.48,.31,0xc48839);
      box(.85,.39,.8,.27,.08,.32,0x6d4527);
    }
    if(f.feeder)box(.17,.21,.1,.28,.26,.15,0x58ada5);
  }
  function update(pos,force=false){
    const now=clock();
    if(!force&&now<next)return;
    next=now+1;
    const p=profile();
    mesh.count=0;
    for(const f of Object.values(p.fields)){
      if(Math.abs(f.x-pos.x)>45||Math.abs(f.z-pos.z)>45)continue;
      if(!soil(read,f.x,f.y,f.z)){f.last=now;continue;}
      grow(f,now,conditions(p,f,now,wet(),read));render(f);
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
  }
  function open(hit,pos){
    if(document.getElementById('garden-panel'))return;
    const p=profile(),key=hit?.join(','),bag=inventory.bag;
    const valid=()=>hit&&soil(read,...hit);
    const panel=document.createElement('dialog');
    panel.id='garden-panel';panel.className='settings-sheet';
    panel.innerHTML='<form method="dialog"><button class="btn">Done</button></form><h2>Garden</h2><section></section>';
    panel.setAttribute('aria-label','Garden');
    const body=panel.querySelector('section');
    function note(text){
      const el=document.createElement('p');el.textContent=text;body.append(el);
    }
    function action(label,enabled,run){
      const button=document.createElement('button');button.className='btn';button.disabled=!enabled;
      button.textContent=label;body.append(button);
      button.onclick=()=>{
        if(!panel.open||!button.isConnected||!run())return;
        inventory.onResourcesChanged();update(pos,true);draw();
      };
    }
    function draw(){
      body.replaceChildren();
      const f=p.fields[key];
      if(!valid())note('Aim at grass or dirt with two clear blocks above it, then open Garden.');
      if(!f&&valid()){
        note('Till this block and sow rye. Water within two blocks speeds growth. Each bed replants itself.');
        action('Prepare rye bed · 2 sticks',Object.keys(p.fields).length<64&&bag.stick>=2,()=>{
          if(!valid()||p.fields[key]||!inventory.spend({stick:2}))return false;
          p.fields[key]=readFields({[key]:{crop:'grain',last:clock()}})[key];return true;
        });
      }
      if(f&&valid()){
        const c=conditions(p,f,clock(),wet(),read);
        const left=Math.ceil((1-f.progress)*crops[f.crop].seconds/c.rate);
        note(crops[f.crop].name+' · '+c.current+' · '+Math.floor(f.progress*100)+'% · '+(f.progress===1?'Ready':c.frost?'Frozen':left+'s left'));
        note((c.water?'Watered':'Dry')+(c.bees?' · Pollinated':'')+(f.fertile?' · Fertilized':'')+' · Yield '+c.yield);
        if(c.current==='Autumn'&&p.frost&&!f.canopy)note('Winter will pause this bed. Add a glasshouse to protect it.');
        if(f.feeder||f.hive)note('Stored '+f.stored+'/24 · Honey '+f.honey+'/8');
        action('Collect harvest',!!(f.progress===1||f.stored||f.honey),()=>{
          if(!harvest(f,bag,c)){note('Make room for the harvest.');return false;}
          experience(4);return true;
        });
        if(!f.fertile&&f.progress<1)action('Fertilize · 1 apple',p.apples>0,()=>{p.apples--;f.fertile=true;return true;});
        if(f.crop==='grain')action('Replace rye with sunberries · 3 harvests + 1 emerald',f.cycles>=3&&bag.emerald>0&&!f.stored&&f.progress<1,()=>{
          bag.emerald--;f.progress=0;f.crop='berry';return true;
        });
        for(const [id,{cost,label}] of Object.entries(improvements)){
          if(f[id])continue;
          action(label+' · '+Object.entries(cost).map(([k,n])=>n+' '+k).join(', '),inventory.canAfford(cost,false),()=>{
            if(!inventory.spend(cost))return false;
            f[id]=true;return true;
          });
        }
      }
      if(f){
        const confirm=document.createElement('details');confirm.innerHTML='<summary>Remove bed and upgrades</summary>';
        action('Discard crop and equipment',true,()=>{delete p.fields[key];return true;});
        confirm.append(body.lastChild);body.append(confirm);
      }
      for(const [id,label,food] of [['berry','Sunberry',35],['honey','Honey',25]]){
        if(bag[id])action('Eat '+label+' · +'+food+' food',true,()=>{
          if(!feed(food)){note('Already full.');return false;}
          bag[id]--;return true;
        });
      }
      note(Object.keys(p.fields).length+' / 64 beds · Bake rye at a camp stove.');
    }
    panel.onclose=()=>{panel.remove();refresh();};
    document.body.append(panel);update(pos,true);draw();panel.showModal();
  }
  return {update,open};
}
