export const ECONOMY_VERSION=2;
export const FREE_VEHICLE="ferrari458";
export const vehicleCatalog=Object.freeze({
  ferrari458:{name:"Ferrari 458 Italia",price:0,tuneBasis:12000},
  porsche911:{name:"Porsche 911 GT3",price:15000},
  mclaren:{name:"McLaren P1",price:55000},
  mclarenGold:{name:"McLaren P1 Gold Edition",base:"mclaren",price:75000,paint:0xf59e0b},
  aventador:{name:"Lamborghini Aventador",price:100000},
  conceptx:{name:"Hyper Concept X",price:180000},
  eclipse:{name:"Eclipse Concept X",base:"conceptx",price:300000,paint:0xb797f2},
  phantom:{name:"Phantom",price:500000}
});
export const collectorVehicleOffers=baseId=>Object.entries(vehicleCatalog).filter(([,offer])=>offer.base===baseId);
const known=id=>typeof id==="string"&&Object.hasOwn(vehicleCatalog,id);
const amount=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const digits=new Intl.NumberFormat("en-US");
export const formatCredits=n=>digits.format(amount(n))+" CR";
export const vehiclePrice=id=>known(id)?vehicleCatalog[id].price:null;
export const baseVehicle=id=>known(id)?vehicleCatalog[id].base??id:null;
export const ownsVehicle=(career,id)=>known(id)&&(id===FREE_VEHICLE||Array.isArray(career?.vehiclesOwned)&&career.vehiclesOwned.includes(id));
// A collector edition can reuse its chassis only while equipped; it never unlocks the basic Garage offer.
export function equippedVehicleId(spec,career){
  const id=spec?.id,selected=career?.vehicleSelected;
  if(!known(id))return null;
  if(selected!==id&&baseVehicle(selected)===id&&ownsVehicle(career,selected))return selected;
  return ownsVehicle(career,id)?id:null;
}
export const canSelectFleetVehicle=(spec,career)=>equippedVehicleId(spec,career)!==null;
export const fleetVehicleLabel=(spec,career)=>{
  const id=equippedVehicleId(spec,career);
  return id&&id!==spec.id?vehicleCatalog[id].name:spec?.name;
};
export const tuneRates=Object.freeze([.15,.25,.4]);
export function vehicleTunePrice(id,level){
  if(!known(id)||!Number.isInteger(level)||!tuneRates[level])return null;
  const offer=vehicleCatalog[id];
  return Math.round((offer.tuneBasis??offer.price)*tuneRates[level]);
}
export function migrateVehicleCatalog(career){
  const owned=new Set(Array.isArray(career.vehiclesOwned)?career.vehiclesOwned.filter(known):[]);
  const purchased=new Set(Array.isArray(career.vehiclePurchaseIds)?career.vehiclePurchaseIds.filter(id=>known(id)&&vehiclePrice(id)>0):[]);
  // v1 stored already purchased and usage-granted IDs together. Keep them to avoid charging twice.
  // Eclipse/Phantom never had usage grants and can be recognized as older purchases.
  if(career.vehicleCatalogVersion!==ECONOMY_VERSION){
    for(const id of ["eclipse","phantom"])if(owned.has(id))purchased.add(id);
  }
  owned.add(FREE_VEHICLE);
  for(const id of purchased)owned.add(id);
  career.vehiclesOwned=[...owned];
  career.vehiclePurchaseIds=[...purchased];
  career.vehicleCatalogVersion=ECONOMY_VERSION;
  const equipped=career.fleet?.car;
  if(owned.has(career.vehicleSelected)&&baseVehicle(career.vehicleSelected)===equipped)return;
  career.vehicleSelected=owned.has(equipped)?equipped:FREE_VEHICLE;
  if(equipped&&!owned.has(equipped))career.fleet.car=FREE_VEHICLE;
  // Preserve dormant tune levels, old records and cosmetics. Tuning still checks ownership.
}
export function soloVehicleSpec(spec,career){
  const id=equippedVehicleId(spec,career);
  const level=ownsVehicle(career,id)?Math.min(3,amount(career.tunes?.[id])):0;
  if(!level||!spec)return spec;
  return {...spec,topSpeed:spec.topSpeed*(1+.02*level),accel:spec.accel*(1+.05*level),
    statAcc:Math.round(spec.statAcc*(1+.05*level))};
}

let receiptSerial=0;
export const newEconomyReceipt=()=>globalThis.crypto?.randomUUID?.()??"local-"+Date.now().toString(36)+"-"+(++receiptSerial);
export const validReceipt=id=>typeof id==="string"&&/^[a-z0-9-]{8,64}$/i.test(id);
export function matchCredits(event){
  if(!event||event.finished!==true||!validReceipt(event.receipt)||!Number.isInteger(event.rank)||event.rank<1)return 0;
  const race=event.mode==="race",br=event.mode==="br";
  if(!race&&!br)return 0;
  if(!Number.isFinite(event.time)||event.time<0||event.rank>(race?8:30))return 0;
  if(race){
    // Checkpoint completion belongs to the race controller; overall elapsed guards a spawn/reset finish.
    if(event.time<5)return 0;
    if(event.solo)return event.time<35?800:1000;
    return 1000+(event.rank===1?250:event.rank===2?150:event.rank===3?75:0);
  }
  if(event.combat!==true||!Number.isFinite(event.combatTime)||event.combatTime<0)return 0;
  const kills=amount(event.kills);
  const full=event.rank===1||event.combatTime>=75||kills>=2||event.rank<=10&&event.combatTime>=30;
  if(!full)return event.combatTime>=18||kills>=1?400:0;
  return 1000+(event.rank===1?250:event.rank<=3?125:event.rank<=10?50:0)+Math.min(kills,5)*20;
}
