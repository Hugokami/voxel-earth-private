// Search outward in rings. Test the entire vehicle footprint and departure lane.
export function parking(x,z,yaw,kind,sample,occupied=[],radius=80){
  const plane=kind==='plane', large=plane||kind==='heli', wide=large?4:kind==='tank'?2:1;
  const length=plane?23:large?6:radius<=52?10:24;
  const quarter=Math.round(yaw/(Math.PI/2));
  for(let r=0;r<=radius;r+=2){
    for(let dx=-r;dx<=r;dx+=2)for(let dz=-r;dz<=r;dz+=2){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue;
      const a=Math.floor(x)+dx,b=Math.floor(z)+dz,h=sample(a,b);
      if(!h||occupied.some(p=>Math.hypot(p.x-a,p.z-b)<10))continue;
      directions: for(const turn of [0,1,-1,2]){
        const angle=(quarter+turn)*Math.PI/2,u=Math.round(Math.sin(angle)),v=Math.round(Math.cos(angle));
        
        for(let d=-(large?6:3);d<=length;d++){
          const level=sample(a-u*d,b-v*d);
          if(level!==h)continue directions;
          for(let t=-wide;t<=wide;t++){
            const y=sample(a-u*d+v*t,b-v*d-u*t);
            if(y!==level)continue directions;
          }

        }
        return {x:a+.5,y:h+.06,z:b+.5,yaw:angle};
      }
    }
  }
  return null;
}

export function roadSampler(map,read){
  const cache=new Map();
  const surfaces=new Set([1,2,3,4,5,7,19,20,21,66,67,68]);
  if(map?.id==='mountain_offroad')surfaces.add(55);
  return (x,z)=>{
    const key=x+4096*z;
    if(cache.has(key))return cache.get(key);
    if(map&&(Math.abs(x)>=map.halfX-2||Math.abs(z)>=map.halfZ-2))return 0;
    const [height,id]=read(x,z);
    const level=height>(map?.waterY??16)&&surfaces.has(id)?height:0;
    cache.set(key,level);
    return level;
  };
}

export function planFleet(map,sample){
  const used=[],rareSpawns={};
  function reserve(x,z,yaw,kind){
    const place=parking(x,z,yaw,kind,sample,used,kind==='plane'?620:180);
    if(place)used.push(place);
    return place;
  }
  for(const kind of ['plane','heli','tank']){
    const p=map.rareSpawns[kind],q=reserve(p.x,p.z,p.yaw,kind);
    if(!q)throw Error('No departure site for '+kind);
    rareSpawns[kind]={...p,...q};
  }
  const carSpots=map.carSpots.flatMap(([x,z,yaw])=>{
    const p=reserve(x,z,yaw,'car');
    return p?[[p.x,p.z,p.yaw]]:[];
  });
  return {carSpots,rareSpawns};
}
