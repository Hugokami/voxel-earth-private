// Garage looks only. Reusable entitlements, not per-use charges or vehicle tuning.
import {vehicleCatalog,ownsVehicle} from './economy-rules.js';

const option=(slot,id,name,price,extra={})=>Object.freeze({slot,id,name,price,...extra});
export const appearanceOptions=Object.freeze({
  paint:Object.freeze([
    option('paint','crimson','Rosso Corsa',0,{hex:0xcc1818,css:'#cc1818'}),
    option('paint','cobalt','Apex Blue',3000,{hex:0x2563eb,css:'#2563eb'}),
    option('paint','solar','Solar Gold',5000,{hex:0xf59e0b,css:'#f59e0b'}),
    option('paint','emerald','Venom Green',3500,{hex:0x10b981,css:'#10b981'}),
    option('paint','violet','Cyber Violet',5500,{hex:0x9333ea,css:'#9333ea'}),
    option('paint','pearl','Glacier White',4000,{hex:0xe2e8f0,css:'#e2e8f0'}),
    option('paint','stealth','Matte Carbon',6500,{hex:0x1e293b,css:'#1e293b'}),
    option('paint','orange','McLaren Papaya',4500,{hex:0xff4d1c,css:'#ff4d1c'})
  ]),
  rims:Object.freeze([
    option('rims','factory','Factory',0),
    option('rims','gold','Gold',6000,{hex:0xe3ad4c}),
    option('rims','graphite','Graphite',3500,{hex:0x343843})
  ]),
  stripe:Object.freeze([
    option('stripe','plain','Plain',0),
    option('stripe','ivory','Ivory',4000),
    option('stripe','carbon','Carbon',4500)
  ])
});
const byId=new Map(Object.values(appearanceOptions).flat().map(v=>[v.id,v]));
const slots=Object.keys(appearanceOptions);
const legacyKeys={paint:'ve_car_paint_v1',rims:'ve_rims',stripe:'ve_stripe'};
export const stockAppearance=Object.freeze({paint:'crimson',rims:'factory',stripe:'plain'});
export const appearanceOption=id=>byId.get(id);
export function appearanceSlotAllowed(vehicleId,slot){
  return typeof vehicleId==='string'&&Object.hasOwn(vehicleCatalog,vehicleId)&&slots.includes(slot)&&
    vehicleId!=='phantom'&&!(Number.isInteger(vehicleCatalog[vehicleId].paint)&&slot==='paint');
}
export function ownsAppearance(kit,id){
  const option=appearanceOption(id);
  const owned=kit?.vehicleAppearance?.owned;
  return Boolean(option&&(option.price===0||Array.isArray(owned)&&owned.includes(id)));
}

export function hydrateVehicleAppearance(kit,storage){
  const previous=kit.vehicleAppearance,version=1;
  const initialized=Number.isSafeInteger(previous?.version)&&previous.version>=version;
  const own=new Set(Array.isArray(previous?.owned)?previous.owned.filter(id=>appearanceOption(id)?.price>0):[]);
  const equipped={...stockAppearance};
  for(const slot of slots){
    let id=previous?.equipped?.[slot];
    if(!initialized){
      // The retired keys only recorded the last applied option, not a purchase history.
      let old=null;
      try{old=storage.getItem(legacyKeys[slot]);}catch{}
      const actual=typeof old==='string'?old.toLowerCase():null;
      const legacy=appearanceOption(actual);
      if(legacy?.slot===slot){id=actual;if(legacy.price>0)own.add(actual);}
    }
    const entry=appearanceOption(id);
    if(entry?.slot===slot&&(entry.price===0||own.has(id)))equipped[slot]=id;
  }
  kit.vehicleAppearance={version,owned:[...own],equipped};
  return kit.vehicleAppearance;
}

export function equippedVehicleAppearance(kit,vehicleId){
  // With no offer ID this is the durable Garage-wide selection, never preview state.
  const eligible=vehicleId===undefined||ownsVehicle(kit,vehicleId);
  const result={...stockAppearance};
  if(!eligible)return result;
  for(const slot of slots){
    if(vehicleId!==undefined&&!appearanceSlotAllowed(vehicleId,slot))continue;
    const id=kit?.vehicleAppearance?.equipped?.[slot];
    if(appearanceOption(id)?.slot===slot&&ownsAppearance(kit,id))result[slot]=id;
  }
  return result;
}

export function appearancePaintHex(selection){
  const option=appearanceOption(selection?.paint);
  return option?.slot==='paint'?option.hex:appearanceOption(stockAppearance.paint).hex;
}
