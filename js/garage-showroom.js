import {career,savedKit,savedCarOwnership,syncWalletBalance,armoryKitPrice,planeTunePrices} from './career.js';
import {collectorVehicleOffers,vehicleCatalog,vehiclePrice,vehicleTunePrice,ownsVehicle,formatCredits} from './economy-rules.js';
import {ProfileGeometry} from './profile-geometry.js';
import {appearanceOptions,appearanceOption,appearancePaintHex,equippedVehicleAppearance,stockAppearance} from './vehicle-appearance.js';
import {garageAppearanceModel,renderGarageAppearance} from './garage-appearance-controls.js';
import {setVehicleStyle} from './wallet-models.js';
import * as THREE from 'three';
import { BR_WEAPONS, RARITIES, buildHeavyTankMesh } from './gunplay-models.js';
import {buildLicensedDisplayWeapon} from './licensed-weapon-art.js';

export const CAR_PAINT_SWATCHES=appearanceOptions.paint;
export const getSavedPaintHex=()=>appearancePaintHex(equippedVehicleAppearance(savedCarOwnership()));

export function armoryOrbitDistance(radius, fov, aspect) {
  const halfAngle = Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * Math.min(aspect, 1));
  return Math.max(3.6, radius * 1.16 / Math.sin(halfAngle));
}

// Frame a real showroom subject once, with safe room for its entire orbit.
export function garageVehicleFrame(bounds, kind) {
  const center=bounds.getCenter(new THREE.Vector3());
  const ext=bounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
  const radius=Math.max(.35,Math.hypot(ext.x,ext.z)*(kind==='tank'?1.16:1.035));
  const lift=ext.y*.12;center.y-=lift;
  return {center,ext,radius,lo:-ext.y+lift,hi:ext.y+lift};
}
export function garageVehicleOrbitDistance(frame,fov,aspect,pitch) {
  const ty=Math.tan(THREE.MathUtils.degToRad(fov)*.5)*.83,tx=ty*Math.max(.075,aspect);
  const cp=Math.cos(pitch),sp=Math.sin(pitch);
  // Support function of a cylinder; no bounds scan per frame or zoom pumping on yaw.
  const horizontal=frame.radius*Math.hypot(cp,1/tx);
  const vertical=sign=>frame.radius*Math.abs(cp-sign*sp/ty);
  let distance=4.75;
  for(const y of [frame.lo,frame.hi])
    distance=Math.max(distance,horizontal+y*sp,vertical(1)+y*(sp+cp/ty),vertical(-1)+y*(sp-cp/ty));
  return distance+.17;
}

export function tightShowroomBounds(root,out) {
  const vertex=new THREE.Vector3();
  out.makeEmpty();root.updateWorldMatrix(true,true);
  root.traverseVisible(node=>{
    if(!node.isMesh||!node.geometry?.attributes.position)return;
    if(!(Array.isArray(node.material)?node.material:[node.material]).some(mat=>mat?.visible&&mat.opacity>0))return;
    for(let i=0;i<node.geometry.attributes.position.count;i++)
      out.expandByPoint(node.getVertexPosition(i,vertex).applyMatrix4(node.matrixWorld));
  });
  return out;
}

function reflectionCardTexture(){
  const w=128,h=64,pixels=new Uint8Array(w*h*4);
  const cards=[
    // Neutral key, thin rear strip and low fill for dark and polished finishes.
    [-.71,.66,.26,.25,.81,[1,.95,.87]],[2.28,.43,.13,.18,.54,[.90,.95,1]],
    [.73,.09,.27,.14,.34,[.95,.97,1]],[-2.37,.13,.21,.12,.22,[1,.96,.92]]
  ];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const az=(i+.5)/w*Math.PI*2-Math.PI,elev=(j+.5)/h*Math.PI-Math.PI*.5,at=(i+j*w)*4;
    let r=.035+Math.max(0,elev)*.037,g=r,b=r;
    for(const [a,e,aw,ew,intensity,tone] of cards){
      const da=Math.atan2(Math.sin(az-a),Math.cos(az-a)),de=elev-e;
      const v=Math.exp(-((da/aw)**4+(de/ew)**4))*intensity;
      r+=v*tone[0];g+=v*tone[1];b+=v*tone[2];
    }
    pixels[at]=255*Math.min(1,r);pixels[at+1]=255*Math.min(1,g);pixels[at+2]=255*Math.min(1,b);pixels[at+3]=255;
  }
  const texture=new THREE.DataTexture(pixels,w,h);
  texture.mapping=THREE.EquirectangularReflectionMapping;
  texture.colorSpace=THREE.LinearSRGBColorSpace;
  texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
  return texture;
}

