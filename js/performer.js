import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {mergeGeometries,deinterleaveGeometry} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildCyberRobot} from './cyber-robot.js';

// All instances share the same textures, geometry and clip data. Keep separate
// bone matrices per actor, but only one skeleton texture per outfit.
const tones=[0xffffff,0xb7cee3,0xf8cda5,0xadc5a4,0xcac2ce,0xe9e6ce];
const shadowGeo=new T.CircleGeometry(.35,16);
const shadowMat=new T.MeshBasicMaterial({color:0x101824,transparent:true,opacity:.25,depthWrite:false});
const asset=new GLTFLoader().loadAsync('assets/models/operator.glb').then(g=>{
  const batches=new Map();
  g.scene.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    if(o.material.name==='HeadphonesT'){o.visible=false;return;}
    if(!batches.has(o.material))batches.set(o.material,[]);
    batches.get(o.material).push(o);
  });
  for(const group of batches.values()){
    if(group.length===1)continue;
    for(const part of group)deinterleaveGeometry(part.geometry);
    const joined=mergeGeometries(group.map(o=>o.geometry));
    if(joined){group[0].geometry=joined;for(const part of group.slice(1))part.removeFromParent();}
  }
  return g;
}).catch(err=>{console.error('Character load failed',err);return null;});

