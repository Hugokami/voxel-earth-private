// Disposable loopback fixture. Appended to the verified /js/main.js response only.
function installOutdoorVisualsProbe(){
  if(location.protocol!=='http:'||!['127.0.0.1','localhost'].includes(location.hostname))
    throw Error('Outdoor proof is local-only');

  const originalRender=renderer.render;
  const stockBake=THREE.PMREMGenerator.prototype.fromScene;
  const buffer=document.createElement('canvas');
  const width=48,height=28;
  buffer.width=width;buffer.height=height;
  const ctx=buffer.getContext('2d',{willReadFrequently:true});
  const aim=new THREE.Raycaster(), ndc=new THREE.Vector2();
  let garage,site,eye,active,latest,sequence=0;
  const getStatus=()=>({
    map:activeCustomMap?.id, ready:!!creativeSandbox?.active&&state.started&&!state.loading,
    carReady:!!vehicles.car.modelNode&&!vehicles.car.fallback.visible,
    worldProbe:scene.environment?.uuid, worldProbeSize:scene.environment?.image
      ?[scene.environment.image.width,scene.environment.image.height]:null,
  });

  // Observe the ACTUAL separate Garage renderer that bakes RoomEnvironment,
  // not the unrelated legacy local garScene variables left in main.js.
  THREE.PMREMGenerator.prototype.fromScene=function(source,...args){
    const result=stockBake.call(this,source,...args);
    const target=this._renderer;
    if(target?.domElement?.id==='garage-canvas'){
      const original=target.render;
      target.render=function(s,c,...rest){
        const rendered=original.call(this,s,c,...rest);
        if(s.isScene&&s.environment===result.texture&&!garage?.loaded){
          const lights=s.children.filter(o=>o.isLight).map(o=>o.type).sort();
          let modelMeshes=0;s.traverseVisible(o=>{if(o.isMesh)modelMeshes++;});
          garage={studio:source instanceof RoomEnvironment,size:[result.width,result.height],
            environment:s.environment.uuid, distinct:s!==scene&&target!==renderer,lights,modelMeshes,
            loaded:document.getElementById('gar-loader')?.style.display==='none',
            exposure:target.toneMappingExposure, aces:target.toneMapping===THREE.ACESFilmicToneMapping,
            glError:target.getContext().getError()};
        }
        return rendered;
      };
    }
    return result;
  };

  function findCoast(){
    const sea=activeCustomMap?.waterY??0;
    if(sea<1)throw Error('The real map has no water plane for proof');
    const water=(x,z)=>getBlock(Math.floor(x),sea,Math.floor(z))===B.WATER;
    const dirs=Array.from({length:32},(_,i)=>{
      const a=i*Math.PI/16;return [Math.cos(a),Math.sin(a)];
    });
    let best=null;
    const max=Math.max(activeCustomMap.halfX,activeCustomMap.halfZ)+24;
    for(let r=15;r<max;r+=5)for(const [nx,nz] of dirs){
      const x=Math.floor(nx*r)+.5,z=Math.floor(nz*r)+.5;
      if(water(x,z)||!water(x+nx*22,z+nz*22)||!water(x+nx*55,z+nz*55))continue;
      const y=getTopGroundY(x,z);
      if(y<sea+.7||y>sea+13)continue;
      if(![[2,0],[-2,0],[0,2],[0,-2]].every(([dx,dz])=>Math.abs(getTopGroundY(x+dx,z+dz)-y)<=1))continue;
      const sx=x-nx*11-nz*4.9,sz=z-nz*11+nx*4.9;
      if(getTopGroundY(sx,sz)>y+3.1)continue;
      const origin=new THREE.Vector3(sx,y+4.4,sz);
      const toCar=new THREE.Vector3(x,y+.7,z).sub(origin),distance=toCar.length();
      if(traceVoxels(origin,toCar.normalize(),distance-.15))continue;
      const score=r*.018+(y-sea)*.75;
      if(!best||score<best.score)best={x,y:y+.035,z,sea,nx,nz,sx,sz,score};
    }
    if(!best)throw Error('No dry car pad with a clear shoreline');
    return best;
  }

  function place(){
    if(!getStatus().ready||!getStatus().carReady)throw Error('Loaded Creative/car required');
    if(!scene.environment)throw Error('Missing outdoor environment');
    site=findCoast();
    const car=vehicles.car;
    car.pos.set(site.x,site.y,site.z);
    car.yaw=car.travelYaw=Math.atan2(-site.nx,-site.nz);
    car.mesh.rotation.y=car.yaw;
    Object.assign(state,{px:site.x-site.nx*4,py:site.y+1.5,pz:site.z-site.nz*4,vx:0,vy:0,vz:0});
    eye=camera.clone();
    eye.fov=58;eye.updateProjectionMatrix();
    eye.position.set(site.sx,site.y+4.4,site.sz);
    eye.lookAt(site.x+site.nx*9,site.y+.9,site.z+site.nz*9);
    eye.updateMatrixWorld(true);
    return site;
  }
  function settled(){
    if(!site||!getStatus().ready)return false;
    const cx=Math.floor(site.x/CHUNK),cz=Math.floor(site.z/CHUNK);
    return [-1,0,1].every(dx=>[-1,0,1].every(dz=>loadedChunks.has((cx+dx)+','+(cz+dz))))&&waterMesh.visible;
  }

  function pixels(){
    ctx.drawImage(renderer.domElement,0,0,width,height);
    return ctx.getImageData(0,0,width,height).data;
  }
  function readFrame(pipeline){
    if(latest?.id===active.id)return;
    const car=vehicles.car;
    const bounds=new THREE.Box3().setFromObject(car.modelNode,true);
    const carCenter=bounds.getCenter(new THREE.Vector3());
    const toCar=carCenter.clone().sub(eye.position),distance=toCar.length();
    const carUnoccluded=!traceVoxels(eye.position,toCar.normalize(),distance-.15);
    const center=carCenter.project(eye);
    const data=pixels(),rois={sky:[],water:[]};
    let glossy=0;
    car.modelNode.traverseVisible(o=>{
      if(o.isMesh&&(Array.isArray(o.material)?o.material:[o.material]).some(m=>m?.isMeshStandardMaterial&&m.roughness<.58))glossy++;
    });
    for(let iy=2;iy<height-2;iy+=2)for(let ix=4;ix<width-4;ix+=2){
      const x=(ix+.5)*2/width-1,y=1-(iy+.5)*2/height;
      aim.setFromCamera(ndc.set(x,y),eye);
      const {origin,direction}=aim.ray;
      const dist=(waterMesh.position.y-origin.y)/direction.y;
      let region;
      if(iy<height*.34&&direction.y>.04&&!traceVoxels(origin,direction,120))region='sky';
      else if(iy>height*.32&&direction.y<-.06&&dist>12&&dist<119&&
        Math.abs(x-center.x)+Math.abs(y-center.y)>.33){
        const wx=origin.x+direction.x*dist,wz=origin.z+direction.z*dist;
        if(getBlock(Math.floor(wx),site.sea,Math.floor(wz))===B.WATER&&
          !traceVoxels(origin,direction,dist-.2))region='water';
      }
      if(region)rois[region].push([...data.subarray((iy*width+ix)*4,(iy*width+ix)*4+3)]);
    }
    const mean=list=>Array.from({length:3},(_,c)=>list.reduce((s,p)=>s+p[c],0)/Math.max(1,list.length));
    latest={id:active.id,pipeline,weather:active.weather,cover:climate.cover,waterVisible:waterMesh.visible,
      screenCenter:[center.x,center.y],carModel:car.spec?.id,glossy,carUnoccluded,worldProbe:scene.environment?.uuid,
      footprint:bounds.getSize(new THREE.Vector3()).toArray(),
      sky:mean(rois.sky),water:mean(rois.water),skyCount:rois.sky.length,waterCount:rois.water.length,
      horizon:skyMat.uniforms.uHorizonColor.value.toArray(),fog:scene.fog.color.toArray(),
      oceanHorizon:waterUniforms.uSkyColor.value.toArray(),
      camera:[...eye.position.toArray(),...eye.quaternion.toArray(),eye.fov,eye.aspect],
      noGLError:renderer.getContext().getError()===0};
  }
  renderer.render=function(s,c,...args){
    if(!active||s!==scene||c!==camera)return originalRender.call(this,s,c,...args);
    const car=vehicles.car,hold=[car.mesh.visible,avatar.visible,handGroup.visible];
    car.mesh.visible=true;avatar.visible=false;handGroup.visible=false;
    try{
      const result=originalRender.call(this,s,eye,...args);
      if(!composer)readFrame('native');
      return result;
    }finally{
      [car.mesh.visible,avatar.visible,handGroup.visible]=hold;
    }
  };

  function capture(pipeline,weather){
    if(!settled())throw Error('Coast not streamed');
    if(!['native','hdr'].includes(pipeline)||!['Clear','Overcast'].includes(weather))throw Error('Invalid capture case');
    active=null;latest=null;
    const samples=pipeline==='hdr'&&renderer.capabilities.maxSamples>=2?'2x':'Native';
    const bloom=pipeline==='hdr'&&samples==='Native'?'Soft':'Off';
    applyQuality({...graphics,level:1,limit:.8,samples,bloom,shadows:'Off',clouds:'Off',waves:'Still',
      reflections:'On',particles:'Low',fov:'Fixed view'});
    state.timeOfDay=.38;
    climate.mode=weather;climate.cover=weather==='Clear'?0:.55;
    active={id:++sequence,weather};
    if(composer){
      const previous=composer.render;
      composer.render=function(...args){
        const result=previous.apply(this,args);
        if(active){
          // Actual scene draw has restored the live visibility; expose it
          // just while collecting stock model properties, not for rendering.
          const mesh=vehicles.car.mesh,visible=mesh.visible;
          try{mesh.visible=true;readFrame(bloom==='Off'?'hdr':'hdr-soft-bloom');}
          finally{mesh.visible=visible;}
        }
        return result;
      };
    }
    return active.id;
  }
  window.outdoorVisualsProof={getStatus,garage:()=>garage,place,settled,capture,latest:()=>latest,finish(){active=null;}};
}

