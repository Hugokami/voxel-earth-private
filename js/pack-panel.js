import {layout,move} from './pack.js';

export function showPack(entries,previous,save,equip,bonus=0){
  if(document.getElementById('field-pack'))return;
  const stock=new Map(entries.map(e=>[e.key,e.qty]));
  const defs=new Map(entries.map(e=>[e.key,e]));
  let pack=layout(stock,previous,bonus),selected=-1,split=false;
  const panel=document.createElement('dialog');
  panel.id='field-pack';panel.className='settings-sheet';
  panel.setAttribute('aria-labelledby','pack-title');
  panel.innerHTML=`<form method="dialog"><button class="btn">Done</button></form>
    <h2 id="pack-title">Pack</h2>
    <div class="pack-tools">
      <input type="search" placeholder="Find an item" aria-label="Find an item">
      <button class="btn">Sort & stack</button>
      <button class="btn">Favorite</button>
      <button class="btn">Split</button>
      <button class="btn">Equip</button>
    </div>
    <p role="status"></p><section aria-label="Storage"></section><details><summary></summary><div></div></details>`;
  document.body.append(panel);
  const [sort,star,half,quick]=panel.querySelectorAll('.pack-tools button');
  const search=panel.querySelector('input'),grid=panel.querySelector('section');
  const note=panel.querySelector('p'),extra=panel.querySelector('details');
  const favorite=k=>pack.favorites.includes(k);
  function persist(){
    save({slots:pack.slots,favorites:pack.favorites});
  }
  function choose(i){
    if(selected<0||selected===i){
      selected=selected===i||!pack.slots[i]?-1:i;
    }else if(move(pack,selected,i,split)){
      selected=-1;persist();
    }else{
      note.textContent='Choose an empty slot or a matching stack with space.';return;
    }
    split=false;draw();
  }
  function draw(){
    const row=pack.slots[selected],item=defs.get(row?.key);
    note.textContent=item?item.name+' · '+row.qty+' of '+item.qty+' · '+(split?'Tap a slot to move half':'Tap another slot to move'):'Select a stack to move it. Favorites sort first.';
    star.disabled=!item;star.textContent=favorite(row?.key)?'Unfavorite':'Favorite';
    half.disabled=!row||row.qty<2;half.setAttribute('aria-pressed',String(split));
    quick.disabled=item?.index==null;
    grid.replaceChildren();
    pack.slots.forEach((stack,i)=>{
      const b=document.createElement('button'),def=defs.get(stack?.key);
      b.title=def?def.name+' × '+stack.qty:'Slot '+(i+1);
      b.setAttribute('aria-label',b.title);
      b.setAttribute('aria-pressed',String(i===selected));
      b.onclick=()=>choose(i);
      if(def){
        b.append(def.icon(stack.qty));
        if(favorite(stack.key))b.classList.add('favorite');
        b.draggable=true;
        b.ondragstart=e=>{selected=i;e.dataTransfer.setData('text/plain',String(i));};
        b.ondragend=()=>draw();
      }
      b.ondragover=e=>e.preventDefault();
      b.ondrop=e=>{e.preventDefault();if(selected>=0)choose(i);};
      grid.append(b);
    });
    extra.hidden=!pack.overflow.length;
    extra.querySelector('summary').textContent='Overflow · '+pack.overflow.length+' types';
    extra.querySelector('div').textContent='Available for crafting and use. Moves into empty slots when you reopen the pack. '+pack.overflow.map(s=>defs.get(s.key).name+' × '+s.qty).join(' · ');
    filter();
  }
  function filter(){
    const q=search.value.trim().toLowerCase();
    for(const b of grid.children)b.classList.toggle('dim',!!q&&!b.title.toLowerCase().includes(q));
  }
  search.oninput=filter;
  sort.onclick=()=>{
    const ordered=entries.slice().sort((a,b)=>favorite(b.key)-favorite(a.key)||a.name.localeCompare(b.name));
    pack=layout(new Map(ordered.map(e=>[e.key,e.qty])),{favorites:pack.favorites},bonus);
    selected=-1;split=false;persist();draw();
  };
  half.onclick=()=>{split=!split;draw();};
  star.onclick=()=>{
    const key=pack.slots[selected].key;
    pack.favorites=favorite(key)?pack.favorites.filter(k=>k!==key):[key,...pack.favorites].slice(0,256);
    persist();draw();
  };
  quick.onclick=()=>{equip(defs.get(pack.slots[selected].key).index);panel.close();};
  panel.onclose=()=>panel.remove();
  draw();panel.showModal();
}
