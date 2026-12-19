// Add source only to a verified loopback main.js; never use it on deployed bytes.
function installObstacleProbe(){
  let cachedTrack,cache;
  async function data(){
    if(cachedTrack===racingCtrl.track)return cache;
    const [{circuitPoints},{planObstacles}]=await Promise.all([import('/js/circuit-bed.js'),import('/js/race-obstacles.js')]);
    cachedTrack=racingCtrl.track;
    const points=circuitPoints(cachedTrack,THREE).slice(0,-1),n=points.length;
    const samples=points.map((pos,idx)=>{
      const tan=points[(idx+1)%n].clone().sub(points[(idx+n-1)%n]).normalize();
      return {pos,idx,tan,right:new THREE.Vector3(-tan.z,0,tan.x).normalize(),yaw:Math.atan2(-tan.x,-tan.z)};
    });
    const gates=cachedTrack.points.map(([x,z,y])=>{
      const pos=new THREE.Vector3(x,y,z);
      return {...samples.reduce((a,b)=>pos.distanceToSquared(a.pos)<pos.distanceToSquared(b.pos)?a:b),pos};
    });
    return cache={samples,gates,sections:planObstacles(cachedTrack,samples)};
  }
  function text(id){return document.getElementById(id)?.textContent??'';}
  function snapshot(){
    const car=vehicles.car,p=document.getElementById('race-result-modal');
    const storage=JSON.parse(localStorage.getItem('ve_challenges_v1')||'{}');
    const cones=scene.getObjectByName('Obstacle Run cones');
    const regular=Object.keys(localStorage).filter(k=>/^ve_(ghost|pace|race_signature)/.test(k)).sort()
      .map(k=>[k,localStorage.getItem(k)]);
    const format=document.getElementById('race-format')?.value;
    const tiles=[...document.querySelectorAll('#race-track-list button')].map(b=>b.id);
    return {format,tiles,active:racingCtrl?.active,locked:racingCtrl?.locked,
      ready:state.started&&!state.loading&&state.mode==='car',track:racingCtrl?.track?.id,
      idx:car._splineIdx,speed:car.speed,cones:cones?.count||0,
      goal:text('race-goal'),time:text('race-time-val'),position:car.pos.toArray(),finished:p?.classList.contains('open'),
      receipt:text('race-res-credits'),result:text('race-res-track'),coach:text('race-sector-coach'),
      ghostHidden:document.getElementById('race-best-ghost')?.hidden,
      credits:storage.credits??0,races:storage.career?.races??0,regular,
      best:JSON.parse(localStorage.getItem('ve_race_obstacle_1:'+JSON.stringify(['lantern_market',car.spec.id]))||'null')};
  }
  function setPose(s,position,speed){
    const car=vehicles.car;
    car.pos.copy(position);car.mesh.position.copy(position);
    car.yaw=car.travelYaw=s.yaw;car.speed=speed;
    car.steer=car.airVy=car.roadPitch=0;car.raceSlide=false;car._splineIdx=s.idx;
    state.orbitYaw=s.yaw;state.orbitPitch=.24;
  }
  async function place(kind){
    const {samples,sections}=await data();
    if(racingCtrl.locked||!sections.length)throw Error('Start Obstacle Run through its launcher first');
    const a=sections[0],s=kind==='warning'?samples[a.warning-3]:a.sample;
    const p=s.pos.clone().addScaledVector(s.tan,kind==='warning'?0:-7)
      .addScaledVector(s.right,kind==='warning'?0:kind==='bypass'?-a.side*7:a.middle);
    setPose(s,p,kind==='warning'?0:20);
    return {index:a.index,pos:p.toArray()};
  }
  // Test setup supplies approach positions to the real gate detector to exercise its
  // normal finish dialog; this is not an organic one-lap driving result.
  async function finish(){
    if(racingCtrl.locked||!racingCtrl.active)throw Error('Obstacle Run not active');
    const {gates}=await data(),car=vehicles.car;
    for(let i=0;i<60;i++)racingCtrl.update(.1,0,car,false);
    for(const g of gates.slice(1).concat(gates[0])){
      setPose(g,g.pos.clone().addScaledVector(g.tan,-2),25);
      racingCtrl.update(.04,0,car,false);
      car.pos.addScaledVector(g.tan,4);
      racingCtrl.update(.04,0,car,false);
    }
  }
  window.veObstacleProof={snapshot,place,finish};
}
export const obstacleProofSource='\n('+installObstacleProbe.toString()+')();\n';
const q='window.veObstacleProof',snapshot=q+'.snapshot()';
const need=(value,what,data)=>{if(!value)throw Error(what+' '+JSON.stringify(data));};
export async function proveObstacleRun({call,evaluate,waitFor,press,shot,touch}){
  async function tap(id){
    const d='document.getElementById('+JSON.stringify(id)+')';
    await waitFor('!!'+d);
    await evaluate(d+'.scrollIntoView({block:"center",inline:"nearest"})');
    await waitFor('(()=>{const el='+d+',r=el.getBoundingClientRect();return r.width>0&&r.height>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})()');
    await press(id);
  }
  async function drive(condition){
    if(!touch){
      const key={code:'KeyW',key:'w',windowsVirtualKeyCode:87};
      await call('Input.dispatchKeyEvent',{type:'keyDown',...key});
      try{await waitFor(condition,30);}finally{await call('Input.dispatchKeyEvent',{type:'keyUp',...key});}
    }else{
      const point=await evaluate('(()=>{const r=document.getElementById("touch-joy").getBoundingClientRect();return {id:1,x:r.x+r.width/2,y:r.y+r.height*.22};})()');
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      try{await waitFor(condition,35);}finally{await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    }
  }
  await waitFor('typeof '+q+'?.snapshot==="function"');
  await tap('btn-start-racing');
  await waitFor('document.getElementById("race-select-modal").classList.contains("open")');
  await evaluate('(()=>{const e=document.getElementById("race-format");e.value="Obstacle Run";e.dispatchEvent(new Event("change",{bubbles:true}));})()');
  const selection=await evaluate(snapshot);
  need(selection.format==='Obstacle Run'&&selection.tiles.join() === 'track-lantern_market','Wrong Obstacle Run course enrollment',selection);
  await shot?.('obstacle-picker');
  await tap('track-lantern_market');
  const started=snapshot+'.ready&&'+snapshot+'.active&&!'+snapshot+'.locked&&'+snapshot+'.cones===18';
  await waitFor(started,300);
  const before=await evaluate(snapshot);
  await evaluate(q+'.place("warning")');await waitFor(snapshot+'.idx<12');
  await shot?.('obstacle-warning-approach');
  const row=await evaluate(q+'.place("bypass")');
  await drive(snapshot+'.idx>='+String(row.index+2));
  const bypass=await evaluate(snapshot);
  need(/clipped:\s*0/.test(bypass.goal),'Open bypass was not clear',bypass);
  await shot?.('obstacle-clear-lane');
  await evaluate(q+'.place("clip")');
  await drive('/clipped:\\s*1/.test('+snapshot+'.goal)');
  const clip=await evaluate(snapshot);
  await shot?.('obstacle-cone-hit');
  await evaluate(q+'.finish()');await waitFor(snapshot+'.finished');
  const dirty=await evaluate(snapshot);
  need(/1 \/ 3 cone rows clipped/.test(dirty.result)&&dirty.best===null&&dirty.ghostHidden&&/No CR/.test(dirty.receipt),
    'Dirty run did not show normal isolated practice results',dirty);
  await shot?.('obstacle-results-clipped');
  await tap('race-play-again');await waitFor(started,300);
  const restarted=await evaluate(snapshot);
  need(!restarted.finished&&/clipped:\s*0/.test(restarted.goal),'Race Again did not start a fresh Obstacle Run',restarted);
  await evaluate(q+'.finish()');await waitFor(snapshot+'.finished');
  const clean=await evaluate(snapshot);
  need(clean.best>=5&&/New clean best/.test(clean.coach)&&clean.ghostHidden&&
    clean.credits===before.credits&&clean.races===before.races&&JSON.stringify(clean.regular)===JSON.stringify(before.regular),
    'Clean practice changed old records, wallet or failed to save its own best',clean);
  await shot?.('obstacle-results-clean');
  return {touch,physicalPhone:false,fixturePlacement:true,enrolledCourse:selection.tiles[0],cones:before.cones,
    bypassGoal:bypass.goal,contactGoal:clip.goal,restarted:true,cleanBest:clean.best,regularRecordsAndWalletUnchanged:true};
}
