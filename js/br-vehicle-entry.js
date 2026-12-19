const typeLabels={car:'car',plane:'plane',heli:'helicopter',tank:'tank',boat:'boat'};

export function canOfferBrVehicle(match,state){
  return match?.active===true&&match.phase==='combat'&&Boolean(state.started)&&!state.loading&&
    !state.invOpen&&state.mode==='foot';
}

export function brVehicleEntryLabel(vehicle){
  const name=typeof vehicle.name==='string'?vehicle.name.trim():'';
  return 'Enter '+(name||typeLabels[vehicle.type]||'vehicle');
}

// Display at most one target. On activation the same resolver must return that
// exact vehicle again, so a moved/destroyed target cannot enter a different one.
export function createBrVehicleEntry({button,label,key,available,nearest,enter,readKey}){
  let offered=null;
  function clear(){
    offered=null;
    if(!button.hidden)button.hidden=true;
  }
  function update(){
    const vehicle=available()?nearest():null;
    if(!vehicle){clear();return;}
    offered=vehicle;
    const name=brVehicleEntryLabel(vehicle),shortcut=readKey();
    if(label.textContent!==name)label.textContent=name;
    if(key.textContent!==shortcut)key.textContent=shortcut;
    const hideShortcut=!shortcut;
    if(key.hidden!==hideShortcut)key.hidden=hideShortcut;
    if(button.hidden)button.hidden=false;
  }
  function activate(event){
    event.preventDefault();
    event.stopPropagation();
    const vehicle=offered;
    const current=vehicle&&available()?nearest():null;
    clear();
    if(current===vehicle&&vehicle)enter(vehicle);
  }
  button.addEventListener('pointerdown',event=>{
    event.stopPropagation();
    if(event.pointerType==='mouse')event.preventDefault();
  });
  button.addEventListener('click',activate);
  return {clear,update};
}
