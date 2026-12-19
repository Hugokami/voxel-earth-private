import {MERIDIAN_HOUSE_SURVEY,MERIDIAN_HOUSE_SURVEY_REVISION,prepareMeridianHousePlacements} from './meridian-house-placement.js';

const PACK='assets/br_cheminecraft.bin.gz';
const SHOP='glass-verge-shop';
const SITES=Object.freeze(MERIDIAN_HOUSE_SURVEY.map(p=>p.id));
const OPEN_PREFIXES=Object.freeze(SITES.map(id=>'meridian-kit/'+id+'/'));

// Ephemeral capability for the built-in Creative selection. No map-def or
// saved-world marker can grant it and no placement state is serialized.
const shops=new WeakMap();

export function withCreativeMeridianShop(map){
  const apron=map?.creativeApron;
  if(map?.id!=='cheminecraft'||map.packUrl!==PACK||apron?.kind!=='packed'||apron.id!==map.id||
    map.brEntrywaysRevision!=null||map.eastDistrict||map.circuit)return map;
  const copy={...map};
  const profile=[MERIDIAN_HOUSE_SURVEY_REVISION,...SITES,apron.revision,apron.baseHalfX,apron.baseHalfZ,
    apron.halfX,apron.halfZ,map.waterY,map.borderY,map.borderBlock].join('|');
  shops.set(copy,{profile,applied:false});
  return copy;
}

// A previous partial or failed preflight did not install the whole block;
// never treat it as an identical prepared copy on the next launch.
export function sameCreativeMeridianShop(previous,next){
  const a=shops.get(previous),b=shops.get(next);
  return b?!!a?.applied&&a.profile===b.profile:!a;
}

function preflight(chunks,map,siteIds){
  try{
    const result=prepareMeridianHousePlacements(chunks,map,{mode:'creative',enabled:true,siteIds});
    return !result.reason&&result.placed.length===siteIds.length?result:null;
  }catch{
    // Optional scenery must never cause a valid changed pack to fail to load.
    return null;
  }
}

export function applyCreativeMeridianShop(chunks,map){
  const scope=shops.get(map);
  if(!scope)return chunks;
  scope.applied=false;
  const full=preflight(chunks,map,SITES);
  // Keep the already-released Shop when an additional surveyed lot no
  // longer fits. No partially stamped residential batch can leak through.
  const result=full??preflight(chunks,map,[SHOP]);
  const installed=Array.isArray(map.brOpenEntries)?map.brOpenEntries:[];
  const entries=installed.filter(p=>typeof p?.id!=='string'||!OPEN_PREFIXES.some(prefix=>p.id.startsWith(prefix)));
  if(!result){
    if(entries.length!==installed.length)map.brOpenEntries=entries;
    return chunks;
  }
  for(const p of result.portals){
    const width=p.cells.length;
    entries.push({
      id:p.id,x:p.cells.reduce((s,c)=>s+c[0],0)/width,y:p.cells[0][1],
      z:p.cells.reduce((s,c)=>s+c[2],0)/width,nx:p.dx||0,nz:p.dz||0,width,height:p.clearHeight
    });
  }
  // Reuse the verified aperture exemption: the storefront and service door
  // are real open entrances, not sites for a new auto-discovered door leaf.
  map.brOpenEntries=entries;
  scope.applied=!!full;
  return result.chunks;
}
