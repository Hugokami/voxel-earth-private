// Market Run keeps both racing lines on the same supported road and checkpoint course.
export const MARKET_TRACK={
  id:'lantern_market',name:'LANTERN MARKET RUN',
  desc:'A wide outside line or a tight painted inside through the market hairpin. Amber Shift lane at the exit.',
  laps:3,night:true,width:33,railColor:0xe8a96e,
  points:[
    [-139,-123,45],[9,-152,46],[135,-137,46],[174,-79,48],[121,-21,50],
    [20,-6,50],[7,78,53],[-66,149,55],[-182,130,52],[-231,54,48],[-218,-55,46]
  ]
};
export const MARKET_ENTRY=2, MARKET_APEX=3, MARKET_EXIT=4;
const inside=7.55;
export function marketShiftLane(index){
  if(index===1)return {center:6.0,halfWidth:4.45};
  if(index===MARKET_EXIT)return {center:inside,halfWidth:2.80,signature:true};
  if(index===8)return {center:-6.0,halfWidth:4.45};
  return null;
}

const clamp=t=>Math.min(1,Math.max(0,t));
export function marketLine(gates){
  const entry=gates[MARKET_ENTRY].idx,exit=gates[MARKET_EXIT].idx;
  const first=entry-12,last=exit+13;
  const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  return {
    first,last,brake:Math.max(0,first-10),insideHalf:2.8,outsideHalf:4.9,
    offset:i=>{
      const weight=ease((i-first)/(entry-first))*ease((last-i)/(last-exit));
      return {inside:inside*weight,outside:-6.20*weight,weight};
    }
  };
}

export function sectorName(trackId,number){
  if(trackId===MARKET_TRACK.id){
    if(number===MARKET_APEX)return 'Market hairpin';
    if(number===MARKET_EXIT)return 'Lantern exit';
  }
  return 'Sector '+number;
}
