import {Extrusion} from './profile-geometry.js';
import {scenery} from './challenge-scenery.js';
import * as T from 'three';
import {carriagePlan,trainLayout} from './train-carriages.js';
import {defenseMaps,reactor} from './tower-defense.js';

const navy=0x17213b, steel=0x475979, silver=0xa1b5cf, ivory=0xe4ecf7, cyan=0x48efff, gold=0xffb647;
import {roadLength,highways,highwayCenter} from './dead-highway.js';
import {skyfall,flightPath} from './skyfall-rescue.js';
export {roadLength};

export function world(id,stage,vehicle,art,campaignSeed=0,map=0){
  const {gates,pads,routes,accent=0xe4fcff,sky:skyTint}=defenseMaps[map];
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,1,.045,650);
  const sky={car:[0xc993ba,0xb98578,0x7497b6],train:[0x469edb],plane:[0xace5ff,0x9e8baa,0x633d92],tower:[skyTint??(map?0x86c7eb:0x594394)]}[id];
  scene.background=new T.Color(sky[stage%sky.length]);
  scene.fog=new T.Fog(scene.background,id==='car'?85:id==='plane'?77:32,id==='car'?245:id==='plane'?285:118);
  const sun=new T.DirectionalLight(0xffedd3,2.15);
  sun.position.set(42,70,23);
  sun.castShadow=id!=='train';
  const size=id==='plane'?84:44;
  Object.assign(sun.shadow.camera,{left:-size,right:size,bottom:-size,top:size,near:2,far:235});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00045;sun.shadow.normalBias=.045;
  const res=art.mobile?1024:1536;sun.shadow.mapSize.set(res,res);
  scene.add(sun.target);
  scene.add(sun,new T.HemisphereLight(0xfffaff,0xb4b3d2,1.86),camera);
  const cube=new Extrusion(),solid=new T.MeshLambertMaterial(),bright=new T.MeshBasicMaterial();
  const groups=new Map(), owned=new Set([solid,bright,cube]),updates=[];
  const temp=new T.Object3D();
  // Batch static scenery into spatial sections for frustum culling.
  function box(x,y,z,w,h,d,c,lit=false,angle=0,parent=scene){
    const key=parent.id+':'+lit+':'+Math.floor(z/70);
    if(!groups.has(key))groups.set(key,{parent,lit,parts:[]});
    temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(0,angle,0);temp.updateMatrix();
    groups.get(key).parts.push([temp.matrix.clone(),c]);
  }
  const materials=new Map();
  function piece(parent,x,y,z,w,h,d,c,lit=false){
    const key=c+':'+lit;
    if(!materials.has(key)){
      const mat=lit?new T.MeshBasicMaterial({color:c}):new T.MeshLambertMaterial({color:c});
      owned.add(mat);materials.set(key,mat);
    }
    const obj=new T.Mesh(cube,materials.get(key));obj.position.set(x,y,z);obj.scale.set(w,h,d);parent.add(obj);return obj;
  }
  function group(x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);scene.add(g);return g;
  }
  function batchActor(obj){
    // Body details share two draws per actor, with lit accents kept separate.
    const pieces=obj.children.slice();obj.clear();
    for(const glow of [false,true]){
      const list=pieces.filter(m=>Boolean(m.material.isMeshBasicMaterial)===glow);
      if(!list.length)continue;
      const batch=new T.InstancedMesh(cube,glow?bright:solid,list.length);
      list.forEach((m,i)=>{m.updateMatrix();batch.setMatrixAt(i,m.matrix);batch.setColorAt(i,m.material.color);});
      batch.castShadow=batch.receiveShadow=!glow;
      obj.add(batch);owned.add(batch);
    }
  }
  function sign(txt,z,y,width,height,color){
    const cv=document.createElement('canvas');cv.width=768;cv.height=96;
    const ctx=cv.getContext('2d');ctx.fillStyle='#0a1425';ctx.fillRect(0,0,768,96);
    ctx.fillStyle=color;ctx.font='bold 52px monospace';ctx.textAlign='center';ctx.fillText(txt,384,66,728);
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    const mat=new T.MeshBasicMaterial({map}),geo=new T.PlaneGeometry(width,height);
    const panel=new T.Mesh(geo,mat);panel.position.set(0,y,z);scene.add(panel);
    for(const item of [geo,map,mat])owned.add(item);
    return panel;
  }
  let seed=211+stage;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const sides=[-1,1];
  const detail=scenery({scene,owned,art,rand,box,updates,stage,id});
  const player=group();
  if(vehicle){
    const model=vehicle.clone(true);
    model.position.set(0,0,0);model.rotation.set(0,0,0);model.visible=true;
    model.traverse(o=>{if(o.isLight)o.visible=false;if(o.isMesh)o.castShadow=true;});
    player.add(model);
  }
  const doors=[],convoy=[],padMeshes=[],gateBeacons=[];
  if(id==='car'){
    detail.city();
    for(let z=-200;z>-roadLength;z-=220){
      sign('EXIT   '+(roadLength+z)+' m',z+1.06,7.75,8,1.02,'#aafee7').position.x=highwayCenter(stage,-z);
    }
    for(const fork of highways[stage].forks){
      const center=highwayCenter(stage,fork.at);
      const label=branch=>branch.name.toUpperCase();
      sign('← '+label(fork.left),-fork.at+.25,4.93,7.25,.92,'#a3ffcf').position.x=center-5.1;
      sign(label(fork.right)+' →',-fork.at+.25,4.93,7.25,.92,'#ffdb91').position.x=center+5.1;
    }
    const exit=highwayCenter(stage,roadLength);
    box(exit,6.2,-roadLength,23,1,1,cyan,true);
    sign(highways[stage].name.toUpperCase()+' / EXIT',-roadLength+.6,6.2,12,1.15,'#ffffff').position.x=exit;
    for(const s of sides)box(exit+s*10,3,-roadLength,.5,6,.5,cyan,true);

  } else if(id==='train'){
    const trim=[gold,cyan,0xffb568,0xff6747,0x62ffd9][stage];
    const width=trainLayout.widthScale;
    const coachBox=(x,y,z,w,...rest)=>box(x*width,y,z,w*width,...rest);
    const coachSlab=(x,y,z,w,...rest)=>detail.slab(x*width,y,z,w*width,...rest);
    const seat=[0x743244,0x235089,0x275d65,steel,0x425477][stage];
    const panel=stage===3?steel:0xcedbe6;
    coachSlab(0,-.12,-12,6,.24,29,10,0x918290);
    coachSlab(0,3.38,-12,6,.18,29,68,0xe6edff,0,1.5);
    const glass=new T.MeshStandardMaterial({color:0xabdcff,metalness:.41,roughness:.13,transparent:true,opacity:.21,depthWrite:false});
    owned.add(glass);
    for(const s of sides){
      const pane=new T.Mesh(cube,glass);pane.scale.set(.03,1.56,28);pane.position.set(s*2.84*width,1.76,-12);scene.add(pane);
      for(const edge of [1.07,2.43])coachBox(s*2.81,edge,-12,.05,.05,28,silver);
      for(const edge of [1.13,2.36])coachBox(s*2.80,edge,-12,.04,.018,28,ivory,true);
    }
    coachSlab(0,.01,-12,3.75,.025,29,68,stage===0?0xa44958:0x384f6a,0,.55);
    for(let j=0;j<30;j++)coachBox(0,.024,2-j,3.6,.006,.027,steel);
    for(const s of sides){
      coachBox(s*1.84,.026,-12,.028,.007,29,trim,true);
      coachBox(s*2.92,.48,-12,.14,.96,29,navy);
      coachBox(s*2.92,2.9,-12,.14,.83,29,panel);
      coachBox(s*2.85,.99,-12,.22,.09,29,steel);
      coachBox(s*2.77,2.53,-12,.32,.055,29,trim,true);
      coachBox(s*1.32,3.26,-12,.14,.038,29,0xfff4cb,true);
      coachBox(s*1.7,3.24,-12,.55,.08,29,navy);
      const fittingX=x=>Math.sign(x)*(2.95+(Math.abs(x)-1.25)*.82);
      const fittingBox=(x,y,z,w,...rest)=>box(fittingX(x),y,z,w*.78,...rest);
      const fittingSlab=(x,y,z,w,...rest)=>detail.slab(fittingX(x),y,z,w*.78,...rest);
      for(let j=0;j<10;j++){
        const z=.8-j*2.82;
        fittingBox(s*2.88,1.76,z,.22,1.6,.18,panel);
        fittingBox(s*2.75,1.74,z,.055,1.54,.06,steel);
        if(stage===3){
          const h=.78+rand()*1.52;
          fittingBox(s*1.99,h/2,z,1.52,h,1.9,rand()>.5?0x815334:steel);
          for(const k of [-.53,.53])fittingBox(s*1.99,h/2,z+k,1.56,h+.025,.12,navy);
          fittingBox(s*1.22,h*.66,z,.032,.27,.54,trim,true);
        } else if(stage===4||stage===2&&s===1){
          fittingBox(s*2,.45,z,1.68,.9,2.8,steel);fittingBox(s*2,.96,z,1.72,.115,2.8,ivory);
          if(stage===4){
            fittingBox(s*2,1.41,z,.18,.73,1.97,navy);
            for(let k=0;k<5;k++)fittingBox(s*1.9,1.18+k*.11,z,.04,.046,.3+rand()*1.5,k%2?cyan:trim,true);
            for(let k=0;k<6;k++)fittingBox(s*1.43,1.04,z-.5+k*.2,.26,.04,.09,k%2?cyan:gold,true);
          } else {
            fittingBox(s*2.3,1.3,z,.45,.65,.7,navy);fittingBox(s*2.04,1.36,z,.1,.13,.4,trim,true);
          }
        } else {
          fittingBox(s*1.96,.27,z,1.32,.5,.83,navy);
          fittingBox(s*1.96,.57,z,1.43,.22,.97,seat);
          fittingBox(s*1.96,1,z-.4,1.45,1.19,.22,seat);
          fittingBox(s*1.96,1.47,z-.27,1.06,.31,.075,ivory);
          fittingBox(s*1.96,1.07,z-.276,.78,.04,.05,trim);
          for(const t of [-1,1]){
            fittingBox(s*1.96+t*.65,1,z-.254,.08,1.07,.09,navy);
            fittingBox(s*1.96+t*.61,1,z-.2,.038,1.02,.026,trim);
          }
          fittingBox(s*1.96,.94,z-.248,.52,.16,.033,navy);
          fittingBox(s*1.96,.953,z-.222,.31,.021,.021,trim,true);
          for(const edge of [1.23,2.69])fittingBox(s*edge,.75,z,.11,.14,1.03,steel);
          if(stage===2||stage===0){
            fittingBox(s*1.94,.41,z+.91,.11,.82,.12,steel);fittingSlab(s*1.94,.86,z+.91,1.37,.08,.66,stage===0?10:67);
            fittingBox(s*1.91,.913,z+.91,.34,.026,.29,ivory);fittingBox(s*1.91,1.128,z+.91,.114,.006,.114,0x572d28);
            fittingBox(s*1.59,.928,z+.8,.22,.048,.28,0x1c3962);fittingBox(s*1.59,.955,z+.8,.17,.009,.21,0x9be6ff,true);
            fittingBox(s*1.91,1.01,z+.91,.14,.22,.14,0xffdeaa);
          }
          if(stage===1){
            fittingBox(s*2.44,2.48,z,.91,.09,2.82,steel);
            fittingBox(s*2.43,2.69,z,.63,.34,1.1,j%2?0x984639:navy);
            fittingBox(s*2.43,2.69,z,.66,.36,.09,gold);
          }
        }
      }
      const outside=group();
      for(let k=0;k<30;k++){
        const z=-100+5*k,h=5+rand()*30;
        coachBox(s*14,h/2-9,z,6,h,4.8,steel,false,0,outside);
        coachBox(s*10.88,1,z+2.35,.18,13,.25,navy,false,0,outside);
        for(let n=0;n<6;n++)coachBox(s*10.97,n*2-5,z,.09,.42,3.5,n%3?cyan:gold,true,0,outside);
        coachBox(s*4.9,1.4,z,.22,5,.2,navy,false,0,outside);
      }
      updates.push(t=>outside.position.z=t*26%50);
      const tunnel=piece(scene,s*3.5*width,1.5,-12,.4,6,35,0x0c1428);
      updates.push(t=>tunnel.visible=t%16>13);
      const door=piece(scene,s*trainLayout.doorHalf,1.22,trainLayout.door,1.62,2.44,.1,steel);
      doors.push(door);
      piece(door,0,.11,.23,.67,.44,.18,navy);piece(door,-s*.61,0,.28,.04,.95,.13,trim,true);
      box(s*3.19,1.6,-25.7,3.13,3.2,.27,panel);
    }
    const passing=group(8.5,0,-102);
    for(let k=0;k<14;k++){
      coachBox(0,1,k*3,3.6,3.4,3,ivory,false,0,passing);
      coachBox(-1.84,1.62,k*3,.11,1.29,2.74,navy,false,0,passing);
      coachBox(-1.9,.7,k*3,.11,.2,3,cyan,true,0,passing);
    }
    updates.push(t=>passing.position.z=(t*41)%460-106);
    for(let k=0;k<14;k++){
      coachBox(0,3.23,1-k*2,.83,.09,1.45,ivory);
      for(let i=0;i<4;i++)coachBox(0,3.173,1-k*2+i*.09,.53,.025,.035,steel);
    }
    coachBox(0,1.6,2,6,3.2,.2,navy);coachBox(0,2.89,-25.7,2.4,.9,.19,navy);
    for(const [x,z,w,d,h] of carriagePlan(stage,campaignSeed).cover){
      const color=stage===3?0x77563d:stage===2?seat:steel;
      box(x,h/2,z,w,h,d,color);
      box(x,h-.06,z,w+.06,.1,d+.06,silver);
      for(const side of sides){
        box(x+side*(w/2-.12),h*.51,z,.1,h,.08,navy);
        box(x,h*.68,z+side*(d/2+.018),w*.63,.07,.026,trim,true);
      }
    }
    box(0,-.13,-27.8,3.3,.28,4.4,steel);
    box(0,2.58,-27.8,3.3,.24,4.4,navy);
    for(const side of sides){
      box(side*1.69,1.24,-27.8,.17,2.48,4.4,steel);
      box(side*1.56,2.38,-27.8,.1,.09,4.4,trim,true);
      box(side*.86,.05,-27.8,.034,.03,4.4,trim,true);
    }
    box(0,1.25,-30,3.3,2.5,.24,navy);
    box(0,1.15,-29.87,1.92,2.3,.12,steel);
    box(0,1.52,-29.79,.85,.55,.04,0x6a9caf);
    sign(stage===4?'CAB ACCESS':'NEXT CARRIAGE',-29.74,2.1,1.35,.22,'#c8ffef');
    sign(stage===4?'05   /   TERMINUS':'0'+(stage+1)+'   /   EXPRESS',-25.54,2.85,2.16,.34,'#ffcd79');
    const glow=new T.PointLight(trim,3,6);glow.position.set(0,2.4,-23);scene.add(glow);
    updates.push(t=>{glow.intensity=3+Math.sin(t*4);});
  } else if(id==='plane'){
    detail.islands();
    for(let i=-1;i<=1;i++){
      const ship=group(i*9,6,-18-Math.abs(i)*5);convoy.push(ship);
      piece(ship,0,0,0,3,1.6,7,0x2562ac);piece(ship,0,.95,0,2,.45,5,ivory);
      piece(ship,0,0,3.53,2,.55,.12,cyan,true);piece(ship,0,0,0,6,.44,2,ivory);batchActor(ship);
    }
    const sector=skyfall[stage];
    for(const [distance,x,y] of sector.path.slice(1,-1)){
      for(const side of sides){
        box(x+side*33,y-14,-distance,.8,20,.95,steel);
        box(x+side*33,y-4,-distance,2,.55,2,sector.tint,true);
      }
    }
    if(stage===2){
      const exit=flightPath(stage,sector.length);
      for(let i=0;i<36;i++){
        const a=i*Math.PI/18;
        box(exit.x+37*Math.cos(a),exit.y+37*Math.sin(a),-sector.length,5.8,5.8,7,i%2?0xeb60ff:navy,i%2===1);
      }
    }
  } else {
    detail.fortress();
    if(map){
      detail.slab(0,-.03,0,37,.08,39,76,skyTint??0x83cdee,0,3);
      for(const side of sides)for(let i=0;i<12;i++){
        const h=1+(i*7%5)*.65;
        box(side*17,h/2,-17+i*2.8,1.2,h,1.2,skyTint??0x6fbded);
        box(side*17,h,-17+i*2.8,1.24,.2,1.24,accent,true);
      }
    }
    if(map===6)for(const route of routes){
      const end=route.segments[0],x=end.x+end.dx,z=end.z+end.dz;
      box(x,.06,z,3.2,.12,2.5,steel);
      for(const side of sides)box(x+side*1.4,.2,z,.18,.24,2.5,accent,true);
    }
    if(map===2||map===4)for(let j=0;j<6;j++){
      const z=-16+j*4.5;
      for(const side of sides)box(side*16,3.6,z,.25,7.2,.25,accent,true);
      if(map===2)box(0,4,z,1.5,.05,.15,accent,true);
    }
    if(map===3||map===5)for(const side of sides)for(let i=0;i<9;i++){
      const h=map===3?.06:1+i%3;
      box(side*15.8,h/2,-16+i*3,1.1,h,2.2,accent,map===3);
    }
    for(let i=-18;i<=18;i+=3){
      box(i,.005,0,.045,.01,41,steel);box(0,.005,i,39,.01,.045,steel);
    }
    for(const [lane,gate] of gates.entries()){
      const y=.025+lane*.006;
      for(const segment of routes[lane].segments){
        const {x,z,dx,dz,size}=segment;
        const angle=Math.atan2(dx,dz);
        detail.slab(x+dx/2,y,z+dz/2,2.34,.036,size+.25,76,gate.color,angle,1.8);
        for(const sign of sides){
          box(x+dx/2+sign*dz/size*1.18,y+.035,z+dz/2-sign*dx/size*1.18,.065,.025,size,gate.color,true,angle);
        }
        for(let i=1;i<size/2;i++){
          const t=i*2/size;
          box(x+dx*t,y+.037,z+dz*t,.42,.026,.11,gate.color,true,angle);
        }
      }
      const [x,z]=gate.path[0];
      const signal=group(x,7.35,z+1.2);
      piece(signal,0,0,0,1.55,.16,.44,gate.color,true);
      piece(signal,0,0,0,.93,.15,1.04,gate.color,true);
      batchActor(signal);gateBeacons.push(signal);
      sign(gate.name.toUpperCase(),z+1.36,6.85,2.34,.29,'#e6efff').position.x=x;
    }
    for(const [x,z] of pads){
      detail.slab(x,.02,z,2.42,.12,2.42,30);
      for(const a of sides)for(const b of sides){
        box(x+a*.96,.11,z+b*.96,.36,.16,.36,navy);
        box(x+a*.96,.21,z+b*.96,.29,.055,.29,gold,true);
      }
      box(x,.09,z,1.62,.08,1.62,navy);
      box(x,.147,z,.92,.03,.19,cyan,true);box(x,.147,z,.19,.03,.92,cyan,true);
      padMeshes.push(piece(scene,x,.155,z,1.58,.018,1.58,cyan,true));
    }
    box(reactor[0],.25,reactor[1],6,.45,6,navy);box(reactor[0],.5,reactor[1],5,.13,5,0xf576ff,true);
    const core=piece(scene,0,3.5,12,2.3,2.3,2.3,0xff87ff,true);
    const orbit=group(0,3.4,12);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const node=piece(orbit,2.65*Math.cos(a),.65*Math.cos(2*a),2.65*Math.sin(a),.35,.34,.35,0xe08bff,true);
      node.rotation.z=.78;
    }
    updates.push(t=>orbit.rotation.y=t*.66);
    core.rotation.z=.785;updates.push(t=>{core.rotation.y=t;core.position.y=3.55+Math.sin(t*2)*.25;});
    for(const s of sides)box(s*2.4,2.4,12,.6,4.8,.8,steel);
  }
  detail.bake();
  for(const {parent,parts,lit} of groups.values()){
    const batch=new T.InstancedMesh(cube,lit?bright:solid,parts.length);
    parts.forEach(([matrix,c],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,new T.Color(c));});
    batch.receiveShadow=!lit;batch.castShadow=!lit&&id!=='train';parent.add(batch);owned.add(batch);
  }
  groups.clear();
  function rangePreview(){
    const geo=new T.RingGeometry(.985,1,72);
    const mat=new T.MeshBasicMaterial({color:0x66ffca,transparent:true,opacity:.88,depthWrite:false,depthTest:false});
    owned.add(geo);owned.add(mat);
    const ring=new T.Mesh(geo,mat);
    ring.rotation.x=-Math.PI/2;ring.renderOrder=20;ring.visible=false;scene.add(ring);
    return ring;
  }
  return {scene,camera,player,doors,convoy,padMeshes,piece,group,batchActor,gateBeacons,rangePreview,
    update(t){for(const fn of updates)fn(t);},
    lighting(){
      detail.dome.position.copy(camera.position);
      const z=id==='car'||id==='plane'?player.position.z-23:0;
      sun.target.position.set(0,0,z);sun.position.set(26,82,z+37);
    },
    dispose(){sun.shadow.dispose();for(const resource of owned)resource.dispose();scene.clear();}
  };
}
