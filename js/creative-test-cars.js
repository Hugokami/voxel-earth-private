import {ownsVehicle,soloVehicleSpec,vehicleCatalog} from './economy-rules.js';

// Show each offer rather than just each chassis. Eclipse borrows Concept X's
// geometry, but always gets the edition's actual name and finish in Creative.
export function creativeCarOffers(fleet){
  return fleet.flatMap(stock=>{
    const base={id:stock.id,name:stock.name,rank:stock.rank,stock};
    if(stock.id!=='conceptx')return [base];
    const {name,paint}=vehicleCatalog.eclipse;
    return [base,{...base,id:'eclipse',name,paint}];
  });
}

export function creativeCarSpec(offer,kit,allowSoloTune){
  const {id,stock}=offer;
  if(!allowSoloTune||id==='phantom'||!ownsVehicle(kit,id))return stock;
  return soloVehicleSpec(stock,{...kit,vehicleSelected:id});
}

// The Garage can launch a fresh quick map only from the lobby. A live Creative
// trial uses that same world; nothing is bought/equipped and no saved URL changes.
export function garageCreativeTrialRoute(offers,id,ownership,{started=false,savedSession=false,creativeFoot=false,transitioning=false}={}){
  if(transitioning||typeof id!=='string'||!id||ownsVehicle(ownership,id))return null;
  const index=offers.findIndex(offer=>offer.id===id);
  if(index<0)return null;
  if(!started)return savedSession?null:{kind:'picker',index,offer:offers[index]};
  return creativeFoot?{kind:'world',index,offer:offers[index]}:null;
}
