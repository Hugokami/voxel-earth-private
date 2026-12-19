// Bench only: fixture sets initial car pose on each real road, never terrain, steering, or motion.
const probe='window.veCreativeEdgeProof';
const s=probe+'.state()';
const q=x=>'document.querySelector('+JSON.stringify(x)+')';
const check=(ok,label,detail)=>{if(!ok)throw Error(label+': '+JSON.stringify(detail));};
function installCreativeEdges(){
  if(location.hostname!=='127.0.0.1')throw Error('Creative edge fixture is loopback only');
  const paths={
    windward:{axis:'z',sign:-1,start:438.5,cross:.5,yaw:0,plot:[20.5,-570.5,25],route:[.5,-570.5,25],out:[.5,-635.5]},
    sunbreak:{axis:'x',sign:1,start:438.5,cross:.5,yaw:-Math.PI/2,plot:[570.5,-37.5,23],route:[570.5,-57.5,23],out:[635.5,-57.5]},
    glasswater:{axis:'z',sign:1,start:438.5,cross:.5,yaw:Math.PI,plot:[20.5,570.5,24],route:[.5,570.5,24],out:[.5,635.5]},
    cedar:{axis:'x',sign:-1,start:438.5,cross:9.5,yaw:Math.PI/2,plot:[-570.5,-19.5,25],route:[-570.5,.5,25],out:[-635.5,.5]}
  };
  const road=[B.ASPHALT,B.ROAD_YELLOW,B.ROAD_WHITE,B.BIKE_LANE];
  const current=()=>state.gameMode==='creative'&&state.started&&!state.loading&&creativeSandbox?.active&&
    !activeCustomMap&&!brMatch?.active&&!racingCtrl?.active&&!carArena?.active;
  function sample(x,z,ref=25){
    const floor=getFloorUnder(x,z,ref),under=getBlock(x,floor-1,z),edge=WATER_Y;
    const chunks=loadedChunks.get(Math.floor(x/CHUNK)+','+Math.floor(z/CHUNK));
    const solidBelow=(a,b)=>{
      const f=getFloorUnder(x+a,z+b,floor);
      return f>=edge+2&&Math.abs(f-floor)<=1&&isSolid(x+a,f-.1,z+b)&&
        !isSolid(x+a,f+.35,z+b)&&!isSolid(x+a,f+1.4,z+b);
    };
    return {x,z,floor,under,road:road.includes(under),water:getBlock(x,edge,z)===B.WATER,edge,
      supported:[-1.05,0,1.05].every(a=>[-1.05,0,1.05].every(b=>solidBelow(a,b))),
      room:Array.from({length:9},(_,i)=>getBlock(x,floor+i,z)===B.AIR).every(Boolean),
      chunk:!!chunks?.data,mesh:!!(chunks?.mesh||chunks?.lodFar||chunks?.lodCoarse)};
  }
  function stateOf(){
    const c=vehicles.car;
    return {metro:!!current(),started:state.started&&!state.loading,mode:state.mode,id:c.spec.id,
      visible:c.mesh.visible,alive:!c.destroyed,x:c.pos.x,y:c.pos.y,z:c.pos.z,speed:c.speed,hp:c.hp,
      trial:typeof liveCreativeTrial==='function'&&!!liveCreativeTrial()};
  }
  function place(id,where){
    if(!current()||state.mode!=='car'||!Object.hasOwn(paths,id))throw Error('Expected active Creative Metropolis car');
    const path=paths[id],coords=where==='district'?path.route:
      path.axis==='x'?[path.sign*path.start,path.cross,21]:[path.cross,path.sign*path.start,21];
    const {floor,supported,road:driveable}=sample(coords[0],coords[1],coords[2]);
    if(!supported||!driveable)throw Error('Fixture position is not a real paved supported road: '+JSON.stringify({id,where,coords,floor}));
    releaseControls();const c=vehicles.car;
    c.pos.set(coords[0],floor+.025,coords[1]);
    c.speed=c.steer=c.airVy=0;c.yaw=c.travelYaw=path.yaw;
    state.orbitYaw=path.yaw;state.camFirstPerson=false;
    return {id,axis:path.axis,sign:path.sign,coords,floor};
  }
  function detail(id){
    const {plot,route,out}=paths[id];
    return {plot:sample(...plot),route:sample(...route),outside:sample(...out),expectedPlotY:plot[2],expectedRoadY:route[2]};
  }
  window.veCreativeEdgeProof={state:stateOf,place,detail,sample};
}
export const creativeEdgeProofSource='\n('+installCreativeEdges.toString()+')();\n';
export async function proveCreativeEdges({call,evaluate,waitFor,wait,shot,touch,base,verified}){
  check(verified===true&&/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base??''),'Only exact disposable loopback is supported',base);
  const point=sel=>'(()=>{const n='+q(sel)+';if(!n)return null;const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;'+
    'return n.contains(document.elementFromPoint(x,y))&&!n.disabled?{x,y,h:r.height}:null;})()';
  const te=(type,touchPoints)=>call('Input.dispatchTouchEvent',{type,touchPoints});
  const key=(type)=>call('Input.dispatchKeyEvent',{type,key:'w',code:'KeyW',windowsVirtualKeyCode:87});
  async function tap(sel){
    await waitFor('!!'+q(sel));
    await evaluate(q(sel)+'.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})');
    await waitFor(point(sel),70);
    const {x,y}=await evaluate(point(sel));
    if(touch){await te('touchStart',[{x,y,id:1}]);await te('touchEnd',[]);}
    else for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  }
  await waitFor('typeof '+probe+'?.state==="function"');
  await tap('#btn-start-creative');await tap('#creative-map-open_world');
  await waitFor(s+'.metro&&'+s+'.started&&'+s+'.mode==="foot"',350);
  await tap('#sandbox-toggle-btn');await tap('[data-sbtab="vehicles"]');
  await tap('#sandbox-dock-body [data-vehicle-id="porsche911"]');
  await waitFor(s+'.metro&&'+s+'.mode==="car"&&'+s+'.trial',180);
  const records=[];
  for(const id of ['windward','sunbreak','glasswater','cedar']){
    const before=await evaluate(probe+'.place('+JSON.stringify(id)+',"join")'),old=await evaluate(s);
    const target=id==='cedar'?449:450;
    try{
      if(touch){
        const joy=await evaluate(point('#touch-joy'));
        check(joy,'Creative steering not hit-testable',old);
        const p={id:1,x:joy.x,y:joy.y};
        await te('touchStart',[p]);await te('touchMove',[{...p,y:p.y-joy.h*.27}]);
      }else await key('rawKeyDown');
      await waitFor(before.sign+'*'+s+'.'+before.axis+'>='+target,70);
    }finally{
      if(touch)await te('touchEnd',[]);
      else await key('keyUp');
    }
    const after=await evaluate(s),terrain=await evaluate(probe+'.sample('+after.x+','+after.z+','+after.y+')');
    check(terrain.road&&terrain.supported&&Math.abs(terrain.floor-after.y)<.85&&after.alive&&after.hp===old.hp&&after.id===old.id,
      'Actual traversal hit a gap, collision issue, or changed the Creative car',{before,after,terrain});
    await evaluate(probe+'.place('+JSON.stringify(id)+',"district")');
    const detail=probe+'.detail('+JSON.stringify(id)+')';
    await waitFor(detail+'.route.chunk&&'+detail+'.route.mesh&&'+detail+'.plot.chunk',150);
    const d=await evaluate(detail);
    check(d.route.road&&d.route.supported&&d.route.floor===d.expectedRoadY&&
      d.plot.floor===d.expectedPlotY&&d.plot.room&&d.plot.supported&&d.outside.floor<d.outside.edge&&!d.outside.road,
      'Authored district did not stream with paved access, dry buildable land and normal submerged outer floor',d);
    await shot?.('creative-metropolis-'+id);
    records.push({id,joinMeters:before.sign*(after[before.axis]-old[before.axis]),terrain:d});
  }
  return {touch:!!touch,records,fixture:'Only initial join-road and district screenshot car placement; each join actually drove across the old coast seam.'};
}
