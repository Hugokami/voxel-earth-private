export const LEGACY_PLAY_BOUNDS=Object.freeze({halfX:496,halfZ:496});
export const METROPOLIS_CREATIVE_BOUNDS=Object.freeze({halfX:640,halfZ:640});
export const PACKED_CREATIVE_MIN_HALF=560;
const packed=new WeakMap();

// The authored apron and the movement fence are different. Do not shrink the
// prior 496-block roam area of a small pack when adding terrain to its edges.
export function creativePlayBounds(map){
  if(!map?.packUrl)return METROPOLIS_CREATIVE_BOUNDS;
  if(!packed.has(map))packed.set(map,Object.freeze({
    halfX:Math.max(PACKED_CREATIVE_MIN_HALF,map.halfX??0),
    halfZ:Math.max(PACKED_CREATIVE_MIN_HALF,map.halfZ??0)
  }));
  return packed.get(map);
}

export const clampPlayAxis=(value,half)=>Math.max(-half,Math.min(half,value));
export const insidePlayBounds=(bounds,x,z,inset=0)=>
  Math.abs(x)<=bounds.halfX-inset&&Math.abs(z)<=bounds.halfZ-inset;

export function allowPlayChunk(bounds,cx,cz,visibleRadius,chunkSize=16){
  if(bounds===LEGACY_PLAY_BOUNDS)return Math.abs(cx)<=35&&Math.abs(cz)<=35;
  // Keep the normal view-radius queue and unload budget, while allowing the
  // local window around a newly reachable edge to finish streaming.
  return Math.abs(cx)<=Math.ceil(bounds.halfX/chunkSize)+visibleRadius&&
    Math.abs(cz)<=Math.ceil(bounds.halfZ/chunkSize)+visibleRadius;
}
