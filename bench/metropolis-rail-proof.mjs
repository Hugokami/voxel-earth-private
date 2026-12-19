// Verified disposable loopback only. Observation and optional on-platform player placement;
// never adjust rolling stock, timers, terrain, or call boarding/exit handlers from this fixture.
const probe='window.veMetropolisRailProof';
const s=probe+'.state()';
const q=x=>'document.querySelector('+JSON.stringify(x)+')';
const assert=(ok,label,detail)=>{if(!ok)throw Error(label+': '+JSON.stringify(detail));};
function installMetropolisRailProof(){
  if(location.hostname!=='127.0.0.1')throw Error('Metropolis rail proof is loopback only');
  const player=()=>({x:state.px,y:state.py,z:state.pz});
  const metro=()=>state.gameMode==='creative'&&!!creativeSandbox?.active&&!activeCustomMap&&
    !brMatch?.active&&!racingCtrl?.active&&!carArena?.active;
  const stationAt=(axis,coord)=> (axis==='x'?RAIL_STATIONS:NS_RAIL_STATIONS)
    .map(st=>({name:st.name,pos:st[axis]})).find(st=>Math.abs(st.pos-coord)<=6)??null;
  const describeTrain=r=>{
    if(!r?.train)return null;
    const axis=r.axis,p=r.group.position;
    return {idx:rollingStock.indexOf(r),axis,coord:p[axis],x:p.x,y:p.y,z:p.z,dir:r.dir,
      wait:r.wait,speed:r.speed,loopDistance:r.loop?.distance??null,coaches:r.loopVisual?.children?.length??0,station:stationAt(axis,p[axis]),next:r.nextSt?.name??null,visible:r.group.visible};
  };
  const events=[];
  for(const type of ['keydown','pointerdown','click'])addEventListener(type,e=>{
    if(events.length>=100)return;
    if(type==='keydown'&&e.code!=='KeyE')return;
    if(type!=='keydown'&&!e.target.closest?.('button'))return;
    const b=e.target.closest?.('button');
    events.push({type,trusted:e.isTrusted,id:b?.id||null,
      action:b?.dataset?.vehicleId||b?.dataset?.sbAction||null,label:b?.textContent.trim().slice(0,100)||null,
      code:e.code,pointer:e.pointerType||null,riding:!!riding?.train});
  },true);
  const floorAt=(x,y,z)=>getFloorUnder(x,z,y);
  function describe(){
    const {x,y,z}=player(),floor=floorAt(x,y,z);
    return {metro:metro(),started:state.started&&!state.loading,mode:state.mode,x,y,z,floor,vy:state.vy,
      ground:!!state.onGround,solidHead:isSolid(x,y+.4,z)||isSolid(x,y+1.4,z),
      support:isSolid(x,floor-.1,z),wet:getBlock(x,y+.2,z)===B.WATER,
      aboard:describeTrain(riding),
      trains:rollingStock.filter(r=>r.train).map(describeTrain)};
  }
  function placeAtStation(axis,station){
    if(!metro()||!state.started||state.loading||state.mode!=='foot'||riding)
      throw Error('Fixture placement is limited to a fresh pedestrian in procedural Creative Metropolis');
    const list=axis==='x'?RAIL_STATIONS:NS_RAIL_STATIONS;
    const st=list.find(a=>a.name===station);
    if(!st)throw Error('Unrecognized authored platform: '+station);
    const deck=axis==='x'?21:28;
    for(const d of [0,1,-1,2,-2,3,-3])for(const across of [93.5,92.5,94.5]){
      const x=axis==='x'?st.x+d+.5:across,z=axis==='x'?across:st.z+d+.5;
      if(floorAt(x,deck,z)!==deck||!isSolid(x,deck-.1,z)||
        isSolid(x,deck+.1,z)||isSolid(x,deck+1.4,z)||getBlock(x,deck,z)===B.WATER)continue;
      releaseControls();
      Object.assign(state,{px:x,py:deck+.025,pz:z,vx:0,vy:0,vz:0,onGround:true,flyMode:false,
        yaw:axis==='x'?0:Math.PI/2,pitch:0});
      return {axis,name:st.name,x,y:deck,z};
    }
    throw Error('No real voxel-supported platform position at '+station);
  }
  let seamFrame=0,seam=null;
  function watchWestTurn(){
    if(!riding?.train||riding.axis!=='x')throw Error('Loop probe needs a genuine E–W passenger');
    cancelAnimationFrame(seamFrame);
    const train=riding;
    seam={samples:0,wraps:0,coaches:train.loopVisual?.children?.length??0,minX:Infinity,minZ:Infinity,maxZ:-Infinity,maxJump:0,tooFast:false,rightLane:false,leftLane:false};
    let last=null;
    const scan=now=>{
      if(riding!==train)return;
      const {x,z}=train.group.position,distance=train.loop?.distance;
      if(last&&Number.isFinite(distance)&&Number.isFinite(last.distance)&&last.distance-distance>500)seam.wraps++;
      if(last){
        const jump=Math.hypot(x-last.x,z-last.z);
        seam.maxJump=Math.max(seam.maxJump,jump);
        if(jump>46*Math.max(.001,(now-last.now)/1000)+3)seam.tooFast=true;
      }
      seam.samples++;
      seam.minX=Math.min(seam.minX,x);seam.minZ=Math.min(seam.minZ,z);seam.maxZ=Math.max(seam.maxZ,z);
      if(Math.abs(z-88.5)<.2&&x>-495)seam.rightLane=true;
      if(seam.rightLane&&Math.abs(z-81.5)<.2&&x>-495)seam.leftLane=true;
      last={x,z,now,distance};seamFrame=requestAnimationFrame(scan);
    };
    seamFrame=requestAnimationFrame(scan);
  }
  function stopWestTurn(){cancelAnimationFrame(seamFrame);return seam;}
  window.veMetropolisRailProof={state:describe,placeAtStation,watchWestTurn,stopWestTurn,events:()=>events.slice()};
}
export const metropolisRailProofSource='\n('+installMetropolisRailProof.toString()+')();\n';
export async function proveMetropolisRail({call,evaluate,waitFor,wait,shot,touch,base,verified,
  toolSelector='#sandbox-dock-body [data-vehicle-id="metropolis-train"]',boardSelector='#metro-train-action',exitSelector='#metro-train-action',
  fixtureStation=null,westLoop=false}){
  assert(verified===true&&/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base??''),'Rail proof is only for exact disposable loopback',base);
  const read=()=>evaluate(s);
  const point=sel=>'(()=>{const n='+q(sel)+';if(!n)return null;const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;'+
    'return n.contains(document.elementFromPoint(x,y))&&!n.disabled?{x,y}:null;})()';
  async function tap(sel){
    await waitFor('!!'+q(sel));
    await evaluate(q(sel)+'.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');
    await waitFor(point(sel),70);
    const {x,y}=await evaluate(point(sel));
    if(touch){
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else for(const type of ['mousePressed','mouseReleased'])
      await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  }
  async function interact(sel){
    if(touch)return tap(sel);
    for(const type of ['rawKeyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'e',code:'KeyE',windowsVirtualKeyCode:69});
  }
  await waitFor('typeof '+probe+'?.state==="function"');
  await tap('#btn-start-creative');await tap('#creative-map-open_world');
  await waitFor(s+'.metro&&'+s+'.started&&'+s+'.mode==="foot"',350);
  await tap('#sandbox-toggle-btn');await tap('[data-sbtab="vehicles"]');
  await waitFor('!!'+q(toolSelector));
  assert(/train/i.test(await evaluate(q(toolSelector)+'.textContent')),'Tools Vehicles does not advertise a Train action');
  await tap(toolSelector);
  await wait(300);
  let origin=await read();
  assert(!origin.aboard,'Tools skipped the player boarding step',origin);
  if(westLoop)fixtureStation={axis:'x',name:'WEST HARBOR'};
  const placement=fixtureStation?await evaluate(probe+'.placeAtStation('+JSON.stringify(fixtureStation.axis)+','+
    JSON.stringify(fixtureStation.name)+')'):null;
  if(placement)origin=await read();
  assert(origin.metro&&origin.mode==='foot'&&origin.support&&!origin.wet&&!origin.solidHead&&Math.abs(origin.floor-origin.y)<.65,
    'Train tool did not land the player on a clear supported pedestrian approach',origin);
  const direction=westLoop?'&&t.axis==="x"&&t.dir===-1':'';
  const nearby=s+'.trains.some(t=>t.visible&&t.wait>.65&&Math.abs(t.speed)<.15&&t.station'+direction+'&&'+
    'Math.hypot(t.x-('+origin.x+'),t.z-('+origin.z+'))<18&&Math.abs(t.y-('+origin.y+'))<2.2)';
  await waitFor(nearby,650);
  const arrived=(await read()).trains.find(t=>t.visible&&t.wait>.65&&Math.abs(t.speed)<.15&&t.station&&(!westLoop||t.axis==='x'&&t.dir===-1)&&
    Math.hypot(t.x-origin.x,t.z-origin.z)<18&&Math.abs(t.y-origin.y)<2.2);
  assert(arrived?.station,'No actual station-arrival evidence');
  await waitFor(point(boardSelector)+'&&/board/i.test('+q(boardSelector)+'.textContent)',60);
  await interact(boardSelector);
  await waitFor(s+'.aboard?.idx==='+arrived.idx,35);
  const on=await read();
  assert(on.aboard.visible&&on.aboard.next&&on.aboard.next!==arrived.station.name&&(!westLoop||on.aboard.next==='WEST VILLAGE'),
    'Train lacks the expected next stop',{arrived,on,westLoop});
  if(westLoop)await evaluate(probe+'.watchWestTurn()');
  await shot?.('metropolis-train-real-board');
  // Leave/Exit while moving may either queue the arrival or tell the rider to wait;
  // this proof uses a fresh trusted Exit at the already stopped next station.
  await waitFor(s+'.aboard?.idx==='+arrived.idx+'&&Math.abs('+s+'.aboard.coord-('+on.aboard.coord+'))>12',400);
  const travelling=await read();
  assert(Math.hypot(travelling.x-on.x,travelling.z-on.z)>10,'Rider is not moving with the actual consist',travelling);
  await waitFor(s+'.aboard?.idx==='+arrived.idx+'&&'+s+'.aboard.wait>.65&&Math.abs('+s+'.aboard.speed)<.15&&'+
    s+'.aboard.station?.name==='+JSON.stringify(on.aboard.next),650);
  const destination=await read();
  const westTurn=westLoop?await evaluate(probe+'.stopWestTurn()'):null;
  if(westLoop)assert(destination.aboard.dir===1&&westTurn?.samples>=30&&westTurn.minX<-519&&westTurn.wraps===1&&westTurn.coaches===4&&westTurn.rightLane&&westTurn.leftLane&&!westTurn.tooFast,
    'Same consist did not traverse a continuous physical western wrap and return on the opposing line',{destination,westTurn});
  await waitFor(point(exitSelector)+'&&/exit/i.test('+q(exitSelector)+'.textContent)',60);
  await interact(exitSelector);
  await waitFor('!'+s+'.aboard&&'+s+'.mode==="foot"',35);
  const landed=await read();await wait(550);
  const rested=await read(),trace=await evaluate(probe+'.events()');
  assert(rested.metro&&rested.support&&!rested.wet&&!rested.solidHead&&Math.abs(rested.y-rested.floor)<.45&&
    Math.abs(rested.y-landed.y)<.45&&Math.abs(rested.vy)<.5&&
    Math.hypot(rested.x-destination.x,rested.z-destination.z)<19,
    'Train exit landed off platform, blocked, or falling',{destination,landed,rested});
  const actionIds=[boardSelector,exitSelector].map(x=>x.slice(1));
  const trusted=touch?trace.filter(e=>e.type==='pointerdown'&&e.trusted&&e.pointer==='touch'&&actionIds.includes(e.id)):
    trace.filter(e=>e.type==='keydown'&&e.trusted&&e.code==='KeyE');
  assert(trusted.some(e=>!e.riding)&&trusted.some(e=>e.riding),'No trusted boarding and dismount input evidence',trace);
  await shot?.('metropolis-train-supported-destination-exit');
  return {touch:!!touch,origin:arrived.station.name,destination:destination.aboard.station.name,
    sameTrain:arrived.idx,westTurn,rideMeters:Math.abs(destination.aboard.coord-on.aboard.coord),placement,rested,trace};
}
