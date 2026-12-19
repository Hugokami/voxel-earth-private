// Keep the world frozen. Only the viewing camera can move after a final death.
export function createSpectator({camera,position,menu,backup}){
  const overlay=document.createElement('dialog');
  overlay.id='spectator';
  overlay.innerHTML=`<strong>Hardcore · Spectator</strong> <span>Drag to look around</span>
    <button class="btn" data-dir="1">Forward</button><button class="btn" data-dir="-1">Back</button>
    <button class="btn" id="spectator-backup">Export</button><button class="btn" id="spectator-menu">Menu</button>`;
  document.body.append(overlay);
  overlay.querySelector('#spectator-menu').onclick=menu;
  overlay.querySelector('#spectator-backup').onclick=backup;
  overlay.oncancel=e=>e.preventDefault();
  let yaw=0,pitch=-.3,dir=0,drag=null;
  camera.position.copy(position);
  camera.position.y+=5;
  camera.fov=68;camera.updateProjectionMatrix();
  overlay.onpointerdown=e=>{
    if(e.target.dataset.dir){
      dir=Number(e.target.dataset.dir);e.target.setPointerCapture(e.pointerId);
    }else if(e.target===overlay){
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
      overlay.setPointerCapture(e.pointerId);
    }
  };
  overlay.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    yaw-=(e.clientX-drag.x)*.005;
    pitch=Math.max(-1.5,Math.min(1.5,pitch-(e.clientY-drag.y)*.005));
    drag.x=e.clientX;drag.y=e.clientY;
  };
  overlay.onpointerup=overlay.onpointercancel=e=>{
    if(e.pointerId===drag?.id)drag=null;
    else dir=0;
  };
  overlay.showModal();
  return dt=>{
    camera.rotation.set(pitch,yaw,0,'YXZ');
    camera.translateZ(-dir*dt*13);
    camera.position.y=Math.max(2,Math.min(350,camera.position.y));
  };
}
