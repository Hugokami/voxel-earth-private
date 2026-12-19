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