export const outdoorVisualsProofSource='\n('+installOutdoorVisualsProbe.toString()+')();';
const idExpr=id=>'document.getElementById('+JSON.stringify(id)+')';
const expect=(ok,label,details)=>{if(!ok)throw Error(label+': '+JSON.stringify(details));};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const delta=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;

export async function proveOutdoorVisuals({evaluate,waitFor,press,shot,errors=[]}){
  const api='window.outdoorVisualsProof';
  const read=method=>evaluate(api+'.'+method+'()');
  async function tap(id){
    const el=idExpr(id);
    await waitFor('!!'+el);
    await evaluate(el+'.scrollIntoView({block:"center",inline:"center"})');
    await waitFor('(()=>{const n='+el+',r=n.getBoundingClientRect();return r.width>0&&r.height>0&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})()');
    await press(id);
  }
  await waitFor('typeof '+api+'?.getStatus==="function"');
  const start=await read('getStatus');
  expect(same(start.worldProbeSize,[336,128]),'Outdoor probe uses low-resolution baked atlas',start);
  await tap('btn-start-garage');
  await waitFor(api+'.garage()?.loaded');
  const garage=await read('garage');
  expect(garage.studio&&garage.distinct&&garage.environment!==start.worldProbe&&same(garage.size,[768,1024])
    &&same(garage.lights,['AmbientLight','PointLight','PointLight','SpotLight'])&&garage.modelMeshes>10&&garage.aces&&garage.exposure===1.24&&garage.glError===0,
    'Actual Garage renderer retained its studio probe, lamps and exposure',garage);
  await shot('outdoor-proof-garage-studio');
  await tap('gar-close');
  await tap('btn-start-creative');
  await tap('creative-map-oldvale');
  await waitFor(api+'.getStatus().ready&&'+api+'.getStatus().carReady',240);
  const place=await read('place');
  await waitFor(api+'.settled()',180);
  const captures={};
  for(const w of ['Clear','Overcast']){
    captures[w]={};
    for(const path of ['native','hdr']){
      const number=await evaluate(api+'.capture('+JSON.stringify(path)+','+JSON.stringify(w)+')');
      await waitFor(api+'.latest()?.id==='+number);
      const frame=await read('latest');
      await shot('outdoor-proof-'+w.toLowerCase()+'-'+path);
      captures[w][path]=frame;
      expect(frame.pipeline===path||path==='hdr'&&frame.pipeline==='hdr-soft-bloom','Real render pipeline',frame);
      expect(frame.skyCount>=6&&frame.waterCount>=4&&frame.waterVisible,'Measured unobstructed sky and ocean pixels',{place,frame});
      expect(frame.glossy>0&&Math.max(frame.footprint[0],frame.footprint[2])>3&&frame.carUnoccluded&&frame.screenCenter.every(n=>Math.abs(n)<.8)
        &&frame.worldProbe===start.worldProbe,'Glossy stock Garage car is framed under the outdoor probe',frame);
      expect(same(frame.horizon,frame.fog)&&same(frame.oceanHorizon,frame.fog)&&frame.noGLError,
        'Shared fog/horizon uniforms and no GL errors',frame);
    }
  }
  await read('finish');
  const measured={};
  for(const [condition,{native,hdr}] of Object.entries(captures)){
    expect(same(native.camera,hdr.camera),'Native/HDR captured the identical dolly',condition);
    const sky=delta(native.sky,hdr.sky),water=delta(native.water,hdr.water);
    expect(sky<=15&&water<=24,'Graduated pixel parity (opaque sky, looser transparent water)',{condition,sky,water});
    measured[condition]={skyDeltaRGB:sky,waterDeltaRGB:water,hdr:hdr.pipeline,
      skySamples:[native.skyCount,hdr.skyCount],waterSamples:[native.waterCount,hdr.waterCount]};
  }
  expect(delta(captures.Clear.native.fog,captures.Overcast.native.fog)>.015
    &&delta(captures.Clear.native.sky,captures.Overcast.native.sky)>2,'Overcast changed actual sky pixels and shared tint',captures);
  const shaderErrors=errors.filter(s=>/shader|gl_invalid|webgl.*(?:error|lost)|program.*(?:compile|link)/i.test(String(s)));
  expect(shaderErrors.length===0,'No camera-path or Garage shader/GL diagnostics',shaderErrors);
  return {measured:{pixels:measured,weatherHorizon:true,shaderErrors},smoke:{garage,coast:place,
    glossyCar:captures.Clear.native.carModel,screenCenter:captures.Clear.native.screenCenter},
    limitations:['Scripted coast dolly and weather after trusted launch; not driving or frame pacing.',
      'Garage checks its actual studio probe/light/exposure and capture; not a pixel comparison against old code.',
      'Transparent water allows compositor blending differences.']};
}
