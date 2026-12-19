// A straight-line distance to the circle edge, not a route through terrain.
export function brRingGuide(zone,x,z,yaw,visibleRadius){
  if(!zone||![x,z,yaw,visibleRadius].every(Number.isFinite)||visibleRadius<=0)return null;
  for(const [kind,ring] of [['safe',zone.cur],['next',zone.next]]){
    if(!ring||![ring.x,ring.z,ring.r].every(Number.isFinite)||ring.r<=0)continue;
    const dx=ring.x-x,dz=ring.z-z;
    const edge=Math.hypot(dx,dz)-ring.r;
    if(edge<=0)continue;
    // While outside the current ring, never point past it towards the next one.
    if(edge<=visibleRadius)return null;
    const bearing=Math.round((Math.atan2(dx,-dz)+yaw)*180/Math.PI);
    const degrees=(bearing%360+360)%360;
    const direction=['ahead','ahead right','right','behind right','behind','behind left','left','ahead left'][Math.round(degrees/45)%8];
    return {kind,metres:Math.ceil(edge),degrees,direction};
  }
  return null;
}

export function syncBrRingGuide(element,guide){
  if(!element)return;
  if(!guide){
    if(!element.hidden)element.hidden=true;
    return;
  }
  const {kind,metres,degrees,direction}=guide;
  const title=kind==='safe'?'Safe ring':'Next ring';
  const text=title+' · '+metres+' m';
  const accessible=title+', '+metres+' metres '+direction;
  const label=element.lastElementChild;
  const arrow=element.firstElementChild;
  const angle=degrees+'deg';
  if(label.textContent!==text)label.textContent=text;
  if(arrow.style.rotate!==angle)arrow.style.rotate=angle;
  if(element.getAttribute('aria-label')!==accessible)element.setAttribute('aria-label',accessible);
  if(element.hidden)element.hidden=false;
}
