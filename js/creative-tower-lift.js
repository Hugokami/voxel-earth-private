import * as THREE from 'three';
import {createPassengerElevator} from './passenger-elevator.js';
import {METROPOLIS_INTERIOR_SITES,METROPOLIS_TWIN_LIFT} from './metropolis-building-interiors.js';

const FOOT=.28;
const PLAYER_HEIGHT=1.72;
const CLOSE_EPS=.02;
const CEILING=1.94,ROOF=2;
const sampleXZ=[[-FOOT,-FOOT],[-FOOT,FOOT],[FOOT,-FOOT],[FOOT,FOOT],[0,0]];
const TWIN=METROPOLIS_INTERIOR_SITES.find(site=>site.id==='twin-spires');

function nearestLevel(floors,y){
  let lo=0,hi=floors.length-1;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(y<=(floors[mid].y+floors[mid+1].y)/2)hi=mid;
    else lo=mid+1;
  }
  return floors[lo];
}

function towerWing(p,floor){
  const x=Math.floor(p.x)-TWIN.x,z=Math.floor(p.z)-TWIN.z;
  if(x<0||x>=18||z<0||z>=18)return null;
  if(floor.id==='skybridge'&&x>=6&&x<=11&&z>=7&&z<=10)return 'bridge';
  return TWIN.mask[x+18*z]===1?(x<9?'west':'east'):null;
}

function landingDirection(p,wing,floor,ground,bridge,shaft){
  if(wing==='west')return p.z>=shaft.thresholdZ?'West lift · doors face north':'West lift · cyan door frame in south hall';
  if(wing==='bridge'||floor===bridge)return 'West lift · cross the Skybridge west';
  if(floor===ground)return 'West lift · use the west entrance';
  if(floor.y>bridge.y)return 'West lift · stairs down to Skybridge';
  return floor.y-ground.y<=bridge.y-floor.y?'West lift · stairs down to Ground':'West lift · stairs up to Skybridge';
}

// The room fitter treats the closed shaft plane as a wall to prevent a second
// automatic entry leaf; do not use that synthetic wall for a cabinet, framed
// wall panel, or any other fitting in its authored passenger aisle.
export function towerLiftBayReservation(definition){
  const {shaft}=definition,floors=new Set(definition.stops.map(f=>f.y));
  const nearZ=Math.floor(Math.min(shaft.minZ,...definition.stops.map(f=>f.exit.z)));
  return ({x,y,z})=>x>=shaft.minX&&x<shaft.maxX&&z>=nearZ&&z<shaft.maxZ&&floors.has(y);
}

// Ignore the dynamic door for this structural check; it has an independent
// mechanical interlock. Hall/threshold need real floor support, and only the
// part over the shaft may be supported by the moving cabin itself.
export function towerLandingClear(definition,floor,solid,obstructed=()=>false){
  const {shaft}=definition,exit=floor.exit;
  const distance=Math.hypot(exit.x-shaft.x,exit.z-shaft.z);
  const steps=Math.max(1,Math.ceil(distance/.22));
  for(let i=0;i<=steps;i++){
    const t=i/steps,x=exit.x+(shaft.x-exit.x)*t,z=exit.z+(shaft.z-exit.z)*t;
    if(obstructed(x,floor.y,z,FOOT,PLAYER_HEIGHT))return false;
    for(const [dx,dz] of sampleXZ){
      const px=Math.floor(x+dx),pz=Math.floor(z+dz);
      const inShaft=px>=shaft.minX&&px<shaft.maxX&&pz>=shaft.minZ&&pz<shaft.maxZ;
      if(!inShaft&&!solid(px,Math.floor(floor.y-.03),pz))return false;
      if(solid(px,Math.floor(floor.y+.03),pz)||solid(px,Math.floor(floor.y+PLAYER_HEIGHT),pz))return false;
    }
  }
  return true;
}

