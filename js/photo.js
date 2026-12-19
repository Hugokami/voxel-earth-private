import * as T from 'three';

// Render the frozen scene to a bounded linear target. Depth is reconstructed
// from the camera projection so focus distances stay in world units.
function lens(renderer,scene,view){
  const size=renderer.getDrawingBufferSize(new T.Vector2());
  const ratio=Math.min(1,Math.sqrt(4000000/(size.x*size.y)),4096/Math.max(size.x,size.y));
  const w=Math.max(1,Math.floor(size.x*ratio)),h=Math.max(1,Math.floor(size.y*ratio));
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const target=new T.WebGLRenderTarget(w,h,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
    depthTexture:new T.DepthTexture(w,h),samples:0});
  const uniforms={
    frame:{value:target.texture},depthMap:{value:target.depthTexture},
    pixel:{value:new T.Vector2(1/w,1/h)},limits:{value:new T.Vector2(view.near,view.far)},
    focusDist:{value:12},blurSize:{value:0},grade:{value:new T.Vector3(1,1,1)},ev:{value:1}
  };
  const effect=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D frame,depthMap;
      uniform vec2 pixel,limits;
      uniform float focusDist,blurSize,ev;
      uniform vec3 grade;
      void main(){
        float n=limits.x,f=limits.y,d=texture2D(depthMap,v).r;
        float z=n*f/(f-d*(f-n));
        float radius=blurSize*min(1.,abs(z-focusDist)/max(0.1,z));
        vec3 c=texture2D(frame,v).rgb;
        if(radius>.45){
          for(int i=1;i<17;i++){
            float a=float(i)*2.399963;
            vec2 offset=vec2(cos(a),sin(a))*sqrt(float(i)/16.)*radius*pixel;
            c+=texture2D(frame,v+offset).rgb;
          }
          c/=17.;
        }
        gl_FragColor=vec4(c*ev*grade,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),effect);
  const quad=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
  plane.frustumCulled=false;quad.add(plane);
  return {w,h,uniforms,render(){
    try{renderer.setRenderTarget(target);renderer.render(scene,view);}
    finally{renderer.setRenderTarget(null);}
    renderer.render(quad,ortho);
  },dispose(){plane.geometry.dispose();effect.dispose();target.dispose();}};
}

