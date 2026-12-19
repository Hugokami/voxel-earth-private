import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ProfileGeometry,Extrusion} from './profile-geometry.js';

const finish={
  ceramic:new T.MeshStandardMaterial({color:0xe2e7e3,metalness:.23,roughness:.49}),
  graphite:new T.MeshStandardMaterial({color:0x20323a,metalness:.56,roughness:.44}),
  rubber:new T.MeshStandardMaterial({color:0x0f1d25,roughness:.86}),
  cyan:new T.MeshBasicMaterial({color:0x5af0e5}),
  amber:new T.MeshBasicMaterial({color:0xffad58}),
  steel:new T.MeshStandardMaterial({color:0x6f9095,metalness:.67,roughness:.36})
};
const bodyParts=['Hips','Spine2','Head',...['Left','Right'].flatMap(side=>
  ['Arm','ForeArm','Hand','UpLeg','Leg','Foot'].map(part=>side+part))];

function shop(){
  const stock=new Map();
  const pos=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3(1,1,1),matrix=new T.Matrix4(),axis=new T.Euler();
  function part(kind,x,y,z,w,h,d,shape='plate',rx=0,ry=0,rz=0){
    const geo=shape==='rib'?new Extrusion(w,h,d):
      shape==='round'?new T.CylinderGeometry(w/2,w/2,h,8,1):
      new ProfileGeometry(w,h,d,.34);
    matrix.compose(pos.set(x,y,z),rot.setFromEuler(axis.set(rx,ry,rz)),scale);
    geo.applyMatrix4(matrix);
    if(!stock.has(kind))stock.set(kind,[]);
    stock.get(kind).push(geo);
  }
  function fit(node,shadow=true){
    for(const [kind,geometries] of stock){
      const mesh=new T.Mesh(geometries.length===1?geometries[0]:mergeGeometries(geometries),finish[kind]);
      if(geometries.length>1)for(const g of geometries)g.dispose();
      mesh.name='Cyber finish · '+kind;
      mesh.castShadow=shadow&&kind!=='cyan'&&kind!=='amber';
      mesh.receiveShadow=shadow;
      node.add(mesh);
    }
    return node;
  }
  return {part,fit};
}

