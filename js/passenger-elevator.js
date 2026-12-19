// Deterministic, single-passenger controller for a *physically authored* shaft.
// The caller owns world collision, the cabin/landing meshes, and player input.
// No DOM, timers, persistent state, terrain writes, or arbitrary destination XYZ.

const STEP_CAP=.25;
const EPS=1e-7;
const closeTo=(actor,point,radius)=>Boolean(actor&&Number.isFinite(actor.x)&&Number.isFinite(actor.y)&&
  Number.isFinite(actor.z)&&Math.abs(actor.y-point.y)<=.56&&Math.hypot(actor.x-point.x,actor.z-point.z)<=radius);

function floorPoint(point,y,name){
  if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.z))throw new TypeError('Invalid elevator '+name);
  return Object.freeze({x:point.x,y,z:point.z,...(Number.isFinite(point.yaw)?{yaw:point.yaw}:{})});
}

function floorId(value){
  if(typeof value!=='string'&&!Number.isSafeInteger(value))return null;
  const key=String(value);
  return /^[a-z\d][a-z\d_-]{0,31}$/i.test(key)?key:null;
}

// Landing safety must cover the actual terrain and dynamic objects: dry floor,
// standing-capsule headroom and a traversable threshold-to-exit corridor.
// `doorwayClear` is a separate obstruction sensor for closing doors (return true
// only when the closing sweep is clear of actors/objects). Both fail closed.
export function createPassengerElevator({shaft,stops,initialFloor,speed=6,doorSeconds=.8,
  callRadius=1.65,boardRadius=.85,landingClear,doorwayClear}={}){
  const xz=floorPoint(shaft,0,'shaft');
  if(!Array.isArray(stops)||stops.length<2||stops.length>64||
    ![speed,doorSeconds,callRadius,boardRadius].every(n=>Number.isFinite(n)&&n>0)||
    typeof landingClear!=='function'||typeof doorwayClear!=='function')throw new TypeError('Invalid elevator configuration');
  const floors=stops.map(stop=>{
    const id=floorId(stop?.id);
    if(id===null||!Number.isFinite(stop.y))throw new TypeError('Invalid elevator floor');
    const call=floorPoint(stop.call,stop.y,'call point'),exit=floorPoint(stop.exit,stop.y,'exit');
    if([call,exit].some(p=>Math.hypot(p.x-xz.x,p.z-xz.z)>6))throw new TypeError('Elevator landing must be local');
    return Object.freeze({id,label:typeof stop.label==='string'&&stop.label.trim()?stop.label.trim():id,y:stop.y,call,exit});
  }).sort((a,b)=>a.y-b.y);
  const byId=new Map(floors.map(f=>[f.id,f]));
  if(byId.size!==floors.length||floors.some((floor,i)=>i>0&&floor.y-floors[i-1].y<2.75))
    throw new TypeError('Elevator floors must be unique and physically separated');

  let at=initialFloor===undefined?floors[0]:byId.get(floorId(initialFloor));
  if(!at)throw new TypeError('Unknown initial elevator floor');
  let y=at.y,door=0,phase='closed',target=null,riding=false,blockedFloor=null;
  const checked=(fn,floor,purpose)=>{
    try{return Boolean(floor&&fn(floor,purpose)===true);}catch{return false;}
  };
  const cabinPose=()=>({x:xz.x,y,z:xz.z});
  const open=()=>phase==='open'&&door===1&&at!==null;
  function openHere(){phase='opening';target=null;blockedFloor=null;}
  function refuseLanding(floor){phase='closed';door=0;target=null;blockedFloor=floor.id;}
  function move(){door=0;phase='moving';at=null;}

  function request(floor){
    if(!floor||!['closed','open'].includes(phase))return false;
    if(!checked(landingClear,floor,'request')){blockedFloor=floor.id;return false;}
    blockedFloor=null;
    if(at===floor){if(!open())openHere();return true;}
    target=floor;
    if(door>0){phase='closing';}else move();
    return true;
  }

  function call(id,actor){
    const floor=byId.get(floorId(id));
    if(riding||!floor||!closeTo(actor,floor.call,callRadius))return false;
    if(target===floor)return true; // Repeat calls cannot change a dispatched trip.
    return request(floor);
  }

  function board(actor){
    if(riding||!open()||!closeTo(actor,cabinPose(),boardRadius)||!checked(landingClear,at,'board'))return false;
    riding=true;return true;
  }

  function select(id){return riding&&request(byId.get(floorId(id)));}

  function exit(){
    if(!riding||!open())return null;
    if(!checked(landingClear,at,'exit')){blockedFloor=at.id;return null;}
    riding=false;blockedFloor=null;
    return {...at.exit,floorId:at.id};
  }

  function tick(dt){
    // Consumers pause by not ticking. A lost browser frame cannot catch up
    // through several floors or miss an obstruction sampling opportunity.
    let time=Math.min(STEP_CAP,dt);
    if(!Number.isFinite(dt)||time<=0)return;
    for(let transitions=0;time>EPS&&transitions<6;transitions++){
      if(phase==='closed'||phase==='open')return;
      if(phase==='closing'){
        if(!checked(doorwayClear,at,'close')){
          // Reverse from the current aperture with the destination cancelled;
          // a new explicit request is needed after the threshold clears.
          blockedFloor=at.id;phase='reopening';target=null;continue;
        }
        const used=Math.min(time,door*doorSeconds);
        door=Math.max(0,door-used/doorSeconds);time-=used;
        if(door>EPS)return;
        move();continue;
      }
      if(phase==='opening'||phase==='reopening'){
        // Begin opening only after checking arrival. An unexpected obstacle
        // outside during an opening does not crush an actor in the doorway;
        // exiting remains fail-closed through the separate fresh check.
        const used=Math.min(time,(1-door)*doorSeconds);
        door=Math.min(1,door+used/doorSeconds);time-=used;
        if(door<1-EPS)return;
        door=1;phase='open';return;
      }
      if(phase==='moving'){
        const remaining=target.y-y;
        const used=Math.min(time,Math.abs(remaining)/speed);
        y+=Math.sign(remaining)*speed*used;time-=used;
        if(Math.abs(target.y-y)>EPS)return;
        at=target;y=at.y;
        if(!checked(landingClear,at,'arrive')){refuseLanding(at);return;}
        openHere();continue;
      }
    }
  }

  return Object.freeze({call,board,select,exit,tick,floors:Object.freeze(floors),
    snapshot:()=>({phase,y,door,currentFloor:at?.id??null,targetFloor:target?.id??null,
      hallDoorFloor:at&&door>0?at.id:null,blockedFloor,riding,riderPose:riding?cabinPose():null})});
}
