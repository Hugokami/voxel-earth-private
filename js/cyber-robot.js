import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {cyberArmorShape} from './cyber-robot-forms.js';

// Quiet pearl ceramic over storm titanium. The smoked visor and one chest
// sweep are the focus; hands, joints and cuffs stay deliberately matte.
const coat=Object.freeze({
  pearl:0xb8c4c0, mist:0x839291, graphite:0x40525a, carbon:0x273239,
  visor:0x1b303a, silver:0x9caeac, mint:0x72bdb9
});
const hard=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.24});
const luminous=new T.MeshBasicMaterial({vertexColors:true});
const bodyParts=['Hips','Spine2','Head',...['Left','Right'].flatMap(side=>
  ['Arm','ForeArm','Hand','UpLeg','Leg','Foot'].map(part=>side+part))];

function shop(){
  const solids=[],marks=[],panels=[],indicators=[];
  const pos=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3(1,1,1);
  const matrix=new T.Matrix4(),axis=new T.Euler(),color=new T.Color();
  function piece(trim,kind,x,y,z,w,h,d,shape='suit',rx=0,ry=0,rz=0){
    const geo=cyberArmorShape(shape,w,h,d),points=geo.attributes.position;
    const signal=kind==='mint',rgb=new Float32Array(points.count*3);
    color.setHex(coat[kind]);
    for(let i=0;i<points.count;i++){
      const lift=T.MathUtils.clamp(points.getY(i)/h+.52,0,1);
      const grain=.010*Math.sin(i*1.39+points.getX(i)*130);
      const shade=signal?1:(.72+.22*lift+grain)*(geo.userData.shades?.[i]??1);
      rgb[i*3]=color.r*shade;rgb[i*3+1]=color.g*shade;rgb[i*3+2]=color.b*shade;
    }
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));
    geo.applyMatrix4(matrix.compose(pos.set(x,y,z),rot.setFromEuler(axis.set(rx,ry,rz)),scale));
    (signal?(trim?indicators:marks):(trim?panels:solids)).push(geo);
  }
  function fit(node,shadow=true){
    for(const [core,trim,material,label,cast] of [
      [solids,panels,hard,'Cyber ceramic chassis',true],
      [marks,indicators,luminous,'Cyber status accents',false]
    ]){
      if(!core.length)continue;
      const lowCount=core.reduce((sum,p)=>sum+p.index.count,0),pieces=core.concat(trim);
      const geometry=pieces.length===1?pieces[0]:mergeGeometries(pieces);
      if(pieces.length>1)for(const g of pieces)g.dispose();
      const mesh=new T.Mesh(geometry,material);
      mesh.name=label;mesh.castShadow=shadow&&cast;mesh.receiveShadow=shadow&&cast;
      mesh.userData.coreIndices=lowCount;
      node.add(mesh);
    }
    return node;
  }
  return {part:(...args)=>piece(false,...args),detail:(...args)=>piece(true,...args),fit};
}

function pelvis(add){
  add('carbon',0,-.055,0,.376,.192,.236,'suit');
  add('graphite',0,-.039,-.044,.40,.134,.173,'forearm');
  add('mist',0,-.025,-.141,.227,.068,.035,'arc');
  for(const side of [-1,1])
    add('mist',side*.183,-.103,.017,.126,.111,.132,'pauldron',0,0,side*.13);
}

function chest(add,_length,fine){
  add('carbon',0,-.045,.008,.341,.365,.212,'suit');
  add('graphite',0,.030,.010,.405,.264,.248,'chest');
  // Broad uninterrupted cuirass; its recessed sweep echoes the helmet visor.
  add('pearl',0,.058,-.086,.389,.234,.181,'chest');
  add('graphite',0,-.081,-.111,.302,.135,.076,'chest');
  add('visor',0,.051,-.179,.246,.040,.019,'rail');
  add('mint',0,.060,-.184,.127,.008,.008,'rail');
  fine('silver',0,.136,-.161,.033,.013,.004,'stencil');
  add('graphite',0,.029,.148,.242,.274,.128,'spine');
  add('mist',0,.044,.214,.128,.226,.038,'spine');
  fine('silver',0,.056,.234,.072,.110,.009,'recess',0,Math.PI,0);
  add('carbon',0,.159,.003,.128,.081,.125,'round');
}

function head(add,_length,fine){
  add('graphite',0,.085,.006,.238,.198,.214,'mask');
  add('pearl',0,.133,.018,.252,.174,.201,'crown');
  add('mist',0,.025,-.067,.176,.062,.109,'mask');
  add('graphite',0,.082,-.128,.226,.086,.058,'rail');
  add('visor',0,.091,-.140,.220,.066,.049,'rail');
  add('mint',0,.091,-.147,.172,.012,.026,'rail');
  fine('silver',0,.111,-.142,.171,.007,.035,'rail');
  for(const side of [-1,1]){
    add('pearl',side*.105,.051,-.028,.057,.077,.121,'hand',0,0,side*.10);
    add('mist',side*.132,.091,.017,.088,.041,.087,'round',0,0,Math.PI/2);
    fine('graphite',side*.152,.090,.016,.064,.010,.061,'round',0,0,Math.PI/2);
  }
  // Preserve the old overall helmet height without a tiny antenna or badge.
  add('pearl',-.012,.208,.043,.111,.051,.109,'crown');
}