export function makeTowerLiftGeometry(definition,scene){
  const shaft=definition.shaft;
  const w=shaft.maxX-shaft.minX,d=shaft.maxZ-shaft.minZ;
  const unit=new THREE.BoxGeometry(1,1,1);
  const entryMat=new THREE.MeshStandardMaterial({color:0x4a6b75,metalness:.42,roughness:.46});
  const cabinMat=new THREE.MeshStandardMaterial({color:0xc1cdd0,metalness:.21,roughness:.55});
  const deckMat=new THREE.MeshStandardMaterial({color:0x283f44,metalness:.12,roughness:.88});
  const led=new THREE.MeshBasicMaterial({color:0x81eed8});
  const art=new THREE.Group();art.name=definition.title??'Twin Spires lift';art.visible=false;
  const cabin=new THREE.Group();cabin.name=definition.title?definition.title+' cabin':'Twin Spires passenger cabin';
  function trim(x,y,z,sx,sy,sz,mat){
    const part=new THREE.Mesh(unit,mat);part.position.set(x,y,z);part.scale.set(sx,sy,sz);cabin.add(part);
  }
  trim(0,-.11,0,w-.06,.22,d-.04,deckMat);
  trim(0,CEILING/2,d/2-.08,w-.11,CEILING,.09,cabinMat);
  trim(0,(CEILING+ROOF)/2,0,w-.11,ROOF-CEILING,d-.1,deckMat);
  trim(0,CEILING-.02,.14,.24,.024,d*.61,led);
  trim(0,1.36,d/2-.135,w*.65,.055,.05,led);
  art.add(cabin);
  const doors=new THREE.InstancedMesh(unit,entryMat,definition.stops.length*2);
  doors.name=definition.title?definition.title+' doors':'Twin Spires shaft doors';art.add(doors);
  const temp=new THREE.Object3D(),stopIndices=new Map(definition.stops.map((s,i)=>[String(s.id),i]));
  function setPair(i,aperture){
    for(const side of [-1,1]){
      const floor=definition.stops[i];
      temp.position.set(shaft.x+side*(w*.25+aperture*w*.54),floor.y+1.48,shaft.thresholdZ+.82);
      temp.scale.set(w*.497,2.94,.13);temp.updateMatrix();
      doors.setMatrixAt(2*i+(side>0?1:0),temp.matrix);
    }
    doors.instanceMatrix.needsUpdate=true;
  }
  definition.stops.forEach((_,i)=>setPair(i,0));doors.computeBoundingSphere();
  // A real hall-facing, high-contrast portal, independent of the cabin's
  // location. One instanced draw reused on the viewer's nearby served deck.
  // Keep it below 2m for Crown, with no collider or extra world lights.
  // Match the resident instanced-color room glow shader warmed by renderer.compile.
  const frame=new THREE.InstancedMesh(unit,new THREE.MeshBasicMaterial({toneMapped:false}),11);
  frame.name='Twin Spires hall lift marker';frame.visible=false;
  const markPart=new THREE.Object3D();
  let i=0;
  const detail=(x,y,z,sx,sy,sz,color,angle=0)=>{
    markPart.position.set(x,y,z);markPart.scale.set(sx,sy,sz);markPart.rotation.z=angle;markPart.updateMatrix();
    frame.setMatrixAt(i,markPart.matrix);frame.setColorAt(i++,new THREE.Color(color));
  };
  const edge=w/2-.035;
  for(const side of [-1,1]){
    detail(side*edge,.93,0,.13,1.86,.075,0x102731);
    detail(side*edge,.93,-.042,.039,1.78,.03,0x81eed8);
  }
  detail(0,1.86,0,w+.06,.17,.075,0x102731);
  detail(0,1.92,-.042,w-.15,.033,.03,0x81eed8);
  detail(0,1.818,-.044,.63,.089,.042,0x102731);
  for(const side of [-1,1]){
    detail(-.14+side*.035,1.825,-.072,.102,.025,.03,0xffda91,-side*Math.PI/4);
    detail(.14+side*.035,1.825,-.072,.102,.025,.03,0xffda91,side*Math.PI/4);
  }
  frame.instanceMatrix.needsUpdate=true;frame.instanceColor.needsUpdate=true;frame.computeBoundingSphere();
  frame.position.set(shaft.x,0,shaft.thresholdZ-.025);
  frame.matrixAutoUpdate=false;frame.updateMatrix();
  art.add(frame);
  function showLanding(floor){
    const visible=!!floor;
    if(frame.visible!==visible)frame.visible=visible;
    if(floor&&frame.position.y!==floor.y){
      frame.position.y=floor.y;frame.updateMatrix();
    }
  }
  scene.add(art);
  let previousDoor=null,previousAperture=0;
  function sync(state){
    cabin.position.set(shaft.x,state.y,shaft.z);
    const index=stopIndices.get(state.hallDoorFloor)??null;
    if(index!==previousDoor&&previousDoor!==null)setPair(previousDoor,0);
    if(index!==null&&(index!==previousDoor||state.door!==previousAperture))setPair(index,state.door);
    previousDoor=index;previousAperture=state.door;
  }
  return {art,cabin,doors,sync,showLanding};
}

