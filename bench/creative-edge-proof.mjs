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
  const creative=()=>state.gameMode==='creative'&&state.started&&!state.loading&&creativeSandbox?.active&&
    !brMatch?.active&&!racingCtrl?.active&&!carArena?.active;
  const current=()=>creative()&&!activeCustomMap;
  function sample(x,z,ref=25){
    const floor=getFloorUnder(x,z,ref),under=getBlock(x,floor-1,z),edge=activeCustomMap?.waterY??WATER_Y;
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
    return {metro:!!current(),creative:!!creative(),map:activeCustomMap?.id??null,apron:!!activeCreativeApron,started:state.started&&!state.loading,mode:state.mode,id:c.spec.id,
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
  function packedPorts(){
    if(!creative()||!activeCustomMap||!activeCreativeApron)return [];
    const a=activeCreativeApron;
    return a.edges.flatMap((edge,i)=>{
      if(edge.port<0)return [];
      const axis=i<2?'x':'z',sign=i%2===0?-1:1,half=i<2?a.baseHalfX:a.baseHalfZ,cross=edge.port-(i<2?a.baseHalfZ:a.baseHalfX)+.5;
      return [{side:i,axis,sign,half,cross,y:edge.top[edge.port],id:a.id}];
    });
  }
  function placePacked(side){
    const path=packedPorts().find(p=>p.side===side);
    if(!path||state.mode!=='car')throw Error('Expected active packed Creative on a real road gateway');
    const {axis,sign,half,cross,y}=path;
    const along=sign*(half-2.15),x=axis==='x'?along:cross,z=axis==='z'?along:cross;
    const support=sample(x,z,y);
    if(!support.supported)throw Error('Authored packed gateway lacks a floor '+JSON.stringify({path,support}));
    releaseControls();const c=vehicles.car;
    c.pos.set(x,support.floor+.025,z);c.speed=c.steer=c.airVy=0;
    c.yaw=c.travelYaw=axis==='x'?-sign*Math.PI/2:sign>0?Math.PI:0;
    state.orbitYaw=c.yaw;state.camFirstPerson=false;return path;
  }
  window.veCreativeEdgeProof={state:stateOf,place,detail,sample,packedPorts,placePacked};
}
export const creativeEdgeProofSource='\n('+installCreativeEdges.toString()+')();\n';
export async function proveCreativeEdges({call,evaluate,waitFor,wait,shot,touch,base,verified,navigate,packed=false,packedFocus=null,metroFocus=null}){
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
  if(packed)return provePacked();
  await tap('#btn-start-creative');await tap('#creative-map-open_world');
  await waitFor(s+'.metro&&'+s+'.started&&'+s+'.mode==="foot"',350);
  await tap('#sandbox-toggle-btn');await tap('[data-sbtab="vehicles"]');
  await tap('#sandbox-dock-body [data-vehicle-id="porsche911"]');
  await waitFor(s+'.metro&&'+s+'.mode==="car"&&'+s+'.trial',180);
  async function hold(){
    if(touch){
      const joy=await evaluate(point('#touch-joy'));
      check(joy,'Creative steering not hit-testable');
      const p={id:1,x:joy.x,y:joy.y};
      await te('touchStart',[p]);await te('touchMove',[{...p,y:p.y-joy.h*.27}]);
    }else await key('rawKeyDown');
  }
  async function release(){
    if(touch)await te('touchEnd',[]);
    else await key('keyUp');
  }
  async function provePacked(){
    const tested=[];
    const maps=[['oldvale',3],['cheminecraft',4],['mountain_offroad',4]];
    const focus=packedFocus?.match(/^(oldvale|cheminecraft|mountain_offroad):([0-3](?:,[0-3])*)$/);
    check(!packedFocus||focus,'Invalid packed focus (expected map:0,1)',packedFocus);
    for(const [map,count] of maps){
      if(focus&&map!==focus[1])continue;
      await tap('#btn-start-creative');await tap('#creative-map-'+map);
      await waitFor(s+'.creative&&'+s+'.apron&&'+s+'.map==='+JSON.stringify(map)+'&&'+s+'.mode==="foot"',350);
      const paths=await evaluate(probe+'.packedPorts()');
      check(paths.length===count,'Unexpected count of valid packed gateways',{map,paths});
      await tap('#sandbox-toggle-btn');await tap('[data-sbtab="vehicles"]');
      await tap('#sandbox-dock-body [data-vehicle-id="porsche911"]');
      await waitFor(s+'.mode==="car"&&'+s+'.trial',180);
      const selected=focus?paths.filter(g=>focus[2].split(',').includes(String(g.side))):paths;
      check(!focus||selected.length===new Set(focus[2].split(',')).size,'Requested packed side is not a real car gateway',{map,paths,focus});
      for(const gate of selected){
        const start=await evaluate(probe+'.placePacked('+gate.side+')'),before=await evaluate(s);
        const edge='+('+start.sign+')*'+s+'.'+start.axis;
        await hold();
        try{await waitFor(edge+'>='+String(start.half+4),70);}
        catch(e){throw Error(e.message+'; '+JSON.stringify({gate,before,last:await evaluate(s)}));}
        finally{await release();}
        const landed=await evaluate(s),sample=probe+'.sample('+landed.x+','+landed.z+','+landed.y+')';
        await waitFor(sample+'.chunk&&'+sample+'.mesh',120);
        const t=await evaluate(sample);
        check(t.supported&&Math.abs(landed.y-t.floor)<.8&&landed.alive&&landed.hp===before.hp&&landed.map===map,
          'Creative car failed a packed gateway crossing',{gate,before,landed,t});
        tested.push({map,side:gate.side,distance:gate.sign*(landed[gate.axis]-before[gate.axis]),terrain:t});
        await shot?.('creative-packed-'+map+'-'+gate.side);
      }
      await navigate();
    }
    return {touch:!!touch,tested,fixture:'Only initial car placement near actual gateway; trusted movement crosses the real packed seam.'};
  }
  const records=[];
  const metro=['windward','sunbreak','glasswater','cedar'];
  const selected=metroFocus?metroFocus.split(','):metro;
  check(selected.length>0&&selected.every(id=>metro.includes(id))&&selected.length===new Set(selected).size,
    'Invalid Metro focus (expected comma-separated distinct district IDs)',metroFocus);
  for(const id of selected){
    const before=await evaluate(probe+'.place('+JSON.stringify(id)+',"join")'),old=await evaluate(s);
    const target=id==='sunbreak'?450:id==='cedar'?470:482;
    try{
      if(touch){
        const joy=await evaluate(point('#touch-joy'));
        check(joy,'Creative steering not hit-testable',old);
        const p={id:1,x:joy.x,y:joy.y};
        await te('touchStart',[p]);await te('touchMove',[{...p,y:p.y-joy.h*.27}]);
      }else await key('rawKeyDown');
      await waitFor(before.sign+'*'+s+'.'+before.axis+'>='+target,85);
    }catch(e){throw Error(e.message+'; '+JSON.stringify({id,before,last:await evaluate(s)}));}
    finally{
      if(touch)await te('touchEnd',[]);
      else await key('keyUp');
    }
    const after=await evaluate(s),terrain=await evaluate(probe+'.sample('+after.x+','+after.z+','+after.y+')');
    check(terrain.road&&terrain.supported&&(id==='sunbreak'||terrain.floor>before.floor)&&Math.abs(terrain.floor-after.y)<.85&&after.alive&&after.hp===old.hp&&after.id===old.id,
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
