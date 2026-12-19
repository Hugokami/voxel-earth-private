import {Vector3} from 'three';

// Cosmetic contracts only: authored node (licensed GLB) or exact face on the
// bundled art. Nothing here changes raycasts or projectile collision origins.
export function renderedMuzzle(model,target=new Vector3(),weaponId){
  if(!model||weaponId&&model.userData.visualWeaponId!==weaponId)return null;
  for(let node=model;node;node=node.parent)if(!node.visible)return null;
  const authored=model.getObjectByName('VisualMuzzle')||model.getObjectByName('Muzzle');
  if(authored){authored.getWorldPosition(target);return finite(target)?target:null;}
  const local=model.userData.visualMuzzle??model.userData.tip;
  if(!Array.isArray(local)||local.length!==3||!local.every(Number.isFinite))return null;
  model.localToWorld(target.set(...local));
  return finite(target)?target:null;
}

const finite=p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
export function visibleTraceLength(start,end,direction,max=Infinity){
  if(!start||!end||!finite(start)||!finite(end))return 0;
  const x=end.x-start.x,y=end.y-start.y,z=end.z-start.z;
  // A near impact behind the muzzle has no visible forward trail.
  if(direction&&x*direction.x+y*direction.y+z*direction.z<=.02)return 0;
  const length=Math.hypot(x,y,z);
  return length>.02?Math.min(length,max):0;
}

const traceAxis=new Vector3(),traceTip=new Vector3();
export function placeMuzzleTracer(mesh,start,end,direction,max){
  const length=visibleTraceLength(start,end,direction,max);
  if(!length)return false;
  traceAxis.subVectors(end,start).normalize();
  // One frozen world-space line segment: move/roll the weapon after this
  // sample and neither end of an already emitted tracer will follow it.
  mesh.name='Weapon muzzle streak';
  mesh.scale.z=length;
  mesh.position.copy(start).addScaledVector(traceAxis,length*.5);
  mesh.lookAt(traceTip.copy(start).addScaledVector(traceAxis,length));
  return true;
}

export function visualLaunchOffset(origin,muzzle){
  if(!muzzle||!finite(muzzle))return null;
  return {delta:muzzle.clone().sub(origin),age:0};
}
export function updateLaunchVisual(out,simulation,offset,dt){
  out.copy(simulation);
  if(offset){
    offset.age=Math.min(.065,offset.age+Math.max(0,dt));
    out.addScaledVector(offset.delta,1-offset.age/.065);
  }
  return out;
}
