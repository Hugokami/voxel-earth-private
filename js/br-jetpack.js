export const BR_JETPACK_BURN=24;
export const BR_JETPACK_REARM=25;

// A burst lasts just over four seconds at full fuel, with no airborne recovery.
export function stepBrJetpack(pack,{dt,requested,grounded,canLift}){
  if(!pack?.equipped)return false;
  const max=pack.maxFuel||100;
  const firing=Boolean(requested&&canLift&&!pack.exhausted&&pack.fuel>0);
  pack.active=firing;
  if(firing){
    pack.fuel=Math.max(0,pack.fuel-BR_JETPACK_BURN*dt);
    pack.regenDelay=.85;
    if(pack.fuel===0)pack.exhausted=true;
  }else if(grounded&&!requested){
    const delay=Math.max(0,pack.regenDelay||0);
    pack.regenDelay=Math.max(0,delay-dt);
    pack.fuel=Math.min(max,pack.fuel+28*Math.max(0,dt-delay));
    if(pack.fuel>=Math.min(max,BR_JETPACK_REARM))pack.exhausted=false;
  }
  return firing;
}

const sites={
  cheminecraft:{name:'East Campus',x:138.5,z:15.5},
  oldvale:{name:'East Harbor',x:160.5,z:40.5}
};
const neighbors=[[0,0],[1,0],[-1,0],[0,1],[0,-1]];
export function findBrJetpackStash(map,groundY,isSolid){
  const site=sites[map?.id];
  if(!site)return null;
  for(let r=0;r<=12;r++){
    for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){
      if(Math.abs(dx)+Math.abs(dz)!==r)continue;
      const x=site.x+dx,z=site.z+dz,y=groundY(x,z);
      if(!Number.isFinite(y)||y<=(map.waterY??0)||y>=((map.borderY??20)+5))continue;
      if(!neighbors.every(([u,v])=>groundY(x+u,z+v)===y&&
        isSolid(Math.floor(x+u),y-1,Math.floor(z+v))&&
        ![0,1,2].some(h=>isSolid(Math.floor(x+u),y+h,Math.floor(z+v)))))continue;
      return {name:site.name,x,y,z};
    }
  }
  return null;
}
