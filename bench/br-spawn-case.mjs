
export const brSpawnFixtureSource=`
window.voxelBrTraffic=(()=>{
  const ride=()=>currentVehicle()?.pos??{x:state.px,y:state.py,z:state.pz};
  let elapsedRef=1000;
  function sample(){
    const {x,y,z}=ride(), floor=brPackedFloor(x,z,y);
    return {map:activeBrMap.id,phase:brMatch.phase,mode:state.mode,x,y,z,floor,
      ground:getBlock(x,y-.085,z),hp:brMatch.loadout.hp,vest:brMatch.loadout.armor.vestHp,
      timer:elapsedRef-brMatch.zone.redTimer,zone:document.getElementById('br-zone-val').textContent,
      nearest:brMatch.findNearestEnterable(state.px,state.pz)?.id,
      speed:Math.abs(currentVehicle()?.speed??0),carHP:currentVehicle()?.hp??null};
  }
  function ring(out){
    const z=brMatch.zone,{x,z:pz}=ride();
    z.cur={x,z:pz+(out?70:0),r:out?5:60};z.next={...z.cur};z.startCircle={...z.cur};
    z.waitLeft=z.redTimer=z.airDropTimer=elapsedRef;z.redZone=null;z.shrinking=false;
  }
  function setup(){
    const id=activeBrMap.id==='oldvale'?'car_3':'car_4';
    const cars=brMatch.vehicles.filter(v=>v.type==='car');
    const v=cars.find(v=>v.id===id),tank=brMatch.vehicles.find(v=>v.type==='tank');
    if(!v||!tank||cars.length!==14)throw Error('Expected actual match cars and the tank');
    const x=v.pos.x+Math.sin(v.yaw)*3.1,z=v.pos.z+Math.cos(v.yaw)*3.1;
    state.px=x;state.pz=z;state.py=brPackedFloor(x,z,v.pos.y)+.04;state.yaw=v.yaw;state.vx=state.vy=state.vz=0;
    state.pitch=-.12;
    for(const bot of brMatch.bots)bot.fireCd=1000;
    brMatch.loadout.hp=100;
    brMatch.loadout.armor.vest=2;brMatch.loadout.armor.vestHp=200;
    ring(false);
    return {id,yaw:v.yaw,x:v.pos.x,z:v.pos.z,tank:{x:tank.pos.x,y:tank.pos.y,z:tank.pos.z}};
  }
  return {sample,setup,ring};
})();`;

function key(call,type,code,k){
  return call('Input.dispatchKeyEvent',{type,code,key:k,windowsVirtualKeyCode:k.toUpperCase().charCodeAt(0)});
}
function isPaved(id){return id===19||id===20||id===21;}
export async function verifyBrSpawnStorm({call,evaluate,waitFor,shot,press,touch,map}){
  const setup=await evaluate('voxelBrTraffic.setup()');
  await waitFor('voxelBrTraffic.sample().nearest==='+JSON.stringify(setup.id));
  await shot('spawn-access');
  if(touch)await press('t-act');
  else{await key(call,'keyDown','KeyE','e');await key(call,'keyUp','KeyE','e');}
  await waitFor('voxelBrTraffic.sample().mode==="car"');
  const start=await evaluate('voxelBrTraffic.sample()');
  if(Math.hypot(start.x-setup.x,start.z-setup.z)>.5||!isPaved(start.ground))throw Error('Not the actual paved parked-car position');
  await shot('spawn-seated');
  const joy=touch?await evaluate(`(()=>{const r=document.getElementById('touch-joy').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width}})()`):null;
  try{
    if(touch){
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:joy.x,y:joy.y}]});
      await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:joy.x,y:joy.y-joy.w*.23}]});
    }else await key(call,'keyDown','KeyW','w');
    await waitFor('Math.hypot(voxelBrTraffic.sample().x-'+start.x+',voxelBrTraffic.sample().z-('+start.z+'))>=17',230);
  }finally{
    if(touch)await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await key(call,'keyUp','KeyW','w');
  }
  const driven=await evaluate('voxelBrTraffic.sample()');
  const distance=Math.hypot(driven.x-start.x,driven.z-start.z);
  if(driven.mode!=='car'||driven.carHP<380||driven.floor!==start.floor||!isPaved(driven.ground)||Math.abs(driven.z-setup.z)>1.25){
    throw Error('Car departure left the road or hit an obstacle '+JSON.stringify({start,driven}));
  }
  await shot('spawn-driven-road');
  await waitFor('voxelBrTraffic.sample().timer>=4.5',280);
  await evaluate('voxelBrTraffic.ring(true)');
  await waitFor('voxelBrTraffic.sample().timer>=1.1');
  const grace=await evaluate('voxelBrTraffic.sample()');
  if(grace.hp!==100||grace.zone!=='OUTSIDE ZONE'||grace.vest!==200)throw Error('Early grace failed '+JSON.stringify(grace));
  await waitFor('voxelBrTraffic.sample().timer>=5',280);
  const outside=await evaluate('voxelBrTraffic.sample()');
  if(Math.abs(outside.hp-(100-(outside.timer-2.5)))>.22||outside.vest!==200||outside.phase!=='combat'){
    throw Error('Storm flooded HP per frame instead of applying fractional DPS '+JSON.stringify(outside));
  }
  await shot('storm-safe-warning');
  const beforeReentry=await evaluate('(()=>{const s=voxelBrTraffic.sample();voxelBrTraffic.ring(false);return s})()');
  await waitFor('voxelBrTraffic.sample().timer>=.6&&voxelBrTraffic.sample().zone!=="OUTSIDE ZONE"');
  const recovered=await evaluate('voxelBrTraffic.sample()');
  if(Math.abs(recovered.hp-beforeReentry.hp)>.22||recovered.vest!==200)throw Error('Leaving storm did not stop health drain '+JSON.stringify({beforeReentry,recovered}));
  return {map,liveInput:true,scriptedPlayerAndRingForSetup:true,car:setup.id,tank:setup.tank,
    roadDistance:distance,driveFloor:driven.floor,vehicleHP:driven.carHP,warning:outside.zone,
    earlyGraceHP:grace.hp,afterStormHP:outside.hp,stormSimSeconds:outside.timer,beforeReentryHP:beforeReentry.hp,afterReentryHP:recovered.hp};
}
