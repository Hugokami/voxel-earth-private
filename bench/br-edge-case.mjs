function key(call,type,code,key){
  return call('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode:key.toUpperCase().charCodeAt(0)});
}
async function touchDrive(call,evaluate){
  const box=await evaluate(`(()=>{const r=document.getElementById('touch-joy').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width}})()`);
  return (type,x=0,y=0)=>call('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[
    {id:0,x:box.x+x*box.w,y:box.y+y*box.w}
  ]});
}
export const edgeFixtureSource=`
window.voxelBrEdge=(()=>{
  const raw=(x,z)=>{
    x=Math.floor(x);z=Math.floor(z);const chunk=importedChunks.get((x>>4)+','+(z>>4));
    if(!chunk)return null;
    const col=(x&15)+16*(z&15);
    let y=chunk.height;while(y&&!chunk.data[col+256*(y-1)])y--;
    return y;
  };
  function stateOf(){
    const car=vehicles.car,{x,y,z}=car.pos;
    return {map:activeBrMap.id,mode:state.mode,phase:brMatch.phase,x,y,z,yaw:car.yaw,raw:raw(x,z),
      floor:brPackedFloor(x,z,y),cameraY:camera.position.y,cameraSolid:isSolid(camera.position.x,camera.position.y,camera.position.z),
      hp:car.hp,speed:car.speed,spec:car.spec.id};
  }
  async function place(x,z,yaw){
    const car=vehicles.car,y=brPackedFloor(x,z,activeBrMap.maxY+12);
    if(y===null)throw Error('Fixture starts on unsupported terrain');
    await equipCarSpec(CAR_FLEET.findIndex(v=>v.id==='aventador'),0xffffff);
    car.pos.set(x,y+.04,z);car.yaw=car.travelYaw=yaw;car.speed=car.steer=0;car.hp=car.maxHp=380;
    car.destroyed=false;car.mesh.visible=true;enterMode('car');return true;
  }
  const samples=[];
  let tracing=false;
  function trace(){
    samples.length=0;tracing=true;
    function frame(){
      if(!tracing)return;
      samples.push(stateOf());requestAnimationFrame(frame);
    }
    frame();
  }
  function collect(){tracing=false;return samples.slice();}
  function putBelow(x,y,z){vehicles.car.pos.set(x,y,z);}
  return {state:stateOf,place,trace,collect,putBelow};
})();`;

async function driveMeridianQuay({call,evaluate,wait,shot,touch}){
  const track=[];
  const bend=266.5,middle=114.5;
  for(let x=154.5;x<=bend;x+=.5)track.push([x,104.5]);
  for(let i=1;i<=60;i++){
    const a=Math.PI*i/60;
    track.push([bend+Math.sin(a)*10,middle-Math.cos(a)*10]);
  }
  for(let x=bend-.5;x>=155;x-=.5)track.push([x,124.5]);
  await evaluate('voxelBrEdge.place(154.5,104.5,-Math.PI/2)');
  await wait(350);
  await shot('quay-approach');
  const drive=touch?await touchDrive(call,evaluate):null;
  const down=new Set();
  async function hold(code,should){
    if(down.has(code)===should)return;
    await key(call,should?'keyDown':'keyUp',code,code.slice(-1).toLowerCase());
    if(should)down.add(code);else down.delete(code);
  }
  let nearest=0,worst=0,maxX=-Infinity,frames=0,pose,inbound=false,outbound=false,captured=false,gateway=false;
  if(drive)await drive('touchStart',0,-.11);
  else await hold('KeyW',true);
  try{
    const end=Date.now()+145000;
    while(Date.now()<end){
      pose=await evaluate('voxelBrEdge.state()');
      let distance=Infinity;
      for(let i=Math.max(0,nearest-7);i<Math.min(track.length,nearest+31);i++){
        const now=Math.hypot(pose.x-track[i][0],pose.z-track[i][1]);
        if(now<distance){distance=now;nearest=i;}
      }
      worst=Math.max(worst,distance);maxX=Math.max(maxX,pose.x);frames++;
      if(pose.mode!=='car'||pose.floor!==20||pose.y<19.95||distance>4.35||pose.cameraSolid){
        await shot('quay-drive-failure');throw Error('East Quay drive lost support '+JSON.stringify({pose,nearest,worst}));
      }
      if(pose.x>241&&pose.z<110)inbound=true;
      if(inbound&&pose.x<239&&pose.z>119)outbound=true;
      if(!gateway&&pose.x>225&&pose.z<110){gateway=true;await shot('quay-gateway');}
      if(!captured&&pose.x>255&&pose.z<110){captured=true;await shot('quay-in-district');}
      if(nearest>=track.length-4&&distance<2.25)break;
      const ahead=track[Math.min(track.length-1,nearest+9)];
      const desired=Math.atan2(pose.x-ahead[0],pose.z-ahead[1]);
      const delta=Math.atan2(Math.sin(desired-pose.yaw),Math.cos(desired-pose.yaw));
      if(drive){
        const bendAhead=pose.x>250&&pose.z>100&&pose.z<129;
        const steer=Math.max(-.30,Math.min(.30,-delta*.55));
        const throttle=pose.speed>(bendAhead?5.8:11)?0:bendAhead?-.077:-.105;
        await drive('touchMove',steer,throttle);
      }else{
        await hold('KeyA',delta>.105);
        await hold('KeyD',delta<-.105);
        const cap=pose.x>258&&pose.z>101&&pose.z<128?7.5:14;
        await hold('KeyW',pose.speed<cap);
      }
      await wait(touch?76:45);
    }
  }finally{
    if(drive)await drive('touchEnd');
    for(const code of [...down])await hold(code,false);
  }
  await shot('quay-return');
  if(nearest<track.length-4||maxX<272||!inbound||!outbound)throw Error('Driver did not complete the East Quay loop '+JSON.stringify({pose,nearest,worst,maxX,inbound,outbound}));
  return {touch,frames,worstCenterOffset:worst,maxX,inbound,outbound,returnX:pose.x,returnZ:pose.z};
}