function pelvis(add){
  add('graphite',0,-.043,0,.40,.20,.255,'rib');
  add('ceramic',0,-.031,-.107,.312,.108,.093);
  add('cyan',0,-.020,-.158,.084,.013,.011,'rib');
  for(const side of [-1,1]){
    add('graphite',side*.175,-.105,.015,.136,.132,.135,'round',0,0,Math.PI/2);
    add('steel',side*.234,-.105,.015,.074,.024,.074,'round',0,0,Math.PI/2);
  }
}
function chest(add){
  add('rubber',0,-.043,0,.347,.382,.216,'rib');
  add('graphite',0,.03,.004,.407,.274,.24);
  add('ceramic',0,.06,-.085,.402,.235,.173);
  add('graphite',0,.052,-.174,.167,.11,.024);
  add('cyan',0,.052,-.189,.106,.051,.009,'rib');
  add('steel',0,.115,-.176,.105,.016,.007,'rib');
  for(const side of [-1,1]){
    for(let i=0;i<3;i++)add('steel',side*.11,-.106+i*.041,-.117,.076,.015,.059,'rib',0,0,side*.14);
    add('cyan',side*.186,.01,-.12,.013,.109,.017,'rib');
    add('steel',side*.102,.01,.159,.111,.26,.108,'rib');
    add('ceramic',side*.102,.048,.214,.108,.177,.035);
    add('cyan',side*.102,.037,.235,.027,.093,.007,'rib');
  }
  add('amber',.145,.135,-.177,.039,.023,.013,'rib');
  add('rubber',0,.162,.004,.132,.09,.115,'round');
}
function head(add){
  add('graphite',0,.084,0,.233,.205,.206);
  add('ceramic',0,.141,.009,.252,.137,.217);
  add('rubber',0,.091,-.112,.208,.062,.036);
  add('cyan',-.020,.098,-.133,.126,.019,.013,'rib');
  add('amber',.073,.096,-.137,.037,.026,.014,'rib');
  add('graphite',0,.041,-.103,.159,.038,.037);
  for(const side of [-1,1]){
    add('steel',side*.129,.089,.014,.088,.032,.088,'round',0,0,Math.PI/2);
    add('cyan',side*.151,.09,.018,.040,.012,.040,'round',0,0,Math.PI/2);
  }
  add('graphite',-.065,.199,.045,.042,.034,.063,'rib');
  add('steel',-.063,.225,.049,.018,.026,.045,'rib');
  add('amber',-.063,.240,.049,.016,.008,.033,'rib');
}
function limb(add,role,len){
  const leg=role==='UpLeg'||role==='Leg', top=role==='Arm'||role==='UpLeg';
  const wide=leg?.143:.108,depth=wide*(top?1.13:1.06);
  add('graphite',0,len*.46,0,wide*.81,len*.78,depth*.8,'rib');
  add('ceramic',0,len*.48,-depth*.31,wide,len*.60,depth*.54);
  add('graphite',0,len*.83,0,wide*.78,len*.12,depth*.69,'rib');
  add(top?'graphite':'steel',0,len*.12,0,wide*1.05,len*.22,depth*.78,'round');
  add('cyan',0,len*.48,-depth*.595,.016,len*.33,.008,'rib');
  if(top){
    add('ceramic',0,len*.10,-depth*.18,wide*1.2,len*.24,depth*.84);
    add('graphite',0,len*.23,-depth*.60,wide*.71,.024,.016,'rib');
  }else{
    add('steel',0,len*.39,depth*.43,wide*.60,len*.41,.028,'rib');
    add('amber',0,len*.71,-depth*.55,.033,.019,.012,'rib');
  }
}
function palm(add,scale=1){
  add('graphite',0,.036*scale,0,.091*scale,.077*scale,.074*scale,'rib');
  add('ceramic',0,.033*scale,.033*scale,.080*scale,.064*scale,.029*scale);
  add('cyan',0,.045*scale,.050*scale,.037*scale,.013*scale,.009*scale,'rib');
  for(const dx of [-.024,0,.024])add('steel',dx*scale,.083*scale,-.007*scale,.020*scale,.037*scale,.030*scale,'rib');
}
function boot(add){
  add('rubber',0,-.040,-.059,.147,.081,.257,'rib');
  add('ceramic',0,-.010,-.085,.141,.091,.196);
  add('graphite',0,-.039,.041,.121,.095,.093,'rib');
  add('cyan',0,.023,-.153,.072,.012,.014,'rib');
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
    details(batch.part,length);
    batch.fit(group);
    body.add(group);
    joint.attach(group);
    group.visible=false;
    plates.push(group);
  }
  mount('Hips',pelvis);mount('Spine2',chest);mount('Head',head);
  for(const side of ['Left','Right']){
    mount(side+'Arm',(add,n)=>limb(add,'Arm',n),side+'ForeArm');
    mount(side+'ForeArm',(add,n)=>limb(add,'ForeArm',n),side+'Hand');
    mount(side+'Hand',add=>palm(add));
    mount(side+'UpLeg',(add,n)=>limb(add,'UpLeg',n),side+'Leg');
    mount(side+'Leg',(add,n)=>limb(add,'Leg',n),side+'Foot');
    mount(side+'Foot',boot);
  }
  return {plates,setVisible(on){for(const part of plates)part.visible=on;}};
}

export function buildCyberViewHand(){
  const group=new T.Group();group.name='Cyber robot · View sleeve';
  const {part:add,fit}=shop();
  add('graphite',0,-.124,.132,.144,.275,.137,'rib',-.86);
  add('ceramic',0,-.106,.131,.134,.224,.121,'plate',-.88);
  add('cyan',0,-.047,.13,.029,.105,.013,'rib',-.89);
  add('steel',0,-.041,.064,.139,.045,.139,'round',.78);
  add('amber',.046,-.04,.035,.017,.038,.015,'rib');
  add('graphite',0,-.007,-.009,.125,.118,.163);
  add('ceramic',0,.043,-.008,.096,.034,.13);
  for(const x of [-.037,0,.037])add('steel',x,-.03,-.078,.028,.048,.045,'rib',.28);
  return fit(group,false);
}
