import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Extrusion} from './profile-geometry.js';

export const RACE_RIVAL_SOURCES=Object.freeze([
  Object.freeze({id:'ferrari458',url:'assets/models/arena/ferrari.glb',yawOffset:0}),
  Object.freeze({id:'porsche911',url:'assets/models/arena/porsche911.glb',yawOffset:Math.PI}),
  Object.freeze({id:'mclaren',url:'assets/models/arena/mclaren_p1.glb',yawOffset:Math.PI}),
]);
const NEAR_SQ=52**2,FAR_SQ=66**2;
const PAINT=0,GLASS=1,RUBBER=2,LAMPS=3;
const styles=[
  // Long coupe, rounder rear-engine coupe, wide low winged roadster.
  {front:.76,deck:.88,cabin:1.73,roof:.46,center:.24,wing:false},
  {front:.86,deck:.57,cabin:1.92,roof:.57,center:.08,wing:false},
  {front:.64,deck:.90,cabin:1.47,roof:.40,center:.36,wing:true},
];

function shellGeometries(index){
  const s=styles[index],b=[[],[],[],[]];
  const part=(material,w,h,d,x,y,z)=>b[material].push(new Extrusion(w,h,d).translate(x,y,z));
  part(PAINT,2.05,.43,4.36,0,.50,0);
  part(PAINT,1.87,.17,1.34,0,s.front,-1.54);
  part(PAINT,2.04,.19,1.15,0,s.deck,1.55);
  part(GLASS,1.54,s.roof,s.cabin,0,.73+s.roof*.5,s.center);
  part(PAINT,1.23,.08,s.cabin*.68,0,.73+s.roof-.035,s.center);
  for(const side of [-1,1]){
    for(const z of [-1.38,1.38])b[RUBBER].push(
      new T.CylinderGeometry(.315,.315,.28,8).rotateZ(Math.PI/2).translate(side*.94,.335,z));
    part(PAINT,.34,.25,.94,side*.85,.65,1.43);
    part(LAMPS,index===1?.66:.48,.095,.075,side*.63,.67,2.19);
    if(s.wing)part(RUBBER,.09,.27,.13,side*.63,1.02,1.83);
  }
  if(s.wing)part(PAINT,1.94,.115,.46,0,1.18,1.79);
  return b.map(parts=>{
    const geometry=mergeGeometries(parts);
    for(const p of parts)p.dispose();
    return geometry;
  });
}

// Racing shares only the compact asset files with Arena, not its template/material owners.
export function createRaceRivalFleet({load,isLow=()=>false,startupBudgetMs=1200}={}){
  const templates=new Map(),shells=[],owned=new WeakMap();
  let request=null;
  const glass=new T.MeshStandardMaterial({color:0x152635,roughness:.40});
  const rubber=new T.MeshStandardMaterial({color:0x171e28,roughness:.82});
  const lamps=new T.MeshBasicMaterial({color:0xe13e39});

  async function prepare(){
    if(isLow()||!load)return;
    request??=Promise.allSettled(RACE_RIVAL_SOURCES.map(async source=>{
      const model=await load(source);
      if(!model?.isObject3D)return;
      let hasMesh=false;
      model.traverse(mesh=>{
        if(!mesh.isMesh)return;
        hasMesh=true;
        mesh.castShadow=false;
      });
      if(hasMesh)templates.set(source.id,model);
    }));
    // A cold/slow connection may miss the first grid; use its existing shell
    // for that race, and let completed templates benefit the next race only.
    let timer;
    try{await Promise.race([request,new Promise(done=>{timer=setTimeout(done,startupBudgetMs);})]);}
    finally{clearTimeout(timer);}
  }
  function make(index,color){
    const variant=index%RACE_RIVAL_SOURCES.length,item=RACE_RIVAL_SOURCES[variant];
    const root=new T.Group();root.name='Racing rival '+(index+1);
    const paint=new T.MeshStandardMaterial({color,roughness:.52,metalness:.18});
    const proxy=new T.Group();proxy.name='Racing rival silhouette';
    (shells[variant]??=shellGeometries(variant)).forEach((g,i)=>{
      proxy.add(new T.Mesh(g,[paint,glass,rubber,lamps][i]));
    });
    root.add(proxy);
    const source=isLow()?null:templates.get(item.id);
    const tint=new Map();
    let detail=null;
    if(source){
      detail=source.clone(true);detail.name='Racing rival compact detail';detail.visible=false;
      const recolor=material=>{
        if(!material?.color||!/^arena-paint(?:$|[-_ ])/i.test(material.name))return material;
        if(!tint.has(material)){
          const own=material.clone();
          own.color.lerp(paint.color,.78);
          tint.set(material,own);
        }
        return tint.get(material);
      };
      detail.traverse(mesh=>{
        if(mesh.isMesh)mesh.material=Array.isArray(mesh.material)?mesh.material.map(recolor):recolor(mesh.material);
      });
      root.add(detail);
    }
    root.userData.raceRival={variant:item.id,livery:color,detail:false};
    owned.set(root,{proxy,detail,paint,tint});
    return root;
  }
  function update(root,distanceSq){
    const item=owned.get(root);
    if(!item?.detail)return;
    const near=!isLow()&&distanceSq<(item.detail.visible?FAR_SQ:NEAR_SQ);
    if(near===item.detail.visible)return;
    item.detail.visible=near;
    item.proxy.visible=!near;
    root.userData.raceRival.detail=near;
  }
  function release(root){
    const item=owned.get(root);
    if(!item)return;
    item.paint.dispose();
    for(const material of item.tint.values())material.dispose();
    root.clear();
    owned.delete(root);
  }
  return {prepare,make,update,release};
}