function limb(add,role,len,fine){
  const leg=role==='UpLeg'||role==='Leg',top=role==='Arm'||role==='UpLeg';
  const wide=leg?.143:.108,depth=wide*(top?1.13:1.06);
  add('carbon',0,len*.455,.002,wide*.76,len*.795,depth*.84,'suit');
  add('graphite',0,len*.10,0,wide*1.04,len*.205,depth*.87,'round');
  add('pearl',0,len*.48,-depth*.287,wide,len*.65,depth*.615,top?'pauldron':leg?'calf':'forearm');
  if(top){
    add('pearl',0,len*.105,-depth*.16,wide*1.19,len*.24,depth*.84,'pauldron');
    fine('mist',0,len*.285,-depth*.530,wide*.57,len*.09,.013,'arc');
  }else{
    if(leg){
      add('mist',0,len*.62,-depth*.48,wide*.68,len*.32,.033,'calf');
      fine('mist',0,len*.378,-depth*.537,wide*.65,len*.059,.015,'arc');
    }else{
      // One close-fitting cuff. No glowing wrist readout or segmented plates.
      add('graphite',0,len*.815,-depth*.062,wide*.78,len*.170,depth*.74,'forearm');
      fine('mist',0,len*.48,-depth*.580,wide*.43,len*.040,.007,'arc');
    }
  }
}

function palm(add,side){
  add('carbon',0,.037,.003,.091,.081,.071,'hand');
  add('mist',0,.036,.028,.081,.064,.031,'hand');
  add('carbon',0,.073,-.010,.079,.044,.040,'fingers',-.33);
  add('carbon',side*.037,.011,-.016,.034,.048,.033,'hand',-.18,0,side*.34);
}

function boot(add,_length,fine){
  add('carbon',0,-.045,-.050,.147,.079,.258,'heel');
  add('pearl',0,-.012,-.083,.142,.092,.199,'heel');
  add('graphite',0,-.039,.041,.123,.093,.087,'heel');
  fine('mist',0,-.028,-.151,.108,.035,.042,'forearm');
}

function getParts(actor){
  const parts=new Map();
  actor.traverse(joint=>{
    if(!joint.isBone)return;
    const key=joint.name.match(/^mixamorig:?([A-Za-z0-9]+)_/)?.[1];
    if(key&&!parts.has(key))parts.set(key,joint);
  });
  return parts;
}

// Freeze visual offsets in the actual rig's neutral pose. The parent bones
// continue supplying motion, ground alignment and sockets for the character.
export function buildCyberRobot(body,actor){
  const bone=getParts(actor);
  if(bodyParts.some(name=>!bone.has(name)))return null;
  body.updateWorldMatrix(true,true);
  const point=joint=>body.worldToLocal(joint.getWorldPosition(new T.Vector3()));
  const plates=[];
  function mount(key,details,next){
    const joint=bone.get(key),at=point(joint);
    const group=new T.Group();
    group.name='Cyber robot · '+key;
    group.position.copy(at);
    let length=.22;
    if(next){
      const target=point(bone.get(next)).sub(at);
      length=target.length();
      const y=target.normalize(),z=new T.Vector3(0,0,1).addScaledVector(y,-y.z);
      if(z.lengthSq()<.015)z.set(1,0,0).addScaledVector(y,-y.x);
      z.normalize();
      group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y,z),y,z));
    }
    const batch=shop();
    details(batch.part,length,batch.detail);
    batch.fit(group);
    body.add(group);
    joint.attach(group);
    group.visible=false;
    plates.push(group);
  }
  mount('Hips',pelvis);mount('Spine2',chest);mount('Head',head);
  for(const side of ['Left','Right']){
    mount(side+'Arm',(add,n,fine)=>limb(add,'Arm',n,fine),side+'ForeArm');
    mount(side+'ForeArm',(add,n,fine)=>limb(add,'ForeArm',n,fine),side+'Hand');
    mount(side+'Hand',add=>palm(add,side==='Left'?-1:1));
    mount(side+'UpLeg',(add,n,fine)=>limb(add,'UpLeg',n,fine),side+'Leg');
    mount(side+'Leg',(add,n,fine)=>limb(add,'Leg',n,fine),side+'Foot');
    mount(side+'Foot',boot);
  }
  const meshes=plates.flatMap(part=>part.children);
  return {plates,setDetail(on){for(const mesh of meshes)setMeshDetail(mesh,on);},
    setVisible(on){for(const part of plates)part.visible=on;}};
}

function setMeshDetail(mesh,on){
  const count=on?mesh.geometry.index.count:mesh.userData.coreIndices;
  if(mesh.geometry.drawRange.count!==count)mesh.geometry.setDrawRange(0,count);
}

export function buildCyberViewHand(support=false){
  const group=new T.Group();group.name='Cyber robot - View sleeve';
  const {part:add,fit}=shop();
  add('carbon',0,-.124,.130,.144,.275,.136,'suit',-.86);
  add('pearl',0,-.112,.124,.138,.235,.128,'forearm',-.88);
  add('graphite',0,-.042,.057,.132,.050,.124,'round',.78);
  // Connected soft palm and one curled finger bank. The thumbs mirror, but
  // the caller's animated grip and local sleeve transforms stay untouched.
  add('carbon',0,-.007,-.009,.125,.115,.161,'hand');
  add('mist',0,.035,-.012,.098,.043,.106,'hand');
  add('carbon',0,-.024,-.066,.111,.058,.059,'fingers',.24);
  const side=support?1:-1;
  add('carbon',side*.047,-.013,-.017,.044,.062,.088,'hand',-.35,side*.15,-side*.25);
  const built=fit(group,false);
  group.setDetail=on=>{for(const mesh of group.children)setMeshDetail(mesh,on);};
  return built;
}