function buildStudioFloor(backdrop) {
  const material=new THREE.ShaderMaterial({
    uniforms:{
      subject:{value:new THREE.Vector2()},footprint:{value:new THREE.Vector2(.95,2.2)},grounding:{value:0},
      stone:{value:new THREE.Color(0x55544e)},shade:{value:backdrop},backdrop:{value:backdrop}
    },
    vertexShader:`
      varying vec2 sweep;
      void main(){
        sweep=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      varying vec2 sweep;
      uniform vec2 subject,footprint;
      uniform float grounding;
      uniform vec3 stone,shade,backdrop;
      void main(){
        vec2 f=vec2(sweep.x,-sweep.y);
        float pool=1.0-smoothstep(.04,1.0,length((f-vec2(-.7,.6))/vec2(10.8,8.6)));
        vec2 under=(f-subject)/footprint;
        float pad=1.0-smoothstep(.39,1.42,length(under));
        float contact=1.0-smoothstep(.16,.93,length(under*vec2(1.14,.94)));
        vec3 rgb=mix(shade,stone,pool)*(1.0-grounding*(.28*pad+.49*contact));
        gl_FragColor=vec4(rgb,1.0);
        #include <tonemapping_fragment>
        // Scene.background is an unlit clear color, so blend after tone mapping but before sRGB output.
        gl_FragColor.rgb=mix(gl_FragColor.rgb,backdrop,smoothstep(9.0,26.0,length(f)));
        #include <colorspace_fragment>
      }`
  });
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(140,140),material);
  floor.name='Seamless studio sweep and contact light';
  floor.rotation.x=-Math.PI*.5;floor.position.y=-.022;
  return floor;
}

