/* Meridian Lightworks, Quick Metropolis only.
   The switch is a cosmetic session flag. The freight car always operates
   independently and uses the native passenger lift's physical interlocks. */
const labels=Object.freeze([['ground','Ground'],['catwalk','Catwalk'],['roof','Roof']]);
const finite=(...values)=>values.every(Number.isFinite);
const at=(p,y)=>Object.freeze({x:p.x,y,z:p.z,...(Number.isFinite(p.yaw)?{yaw:p.yaw}:{})});

export function lightworksFreightDefinition(site){
  const {freight:f,floors}=site??{};
  const c=f?.center,a=f?.access;
  if(!f||!c||!a||!Array.isArray(floors)||floors.length!==labels.length||
     !finite(f.minX,f.maxX,f.minZ,f.maxZ,f.thresholdZ,c.x,c.z,a.x,a.z,...floors)||
     f.maxX-f.minX!==3||f.maxZ-f.minZ!==3||f.thresholdZ!==f.minZ-1||
     c.x!==(f.minX+f.maxX)/2||c.z!==(f.minZ+f.maxZ)/2||
     a.x!==c.x||a.z>=f.thresholdZ||f.thresholdZ-a.z>1.5||
     floors.some((y,i)=>i>0&&y-floors[i-1]<3))
    throw new TypeError('Lightworks freight shaft does not match the surveyed support and door.');
  const shaft=Object.freeze({x:c.x,z:c.z,minX:f.minX,maxX:f.maxX,minZ:f.minZ,maxZ:f.maxZ,thresholdZ:f.thresholdZ});
  return Object.freeze({title:'Lightworks freight lift',shaft,initialFloor:'ground',
    stops:Object.freeze(labels.map(([id,label],i)=>Object.freeze({id,label,y:floors[i],call:at(a,floors[i]),exit:at(a,floors[i])})))});
}

const liftMethods=['action','tick','doorVoxel','isDoorwayVoxel','reservesBay','floorSupport','ceilingStop','cabinBlocks','resetSession'];
function updateHidden(element,value){
  if(element.hidden!==value)element.hidden=value;
}

export function createMeridianLightworksControls({site,actor,enabled,available,clearSwitch,createLift,liftUi,switchUi,
  liftOptions={},art=null,onPower=()=>{}}){
  const definition=lightworksFreightDefinition(site);
  if(!site.switch||!finite(site.switch.x,site.switch.y,site.switch.z)||
     ![actor,enabled,available,clearSwitch,createLift,onPower].every(fn=>typeof fn==='function')||
     !switchUi?.hud||!switchUi.button||!switchUi.label||
     !['hud','action','floors','panel','close','list','label','status'].every(role=>liftUi?.[role]))
    throw new TypeError('Lightworks interaction is missing its native switch or lift hooks.');
  const shaft=createLift({...liftOptions,definition,ui:liftUi,actor,enabled,available});
  if(!shaft||liftMethods.some(key=>typeof shaft[key]!=='function'))
    throw new TypeError('Lightworks requires the native physical lift controller.');
  let powered=false,shown=null,phase=null;

  function isNear(p,margin=14){
    return p&&p.x>=site.minX-margin&&p.x<=site.maxX+margin&&
      p.z>=site.minZ-margin&&p.z<=site.maxZ+margin&&
      p.y>=definition.stops[0].y-6&&p.y<=definition.stops.at(-1).y+14;
  }
  function nearbySwitch(p){
    return Boolean(p?.onGround&&!p.fly&&p.y>=definition.stops[0].y-.22&&p.y<=definition.stops[0].y+.65&&
      Math.hypot(p.x-site.switch.x,p.z-site.switch.z)<=1.45&&clearSwitch(p,site.switch));
  }
  function canSwitch(){
    return enabled()&&available()&&!shaft.riding&&nearbySwitch(actor());
  }
  function refresh(canUse){
    if(shown!==canUse){shown=canUse;updateHidden(switchUi.hud,!canUse);}
    if(phase!==powered){
      phase=powered;
      switchUi.hud.dataset.powered=String(powered);
      switchUi.button.setAttribute('aria-pressed',String(powered));
      switchUi.label.textContent=powered?'Lightworks turbine running':'Lightworks turbine idle';
      switchUi.button.textContent=powered?'Stop turbine':'Start turbine';
    }
  }
  function setPower(next){
    if(next===powered)return;
    powered=next;onPower(next);
    art?.update(0,powered,actor());
  }
  function toggle(){
    if(!canSwitch())return false;
    setPower(!powered);
    refresh(true);
    return true;
  }
  switchUi.button.addEventListener('pointerdown',event=>event.stopPropagation());
  switchUi.button.addEventListener('click',event=>{event.stopPropagation();toggle();});

  function action(){
    if(!enabled()||!available())return false;
    return shaft.action()||toggle();
  }
  function tick(dt){
    const active=enabled(),p=active?actor():null,near=!!isNear(p,36);
    if(near||shaft.activeNearby||shaft.riding)shaft.tick(dt);
    refresh(near&&available()&&!shaft.riding&&nearbySwitch(p));
    if(art){
      if(art.group.visible!==near)art.group.visible=near;
      if(near&&available())art.update(dt,powered,p);
    }
  }
  function resetSession(){
    setPower(false);
    refresh(false);
    shaft.resetSession();
    if(art)art.group.visible=false;
  }
  resetSession();
  return Object.freeze({definition,action,tick,resetSession,doorVoxel:shaft.doorVoxel,
    isDoorwayVoxel:shaft.isDoorwayVoxel,reservesBay:shaft.reservesBay,floorSupport:shaft.floorSupport,
    ceilingStop:shaft.ceilingStop,cabinBlocks:shaft.cabinBlocks,
    get riding(){return shaft.riding;},get moving(){return shaft.moving;},
    snapshot:()=>Object.freeze({powered,lift:shaft.snapshot?.()??null})});
}
