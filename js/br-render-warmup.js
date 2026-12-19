import {Color,Group,InstancedMesh} from 'three';

const passengerNames=['Mil_Suit_R5_Head','Mil_Suit_R5__Plate','GreenCap'];
const parkedMaterials=['silver','paint','rubber','license','glass','logo','tex_shiny','window'];
const preferredCarNodes={silver:'boot009_0',paint:'boot002_0',rubber:'Cylinder001_2'};

export function quayWarmCarIndex(map){
  if(!map?.eastDistrict)return -1;
  return map.carSpots?.findIndex(([x,z])=>Math.abs(x-155.5)<.1&&Math.abs(z-105.5)<.1)??-1;
}

export async function optionalWarmModel(load,ms=1200,timedOut=()=>{}){
  let timer;
  try{
    return await Promise.race([
      Promise.resolve().then(load).catch(()=>null),
      new Promise(resolve=>{timer=setTimeout(()=>{resolve(null);try{timedOut();}catch{}},ms);})
    ]);
  }finally{clearTimeout(timer);}
}

export function createBrLaunchGate(){
  let pending=false;
  return {
    get pending(){return pending;},
    acquire(){
      if(pending)return null;
      pending=true;
      let released=false;
      return ()=>{if(!released){released=true;pending=false;}};
    }
  };
}

export function activateBehindLoader(start,warm,reveal,report){
  try{
    start?.();
    try{warm?.();}catch(error){report?.(error);}
  }finally{reveal();}
}

export function eastQuayWarmTargets(passengers,car,interior){
  const found=new Map(), vehicle=new Map();
  for(const root of passengers){
    root?.traverse(o=>{
      const name=o.material?.name;
      if(o.isSkinnedMesh&&passengerNames.includes(name)&&!found.has(name))found.set(name,o);
      // The static eye shares the head material, but uses a separate non-skinned program.
      if(o.isMesh&&!o.isSkinnedMesh&&name===passengerNames[0]&&o.parent?.name==="Mil_R5_Eye"&&!found.has("eye"))found.set("eye",o);
    });
    if(found.size===passengerNames.length+1)break;
  }
  car?.traverse(o=>{
    if(!o.isMesh||!o.visible||Array.isArray(o.material)||!parkedMaterials.includes(o.material.name))return;
    const name=o.material.name;
    if(!vehicle.has(name)||o.name===preferredCarNodes[name])vehicle.set(name,o);
  });
  return [...found.values(),...vehicle.values(),interior].filter(Boolean);
}

export function warmEastQuayFrame({renderer,scene,camera,composer,targets}){
  if(!targets.length||renderer.getContext().isContextLost())return false;
  const pass=composer?.passes.find(p=>p.scene===scene&&p.camera===camera);
  if(composer&&!pass)return false; // Don't prime an unrelated postprocessing chain.
  const view=camera.clone(false);
  // The detached view excludes the level and all live actors. The sample
  // primitives still reach Three's material/program code but rasterize offscreen.
  view.position.set(-8000,-8000,-8000);
  view.updateMatrixWorld(true);
  const group=new Group();group.name='East Quay render warmup';
  group.position.set(-12000,-12000,-12000);
  const instances=[];
  for(const source of targets){
    let mesh;
    if(source.isInstancedMesh){
      mesh=new InstancedMesh(source.geometry,source.material,1);
      if(source.instanceColor)mesh.setColorAt(0,new Color());
      mesh.receiveShadow=source.receiveShadow;
      instances.push(mesh);
    }else mesh=source.clone(false); // Skinned copies retain the real skin attributes and skeleton.
    mesh.matrixAutoUpdate=true;
    mesh.position.set(0,0,0);mesh.rotation.set(0,0,0);mesh.scale.setScalar(1);
    mesh.visible=true;mesh.frustumCulled=false;mesh.castShadow=false;
    group.add(mesh);
  }
  const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mipmap=renderer.getActiveMipmapLevel();
  const autoClear=renderer.autoClear,shadowUpdate=renderer.shadowMap.needsUpdate;
  const clearColor=renderer.getClearColor(new Color()),clearAlpha=renderer.getClearAlpha();
  const read=composer?.readBuffer,write=composer?.writeBuffer;
  const screen=composer?.passes.map(p=>p.renderToScreen);
  scene.add(group);
  try{
    renderer.shadowMap.needsUpdate=false;
    if(pass){
      pass.camera=view;
      composer.render(0);
    }else renderer.render(scene,view);
    return true;
  }finally{
    group.removeFromParent();
    for(const mesh of instances)mesh.dispose(); // Own instance buffers only, never the shared geometry/material.
    if(pass){
      pass.camera=camera;
      composer.readBuffer=read;composer.writeBuffer=write;
      composer.passes.forEach((p,i)=>{p.renderToScreen=screen[i];});
    }
    renderer.autoClear=autoClear;
    renderer.setClearColor(clearColor,clearAlpha);
    renderer.shadowMap.needsUpdate=shadowUpdate;
    renderer.setRenderTarget(target,face,mipmap);
  }
}
