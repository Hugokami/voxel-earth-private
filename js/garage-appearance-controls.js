import {ownsVehicle,formatCredits} from './economy-rules.js';
import {appearanceOptions,appearanceOption,appearanceSlotAllowed,equippedVehicleAppearance,ownsAppearance} from './vehicle-appearance.js';

const labels={paint:'Paint',rims:'Rims',stripe:'Stripes'};
export function garageAppearanceModel(kit,vehicleId,previewId,credits){
  const eligible=ownsVehicle(kit,vehicleId);
  const equipped=equippedVehicleAppearance(kit,vehicleId),selected=eligible?appearanceOption(previewId):null;
  const active=selected&&appearanceSlotAllowed(vehicleId,selected.slot)?selected:null;
  const look=active?{...equipped,[active.slot]:active.id}:equipped;
  const options=Object.entries(appearanceOptions).filter(([slot])=>appearanceSlotAllowed(vehicleId,slot));
  const price=active&&!ownsAppearance(kit,active.id)?active.price:0;
  return {eligible,options,equipped,active,look,price,affordable:price<=credits};
}

export function renderGarageAppearance(wrap,{kit,vehicleId,credits,previewId,unavailable=false,receipt='',cooldown=0,onPreview,onApply}){
  const doc=wrap.ownerDocument,model=garageAppearanceModel(kit,vehicleId,previewId,credits);
  if(!model.options.length){wrap.style.display='none';return model;}
  const panel=doc.createElement('section');panel.className='garage-appearance';panel.setAttribute('aria-label','Vehicle appearance');
  const title=doc.createElement('strong');title.textContent='Vehicle appearance';panel.append(title);
  const note=doc.createElement('p');note.className='garage-appearance-note';
  note.textContent=unavailable?'Appearance saving is unavailable.':model.eligible?
    'Preview for free. Unlock a look once and reuse it on eligible cars.':'Buy this car to equip or unlock its appearance options.';
  panel.append(note);wrap.append(panel);
  if(unavailable||!model.eligible)return model;
  const fields=doc.createElement('div');fields.className='garage-appearance-fields';
  for(const [slot,offers] of model.options){
    const label=doc.createElement('label'),select=doc.createElement('select');
    select.id='gar-appearance-'+slot;label.htmlFor=select.id;label.textContent=labels[slot];
    for(const item of offers){
      const node=doc.createElement('option');node.value=item.id;
      const state=item.id===model.equipped[slot]?'Equipped':!item.price?'Free':ownsAppearance(kit,item.id)?'Owned':formatCredits(item.price);
      node.textContent=item.name+' · '+state;select.append(node);
    }
    select.value=model.look[slot];
    select.onchange=()=>onPreview?.(select.value,slot);
    label.append(select);fields.append(label);
  }
  const chip=doc.createElement('span');chip.className='garage-appearance-chip';chip.setAttribute('aria-hidden','true');
  chip.style.background=appearanceOption(model.look.paint)?.css??'#cc1818';
  if(model.options.some(([slot])=>slot==='paint'))fields.append(chip);
  panel.append(fields);
  const actions=doc.createElement('div');actions.className='garage-appearance-actions';
  const status=doc.createElement('output');status.id='gar-appearance-status';status.setAttribute('role','status');status.className='cr-receipt';
  status.textContent=receipt||(!model.active?'Choose a look to preview it.':model.active.id===model.equipped[model.active.slot]?
    model.active.name+' equipped.':model.affordable?'Preview only · not equipped.':'Preview only · insufficient CR.');
  if(model.active&&model.active.id!==model.equipped[model.active.slot]){
    const buy=doc.createElement('button');buy.type='button';buy.id='gar-appearance-apply';buy.className='inv-act';
    buy.textContent=model.price?'Unlock & equip · '+formatCredits(model.price):'Equip '+model.active.name;
    buy.disabled=!model.affordable||cooldown>0;
    if(cooldown>0&&model.affordable)setTimeout(()=>{if(buy.isConnected)buy.disabled=false;},Math.ceil(cooldown));
    buy.onclick=()=>{if(!buy.disabled)onApply?.(model.active,model.price,buy);};
    actions.append(buy);
  }
  actions.append(status);panel.append(actions);
  return model;
}

