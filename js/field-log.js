export const chapters=[
  ['First Shelter','Set a bed or a temporary camp.','Under the woven mat is a map stitched in copper thread. All its roads start at the well.'],
  ['Forgotten Paths','Reach a settlement and open the Survey Camp cache.','The surveyors marked a fault line below the village. Their notes mention a second city beneath the roots.'],
  ['Beneath the Earth','Collect a diamond and repair the Copper Relay.','The relay repeats a warning from the north. Two lights must be lit before the ice breaks.'],
  ['Sleeping Guardians','Secure Frost Watch.','In the silence after the last sentry falls, you hear a bell ringing below the water.'],
  ['Broken Sky','Collect both survey crystals and restore the Sunken Observatory.','The stars on the ceiling move into place. A path across the sky begins where the old world ends.'],
  ['Aether Realm','Reach the Aether Isles.','Above the clouds, a second map names the last gate.'],
  ['Final Awakening','Complete the final encounter.','The two halves of the map match. The oldest road leads home.']
];
export function readLog(raw){
  const list=a=>Array.from(new Set((Array.isArray(a)?a:[]).filter(s=>typeof s==='string'&&s.length<=100))).slice(0,512);
  return {hidden:raw?.hidden===true,shelter:raw?.shelter===true,
    notes:typeof raw?.notes==='string'?raw.notes.slice(0,4000):'',
    structures:list(raw?.structures).filter(k=>/^-?\d{1,7},-?\d{1,7}$/.test(k)),resources:list(raw?.resources),recipes:list(raw?.recipes),creatures:list(raw?.creatures)};
}
export function progress(profile){
  const log=profile.log;
  const done=[log.shelter,Object.keys(profile.towns).length>0&&profile.completed.includes('cache'),
    log.resources.includes('diamond')&&profile.completed.includes('relay'),
    profile.completed.includes('watch'),profile.completed.includes('ruins'),
    profile.realms?.includes('aether'),profile.finale];
  let count=0;
  while(done[count])count++;
  return count;
}
export function remember(log,key,value){
  if(!log||!value||log[key].includes(value)||log[key].length>=512)return false;
  log[key].push(value);return true;
}
