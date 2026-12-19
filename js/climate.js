import {hash2,noise2} from './world.js';

export const skies=['Clear','Rain','Thunder','Snow','Fog','Overcast','Sandstorm','Natural'];
export function restoreClimate(data,survival){
  const saved=data?.climate;
  const mode=survival?'Natural':skies.includes(saved?.mode)?saved.mode:
    data?.raining?'Rain':data?.options?.weather==='Natural'?'Natural':'Clear';
  return {mode,seconds:Number.isFinite(saved?.seconds)&&saved.seconds>=0?saved.seconds:0,
    cover:Number.isFinite(saved?.cover)?Math.max(0,Math.min(1,saved.cover)):data?.raining?1:0};
}
export function forecast(seed,seconds,x,z,biome){
  const front=Math.floor(seconds/165);
  if(!front)return 'Clear';
  const pressure=hash2((seed??0)+front,697)*.72+noise2(x/420+front,z/420)*.28;
  if(pressure<.42)return 'Clear';
  if(pressure<.51)return 'Fog';
  if(pressure<.67)return 'Overcast';
  if(/SNOW|FROZEN|ICE/.test(biome))return 'Snow';
  if(/DESERT|DUNE/.test(biome))return 'Sandstorm';
  return pressure>.84?'Thunder':'Rain';
}
export function advanceClimate(clock,seed,dt,x,z,biome,season){
  const was=clock.seconds;
  clock.seconds+=dt;
  let kind=clock.mode==='Natural'?forecast(seed,clock.seconds,x,z,biome):clock.mode;
  if(clock.mode==='Natural'){
    if(season==='Spring'&&kind==='Overcast'&&!/DESERT|DUNE|SNOW|ICE/.test(biome))kind='Rain';
    if(season==='Winter'&&['Rain','Thunder','Overcast'].includes(kind)&&!/DESERT|DUNE/.test(biome))kind='Snow';
  }
  const target=kind==='Clear'?0:kind==='Overcast'?.55:1;
  clock.cover+=(target-clock.cover)*(1-Math.exp(-dt*.7));
  return {kind,wet:kind==='Rain'||kind==='Thunder',particles:['Rain','Snow','Thunder','Sandstorm'].includes(kind),
    thunder:kind==='Thunder'&&Math.floor(was/17)!==Math.floor(clock.seconds/17)};
}
