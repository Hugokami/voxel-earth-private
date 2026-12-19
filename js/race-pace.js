// Compare only exact course/car/format and standing-vs-flying starts.
const supported=new Set(['Grand Prix','Time Attack','Endurance','Championship','Hyperloop']);
export const supportsSignatureRacing=format=>format==='Grand Prix'||format==='Time Attack';
const signatureKey=(kind,track,car,format,phase)=>
  typeof track==='string'&&track&&typeof car==='string'&&car
    ? 've_race_signature_1:'+kind+':'+JSON.stringify([track,car,format,phase]) : null;
export function paceKey(track,car,format,lap,rules='classic'){
  const phase=lap||format==='Time Attack'?'flying':'grid';
  if(rules==='signature')return supportsSignatureRacing(format)?signatureKey('pace',track,car,format,phase):null;
  if(!['classic','dash','blink'].includes(rules)||!supported.has(format))return null;
  return [rules==='dash'?'ve_pace_dash_1':rules==='blink'?'ve_pace_blink_1':'ve_pace_1',track,car,format,phase].join(':');
}

export function finishSplits(splits,count){
  const ordered=Array.from({length:count},(_,i)=>splits[(i+1)%count]);
  return validSplits(ordered,count)?ordered:null;
}

export function validSplits(value,count){
  return Array.isArray(value)&&value.length===count&&value.at(-1)>3&&value.at(-1)<3601&&
    Array.from(value).every((time,i)=>Number.isFinite(time)&&time>(i?value[i-1]:0));
}

export function biggestSectorLoss(current,reference){
  if(!current||!validSplits(reference,current.length))return null;
  let sector=0,seconds=0,previous=0;
  for(let i=0;i<current.length;i++){
    const delta=current[i]-reference[i];
    if(delta-previous>seconds){sector=i+1;seconds=delta-previous;}
    previous=delta;
  }
  return {sector,seconds};
}

// Ghost playback is a Time Attack replay even when entered from another result screen.
export function ghostRecordKey(track,car,rules='classic'){
  if(rules==='signature')return signatureKey('ghost',track,car,'Time Attack','flying');
  if(rules==='blink')return 've_ghost_blink_1_'+track+'_'+car;
  if(rules==='dash')return 've_ghost_dash_1_'+track+'_'+car;
  return rules==='classic'?'ve_ghost_1_'+track+'_'+car:null;
}

// Career's existing track + discipline storage can hold the new time without replacing Classic's.
export function careerRaceDiscipline(format,rules='classic'){
  if(rules==='signature')return supportsSignatureRacing(format)?format+' (Signature)':null;
  if(rules==='blink')return format+' (Pixel Blink)';
  return rules==='dash'?format+' (Pixel Dash)':rules==='classic'?format:null;
}