export function createCreativeTowerLift({definition,scene,ui,actor,enabled,available,solid,roomBlocked,
  onAttach=()=>{},onCarry=()=>{},onExit=()=>{},prompt=()=>{},coarse=false}){
  const {shaft}=definition;
  const roles={hud:ui.hud,action:ui.action,floors:ui.floors,panel:ui.panel,close:ui.close,
    list:ui.list,label:ui.label,status:ui.status};
  const geometry=makeTowerLiftGeometry(definition,scene);
  const reservesBay=towerLiftBayReservation(definition);
  const doors=new Map();
  for(const f of definition.stops)for(let dy=0;dy<3;dy++)doors.set(f.y+dy,String(f.id));
  let machine,frame,near=false,lastLabel='',lastAction='',buttonFloor=null,buttonDoors=null,exitedFloor=null;
  const floorButtons=new Map();
  function doorwayClear(floor){
    const p=actor();
    // The passenger center in the cab is clear; do not close around a standing
    // player whose capsule is across the real one-block threshold.
    if(p&&p.y+PLAYER_HEIGHT>floor.y&&p.y<floor.y+3&&
      p.x+FOOT>shaft.minX&&p.x-FOOT<shaft.maxX&&
      p.z+FOOT>shaft.thresholdZ&&p.z-FOOT<shaft.thresholdZ+1)return false;
    return !roomBlocked?.(shaft.x,floor.y+.05,shaft.thresholdZ+.5,.94,2.8);
  }
  const clearLanding=floor=>towerLandingClear(definition,floor,solid,roomBlocked);
  function reset(){
    exitedFloor=null;
    machine=createPassengerElevator({shaft,stops:definition.stops,initialFloor:definition.initialFloor,speed:8.4,
      landingClear:clearLanding,doorwayClear});
    frame=machine.snapshot();geometry.sync(frame);
  }
  reset();
  // Authored stops do not mutate when a new ride session resets its machine.
  const floors=machine.floors,floorsById=new Map(floors.map(f=>[f.id,f]));
  const ground=floorsById.get('g'),bridge=floorsById.get('skybridge');
  const twinGuide=TWIN&&definition===METROPOLIS_TWIN_LIFT&&ground&&bridge;
  const inTowerLot=p=>p&&p.x>=TWIN.x&&p.x<TWIN.x+18&&p.z>=TWIN.z&&p.z<TWIN.z+18;
  let lastFloorY=NaN,lastFloor=null;
  function floorAt(y){
    if(y!==lastFloorY){lastFloorY=y;lastFloor=nearestLevel(floors,y);}
    return lastFloor;
  }
  const hideElement=(node,hidden)=>{if(node.hidden!==hidden)node.hidden=hidden;};
  const settled=()=>frame.phase==='closed'||frame.phase==='open';
  const nearLevel=(p,f)=>Math.abs(p.y-f.y)<=.56;
  const permitted=()=>enabled()&&available()&&!roles.panel.open;
  const fullyOpen=()=>frame.phase==='open'&&frame.door===1;
  const standInCabin=p=>p?.onGround&&!p.fly&&fullyOpen()&&nearLevel(p,floorsById.get(frame.currentFloor))&&
    Math.hypot(p.x-shaft.x,p.z-shaft.z)<=.85;
  const inCallRange=(p,f)=>Math.hypot(p.x-f.call.x,p.z-f.call.z)<=1.65;
  const openingHere=f=>frame.currentFloor===f.id&&(frame.phase==='opening'||frame.phase==='reopening');
  function callFloor(p){
    if(!p||p.fly||!p.onGround)return null;
    if(!twinGuide)return floors.find(f=>nearLevel(p,f)&&inCallRange(p,f))??null;
    // Every Twin floor uses the same physical call column.
    if(!inCallRange(p,ground))return null;
    const level=floorAt(p.y);
    return nearLevel(p,level)?level:null;
  }
  function leaveExitApproach(p){
    // Let an exiting passenger look around or hop without immediately asking
    // them to turn around. Moving into the cabin still enables boarding.
    if(exitedFloor&&(!p||Math.abs(p.y-exitedFloor.y)>2.4||!inCallRange(p,exitedFloor)))exitedFloor=null;
  }
  function hide(){
    hideElement(roles.hud,true);
    if(roles.panel.open)roles.panel.close();
  }
  function sample(){frame=machine.snapshot();geometry.sync(frame);}
  function checkFloorButtons(){
    if(buttonFloor===frame.currentFloor&&buttonDoors===fullyOpen())return;
    buttonFloor=frame.currentFloor;buttonDoors=fullyOpen();
    for(const [id,b] of floorButtons){b.disabled=id===buttonFloor&&buttonDoors;b.setAttribute('aria-current',String(id===buttonFloor));}
  }
  function openFloors(){
    if(!permitted()||!frame.riding||!settled())return false;
    onAttach(false);checkFloorButtons();roles.status.textContent='Choose a floor.';roles.panel.showModal();return true;
  }
  function action(){
    if(!permitted())return false;
    if(frame.riding){
      const p=machine.exit();
      if(p){exitedFloor=floorsById.get(p.floorId);sample();onExit(p);return true;}
      if(frame.phase==='closed'||frame.blockedFloor){
        prompt('Landing blocked. Choose another floor.');openFloors();
      }else prompt('You can exit once the doors open.');
      return true;
    }
    const p=actor();
    leaveExitApproach(p);
    if(p&&standInCabin(p)&&machine.board(p)){
      exitedFloor=null;sample();onAttach(true);openFloors();return true;
    }
    const floor=callFloor(p);
    if(!floor||floor===exitedFloor)return false;
    if(openingHere(floor))return true;
    if(fullyOpen()&&frame.currentFloor===floor.id){prompt('Walk into the cabin, then board.');return true;}
    if(!machine.call(floor.id,p)){prompt('The lift is not available at this landing yet.');return true;}
    sample();return true;
  }
  for(const f of floors){
    const b=roles.list.ownerDocument.createElement('button');b.type='button';b.className='btn';
    b.dataset.towerFloor=f.id;b.textContent=f.label;
    b.addEventListener('click',()=>{
      // Native dialog intentionally suspends general world input; the chooser
      // itself only touches the in-cabin state machine.
      if(!enabled()||!frame.riding||!roles.panel.open)return;
      if(!machine.select(f.id)){sample();roles.status.textContent='That landing is blocked. Choose another floor.';return;}
      roles.panel.close();onAttach(false);sample();
    });
    roles.list.append(b);floorButtons.set(f.id,b);
  }
  for(const b of [roles.action,roles.floors,roles.close])b.addEventListener('pointerdown',e=>e.stopPropagation());
  roles.action.addEventListener('click',e=>{e.stopPropagation();action();});
  roles.floors.addEventListener('click',e=>{e.stopPropagation();openFloors();});
  roles.close.addEventListener('click',()=>roles.panel.close());
  roles.panel.addEventListener('keydown',e=>e.stopPropagation());

  function updateHud(p,guideFloor,wing,canUse){
    if(!canUse){hideElement(roles.hud,true);return;}
    const at=floorsById.get(frame.currentFloor),next=floorsById.get(frame.targetFloor);
    let text='',button='';
    if(frame.riding){
      text=frame.blockedFloor?'Landing blocked':next?'To '+next.label:at?.label??'Lift';
      if(fullyOpen())button='Exit lift';
    }else if(standInCabin(p)){
      text=at.label;button='Board lift';
    }else if(p&&!p.fly){
      const floor=callFloor(p);
      if(floor&&floor!==exitedFloor){
        if(openingHere(floor))text='Lift doors opening';
        else if(fullyOpen()&&at===floor)text='Walk into the cabin';
        else if(next)text='Lift on its way';
        else{text=floor.label;button='Call lift';}
      }else if(!floor&&wing&&p.onGround&&nearLevel(p,guideFloor)){
        text=landingDirection(p,wing,guideFloor,ground,bridge,shaft);
      }
    }
    hideElement(roles.hud,!text);
    const phase=frame.phase,id=frame.currentFloor??'';
    if(roles.hud.dataset.phase!==phase)roles.hud.dataset.phase=phase;
    if(roles.hud.dataset.floor!==id)roles.hud.dataset.floor=id;
    if(lastLabel!==text){lastLabel=text;roles.label.textContent=text;}
    hideElement(roles.action,!button);
    if(lastAction!==button){lastAction=button;roles.action.textContent=button;roles.action.title=coarse?'':button+' (Interact)';}
    hideElement(roles.floors,!(frame.riding&&settled()));
  }

  function tick(dt){
    const active=enabled(),p=active?actor():null;
    // Keep existing visibility and in-flight behavior within the tower envelope.
    const within=active&&(frame.riding||p&&Math.abs(p.x-shaft.x)<32&&Math.abs(p.z-shaft.z)<32&&
      p.y>=floors[0].y-5&&p.y<=floors.at(-1).y+6);
    if(!within){
      if(near){near=false;exitedFloor=null;geometry.art.visible=false;geometry.showLanding(null);hide();}
      if(frame.riding&&!active)reset();
      return;
    }
    if(!near){near=true;geometry.art.visible=true;}
    leaveExitApproach(p);
    const onLot=twinGuide&&inTowerLot(p),atRest=settled();
    // Sidewalk and nearby buildings are inside the old radius but have no cue
    // or call controls. A moving cabin and a passenger still tick as before.
    if(twinGuide&&!onLot&&atRest&&!frame.riding){
      geometry.showLanding(null);hideElement(roles.hud,true);return;
    }
    const canUse=!roles.panel.open&&available();
    if(canUse){
      if(!atRest){machine.tick(dt);sample();}
      if(frame.riderPose)onCarry(frame.riderPose.y);
    }
    let guideFloor=null,wing=null;
    if(onLot&&!p.fly){
      guideFloor=floorAt(p.y);wing=towerWing(p,guideFloor);
    }
    geometry.showLanding(wing==='west'&&Math.abs(p.y-guideFloor.y)<=2.5?guideFloor:null);
    updateHud(p,guideFloor,wing,canUse);
  }

  function doorLevel(x,y,z){
    if(z!==shaft.thresholdZ||x<shaft.minX||x>=shaft.maxX)return undefined;
    return doors.get(y);
  }
  function doorVoxel(x,y,z){
    const floor=doorLevel(x,y,z);
    return floor!==undefined&&!(fullyOpen()&&frame.currentFloor===floor);
  }
  function floorSupport(x,y,z,dy){
    if(dy>0||x<shaft.minX+.04||x>shaft.maxX-.04||z<shaft.minZ-.02||z>shaft.maxZ-.04)return null;
    const at=frame.y;
    return y>=at-CLOSE_EPS&&y+dy<=at+CLOSE_EPS?at:null;
  }
  function ceilingStop(x,y,z,dy){
    if(dy<=0||x+FOOT<=shaft.minX||x-FOOT>=shaft.maxX||z+FOOT<=shaft.minZ||z-FOOT>=shaft.maxZ)return null;
    const clear=frame.y+CEILING-PLAYER_HEIGHT;
    return y<=clear+CLOSE_EPS&&y+dy>=clear-CLOSE_EPS?clear:null;
  }
  function cabinBlocks(x,y,z,w,h,d){
    if(h<=0||x+w<=shaft.minX||x-w>=shaft.maxX||z+d<=shaft.minZ||z-d>=shaft.maxZ)return false;
    const low=frame.y;
    return y<low-.01&&y+h>low-.22||y<low+ROOF&&y+h>low+CEILING;
  }
  function resetSession(){near=false;geometry.art.visible=false;geometry.showLanding(null);hide();reset();}

  return {action,tick,doorVoxel,isDoorwayVoxel:(x,y,z)=>doorLevel(x,y,z)!==undefined,reservesBay,
    floorSupport,ceilingStop,cabinBlocks,resetSession,snapshot:()=>({...frame}),
    get activeNearby(){return near;},get riding(){return frame.riding;},get moving(){return frame.riding&&frame.phase==='moving';}};
}
