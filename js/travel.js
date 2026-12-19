import {atlas,paintTerrain} from './atlas.js';
import {award} from './profile.js';
export function createTravelMap({ realm=()=>null, landmarks, villages=()=>[], stops, terrain, fleet, warp, releaseControls, initial,onChange,storageKey = 've_navigation_v1' }) {
  const byId = id => document.getElementById(id);
  const dialog = byId('travel-map'), plot = byId('map-plot'), select = byId('map-dest');
  plot.classList.toggle('with-rail',stops.length>0);
  let saved=initial;
  if(!saved)try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  const discovered = new Set(Array.isArray(saved?.places) ? saved.places : []);
  const maps={...saved?.maps};
  let layer=realm()?.id??'home';
  const home=atlas(saved);
  maps.home={...home.serialize(),pin:home.pin};
  let book=atlas(maps[layer]);
  let pin=book.pin,zoom=1,center=null,lastPaint='';
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=64;plot.prepend(canvas);
  const bar=document.createElement('div');bar.className='map-actions map-tools';
  bar.innerHTML='<button id="map-in" aria-label="Zoom in">+</button><button id="map-out" aria-label="Zoom out">−</button><button id="map-me">Locate</button><button id="map-all">Fit all</button><button id="map-fog">Fog</button>';
  plot.before(bar);
  const tools=document.createElement('div');tools.className='map-actions map-tools';
  tools.innerHTML='<input id="pin-name" placeholder="Name this spot" aria-label="Pin name" maxlength="40"><button id="pin-save">Save pin</button><button id="pin-remove">Remove pin</button><button id="pin-warp">Travel here</button>';
  dialog.append(tools);
  const input=byId('pin-name');
  byId('pin-warp').hidden=!warp;
  byId('map-in').onclick=()=>{center??=pin??player;zoom=Math.min(64,zoom*2);draw();};
  byId('map-out').onclick=()=>{zoom=Math.max(1,zoom/2);if(zoom===1)center=null;draw();};
  byId('map-me').onclick=()=>{center=player;zoom=Math.max(4,zoom);draw();};
  byId('map-all').onclick=()=>{zoom=1;center=null;draw();};
  byId('map-fog').onclick=()=>{book.toggle();lastPaint='';persist();draw();};
  byId('pin-save').onclick=()=>{
    try{setPin(book.add(pin??player,input.value));input.value='';}
    catch(e){byId('map-status').textContent=e.message;}
  };
  byId('pin-remove').onclick=()=>{if(book.remove(pin))setPin(null);};
  byId('pin-warp').onclick=async()=>{
    const dest=pin;
    if(!dest||!warp)return;
    byId('pin-warp').disabled=true;
    try{await warp(dest,()=>dialog.open&&pin===dest);if(dialog.open&&pin===dest)dialog.close();}
    catch(e){byId('map-status').textContent=e.message;}
    finally{byId('pin-warp').disabled=!pin;}
  };
  let player = { x: 0, z: 0 }, job = null, field = null, bounds, destinations = [];
  function persist() {
    maps[layer]={...book.serialize(),pin};
    const next={...maps.home,places:[...discovered],maps};
    onChange?.(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
  }
  function setPin(point) {
    pin = point && {x: point.x, z: point.z, name: point.name};
    if(zoom>1&&pin)center=pin;
    persist();
    if(dialog.open)draw();
  }
  function marker(point, kind) {
    if(point.x<bounds.x||point.z<bounds.z||point.x>bounds.x+bounds.w||point.z>bounds.z+bounds.h)return;
    const el = document.createElement(kind === 'player' || kind === 'pin' ? 'span' : 'button');
    el.className = 'map-marker ' + kind;
    el.title = point.name || 'You';
    el.style.left = (100 * (point.x - bounds.x) / bounds.w) + '%';
    el.style.top = (100 * (point.z - bounds.z) / bounds.h) + '%';
    if (el.tagName === 'BUTTON') {
      el.setAttribute('aria-label', point.name);
      el.onclick = e => { e.stopPropagation(); setPin(point); };
    }
    plot.append(el);
  }
  function draw() {
    plot.querySelectorAll('.map-marker').forEach(el => el.remove());
    const vehicles=fleet();
    const r=realm();
    const local=p=>Math.hypot(p.x-r.x,p.z-r.z)<160;
    destinations = r?[{name:'Return gate',x:r.x,z:r.z+4},{name:r.landmark,x:r.x,z:r.z-72},...book.pins.filter(local),...book.recent.filter(local)]:[...book.pins,...book.recent,...vehicles,...villages(),...landmarks.filter(p => discovered.has(p.name)), ...stops, ...(job ? [job] : []), ...(field ? [field] : [])];
    const all = [...destinations, player, ...(pin ? [pin] : [])];
    const xs = all.map(p => p.x), zs = all.map(p => p.z);
    const w = Math.max(...xs) - Math.min(...xs) + 400, h = Math.max(...zs) - Math.min(...zs) + 400;
    const scale = Math.max(w / plot.clientWidth, h / plot.clientHeight);
    bounds = {w: scale * plot.clientWidth/zoom, h: scale * plot.clientHeight/zoom};
    bounds.x = (Math.min(...xs) + Math.max(...xs) - bounds.w) / 2;
    bounds.z = (Math.min(...zs) + Math.max(...zs) - bounds.h) / 2;
    if(center){bounds.x=center.x-bounds.w/2;bounds.z=center.z-bounds.h/2;}
    const stamp=JSON.stringify(bounds);
    if(stamp!==lastPaint){paintTerrain(canvas,bounds,terrain,book);lastPaint=stamp;}
    byId('map-fog').textContent=book.fog?'Fog on':'Fog off';
    byId('map-fog').setAttribute('aria-pressed',String(book.fog));
    const axisX = 100 * (84 - bounds.x) / bounds.w;
    const axisZ = 100 * (84 - bounds.z) / bounds.h;
    plot.style.setProperty('--rail-x', axisX + '%');
    plot.style.setProperty('--rail-z', axisZ + '%');
    const selected = select.value;
    select.replaceChildren();
    for (const point of destinations) {
      const kind = book.pins.includes(point)?'saved':book.recent.includes(point)?'recent':vehicles.includes(point)?'vehicle':point === job || point === field ? 'job' : stops.includes(point) ? 'station' : 'landmark';
      select.add(new Option(kind + ' · ' + point.name, JSON.stringify([kind,point.name,point.x,point.z])));
      if(kind!=='recent')marker(point,kind);
    }
    if (Array.from(select.options).some(o => o.value === selected)) select.value = selected;
    marker(player, 'player');
    if (pin) marker(pin, 'pin');
    byId('map-status').textContent = pin ? 'Waypoint · ' + pin.name : 'Tap the map or choose a destination.';
    byId('map-clear').disabled = !pin;
    byId('map-pin').disabled=!destinations.length;
    byId('pin-remove').disabled=!book.pins.some(p=>p.name===pin?.name&&p.x===pin.x&&p.z===pin.z);
    byId('pin-warp').disabled=!pin;
  }
  byId('open-map').onclick = e => {
    e.stopPropagation(); releaseControls();
    if (document.pointerLockElement) document.exitPointerLock();
    dialog.showModal(); draw();
  };
  byId('close-map').onclick = () => dialog.close();
  byId('map-pin').onclick = () => setPin(destinations[select.selectedIndex]);
  byId('map-clear').onclick = () => setPin(null);
  plot.onclick = e => {
    const rect = plot.getBoundingClientRect();
    const x = Math.round(bounds.x + (e.clientX - rect.left) / rect.width * bounds.w);
    const z = Math.round(bounds.z + (e.clientY - rect.top) / rect.height * bounds.h);
    setPin({x,z,name: x + ', ' + z});
  };
  window.addEventListener('resize', () => { if (dialog.open) draw(); });
  onChange?.({...maps.home,places:[...discovered],maps});
  function switchMap(){
    layer=realm()?.id??'home';
    book=atlas(maps[layer]);pin=book.pin;zoom=1;center=null;lastPaint='';
    job=field=null;
    persist();
  }
  return { switchMap,track:setPin, update(x,z,yaw,stage,incident=null) {
    if(book.visit(x,z)){if(book.fog)lastPaint='';persist();}
    if(pin&&Math.hypot(x-pin.x,z-pin.z)<8&&book.arrive(pin))persist();
    player = {x,z};
    const oldJob = job?.name, oldField=field?.name;
    if(field&&field.name!==incident?.name&&pin?.name===field.name&&pin.x===field.x&&pin.z===field.z)setPin(null);
    field=incident;
    job = stage === 'repair' ? {name:'Repair the pier',x:93,z:20} :
      stage === 'sail' ? {name:'Harbor buoy',x:116,z:20} : null;
    let changed = oldJob !== job?.name || oldField!==field?.name;
    for (const p of landmarks) {
      if (!discovered.has(p.name) && Math.hypot(x-p.x,z-p.z) <= 70) {
        discovered.add(p.name); award('landmark'); persist(); changed = true;
      }
    }
    if (dialog.open && changed) draw();
    const target = pin || field || job;
    let cue = '';
    if (target) {
      const dx = target.x-x, dz = target.z-z, dist = Math.hypot(dx,dz);
      const angle = Math.atan2(dx,-dz) + yaw;
      const arrows = ['↑','↗','→','↘','↓','↙','←','↖'];
      cue = dist < 8 ? 'Arrived' : arrows[(Math.round(angle/(Math.PI/4))+8)%8] + ' ' + Math.round(dist) + 'm';
    }
    const cueEl = byId('nav-cue');
    if (cueEl.textContent !== cue) cueEl.textContent = cue;
    return target;
  }};
}
