import * as T from 'three';
import {mountBreakwaterBody} from './breakwater-robot-body.js';
import {mountBreakwaterForearm,mountBreakwaterHand} from './breakwater-hands.js';

export {buildBreakwaterViewHand as buildCyberViewHand} from './breakwater-hands.js';

const anchors={
  Arm:'ForeArm', ForeArm:'Hand', Hand:null,
  UpLeg:'Leg', Leg:'Foot', Foot:null
};
const bodyParts=['Hips','Spine2','Head',...['Left','Right'].flatMap(side=>
  Object.keys(anchors).map(part=>side+part))];

function getParts(actor){
  const parts=new Map();
  actor.traverse(joint=>{
    if(!joint.isBone)return;
    const key=joint.name.match(/^mixamorig:?([A-Za-z0-9]+)_/)?.[1];
    if(key&&!parts.has(key))parts.set(key,joint);
  });
  return parts;
}

// Same visual mounts as before: the stock operator owns the real bones,
// animation, grip and all game state. Only the mounted armor meshes change.
export function buildCyberRobot(body,actor){
  const bone=getParts(actor);
  if(bodyParts.some(name=>!bone.has(name)))return null;
  body.updateWorldMatrix(true,true);
  const point=joint=>body.worldToLocal(joint.getWorldPosition(new T.Vector3()));
  const plates=[];
  function mount(part,prefix='',side=0){
    const key=prefix+part,next=anchors[part];
    const joint=bone.get(key),at=point(joint);
    const group=new T.Group();
    group.name='Cyber robot · '+key;
    group.position.copy(at);
    let length=.22;
    if(next){
      const target=point(bone.get(prefix+next)).sub(at);
      length=target.length();
      const y=target.normalize(),z=new T.Vector3(0,0,1).addScaledVector(y,-y.z);
      if(z.lengthSq()<.015)z.set(1,0,0).addScaledVector(y,-y.x);
      z.normalize();
      group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y,z),y,z));
    }
    if(part==='ForeArm')mountBreakwaterForearm(group,length,side);
    else if(part==='Hand')mountBreakwaterHand(group,side);
    else mountBreakwaterBody(group,part,length,side);
    body.add(group);
    joint.attach(group);
    group.visible=false;
    plates.push(group);
  }
  for(const part of ['Hips','Spine2','Head'])mount(part);
  for(const prefix of ['Left','Right'])
    for(const part of Object.keys(anchors))mount(part,prefix,prefix==='Left'?-1:1);
  const meshes=plates.flatMap(part=>part.children);
  return {plates,setDetail(on){
    for(const mesh of meshes){
      const {geometry}=mesh,full=geometry.index.count;
      const visible=on?full:(mesh.userData.coreIndices??full);
      if(geometry.drawRange.count!==visible)geometry.setDrawRange(0,visible);
    }
  },setVisible(on){for(const part of plates)part.visible=on;}};
}
