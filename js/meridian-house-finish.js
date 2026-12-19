// Opaque real voxel privacy glass in only the four authored Meridian house kits.
// No new material pass, texture fetch, pane mesh, alpha or depth override.
export const HOUSE_FROST_KIND=7,HOUSE_FROST_TAG=-29;
export const meridianHouseFrostFragment='if(vLand.w< '+(HOUSE_FROST_TAG+.5).toFixed(1)+'){'+
  'vec3 normal=normalize(vWorldNorm);'+
  'vec3 view=normalize(cameraPosition-vWorldPos);'+
  'float grazing=1.-clamp(abs(dot(normal,view)),0.,1.);'+
  'float frame=smoothstep(.455,.49,abs(fract(vLand.x*4.95)-.5));'+
  'float wash=smoothstep(.14,.48,fract((vWorldPos.y-1.)*.2));'+
  'vec3 tint=mix(vec3(.16,.25,.31),vec3(.32,.45,.51),wash);'+
  'tint=mix(tint,vec3(.45,.56,.61),grazing*grazing*.32);'+
  'diffuseColor.rgb*=mix(tint,vec3(.073,.105,.13),frame)*vLand.z;'+
'}';
