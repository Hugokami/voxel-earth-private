import * as T from 'three';

const SENS_KEY = 've_aim_sens';
let aimSens = 0.35;
try {
  const saved = Number(localStorage.getItem(SENS_KEY));
  if (Number.isFinite(saved) && saved >= 0.1 && saved <= 1.5) aimSens = saved;
} catch {}
export function getAimSensitivity() { return aimSens; }
export function setAimSensitivity(v) {
  aimSens = Math.max(0.1, Math.min(1.5, Number(v) || 0.35));
  try { localStorage.setItem(SENS_KEY, String(aimSens)); } catch {}
  return aimSens;
}

export function reticle(node,pad,onLook=null,dragAim=true,onPress=null){
  const point=new T.Vector2(),caster=new T.Raycaster();
  let held=false,mouse=false,queued=false;
  let pointerId=null,offsetX=0,offsetY=0;
  function put(u,v){
    if(onLook){ point.set(0,0); node.style.left='50%'; node.style.top='50%'; return; }
    point.set(T.MathUtils.clamp(u,-.97,.97),T.MathUtils.clamp(v,-.94,.94));
    node.style.left=(point.x+1)*50+'%';
    node.style.top=(1-point.y)*50+'%';
  }
  pad.addEventListener('pointerdown',(e)=>{
    e.stopPropagation();
    e.preventDefault();
    if(pointerId!==null)return;
    pointerId=e.pointerId;
    pad.setPointerCapture?.(pointerId);
    held=true;
    queued=onPress?.(false)!==true;
    pad.classList.add('held');
  });
  pad.addEventListener('pointermove',e=>{
    if(!dragAim||e.pointerId!==pointerId||!onLook)return;
    const bounds=pad.getBoundingClientRect(),radius=bounds.width*.34;
    const x=(e.clientX-bounds.left-bounds.width*.5)/radius,y=(e.clientY-bounds.top-bounds.height*.5)/radius;
    const magnitude=Math.hypot(x,y);
    const strength=Math.min(1,Math.max(0,(magnitude-.10)/.90));
    offsetX=magnitude?strength*x/magnitude:0;
    offsetY=magnitude?strength*y/magnitude:0;
    pad.style.setProperty('--aim-x',offsetX*13+'px');
    pad.style.setProperty('--aim-y',offsetY*13+'px');
  });
  const endHold=()=>{
    held=false;
    pointerId=null;offsetX=offsetY=0;
    pad.style.removeProperty('--aim-x');pad.style.removeProperty('--aim-y');
    pad.classList.remove('held');
  };
  for(const evt of ['pointerup','pointercancel','lostpointercapture']){
    pad.addEventListener(evt,e=>{
      if(e.pointerId!==pointerId)return;
      if(evt!=='pointerup'){queued=false;onPress?.(true);}
      endHold();
    });
  }
  function release(){
    mouse=queued=false;
    if(pointerId!==null&&pad.hasPointerCapture?.(pointerId))pad.releasePointerCapture(pointerId);
    endHold();
  }
  function reset(){release();put(0,0);}
  function advance(dt){if(dragAim&&held&&onLook)onLook(offsetX*dt*aimSens*4,offsetY*dt*aimSens*4);}
  function ray(camera){
    camera.updateMatrixWorld();
    caster.setFromCamera(point,camera);
    return caster.ray;
  }
  const isHeld=()=>mouse||held||pad.classList.contains('held');
  function pressed(){
    const active=queued||isHeld();
    queued=false;
    return active;
  }
  function move(e){put(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);}
  function down(e){move(e);mouse=queued=true;}
  function up(){mouse=false;}
  reset();
  return {advance,release,reset,pressed,held:isHeld,ray,down,up,move};
}

// Intersect the displayed characters themselves. A miss stays a miss.
export function pickCharacter(ray,actors,range,rootOf){
  const caster=new T.Raycaster(ray.origin,ray.direction,0,range);
  let hit;
  for(const actor of actors){
    const root=rootOf(actor);
    if(!root||!root.visible)continue;
    root.updateWorldMatrix(true,true);
    const items=caster.intersectObject(root,true);
    const first=items.find(({object})=>{
      if(!object.isMesh)return false;
      for(let node=object;node;node=node.parent){
        if(!node.visible)return false;
        if(node===root)return true;
      }
      return false;
    });
    if(first&&first.distance<caster.far){
      hit={actor,point:first.point};
      caster.far=first.distance;
    }
  }
  return hit;
}
