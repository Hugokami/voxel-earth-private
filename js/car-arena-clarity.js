import * as T from 'three';

const finite=n=>Number.isFinite(n);
const AHEAD=12,START=2.65,WARNING_CAP=5;

// Centerline only: does not predict a hit, select a target, or alter Fire.
export function arenaForwardCue(player,yaw,range,blocked){
  if(!finite(player?.x)||!finite(player?.z)||!finite(yaw)||!finite(range)||range<=START)return null;
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  const at=d=>({x:player.x+dx*d,z:player.z+dz*d});
  let end=Math.min(range,AHEAD),stopped=false;
  if(blocked(player,at(end))){
    stopped=true;
    let lo=0,hi=end;
    for(let i=0;i<8;i++){
      const mid=(lo+hi)/2;
      if(blocked(player,at(mid)))hi=mid;else lo=mid;
    }
    end=Math.max(0,lo-.11);
  }
  if(end-START<.15)return null;
  return {yaw,stopped,start:START,end,tip:at(end),center:at((end+START)/2)};
}

// Fixed budget and static shapes in normal, low and reduced-motion modes.
export function createArenaClarity(group,driveY){
  const geometry=new T.BoxGeometry(1,1,1);
  const laneMaterial=new T.MeshBasicMaterial({color:0xb7f7ff,toneMapped:false});
  const lane=new T.Mesh(geometry,laneMaterial);
  const cap=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0xa2ebf4,toneMapped:false}));
  const warningGeometry=new T.ConeGeometry(.47,.75,3);
  const warningMaterial=new T.MeshBasicMaterial({color:0xffc963,toneMapped:false});
  const warnings=new T.InstancedMesh(warningGeometry,warningMaterial,WARNING_CAP);
  lane.name='Arena forward lane';
  cap.name='Arena forward stop';
  warnings.name='Arena rival windup';
  warnings.count=0;warnings.frustumCulled=false;warnings.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(lane,cap,warnings);
  const scratch=new T.Matrix4();
  function show(cue,threats){
    lane.visible=cap.visible=Boolean(cue);
    if(cue){
      lane.position.set(cue.center.x,driveY+.09,cue.center.z);
      lane.rotation.y=cue.yaw;lane.scale.set(.13,.06,cue.end-cue.start);
      cap.position.set(cue.tip.x,driveY+.1,cue.tip.z);
      cap.rotation.y=cue.yaw;cap.scale.set(cue.stopped?.63:.23,.085,.15);
      cap.material.color.setHex(cue.stopped?0xffbc78:0xa2ebf4);
    }
    const count=Math.min(threats.length,WARNING_CAP);
    for(let i=0;i<count;i++){
      const a=threats[i];
      warnings.setMatrixAt(i,scratch.makeTranslation(a.x,driveY+2.7,a.z));
    }
    warnings.count=count;warnings.visible=count>0;
    if(count)warnings.instanceMatrix.needsUpdate=true;
  }
  show(null,[]);
  return {show,dispose(){
    group.remove(lane,cap,warnings);
    warnings.dispose();geometry.dispose();warningGeometry.dispose();
    laneMaterial.dispose();cap.material.dispose();warningMaterial.dispose();
  }};
}
