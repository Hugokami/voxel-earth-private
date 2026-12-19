export const ECONOMY_VERSION=1;
export const FREE_VEHICLE="ferrari458";
export const vehicleCatalog=Object.freeze({
  ferrari458:{name:"Ferrari 458 Italia",price:0,tuneBasis:12000},
  porsche911:{name:"Porsche 911 GT3",price:15000},
  mclaren:{name:"McLaren P1",price:55000},
  aventador:{name:"Lamborghini Aventador",price:100000},
  conceptx:{name:"Hyper Concept X",price:180000},
  eclipse:{name:"Eclipse Concept X",base:"conceptx",price:300000,paint:0xb797f2},
  phantom:{name:"Phantom",price:500000,legacyGrant:false,loaner:false}
});
const known=id=>typeof id==="string"&&Object.hasOwn(vehicleCatalog,id);
const amount=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const digits=new Intl.NumberFormat("en-US");
export const formatCredits=n=>digits.format(amount(n))+" CR";
export const vehiclePrice=id=>known(id)?vehicleCatalog[id].price:null;
export const baseVehicle=id=>known(id)?vehicleCatalog[id].base??id:null;
export const ownsVehicle=(career,id)=>known(id)&&(id===FREE_VEHICLE||Array.isArray(career?.vehiclesOwned)&&career.vehiclesOwned.includes(id));
export function canSelectFleetVehicle(spec,career){
  if(!spec?.id)return false;
  return !known(spec.id)||vehicleCatalog[spec.id].loaner!==false||ownsVehicle(career,spec.id);
}
export const tuneRates=Object.freeze([.15,.25,.4]);
export function vehicleTunePrice(id,level){
  if(!known(id)||!Number.isInteger(level)||!tuneRates[level])return null;
  const offer=vehicleCatalog[id];
  return Math.round((offer.tuneBasis??offer.price)*tuneRates[level]);
}
export function migrateVehicleCatalog(career){
  const owned=new Set(Array.isArray(career.vehiclesOwned)?career.vehiclesOwned.filter(known):[]);
  owned.add(FREE_VEHICLE);
  if(career.vehicleCatalogVersion!==ECONOMY_VERSION){
    const used=new Set([career.fleet?.car,...(career.cars??[]),...Object.keys(career.tunes??{}).filter(id=>career.tunes[id]>0)].
      filter(id=>typeof id==="string").map(id=>id.toLowerCase()));
    for(const [id,offer] of Object.entries(vehicleCatalog)){
      if(!offer.base&&offer.legacyGrant!==false&&(used.has(id)||used.has(offer.name.toLowerCase())))owned.add(id);
    }
    career.vehicleCatalogVersion=ECONOMY_VERSION;
  }
  for(const [id,offer] of Object.entries(vehicleCatalog)){
    if(offer.loaner!==false||owned.has(id))continue;
    // A flagship added after the legacy catalog cannot already have a paid tune or a valid equipped slot.
    if(career.fleet?.car===id)career.fleet.car=FREE_VEHICLE;
    if(career.tunes&&Object.hasOwn(career.tunes,id))delete career.tunes[id];
  }
  career.vehiclesOwned=[...owned];
  if(!owned.has(career.vehicleSelected)||baseVehicle(career.vehicleSelected)!==career.fleet?.car){
    career.vehicleSelected=owned.has(career.fleet?.car)?career.fleet.car:FREE_VEHICLE;
  }
}
export function soloVehicleSpec(spec,career){
  const equipped=career.vehicleSelected;
  const id=baseVehicle(equipped)===spec?.id&&ownsVehicle(career,equipped)?equipped:spec?.id;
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
