// Append only to the byte-verified, disposable loopback main.js.
function installRaceContactProbe(){
  const grid=new Map();
  let target=null,impact=null,frames=0,cues=0,minGap=Infinity,passed=false;
  let wrapped=null;
  const held=()=>Boolean(keys.KeyW||keys.ArrowUp||touchState.joyY<-.2);
  function stateOfPair(){
    const car=vehicles.car,dx=target.pos.x-car.pos.x,dz=target.pos.z-car.pos.z;
    const x=-Math.sin(target.yaw),z=-Math.cos(target.yaw);
    return {gap:dx*x+dz*z,lateral:dx*z-dz*x,height:target.pos.y-car.pos.y,
      speed:car.speed,rivalSpeed:target.speed,position:car.pos.toArray(),target:target.pos.toArray(),held:held()};
  }
  function snapshot(){
    const bots=racingCtrl?.bots??[];
    return {ready:state.started&&!state.loading&&state.mode==='car'&&!blocked(),
      active:racingCtrl?.active,locked:racingCtrl?.locked,track:racingCtrl?.track?.id,
      grid:bots.length,departed:bots.filter(b=>{const p=grid.get(b.id);return p&&b.pos.distanceTo(p)>30;}).length,
      frameCount:frames,bumpCues:cues,impact,minGap:Number.isFinite(minGap)?minGap:null,passed,target:target?.id??null};
  }
  function saveGrid(){
    for(const b of racingCtrl.bots)grid.set(b.id,b.pos.clone());
    return snapshot();
  }
  async function arm(){
    const {circuitPoints}=await import('/js/circuit-bed.js');
    if(!racingCtrl?.active||racingCtrl.locked||!held())throw Error('A live Grand Prix and held native throttle are required');
    const bots=racingCtrl.bots;
    target=bots.find(b=>!b.finished&&b.mesh.visible);
    if(!target)throw Error('No active rival to exercise');
    const points=circuitPoints(racingCtrl.track,THREE).slice(0,-1);
    let selected=null;
    for(let i=22;i<Math.min(65,points.length-5);i++){
      const p=points[i],before=points[i-3],after=points[i+4];
      const a=p.clone().sub(before).normalize(),b=after.clone().sub(p).normalize();
      if(a.dot(b)<.987||Math.abs(a.y)>.16||Math.abs(b.y)>.16)continue;
      if(bots.some(r=>r!==target&&!r.finished&&r.pos.distanceToSquared(p)<18**2))continue;
      const f=a.add(b);f.y=0;f.normalize();
      selected={p,i,f,yaw:Math.atan2(-f.x,-f.z)};break;
    }
    if(!selected)throw Error('Could not find an isolated straight on the authored Pine circuit');
    const {p,i,f,yaw}=selected,car=vehicles.car;
    racingCtrl.resetToCheckpoint(car);
    Object.assign(target,{splineIdx:i,segment:0,lane:0,laneOffset:0,yaw,speed:7,topSpeed:12,air:0,airVy:0});
    Object.assign(target.shift,{charge:0,time:0});
    target.pos.copy(p).add(new THREE.Vector3(0,.08,0));
    target.mesh.rotation.y=yaw;
    car.pos.copy(p).addScaledVector(f,-7.8);
    car.pos.y+=.08;
    car.yaw=car.travelYaw=yaw;
    car.speed=26;car.steer=car.airVy=0;car._splineIdx=Math.max(0,i-1);
    car.mesh.rotation.y=yaw;
    state.orbitYaw=yaw;state.orbitPitch=.24;
    frames=0;cues=0;minGap=Infinity;passed=false;impact=null;
    if(wrapped!==racingCtrl){
      wrapped=racingCtrl;
      const existing=racingCtrl.update,bump=audio.playBump;
      audio.playBump=function(...args){if(target)cues++;return bump.apply(this,args);};
      racingCtrl.update=function(...args){
        if(!target)return existing.apply(this,args);
        const before=stateOfPair(),count=cues,result=existing.apply(this,args),after=stateOfPair();
        frames++;
        if(Math.abs(after.lateral)<1.2&&Math.abs(after.height)<1){
          minGap=Math.min(minGap,after.gap);
          if(after.gap<=0)passed=true;
        }
        if(!impact&&cues>count)impact={before,after,scrub:before.speed-after.speed,frame:frames};
        return result;
      };
    }
    return {sample:i,initial:stateOfPair()};
  }
  function done(){target=null;}
  window.veRaceContact={snapshot,saveGrid,arm,done};
}
export const raceContactProofSource='\n('+installRaceContactProbe.toString()+')();\n';

const q='window.veRaceContact',snap=q+'.snapshot()';
const need=(ok,label,data)=>{if(!ok)throw Error(label+' '+JSON.stringify(data));};
export async function proveRaceContact({call,evaluate,waitFor,press,shot,touch}){
  const el=id=>'document.getElementById('+JSON.stringify(id)+')';
  async function tap(id){
    await waitFor('!!'+el(id));
    await evaluate(el(id)+'.scrollIntoView({block:"center",inline:"nearest"})');
    await press(id);
  }
  async function throttle(action){
    if(touch){
      const point=await evaluate('(()=>{const r=document.getElementById("touch-joy").getBoundingClientRect();return {id:1,x:r.x+r.width/2,y:r.y+r.height*.22};})()');
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      try{return await action();}finally{await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    }
    const key={code:'KeyW',key:'w',windowsVirtualKeyCode:87};
    await call('Input.dispatchKeyEvent',{type:'keyDown',...key});
    try{return await action();}finally{await call('Input.dispatchKeyEvent',{type:'keyUp',...key});}
  }
  await waitFor('typeof '+q+'?.snapshot==="function"');
  await tap('btn-start-racing');
  await waitFor(el('race-select-modal')+'.classList.contains("open")');
  await evaluate('(()=>{const e='+el('race-format')+';e.value="Grand Prix";e.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await tap('track-apex_gp');
  await waitFor(snap+'.active&&'+snap+'.track==="apex_gp"&&'+snap+'.grid===7',300);
  const grid=await evaluate(q+'.saveGrid()');
  await waitFor(snap+'.ready&&!'+snap+'.locked',300);
  await throttle(()=>waitFor(snap+'.departed>=6',110));
  const launch=await evaluate(snap);
  await shot?.('racing-contact-grid-cleared');
  try{
    return await throttle(async()=>{
      const staged=await evaluate(q+'.arm()');
      await waitFor('!!'+snap+'.impact',35);
      await waitFor(snap+'.frameCount>='+snap+'.impact.frame+8',25);
      const proof=await evaluate(snap),hit=proof.impact;
      need(hit.before.held&&hit.after.held&&hit.scrub>.8,'No speed scrub under real held throttle',proof);
      need(staged.initial.gap>7&&hit.after.gap>3.65&&hit.after.gap<4.9&&
        Math.abs(hit.after.lateral)<1.15&&!proof.passed&&proof.minGap>3.45,
        'Contact gap/per-frame passage check did not hold',proof);
      await shot?.('racing-contact-bumper');
      return {touch,physicalPhone:false,fixturePlacement:true,course:grid.track,grid:grid.grid,
        departed:launch.departed,staged,contact:hit,minGap:proof.minGap,observedFrames:proof.frameCount,bumpCues:proof.bumpCues};
    });
  }finally{await evaluate(q+'.done()');}
}
