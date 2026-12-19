import {hash2} from './world.js';

// Use the same route for the loading camera and the live transport.
export function dropRoute(seed,map){
  const halfX=map?.halfX??340,halfZ=map?.halfZ??340;
  const y=Math.max(115,(map?.maxY??85)+46);
  const angle=hash2(seed,42)*Math.PI*2;
  const u=Math.cos(angle),v=Math.sin(angle);
  const offset=(hash2(seed,118)-.5)*Math.min(140,Math.min(halfX,halfZ)*.42);
  const x=-v*offset,z=u*offset;
  const span=Math.min(390,(halfX-12-Math.abs(x))/Math.max(.001,Math.abs(u)),
                            (halfZ-12-Math.abs(z))/Math.max(.001,Math.abs(v)));
  const at=p=>[x+u*span*(2*p-1),y,z+v*span*(2*p-1)];
  const progress=.08;
  return {start:at(0),end:at(1),entry:at(progress),progress};
}

// Blend only adjacent airborne camera stages. A quick drop to a distant POI
// is deliberately a cut; sweeping across the entire map is more disorienting.
export function dropCameraSeconds(from,to,reduced=false){
  const eject=from==='plane'&&(to==='dive'||to==='chute');
  return eject?(reduced?.30:.56):from==='dive'&&to==='chute'?(reduced?.14:.24):0;
}
export function dropCameraMix(elapsed,duration){
  if(duration<=0)return 1;
  const p=Math.max(0,Math.min(1,elapsed/duration));
  return p*p*(3-2*p);
}