async function verifyMeridianQuay({call,evaluate,wait,waitFor,shot,touch}){
  await waitFor('voxelBrEdge.state().phase==="combat"',400);
  const road=await driveMeridianQuay({call,evaluate,wait,shot,touch});
  await evaluate('voxelBrEdge.place(291.5,136.5,-Math.PI/2)');
  await wait(350);
  const start=await evaluate('voxelBrEdge.state()');
  await evaluate('voxelBrEdge.trace()');
  const drive=touch?await touchDrive(call,evaluate):null;
  if(drive)await drive('touchStart',0,-.24);
  else await key(call,'keyDown','KeyW','w');
  try{
    await waitFor('voxelBrEdge.state().x>296');
    await wait(800);
  }finally{
    if(drive)await drive('touchEnd');
    else await key(call,'keyUp','KeyW','w');
  }
  await wait(400);
  const after=await evaluate('voxelBrEdge.state()'),frames=await evaluate('voxelBrEdge.collect()');
  if(!frames.length||frames.some(f=>f.x>=303||f.floor!==20||f.y<19.95)||after.cameraSolid||Math.abs(after.speed)>1){
    await shot('quay-edge-failed');throw Error('East Quay edge did not keep the car supported '+JSON.stringify({start,after}));
  }
  await shot('quay-edge-safe');
  await evaluate('voxelBrEdge.putBelow(309,16,136.5)');
  await waitFor('voxelBrEdge.state().x<303&&voxelBrEdge.state().y>19.95');
  const recovered=await evaluate('voxelBrEdge.state()');
  if(recovered.mode!=='car'||recovered.floor==null||recovered.speed!==0||recovered.spec!==start.spec)throw Error('East Quay edge recovery failed '+JSON.stringify(recovered));
  return {map:'cheminecraft',road,start,after,recovered,frames:frames.length,scriptedStartAndRecoveryPlacement:true};
}

export async function verifyBrEdge({call,evaluate,wait,waitFor,shot,touch,map}){
  if(map==='cheminecraft')return verifyMeridianQuay({call,evaluate,wait,waitFor,shot,touch});
  const oldvale=map==='oldvale';
  await waitFor('voxelBrEdge.state().phase==="combat"',400);
  await evaluate(oldvale?'voxelBrEdge.place(-347.5,-345.5,Math.PI/2)':'voxelBrEdge.place(201.5,104.5,-Math.PI/2)');
  await waitFor('voxelBrEdge.state().mode==="car"');
  await wait(350);
  const start=await evaluate('voxelBrEdge.state()');
  if(start.spec!=='aventador')throw Error('Wrong reproduction model');
  await evaluate('voxelBrEdge.trace()');
  const drive=touch?await touchDrive(call,evaluate):null;
  if(touch)await drive('touchStart',0,-.24);
  else await key(call,'keyDown','KeyW','w');
  try{
    await waitFor(oldvale?'voxelBrEdge.state().x<-348.85':'voxelBrEdge.state().x>204.8');
    await wait(900);
  }finally{
    if(touch)await drive('touchEnd');
    else await key(call,'keyUp','KeyW','w');
  }
  await wait(400);
  const after=await evaluate('voxelBrEdge.state()'),frames=await evaluate('voxelBrEdge.collect()');
  if(!frames.length||frames.some(f=>oldvale?(f.x< -349.19||f.y<20.5||f.floor==null):(f.x>=205.19||f.y<19.95||f.floor!==20))||
    after.hp!==start.hp||after.cameraSolid||Math.abs(after.speed)>1){
    await shot('edge-failed');throw Error('BR car crossed edge or clipped on supported approach '+JSON.stringify({start,after}));
  }
  await shot('edge-safe');
  await evaluate(oldvale?'voxelBrEdge.putBelow(-353.2,18,-345.5)':'voxelBrEdge.putBelow(214,16,104.5)');
  await waitFor(oldvale?'voxelBrEdge.state().x>=-351.05&&voxelBrEdge.state().y>=21':'voxelBrEdge.state().x<208&&voxelBrEdge.state().y>19.95');
  const recovered=await evaluate('voxelBrEdge.state()');
  if(recovered.hp!==after.hp||recovered.mode!=='car'||recovered.floor==null||recovered.speed!==0||recovered.spec!==start.spec)throw Error('BR recovery changed vehicle or lost support '+JSON.stringify(recovered));
  const road=null;
  return {map,start,after,recovered,frames:frames.length,road,scriptedStartAndRecoveryPlacement:true};
}