export function applyVehicleAppearance(root, hex, look=stockAppearance) {
  const stripe=appearanceOption(look.stripe)?.slot==='stripe'?look.stripe:'plain';
  const rim=appearanceOption(look.rims);
  const paintHex=Number.isInteger(hex)?hex:appearancePaintHex(look);
  if (!root) return;
  root.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const decorate=m=>{
      if(!m?.color)return m;
      const name=(o.name+' '+m.name).toLowerCase();
      const isRim=/rim|alloy|wheel_disc/.test(name)&&!/tire|tyre|rubber/.test(name);
      const paint=/body|paint|chassis/.test(name)&&!/glass|interior/.test(name);
      if(!isRim&&!paint)return m;
      const base=m.userData.originalHex??m.color.getHex();
      const next=m.clone();
      next.userData.originalHex=base;
      next.color.setHex(isRim?(rim?.slot==='rims'?(rim.hex??base):base):paintHex);
      if(paint&&stripe!=='plain'){
        const color=stripe==='ivory'?'vec3(.95,.9,.78)':'vec3(.015,.02,.03)';
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        const {min,max}=o.geometry.boundingBox;
        const axis=max.x-min.x>max.z-min.z?'z':'x';
        const center=((min[axis]+max[axis])/2).toFixed(6);
        const width=Math.max(.001,max[axis]-min[axis]).toFixed(6);
        const coord='(position.'+axis+' - ('+center+')) / '+width;
        next.customProgramCacheKey=()=>color+coord;
        next.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
            `#include <color_fragment>
             if(abs(vLivery)>.014 && abs(vLivery)<.08)diffuseColor.rgb=${color};`);
          shader.fragmentShader=`varying float vLivery;
`+shader.fragmentShader;
          shader.vertexShader=`varying float vLivery;
`+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            vLivery=${coord};`);
        };
      }
      if(m.userData.customFinish)m.dispose();
      next.userData.customFinish=true;
      return next;
    };
    o.material=Array.isArray(o.material)?o.material.map(decorate):decorate(o.material);
  });
}

export function createGarageShowroom({
  gltfLoader, normalizeGLBModel, loadCachedGLB, carFleet, planeFleet,
  vehicles, equipCarSpec, equipPlaneSpec, isMobile, onLaunchMode, releaseControls,
  creativeTrialRoute=()=>null,onTryInCreative=()=>false
}) {
  let garRenderer = null, garScene = null, garCam = null, garStage = null, studioFloor = null;
  let viewW=0,viewH=0,lastDraw=0,frameModel,frameTab,vehicleFrame;
  const studioBounds=new THREE.Box3(),studioMeshBounds=new THREE.Box3();
  const reducedMotion=matchMedia('(prefers-reduced-motion:reduce)');
  let garTab = 'car', garIdx = 0, garYaw = 2.40, garPitch = 0.20;
  let garDrag = false, garLastX = 0, garLastY = 0, garRaf = 0, garLoadSeq = 0;
  const saved=savedKit();
  const garageCars=carFleet.flatMap((spec,baseIndex)=>[
    {...spec,baseIndex},...collectorVehicleOffers(spec.id).map(([id,offer])=>({...spec,baseIndex,id,name:offer.name}))
  ]);
  const fleetTab=document.getElementById('gar-tab-car');
  if(fleetTab)fleetTab.textContent='SUPERCARS ('+garageCars.length+')';
  let activeCarIdx=Math.max(0,garageCars.findIndex(x=>x.id===saved.vehicleSelected));
  let activePlaneIdx=Math.max(0,planeFleet.findIndex(x=>x.id===saved.fleet?.plane));
  let previewId,paidActionUnlock=0,phantomPreview='loading';
  const trialSlot=document.getElementById('gar-trial-slot');
  function clearGarageTrial(){
    trialSlot.hidden=true;trialSlot.replaceChildren();
  }
  function renderGarageTrial(id,carName,trial){
    const modal=document.getElementById('garage-modal');
    if(!trial||modal?.dataset.garageSurface!=='showroom'||!modal.classList.contains('open'))return;
    const tryButton=document.createElement('button');tryButton.type='button';tryButton.id='gar-try-creative';
    tryButton.className='inv-act';tryButton.dataset.vehicleId=id;
    tryButton.textContent='Try in Creative';
    tryButton.setAttribute('aria-label','Try '+carName+' in Creative');
    tryButton.onclick=()=>{
      if(tryButton.parentNode!==trialSlot||tryButton.disabled||modal.dataset.garageSurface!=='showroom'||
        !modal.classList.contains('open')||garTab!=='car'||garageCars[garIdx]?.id!==id)return;
      tryButton.disabled=true;
      if(onTryInCreative(id)!==true){shop();return;}
      clearGarageTrial();
      modal.classList.remove('open');
      cancelAnimationFrame(garRaf);
      if(isMobile&&garStage)garStage.clear();
    };
    const caption=document.createElement('p');caption.id='gar-try-creative-note';
    caption.textContent=trial.kind==='picker'?'Choose a map. Free test drive; nothing is purchased.':
      'Free test drive in this Creative world. Nothing is purchased.';
    tryButton.setAttribute('aria-describedby',caption.id);
    trialSlot.append(tryButton,caption);trialSlot.hidden=false;
  }
  function shop(){
    const row=document.getElementById('gar-shop'),go=document.getElementById('gar-select-btn');
    clearGarageTrial();row.replaceChildren();go.disabled=false;
    delete row.dataset.offerMode;
    if(garTab==='tank')return;
    const weapon=garTab==='weapon', car=garTab==='car';
    const id=weapon?weaponIds[garIdx]:(car?garageCars:planeFleet)[garIdx].id;
    let data,service;
    try{service=career(localStorage);data=service.load();}catch{
      row.textContent='Saving unavailable';
      if(car){go.disabled=true;go.textContent='GARAGE UNAVAILABLE';}
      return;
    }
    const c=data.career,n=c.tunes[id]||0,owned=!car||ownsVehicle(c,id);
    const flagship=car&&id==='phantom';
    const trial=car&&!owned?creativeTrialRoute(id):null;
    const price=car&&!owned?vehiclePrice(id):weapon?(c.kits[id]?0:armoryKitPrice):car?vehicleTunePrice(id,n):planeTunePrices[n];
    const lockedNote=(price>data.credits?'Need '+formatCredits(price-data.credits)+' more to equip in Racing.':'Purchase to equip in Racing.')+(trial?' Or try it free in Creative.':'');
    if(weapon&&previewId!==id){previewId=id;weaponPreviewAttachments={...c.kits[id]};}
    const ownership=document.createElement('div');ownership.id='garage-ownership';
    ownership.dataset.creditKind=car?'fleet':weapon?'kit':'tuning';
    if(flagship)ownership.dataset.modelReady=String(phantomPreview==='ready');
    row.dataset.offerMode=car?(owned?'owned':'locked'):weapon?'kit':'plane';
    if(car){
      const state=document.createElement('span');state.className='garage-ownership-state';
      state.textContent=owned?'Owned':'Locked · '+formatCredits(vehiclePrice(id));
      ownership.append(state);
    }
    const balance=document.createElement('span');balance.className='garage-credit-balance';
    balance.textContent='Balance: '+formatCredits(data.credits);
    ownership.append(balance);
    row.append(ownership);
    const note=document.createElement('p');note.className='garage-credit-note';
    note.textContent=flagship?(phantomPreview==='failed'?'Model unavailable. Reopen the Garage to retry.':
      phantomPreview!=='ready'?'Loading the Phantom showroom model.':
      owned?'Original Phantom finish. Racing keeps its stock balance.':lockedNote):
      weapon?'Creative starter kit. Battle Royale uses loot found in the match.':
      car&&!owned?lockedNote:
      'Tuning applies in saved Creative worlds. Racing, Arena and Battle Royale keep their own balance.';
    row.append(note);
    const btn=document.createElement('button');btn.type='button';btn.className='inv-act';
    const status=document.createElement('output');status.className='cr-receipt';status.setAttribute('role','status');
    const modelMissing=flagship&&phantomPreview!=='ready';
    go.disabled=car&&(!owned||modelMissing);
    if(car)go.textContent=!owned?'LOCKED · BUY FIRST':modelMissing?'MODEL NOT READY':'Equip & race';
    const unaffordable=price==null||price>data.credits||modelMissing;
    const wait=Math.max(0,paidActionUnlock-performance.now());
    btn.disabled=unaffordable||wait>0;
    if(wait&&!unaffordable)setTimeout(()=>{if(btn.isConnected)btn.disabled=false;},Math.ceil(wait));
    btn.id=owned?'gar-order':'gar-buy';btn.dataset.creditKind=!owned?'fleet':weapon?'kit':'tuning';
    btn.textContent=!owned?'Buy car':weapon?(price?'Buy & equip kit':'Save & equip kit'):(price?'Creative upgrade '+(n+1)+'/3':'Fully upgraded');
    if(price)btn.textContent+=' · '+formatCredits(price);
    btn.onclick=()=>{
      if(btn.disabled||performance.now()<paidActionUnlock)return;
      btn.disabled=true;
      try{
        const next=owned?service.order(weapon?'weapon':car?'tune':'plane-tune',id,weapon?price:n,weaponPreviewAttachments):service.buyVehicle(id,price);
        if(!next){shop();return;}
        if(price)paidActionUnlock=performance.now()+650;
        syncWalletBalance(next.credits);
        if(!owned){renderList();if(car)renderAttachmentControls(garageCars[garIdx]);}
        shop();
        const receipt=row.querySelector('output');
        if(receipt)receipt.textContent=weapon?'Kit saved.':(owned?'Upgrade installed for ':'Car purchased for ')+formatCredits(price)+'.';
        document.getElementById('gar-order')?.focus();
      }catch{status.textContent='Could not save. Reopen the Garage to retry.';}
    };
    row.append(btn);
    if(trial)renderGarageTrial(id,garageCars[garIdx].name,trial);
    row.append(status);
  }
  let appearancePreview=null,appearanceReceipt='',carPreviewModel=null;
  let weaponPreviewAttachments = { scope: null, muzzle: null, mag: null, grip: null };
  let showroomTank = null;
  const armoryFrame = new THREE.Sphere();
  const weaponIds = Object.keys(BR_WEAPONS);

  const loaderEl = document.getElementById('gar-loader');
  const loaderPctEl = document.getElementById('gar-loader-pct');
  const loaderBarEl = document.getElementById('gar-loader-bar');

  function setLoaderState(show, pct = 0, msg = 'LOADING 3D MODEL...') {
    if (!loaderEl) return;
    loaderEl.style.display = show ? 'flex' : 'none';
    if (loaderPctEl) loaderPctEl.textContent = `${Math.round(pct)}% · ${msg}`;
    if (loaderBarEl) loaderBarEl.style.width = `${Math.max(6, Math.min(100, pct))}%`;
  }

  function makeHoloPlaceholder(kind) {
    const g = new THREE.Group();
    const wireMat = new THREE.MeshBasicMaterial({ color: 0xd5d2ca, wireframe: true, transparent: true, opacity: 0.42 });
    if (kind === 'plane') {
      const m1 = new THREE.Mesh(new ProfileGeometry(1.4, 0.7, 5.2), wireMat);
      const m2 = new THREE.Mesh(new ProfileGeometry(5.6, 0.16, 1.8), wireMat);
      g.add(m1, m2);
      g.position.y = 1.0;
    } else {
      const m1 = new THREE.Mesh(new ProfileGeometry(2.0, 0.55, 4.4), wireMat);
      m1.position.y = 0.45;
      const m2 = new THREE.Mesh(new ProfileGeometry(1.5, 0.42, 2.0), wireMat);
      m2.position.set(0, 0.9, 0.15);
      g.add(m1, m2);
    }
    return g;
  }

  function initShowroom() {
    if (garRenderer) return;
    const cvs = document.getElementById('garage-canvas');
    garRenderer = new THREE.WebGLRenderer({ canvas: cvs, antialias: !isMobile, alpha: true, powerPreference: 'low-power' });
    garRenderer.setPixelRatio(isMobile ? 0.95 : 1.5);
    garRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    garRenderer.toneMappingExposure = 1.12;
    garScene = new THREE.Scene();
    garScene.background = new THREE.Color(0x292c2d);
    const env=reflectionCardTexture(),pmrem=new THREE.PMREMGenerator(garRenderer);
    try{garScene.environment=pmrem.fromEquirectangular(env).texture;}
    catch{garScene.environment=null;} // Keep the lit studio available if offline reflection baking is unsupported.
    finally{env.dispose();pmrem.dispose();}
    garScene.environmentIntensity=1.05;
    garCam = new THREE.PerspectiveCamera(42, 16 / 9, .08, 240);

    garScene.add(new THREE.HemisphereLight(0xf6f5f3,0x7c7670,1.36));
    const key=new THREE.DirectionalLight(0xfff5e6,2.20);
    key.position.set(3.2,6.6,-4.2);
    const rim=new THREE.DirectionalLight(0xe8eef2,1.18);
    rim.position.set(-4.4,3.0,3.8);
    garScene.add(key,rim);

    studioFloor=buildStudioFloor(garScene.background);
    garStage=new THREE.Group();
    garScene.add(studioFloor,garStage);

    cvs.addEventListener('pointerdown', (e) => { garDrag = true; garLastX = e.clientX; garLastY = e.clientY; });
    window.addEventListener('pointermove', (e) => {
      if (!garDrag) return;
      garYaw -= (e.clientX - garLastX) * 0.01;
      garPitch = Math.max(0.06, Math.min(0.85, garPitch + (e.clientY - garLastY) * 0.008));
      garLastX = e.clientX; garLastY = e.clientY;
    });
    window.addEventListener('pointerup', () => { garDrag = false; });
  }

  function loadGLBWithProgress(url, targetLen, yawOffset, onProg) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(
        url,
        (gltf) => resolve(normalizeGLBModel(gltf.scene.clone(true), targetLen, yawOffset)),
        (xhr) => {
          if (xhr.lengthComputable && xhr.total > 0) onProg((xhr.loaded / xhr.total) * 100);
          else onProg(55);
        },
        reject
      );
    });
  }

  function showroomLook(spec){
    return garageAppearanceModel(savedCarOwnership(),spec.id,appearancePreview,0).look;
  }
  function repaintShowroomCar(spec){
    if(!carPreviewModel||spec.id==='phantom')return;
    const look=showroomLook(spec);
    applyVehicleAppearance(carPreviewModel,vehicleCatalog[spec.id]?.paint??appearancePaintHex(look),look);
  }

  function renderAttachmentControls(spec) {
    const wrap = document.getElementById('gar-custom-row');
    if (!wrap) return;
    wrap.innerHTML = '';

    if (garTab === 'car' && spec) {
      wrap.style.display = 'flex';
      let data,service;
      try{service=career(localStorage);data=service.peek();}catch{}
      const current=()=>garTab==='car'&&garageCars[garIdx]?.id===spec.id&&
        document.getElementById('garage-modal')?.classList.contains('open');
      const focus=slot=>document.getElementById('gar-appearance-'+slot)?.focus({preventScroll:true});
      renderGarageAppearance(wrap,{
        kit:data?.career??{},vehicleId:spec.id,credits:data?.credits??0,unavailable:!data,
        previewId:appearancePreview,receipt:appearanceReceipt,cooldown:Math.max(0,paidActionUnlock-performance.now()),
        onPreview:(id,slot)=>{
          if(!current())return;
          appearancePreview=id;appearanceReceipt='';
          repaintShowroomCar(spec);renderAttachmentControls(spec);focus(slot);
        },
        onApply:(item,price,button)=>{
          if(!current()||performance.now()<paidActionUnlock)return;
          button.disabled=true;
          try{
            const next=service.orderVehicleAppearance(spec.id,item.id,price);
            if(!next){appearanceReceipt='The price, balance or ownership changed. Review and try again.';}
            else{
              if(price)paidActionUnlock=performance.now()+650;
              syncWalletBalance(next.credits);
              appearancePreview=null;
              appearanceReceipt=item.name+(price?' unlocked for '+formatCredits(price)+' and equipped.':' equipped.');
            }
          }catch{appearanceReceipt='Could not save this look. No unsaved preview was equipped.';}
          repaintShowroomCar(spec);shop();renderAttachmentControls(spec);focus(item.slot);
        }
      });
      return;
    }

    if (garTab === 'weapon' && spec && spec.cat !== 'melee' && spec.cat !== 'rpg') {
      wrap.style.display = 'flex';
      const toggles = [
        ['red_dot', 'RED DOT', 'scope'],
        ['scope_4x', '4X SCOPE', 'scope'],
        ['scope_8x', '8X SCOPE', 'scope'],
        ['suppressor', 'SILENCER', 'muzzle'],
        ['ext_mag', 'EXT MAG', 'mag'],
        ['vert_grip', 'GRIP', 'grip']
      ];
      for (const [id, lbl, slot] of toggles) {
        const b = document.createElement('button');
        const on = weaponPreviewAttachments[slot] === id;
        b.className = 'inv-act' + (on ? ' active' : '');
        b.style.cssText = on ? 'border-color:#38bdf8;color:#38bdf8;' : '';
        b.textContent = lbl;
        b.onclick = () => {
          weaponPreviewAttachments[slot] = on ? null : id;
          previewCurrentItem();
        };
        wrap.appendChild(b);
      }
      return;
    }

    wrap.style.display = 'none';
  }

  function setStats(s1, v1, s2, v2, s3, v3, s4, v4) {
    const labels = document.querySelectorAll('.gar-stat-top span');
    const vals = ['gar-v-spd', 'gar-v-acc', 'gar-v-han', 'gar-v-nit'];
    const bars = ['gar-b-spd', 'gar-b-acc', 'gar-b-han', 'gar-b-nit'];
    const entries = [[s1, v1], [s2, v2], [s3, v3], [s4, v4]];
    entries.forEach(([label, obj], i) => {
      if (labels[i]) labels[i].textContent = label;
      const ve = document.getElementById(vals[i]);
      const be = document.getElementById(bars[i]);
      if (ve) ve.textContent = obj.txt;
      if (be) be.style.width = `${Math.max(4, Math.min(100, obj.pct))}%`;
    });
  }

  async function previewCurrentItem() {
    if (!garStage) return;
    trialSlot.parentElement.scrollTop=0;
    if(garTab==='car'&&garageCars[garIdx]?.id==='phantom')phantomPreview='loading';
    shop();
    const seq = ++garLoadSeq;
    appearancePreview=null;appearanceReceipt='';carPreviewModel=null;
    garStage.clear();
    showroomTank = null;
    const badge = document.getElementById('gar-rank-badge');
    const goBtn = document.getElementById('gar-select-btn');

    if (garTab === 'tank') {
      document.getElementById('gar-title').textContent = 'BASTION M1X HEAVY TANK';
      document.getElementById('gar-sub').textContent = '120MM CANNON · ROTATING TURRET · MILITARY DEPOT';
      badge.textContent = 'S+'; badge.className = 'gar-rank rank-SP';
      setStats(
        'ARMOR HP', { txt: '1150 HP', pct: 100 },
        'CANNON DMG', { txt: '190 EXP', pct: 95 },
        'TOP SPEED', { txt: '62 KM/H', pct: 40 },
        'BLAST RADIUS', { txt: '14 M', pct: 90 }
      );
      goBtn.textContent = 'DROP INTO BATTLE ROYALE';
      renderAttachmentControls(null);
      const holo = makeHoloPlaceholder('car');
      garStage.add(holo);
      setLoaderState(true, 18, 'LOADING BASTION M1X TANK');
      try {
        const tankGlb = await loadGLBWithProgress('assets/models/tank_bastion.glb', 6.8, 0, (pct) => {
          if (seq === garLoadSeq) setLoaderState(true, pct, 'LOADING BASTION M1X TANK');
        });
        if (seq !== garLoadSeq) return;
        garStage.clear();
        setLoaderState(false);
        let tNode = null, bNode = null;
        tankGlb.traverse(o => {
          const nm = (o.name || '').toLowerCase();
          if (nm === 'turret') tNode = o;
          else if (nm === 'tube') bNode = o;
          if (o.isMesh && o.material) {
            const m = o.material.clone();
            const isTrack = nm === 'tracks' || nm === 'wheels';
            m.vertexColors = false;
            m.color?.setHex(isTrack ? 0x26292e : 0x4b533e);
            m.roughness = isTrack ? 0.88 : 0.62;
            m.metalness = isTrack ? 0.25 : 0.34;
            o.material = m;
          }
        });
        if (tNode && bNode && bNode.parent !== tNode) tNode.add(bNode);
        showroomTank = { group: tankGlb, turret: tNode };
        garStage.add(tankGlb);
      } catch (err) {
        if (seq === garLoadSeq) setLoaderState(false);
        garStage.clear();
        showroomTank = buildHeavyTankMesh(0x3b4d34);
        showroomTank.group.scale.setScalar(0.95);
        garStage.add(showroomTank.group);
      }
      return;
    }

    if (garTab === 'weapon') {
      setLoaderState(false);
      const wid = weaponIds[garIdx % weaponIds.length];
      const spec = BR_WEAPONS[wid];
      document.getElementById('gar-title').textContent = spec.name;
      document.getElementById('gar-sub').textContent = `${spec.cat.toUpperCase()} · AMMO ${spec.ammo ? spec.ammo.toUpperCase() : 'NONE'} · CLICK ATTACHMENTS BELOW`;
      badge.textContent = spec.cat === 'sniper' || spec.cat === 'rpg' ? 'S+' : spec.cat === 'ar' || spec.cat === 'lmg' ? 'S' : 'A';
      badge.className = 'gar-rank ' + (badge.textContent === 'S+' ? 'rank-SP' : `rank-${badge.textContent}`);
      setStats(
        'DAMAGE', { txt: `${spec.damage * (spec.pellets || 1)}`, pct: Math.min(100, spec.damage * (spec.pellets || 1) * 0.7) },
        'FIRE RATE', { txt: `${Math.round(1 / Math.max(0.05, spec.cooldown))} RPS`, pct: Math.min(100, (1 / Math.max(0.05, spec.cooldown)) * 5.5) },
        'RANGE', { txt: `${spec.range} M`, pct: Math.min(100, spec.range * 0.36) },
        'MAGAZINE', { txt: spec.magSize ? `${spec.magSize}` : 'MELEE', pct: Math.min(100, spec.magSize * 1.4 || 100) }
      );
      const wMesh = buildLicensedDisplayWeapon(wid, weaponPreviewAttachments);
      wMesh.scale.setScalar(4.4);
      wMesh.position.set(0, 1.15, 0);
      garStage.add(wMesh);
      // Capture bounds once per selection, including cosmetic preview parts.
      new THREE.Box3().setFromObject(wMesh, true).getBoundingSphere(armoryFrame);
      goBtn.textContent = 'PLAY BATTLE ROYALE';
      renderAttachmentControls(spec);
      return;
    }

    const list = garTab === 'car' ? garageCars : planeFleet;
    const spec = list[garIdx] || list[0];
    const styles=savedKit().walletStyles, style=garTab==='car'&&spec.id!=='phantom'?styles?.car:spec.id==='viper'?styles?.plane:null;
    document.getElementById('gar-title').textContent = spec.name;
    document.getElementById('gar-sub').textContent = (style==='dockrunner'?'DOCK RUNNER · ':style==='survey'?'SURVEY WING · ':'')+'DRAG TO ORBIT 360°';
    badge.textContent = spec.rank;
    badge.className = `gar-rank rank-${spec.rank === 'S+' ? 'SP' : spec.rank}`;
    setStats(
      'TOP SPEED', { txt: garTab === 'car' ? `${Math.round(spec.topSpeed * 3.6)} KM/H` : `${Math.round(spec.topSpeed * 1.944)} KTS`, pct: spec.statSpd },
      'ACCELERATION', { txt: garTab==='car'?spec.statAcc+'/100':String(spec.statAcc), pct: spec.statAcc },
      'HANDLING', { txt: garTab==='car'?spec.statHan+'/100':String(spec.statHan), pct: spec.statHan },
      garTab==='car'?'NITRO CAPACITY':'AFTERBURNER', { txt: garTab === 'car' ? `${Math.round(spec.nitroCap * 100)}%` : `${Math.round(spec.afterburner * 100)}%`, pct: spec.statNit }
    );
    if(garTab==='plane')goBtn.textContent='EQUIP JET';
    renderAttachmentControls(spec);

    if (garTab === 'plane' && !spec.url) {
      setLoaderState(false);
      const clone = vehicles.plane.mesh.clone(true);
      clone.position.set(0, 0.45, 0); clone.rotation.set(0, 0, 0); clone.scale.setScalar(0.62);
      const external=vehicles.plane.mesh.children.indexOf(vehicles.plane.modelNode);
      clone.children.forEach((c,i)=>{c.visible=i!==external;});
      setVehicleStyle(clone,'plane',style);
      garStage.add(clone);
      return;
    }

    // Show instant holographic silhouette + animated loading spinner & percentage bar!
    const holo = makeHoloPlaceholder(garTab);
    garStage.add(holo);
    setLoaderState(true, 10, `LOADING ${spec.name}`);

    try {
      const targetLen = garTab === 'car' ? (spec.id==='phantom'?spec.targetLen:spec.targetLen?spec.targetLen*.96:4.6) : 5.4;
      const m = await loadGLBWithProgress(spec.url, targetLen, spec.yawOffset || 0, (pct) => {
        if (seq === garLoadSeq) setLoaderState(true, pct, `LOADING ${spec.name}`);
      });
      if (seq !== garLoadSeq) return;
      garStage.clear();
      setLoaderState(false);
      if (garTab === 'plane') m.position.y += 0.85;
      if(spec.id==='phantom'){
        let renderable=false;m.traverse(node=>{if(node.isMesh&&(node.geometry?.attributes?.position?.count??0)>0)renderable=true;});
        if(!renderable)throw Error('The Phantom showroom model is empty.');
      }else if(garTab==='car'){carPreviewModel=m;repaintShowroomCar(spec);}
      garStage.add(m);
      if(garTab==='car')setVehicleStyle(garStage,'car',style);
      if(spec.id==='phantom'){phantomPreview='ready';shop();}
    } catch (err) {
      if(seq===garLoadSeq){
        setLoaderState(false);
        if(spec.id==='phantom'){phantomPreview='failed';shop();}
      }
      console.warn('Garage preview fallback:', err);
    }
  }

  function renderList() {
    const listEl = document.getElementById('gar-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    let items = [];
    if(garTab==='car'){
      const wallet=savedKit();
      items=garageCars.map(spec=>{
        const owned=ownsVehicle(wallet,spec.id);
        return {id:spec.id,title:spec.name,rank:spec.rank,owned,sub:owned?'Owned':'Locked · '+formatCredits(vehiclePrice(spec.id))};
      });
    }
    else if (garTab === 'plane') items = planeFleet.map(s => ({ title: s.name, rank: s.rank, sub: `${Math.round(s.topSpeed * 1.944)} KTS · AB ${Math.round(s.afterburner * 100)}%` }));
    else if (garTab === 'tank') items = [{ title: 'M1X TITAN', rank: 'S+', sub: '1150 HP · 120MM CANNON · MILITARY DEPOT' }];
    else items = weaponIds.map(id => {
      const s = BR_WEAPONS[id];
      return { title: s.name, rank: s.cat === 'sniper' || s.cat === 'rpg' ? 'S+' : s.cat === 'ar' ? 'S' : 'A', sub: `${s.cat.toUpperCase()} · DMG ${s.damage} · ${s.range}M` };
    });

    items.forEach((it, idx) => {
      const card = document.createElement('div');
      card.className = 'gar-card' + (idx === garIdx ? ' active' : '') + ((it.id==='phantom'||vehicleCatalog[it.id]?.base)?' garage-edition':'');
      if(it.id){card.dataset.vehicleId=it.id;card.dataset.owned=String(it.owned);}
      card.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;">
          <div class="gar-rank rank-${it.rank === 'S+' ? 'SP' : it.rank}">${it.rank}</div>
          <div>
            <div style="font-size:11px;font-weight:800;color:#f8fafc;">${it.title}</div>
            <div style="font-size:9px;color:#94a3b8;">${it.sub}</div>
          </div>
        </div>
      `;
      card.tabIndex=0;card.setAttribute('role','button');
      card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();card.click();listEl.children[idx]?.focus();}};
      card.onclick = () => { garIdx = idx; renderList(); previewCurrentItem(); };
      listEl.appendChild(card);
    });
  }

  function frameVehicle() {
    const model=garStage.children[0];
    if(model===frameModel&&garTab===frameTab&&vehicleFrame)return vehicleFrame;
    frameModel=model;frameTab=garTab;
    const offer=garTab==='car'&&garageCars[garIdx];
    const base=offer&&(vehicleCatalog[offer.id]?.base??offer.id);
    // One precise fit per loaded P1 selection. Its rotated accessory AABBs inflate
    // the old camera box but do not represent rendered vertices, even in Gold.
    if(base==='mclaren'&&carPreviewModel&&model===carPreviewModel)
      tightShowroomBounds(garStage,studioBounds);
    else {
      studioBounds.makeEmpty();garStage.updateWorldMatrix(true,true);
      garStage.traverseVisible(actor=>{
        const geometry=actor.geometry;if(!actor.isMesh||!geometry)return;
        if(!geometry.boundingBox)geometry.computeBoundingBox();
        if(geometry.boundingBox&&!geometry.boundingBox.isEmpty())
          studioBounds.union(studioMeshBounds.copy(geometry.boundingBox).applyMatrix4(actor.matrixWorld));
      });
    }
    if(studioBounds.isEmpty())studioBounds.set(new THREE.Vector3(-.95,0,-2.2),new THREE.Vector3(.95,1.2,2.2));
    vehicleFrame=garageVehicleFrame(studioBounds,garTab);
    const {subject,footprint,grounding}=studioFloor.material.uniforms;
    subject.value.set(vehicleFrame.center.x,vehicleFrame.center.z);
    footprint.value.set(Math.max(.65,vehicleFrame.ext.x)*1.07,Math.max(1.1,vehicleFrame.ext.z)*1.015);
    grounding.value=model?(garTab==='plane'?.45:.85):0;
    return vehicleFrame;
  }

  function loop(time) {
    const modal = document.getElementById('garage-modal');
    if (!modal.classList.contains('open')) return;
    const cvs = document.getElementById('garage-canvas');
    const w=cvs.clientWidth,h=cvs.clientHeight;
    if(!w||!h){garRaf=requestAnimationFrame(loop);return;}
    if(w!==viewW||h!==viewH){
      viewW=w;viewH=h;
      garRenderer.setSize(w,h,false);
      garCam.aspect=w/h;garCam.updateProjectionMatrix();
    }
    const dt=lastDraw?Math.min(.050,(time-lastDraw)*.001):0;lastDraw=time;
    if(!garDrag&&!reducedMotion.matches)garYaw+=.36*dt;
    if(showroomTank?.turret)showroomTank.turret.rotation.y=Math.sin(performance.now()*.0009)*.65;
    const weapon=garTab==='weapon',frame=weapon?armoryFrame:frameVehicle();
    if(weapon)studioFloor.material.uniforms.grounding.value=0;
    const dist=weapon?armoryOrbitDistance(frame.radius,garCam.fov,garCam.aspect)
      :garageVehicleOrbitDistance(frame,garCam.fov,garCam.aspect,garPitch);
    const c=frame.center;
    garCam.position.set(
      c.x+Math.sin(garYaw)*Math.cos(garPitch)*dist,
      c.y+Math.sin(garPitch)*dist,
      c.z+Math.cos(garYaw)*Math.cos(garPitch)*dist
    );
    garCam.lookAt(c);
    garRenderer.render(garScene,garCam);
    garRaf=requestAnimationFrame(loop);
  }

  function open(tab = 'car') {
    initShowroom();
    garTab = tab;previewId=null;
    garIdx = tab === 'car' ? activeCarIdx : tab === 'plane' ? activePlaneIdx : 0;
    for (const t of ['car', 'plane', 'tank', 'weapon']) {
      document.getElementById(`gar-tab-${t}`)?.classList.toggle('active', t === tab);
    }
    const modal=document.getElementById('garage-modal');modal.dataset.garageSurface='showroom';
    modal.classList.remove('challenge-picker');modal.classList.add('open');
    document.body.classList.remove('menu-open');
    releaseControls?.();
    if (document.pointerLockElement) document.exitPointerLock();
    renderList();
    previewCurrentItem();
    cancelAnimationFrame(garRaf);
    lastDraw=0;garRaf = requestAnimationFrame(loop);
  }

  for (const t of ['car', 'plane', 'tank', 'weapon']) {
    document.getElementById(`gar-tab-${t}`)?.addEventListener('click', () => {if(document.getElementById('garage-modal').dataset.garageSurface==='showroom')open(t);});
  }
  document.getElementById('gar-close')?.addEventListener('click', () => {
    clearGarageTrial();
    document.getElementById('garage-modal').classList.remove('open');
    cancelAnimationFrame(garRaf);
    if (isMobile && garStage) garStage.clear();
  });
  document.getElementById('gar-select-btn')?.addEventListener('click', async () => {
    const go=document.getElementById('gar-select-btn');
    if(document.getElementById('garage-modal').dataset.garageSurface!=='showroom'||go.disabled)return;
    if(garTab==='car'||garTab==='plane'){
      try{if(!career(localStorage).order(garTab,(garTab==='car'?garageCars:planeFleet)[garIdx].id)){shop();return;}}
      catch{document.getElementById('gar-shop').textContent='Could not save selection';return;}
    }
    clearGarageTrial();
    document.getElementById('garage-modal').classList.remove('open');
    cancelAnimationFrame(garRaf);
    if (garTab === 'car') {
      activeCarIdx = garIdx;
      const offer=garageCars[garIdx];
      const equipped=await equipCarSpec(offer.baseIndex);
      if(equipped===true)onLaunchMode?.('racing');
    } else if (garTab === 'plane') {
      activePlaneIdx = garIdx;
      await equipPlaneSpec(garIdx);
    } else {
      onLaunchMode?.('br');
    }
  });

  return { open, getPaintHex:getSavedPaintHex };
}
