import {stations,stationAction,price,duration} from './stations.js';

export function showStations(profile,inventory,clock,bench,needs,updateHud,refresh){
  if(document.getElementById('station-panel'))return;
  const panel=document.createElement('dialog');
  panel.className='settings-sheet';
  panel.id='station-panel';
  panel.setAttribute('aria-labelledby','station-title');
  panel.innerHTML='<form method="dialog"><button class="btn">Done</button></form><h2 id="station-title">Field stations</h2><p>Build at a workbench. Use your kit anywhere. Timers run while you explore.</p><section></section><output role="status"></output>';
  document.body.append(panel);
  const body=panel.querySelector('section'),message=panel.querySelector('output'),bag=inventory.bag;
  const count=k=>k==='apples'?profile.apples:bag[k]||0;
  const list=(items,owned=false)=>Object.entries(items).map(([k,n])=>(owned?count(k)+'/':'')+n+' '+k).join(' + ');
  const afford=cost=>Object.entries(cost).every(([k,n])=>count(k)>=n);
  function add(tag,label){
    const el=document.createElement(tag);
    el.textContent=label;
    body.append(el);
    return el;
  }
  function button(text,enabled,action){
    const b=add('button',text);
    b.className='btn';b.disabled=!enabled;
    b.onclick=()=>{
      if(!panel.open||!b.isConnected)return;
      if(!action()){message.textContent='Make room in your pack. Output stays here until collected.';return;}
      inventory.onResourcesChanged();message.textContent='';draw();
    };
  }
  function draw(){
    body.replaceChildren();
    for(const station of stations){
      const {id,name,requires,cost,recipes}=station,slot=profile.stations[id];
      const act=index=>()=>stationAction(profile,bag,station,index,clock.seconds,bench);
      add('h3',name);
      if(!slot){
        const locked=requires&&!profile.stations[requires];
        add('p',recipes.map(r=>list(r.out)).join(' · '));
        button((locked?'Build Furnace first':bench?'Build':'Workbench required')+' · '+list(cost,true),bench&&!locked&&afford(cost),act('build'));
      }else if(slot.job){
        const {index,end}=slot.job,r=recipes[index],left=Math.max(0,end-clock.seconds);
        add('p',list(r.input)+' + '+list(r.fuel)+' → '+list(r.out));
        const bar=add('progress','');
        bar.max=r.seconds;bar.value=r.seconds-left;
        bar.setAttribute('aria-label',name+' progress');
        button(left?Math.ceil(left)+'s remaining':'Collect '+list(r.out),!left,act('collect'));
      }else{
        recipes.forEach((r,index)=>{
          button(list(r.input)+' + '+list(r.fuel)+' fuel → '+list(r.out)+' · '+duration(profile,r)+'s',afford(price(r)),act(index));
        });
      }
    }
    if(bag.meals)button('Eat meal · +65 food ('+bag.meals+' left)',needs.food<100,()=>{
      if(!bag.meals||needs.food>=100)return false;
      bag.meals--;needs.food=Math.min(100,needs.food+65);updateHud();return true;
    });
  }
  panel.onclose=()=>{panel.remove();refresh();};
  draw();panel.showModal();
}