export function performer(id,player=false){
  const root=new T.Group(),body=new T.Group(),torso=new T.Group(),elbowR=new T.Group();
  const weaponSlot=new T.Group(),shadow=new T.Mesh(shadowGeo,shadowMat);
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.024;
  root.add(body,shadow);body.add(torso,elbowR,weaponSlot);
  torso.position.y=1.1;
  const matArmor=new T.MeshStandardMaterial();
  const rig={root,body,torso,elbowR,weaponSlot,matArmor};
  const limbs=[],axis=new T.Vector3(),target=new T.Vector3(),turn=new T.Quaternion(),parentQ=new T.Quaternion();
  const pieces=[],legacy=[],clips=new Map(),wrist=new T.Vector3();
  let mixer,current,actor,hand,left,right,previous=0,low=false,robot,cyber=false,cyberDetail=true;
  const bulky=o=>['Mil_Suit_R5_Puches','Mil_Suit_Pads__R5'].includes(o.material.name);
  function setCyber(on){
    if(on&&!robot)return false;
    if(cyber===on)return true;
    cyber=on;
    robot?.setVisible(on);
    for(const o of legacy)o.visible=!on&&(!low||!bulky(o));
    return true;
  }
  if(player){
    rig.setCyber=setCyber;
    rig.setCyberDetail=on=>{cyberDetail=on;robot?.setDetail(on);};
    rig.cyberReady=()=>Boolean(robot);
    rig.cyberActive=()=>cyber;
  }
  rig.ready=asset.then(g=>{
    if(!g)return false;
    actor=clone(g.scene);
    actor.rotation.y=Math.PI;
    actor.scale.setScalar(.98);
    actor.position.y=-.07;
    body.add(actor);
    let skeleton;
    actor.traverse(o=>{
      if(player&&o.isMesh&&o.visible)legacy.push(o);
      const joint=o.name.match(/^mixamorig(Left|Right)(Arm|ForeArm|UpLeg|Leg)_/);
      if(joint&&o.children.length)limbs.push([o,joint[1]==='Left'?-1:1,joint[2],o.quaternion.clone()]);
      if(o.name.startsWith('mixamorigRightHand_'))hand=o;
      if(o.name.startsWith('mixamorigLeftToeBase_'))left=o;
      if(o.name.startsWith('mixamorigRightToeBase_'))right=o;
      if(!o.isSkinnedMesh||!o.visible)return;
      skeleton??=o.skeleton;
      o.skeleton=skeleton;
      o.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.6);
      if(id===0)o.frustumCulled=false;
      o.castShadow=true;
      if(o.material.name==='Mil_Suit_R5'){
        matArmor.copy(o.material);
        matArmor.color.multiply(new T.Color(tones[id%tones.length]));
        o.material=matArmor;
      }
      pieces.push(o);
    });
    mixer=new T.AnimationMixer(actor);
    for(const clip of g.animations)clips.set(clip.name,clip);
    pose(0,0,false,0,0,rig.chute?.visible);
    if(player){robot=buildCyberRobot(body,actor);robot?.setDetail(cyberDetail);}
    return true;
  });
  function pose(phase,pace,armed,kick=0,action=0,air=false,fall=0,far=false,stance=''){
    shadow.visible=!far&&!air&&!fall;
    weaponSlot.visible=armed&&!air&&!far&&!fall;
    if(!mixer)return;
    if(low!==far){
      low=far;
      for(const o of pieces){
        o.castShadow=!far;
        o.visible=!cyber&&(!far||!bulky(o));
      }
    }
    const gait=pace>.67?'run':pace>.08?'walk':'idle';
    const name=fall?'death':air?'jump_loop':stance==='slide'?'slide_loop':stance==='crouch'?(pace>.08?'crouch_walk':'crouch_idle'):
      stance==='heal'?'heal':action>.01?'reload':kick>.7?'shoot':kick>.28&&matArmor.emissiveIntensity>.1?'hit':(armed?'aim_':'')+gait;
    const now=performance.now()/1000,dt=Math.min(.15,Math.max(0,now-previous));previous=now;
    if(current?.getClip().name!==name){
      const next=mixer.clipAction(clips.get(name));
      next.reset().play();
      if(current)current.crossFadeTo(next,far?.04:.115,false);
      current=next;
    }
    if(fall||action>.01){
      current.paused=true;
      current.time=current.getClip().duration*Math.min(.999,fall||action);
    }else{
      current.paused=false;
      current.timeScale=pace>.08?.8+.35*pace:1;
    }
    for(const [bone,,,rest] of limbs)if(rest.applied){bone.quaternion.copy(rest);rest.applied=false;}
    mixer.update(dt);
    if(stance==='dive'||stance==='swim'||stance==='chute'){
      actor.position.y=-.07;
      const swim=stance==='swim',open=stance==='chute';
      for(const [bone,side,joint,rest] of limbs){
        rest.copy(bone.quaternion);rest.applied=true;
        const wave=side*Math.sin(phase*(swim?1.2:2.4));
        if(joint==='Arm')target.set(side*(open?.48:1),open?.84:swim?wave*1.8:.32,.1);
        if(joint==='ForeArm')target.set(side*(open?-.2:.25),open?1:swim?wave:.8,swim?-.7:-.32);
        if(joint==='UpLeg')target.set(side*(open?.12:.33),-1,swim?wave*.45:open?-.25:.06);
        if(joint==='Leg')target.set(0,-1,open?.3:.47+.16*wave);
        bone.parent.getWorldQuaternion(parentQ);
        target.normalize().applyQuaternion(root.getWorldQuaternion(turn)).applyQuaternion(parentQ.invert());
        axis.copy(bone.children[0].position).normalize().applyQuaternion(rest);
        bone.quaternion.premultiply(turn.setFromUnitVectors(axis,target));
      }
    }
    if(!air&&!fall){
      if(left&&right){
        const y=Math.min(actor.worldToLocal(left.getWorldPosition(wrist)).y,actor.worldToLocal(right.getWorldPosition(wrist)).y);
        actor.position.y=T.MathUtils.clamp(.045-y*.98,-.27,.12);
      }
    }
    if(hand&&weaponSlot.visible){
      hand.getWorldPosition(wrist);body.worldToLocal(wrist);
      weaponSlot.position.copy(wrist);
      weaponSlot.position.z-=.13;
      weaponSlot.rotation.set(.12*kick,0,-Math.sin(action*Math.PI)*.52);
    }
  }
  rig.pose=pose;
  return rig;
}
