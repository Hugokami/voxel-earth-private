import * as THREE from 'three';
import {createPassengerElevator} from './passenger-elevator.js';

const FOOT=.28;
const PLAYER_HEIGHT=1.72;
const CLOSE_EPS=.02;
const CEILING=1.94,ROOF=2;
const sampleXZ=[[-FOOT,-FOOT],[-FOOT,FOOT],[FOOT,-FOOT],[FOOT,FOOT],[0,0]];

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
  const art=new THREE.Group();art.name='Twin Spires lift';art.visible=false;
  const cabin=new THREE.Group();cabin.name='Twin Spires passenger cabin';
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
  doors.name='Twin Spires shaft doors';art.add(doors);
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
  scene.add(art);
  let previousDoor=null,previousAperture=0;
  function sync(state){
    cabin.position.set(shaft.x,state.y,shaft.z);
    const index=stopIndices.get(state.hallDoorFloor)??null;
    if(index!==previousDoor&&previousDoor!==null)setPair(previousDoor,0);
    if(index!==null&&(index!==previousDoor||state.door!==previousAperture))setPair(index,state.door);
    previousDoor=index;previousAperture=state.door;
  }
  return {art,cabin,doors,sync};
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
  const floorsById=new Map(machine.floors.map(f=>[f.id,f]));
  const nearLevel=(p,f)=>Math.abs(p.y-f.y)<=.56;
  const permitted=()=>enabled()&&available()&&!roles.panel.open;
  const fullyOpen=()=>frame.phase==='open'&&frame.door===1;
  const standInCabin=p=>p?.onGround&&!p.fly&&fullyOpen()&&nearLevel(p,floorsById.get(frame.currentFloor))&&
    Math.hypot(p.x-shaft.x,p.z-shaft.z)<=.85;
  const inCallRange=(p,f)=>Math.hypot(p.x-f.call.x,p.z-f.call.z)<=1.65;
  const openingHere=f=>frame.currentFloor===f.id&&(frame.phase==='opening'||frame.phase==='reopening');
  function callFloor(p){
    if(!p||p.fly||!p.onGround)return null;
    return machine.floors.find(f=>nearLevel(p,f)&&inCallRange(p,f))??null;
  }
  function leaveExitApproach(p){
    // Let an exiting passenger look around or hop without immediately asking
    // them to turn around. Moving into the cabin still enables boarding.
    if(exitedFloor&&(!p||Math.abs(p.y-exitedFloor.y)>2.4||!inCallRange(p,exitedFloor)))exitedFloor=null;
  }
  function hide(){
    if(!roles.hud.hidden)roles.hud.hidden=true;
    if(roles.panel.open)roles.panel.close();
  }
  function sample(){frame=machine.snapshot();geometry.sync(frame);}
  function checkFloorButtons(){
    if(buttonFloor===frame.currentFloor&&buttonDoors===fullyOpen())return;
    buttonFloor=frame.currentFloor;buttonDoors=fullyOpen();
    for(const [id,b] of floorButtons){b.disabled=id===buttonFloor&&buttonDoors;b.setAttribute('aria-current',String(id===buttonFloor));}
  }
  function openFloors(){
    if(!permitted()||!frame.riding||!['closed','open'].includes(frame.phase))return false;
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
  for(const f of machine.floors){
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

  function updateHud(p){
    if(!permitted()){if(!roles.hud.hidden)roles.hud.hidden=true;return;}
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
      }
    }
    roles.hud.hidden=!text;
    const phase=frame.phase,id=frame.currentFloor??'';
    if(roles.hud.dataset.phase!==phase)roles.hud.dataset.phase=phase;
    if(roles.hud.dataset.floor!==id)roles.hud.dataset.floor=id;
    if(lastLabel!==text){lastLabel=text;roles.label.textContent=text;}
    roles.action.hidden=!button;
    if(lastAction!==button){lastAction=button;roles.action.textContent=button;roles.action.title=coarse?'':button+' (Interact)';}
    roles.floors.hidden=!(frame.riding&&['closed','open'].includes(frame.phase));
  }

  function tick(dt){
    const p=actor();
    // Nothing allocated, updated, or scanned by this module away from the small
    // tower envelope; a running trip pauses if the player leaves the area.
    const within=enabled()&&(frame.riding||p&&Math.abs(p.x-shaft.x)<32&&Math.abs(p.z-shaft.z)<32&&
      p.y>=definition.stops[0].y-5&&p.y<=definition.stops.at(-1).y+6);
    if(!within){
      if(near){near=false;exitedFloor=null;geometry.art.visible=false;hide();}
      if(frame.riding&&!enabled())reset();
      return;
    }
    if(!near){near=true;geometry.art.visible=true;}
    leaveExitApproach(p);
    if(available()&&!roles.panel.open){
      if(!['closed','open'].includes(frame.phase)){machine.tick(dt);sample();}
      if(frame.riderPose)onCarry(frame.riderPose.y);
    }
    updateHud(p);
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
  function resetSession(){near=false;geometry.art.visible=false;hide();reset();}

  return {action,tick,doorVoxel,isDoorwayVoxel:(x,y,z)=>doorLevel(x,y,z)!==undefined,reservesBay,
    floorSupport,ceilingStop,cabinBlocks,resetSession,snapshot:()=>({...frame}),
    get activeNearby(){return near;},get riding(){return frame.riding;},get moving(){return frame.riding&&frame.phase==='moving';}};
}