export function installPhoto({renderer,scene,camera,release,allowed,creative,state,lighting,hide}){
  const ui=document.createElement('dialog');
  ui.id='photo-mode';
  ui.setAttribute('aria-label','Photo mode');
  ui.innerHTML=`<section>
    <header>PHOTO MODE <button id="photo-close">Exit</button></header>
    <p id="photo-help"></p>
    <label>Lens <output></output><input id="focal" type="range" min="10" max="160"></label>
    <label>Exposure <output></output><input id="ev" type="range" min="-2" max="2" step=".1" value="0"></label>
    <label>Focus <output></output><input id="focus" type="range" min="1" max="250" value="12"></label>
    <label>Blur <output></output><input id="blur" type="range" min="0" max="10" value="0"></label>
    <label>Grade<select id="grade"><option>Natural</option><option>Amber</option><option>Glacier</option><option>Rose</option></select></label>
    <div id="free">
      <label>Time <output></output><input id="hour" type="range" min="0" max="1439"></label>
      <label>Rain<input type="checkbox" id="wet"></label>
      <button data-move="KeyW">Forward</button><button data-move="KeyS">Back</button>
      <button data-move="KeyA">Left</button><button data-move="KeyD">Right</button>
      <button data-move="KeyQ">Down</button><button data-move="KeyE">Up</button>
      <div><button id="keyframe">Add frame</button><button id="path">Play</button><button id="clear-path">Clear</button></div>
    </div>
    <button id="capture">Save PNG</button><output id="photo-status" role="status"></output>
  </section><button id="photo-toggle">Hide controls</button>`;
  document.body.append(ui);
  const el=id=>ui.querySelector('#'+id),status=el('photo-status');
  const held=new Set(),frames=[];
  let view,fx,drag,start,free,play=-1,dirty=false;
  function controls(){
    if(!ui.open)return;
    const u=fx.uniforms;
    view.setFocalLength(+el('focal').value);
    u.ev.value=2**Number(el('ev').value);
    u.focusDist.value=+el('focus').value;
    u.blurSize.value=+el('blur').value;
    u.grade.value.fromArray([[1,1,1],[1.2,1,.73],[.76,1,1.2],[1.16,.84,1.02]][el('grade').selectedIndex]);
    for(const [id,suffix] of Object.entries({focal:' mm',ev:' EV',focus:' m',blur:' px',hour:''})){
      const n=+el(id).value;
      el(id).previousElementSibling.value=id==='hour'?String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'):n+suffix;
    }
    dirty=true;
  }
  ui.oninput=controls;
  const heldReset=()=>{drag=null;held.clear();};
  window.addEventListener('blur',heldReset);
  window.addEventListener('keydown',e=>{
    if(!ui.open)return;
    e.stopImmediatePropagation();
    if(free&&['KeyA','KeyD','KeyW','KeyS','KeyE','KeyQ'].includes(e.code)){
      e.preventDefault();held.add(e.code);play=-1;
    }
  },true);
  window.addEventListener('keyup',e=>held.delete(e.code));
  ui.onpointerdown=e=>{
    if(e.target===ui){
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
      ui.setPointerCapture(e.pointerId);play=-1;
    }else if(e.target.dataset.move){
      e.target.setPointerCapture(e.pointerId);held.add(e.target.dataset.move);play=-1;
    }
  };
  ui.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    view.rotation.y-=(e.clientX-drag.x)*.004;
    view.rotation.x=T.MathUtils.clamp(view.rotation.x-(e.clientY-drag.y)*.004,-1.55,1.55);
    drag.x=e.clientX;drag.y=e.clientY;dirty=true;
  };
  ui.onpointerup=ui.onpointercancel=ui.onlostpointercapture=e=>{
    if(e.pointerId===drag?.id)drag=null;
    held.delete(e.target.dataset.move);
  };
  function pathCount(){
    el('path').disabled=frames.length<2;
    el('keyframe').disabled=frames.length>=24;
    status.value=frames.length+' / 24 frames';
  }
  el('keyframe').onclick=()=>{
    frames.push({p:view.position.clone(),q:view.quaternion.clone(),f:view.fov});pathCount();
  };
  el('path').onclick=()=>{play=0;heldReset();};
  el('clear-path').onclick=()=>{play=-1;frames.length=0;pathCount();};
  function draw(){
    if(free)lighting(view.position,+el('hour').value/1440,el('wet').checked);
    fx.render();dirty=false;
  }
  el('capture').onclick=()=>{
    draw();
    const canvas=document.createElement('canvas');
    canvas.width=fx.w;canvas.height=fx.h;
    canvas.getContext('2d').drawImage(renderer.domElement,0,0,fx.w,fx.h);
    canvas.toBlob(blob=>{
      if(!blob){status.value='Image unavailable';return;}
      const a=document.createElement('a');
      a.download='Voxel-Earth-'+Date.now()+'.png';
      a.href=URL.createObjectURL(blob);a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      status.value=canvas.width+' × '+canvas.height+' PNG';
    },'image/png');
  };
  const section=ui.querySelector('section');
  el('photo-toggle').onclick=()=>{
    section.hidden=!section.hidden;
    el('photo-toggle').textContent=section.hidden?'Controls':'Hide controls';
  };
  function close(){
    if(!ui.open)return;
    ui.close();heldReset();play=-1;
    document.body.classList.remove('photographing');
    hide.forEach((obj,i)=>obj.visible=start.visibility[i]);
    if(free)lighting(null);
    fx.dispose();fx=null;
    release();
  }
  el('photo-close').onclick=close;
  ui.oncancel=e=>{e.preventDefault();close();};
  renderer.domElement.addEventListener('webglcontextlost',close);
  function open(){
    if(ui.open||!allowed())return;
    release();if(document.pointerLockElement)document.exitPointerLock();
    free=creative();
    view=new T.PerspectiveCamera().copy(camera,false);
    view.rotation.reorder('YXZ');
    fx=lens(renderer,scene,view);
    start={pos:view.position.clone(),visibility:hide.map(obj=>obj.visible)};
    hide.forEach(obj=>obj.visible=false);
    el('free').hidden=!free;el('hour').value=Math.floor(state.timeOfDay*1440);
    el('wet').checked=state.raining;
    el('focal').value=Math.round(view.getFocalLength());
    el('photo-help').textContent=free?'Drag to look. WASD to move, Q/E for height. Range 64 m.':'Drag to look from your current position.';
    el('clear-path').click();status.value='';
    if(section.hidden)el('photo-toggle').click();
    document.body.classList.add('photographing');
    ui.showModal();controls();draw();
  }
  document.getElementById('btn-photo').onclick=open;
  window.addEventListener('resize',()=>{
    if(!ui.open)return;
    view.aspect=innerWidth/innerHeight;fx.dispose();fx=lens(renderer,scene,view);controls();
  });
  return dt=>{
    if(!ui.open)return false;
    if(free&&play>=0){
      play=Math.min(frames.length-1,play+dt/3);
      const i=Math.min(frames.length-2,Math.floor(play)),a=frames[i],b=frames[i+1],t=play-i;
      view.position.lerpVectors(a.p,b.p,t);
      view.quaternion.slerpQuaternions(a.q,b.q,t);
      view.fov=T.MathUtils.lerp(a.f,b.f,t);view.updateProjectionMatrix();
      el('focal').value=view.getFocalLength();el('focal').previousElementSibling.value=el('focal').value+' mm';
      if(play>=frames.length-1)play=-1;
      dirty=true;
    }else if(free&&held.size){
      const speed=dt*12;
      view.translateZ((held.has('KeyS')-held.has('KeyW'))*speed);
      view.translateX((held.has('KeyD')-held.has('KeyA'))*speed);
      view.position.y+=(held.has('KeyE')-held.has('KeyQ'))*speed;
      view.position.sub(start.pos).clampLength(0,64).add(start.pos);
      dirty=true;
    }
    if(dirty)draw();
    return true;
  };
}
