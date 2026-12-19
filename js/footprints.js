// Cache each lot plan once. Boundary bits 2 and 4 identify the facade axes.
const plans=new Map();
export function lotPlan(style,inset=1){
  const key=style*10+inset;
  if(plans.has(key))return plans.get(key);
  const map=new Uint8Array(18*18);
  const r=9-inset;
  for(let z=1;z<17;z++)for(let x=1;x<17;x++){
    const a=x-8.5,b=z-8.5,u=Math.abs(a),v=Math.abs(b);
    let inside=false;
    switch(style){
      case 0: inside=a*a+b*b<=r*r;break;
      case 1: inside=u<r&&v<r&&u+v<1.46*r+(a*b<0?.75:0);break;
      case 2: inside=u<r&&v<r&&(u+v<1.55*r)&&(u<r*.62||v<r*.62);break;
      case 3: inside=((u-5)**2/9+b*b/64<=1.04);break;
      case 4: inside=u<r&&v<r&&u+v<=1.64*r&&!(a>r*.32&&b<-r*.34);break;
      case 5: inside=a*a+b*b<1.08*r*r&&u<r&&v<r;break;
      case 6: inside=x>0&&x<17&&z>0&&z<17&&
        (x<6?u+v<=14:u+v<=11)&&!(x>=13&&z<=5);break;
    }
    if(inside)map[x+18*z]=1;
  }
  for(let i=19;i<305;i++)if(map[i]){
    if(!map[i-1]||!map[i+1])map[i]|=2;
    if(!map[i-18]||!map[i+18])map[i]|=4;
  }
  plans.set(key,map);
  return map;
}

// Shared layout for terrain, tactical map, and signs.
export function compounds(map){
  const result=[];
  if(!map?.interiorLootSpots)return result;
  for(const [cx,cz] of map.lootZones){
    const marker=map.interiorLootSpots.find(([x,z,,,id])=>
      (id==='m416'&&x===cx+1&&z===cz+1)||(id==='scar_l'&&x===cx+4&&z===cz));
    if(!marker)continue;
    const hall=marker[4]==='m416';
    const poi=map.pois?.find(p=>p.x===cx&&p.z===cz);
    result.push({cx,cz,hall,hx:hall?12:9,hz:hall?9:8,floor:Math.floor(marker[2])-1,
      name:poi?.name||'Outpost',color:poi?.c||'#ffad47',index:result.length});
  }
  return result;
}

// Recut the standard warehouses and courtyard houses once, before chunk
// streaming, collision queries and the minimap consume the same map data.
export function reshapeCompounds(decoded,map,B){
  if(!map?.interiorLootSpots?.length)return 0;
  let changed=0;
  for(const {cx,cz,hall,hx,hz,floor,index} of compounds(map)){
    // Original chunks were trimmed before stamping. Restore missing storeys.
    for(let x=-hx;x<=hx;x++)for(let z=-hz;z<=hz;z++){
      const wx=cx+x,wz=cz+z,chunk=decoded.get((wx>>4)+','+(wz>>4));
      if(!chunk)continue;
      const height=floor+(hall?12:14);
      if(chunk.height<height){
        const data=new Uint8Array(height*256);
        data.set(chunk.data);chunk.data=data;chunk.height=height;
      }
      const col=(wx&15)+(wz&15)*16;
      const put=(dy,id)=>{chunk.data[col+(floor+dy)*256]=id;};
      for(let y=1;y<chunk.height-floor;y++)put(y,0);
      put(0,hall?B.CONCRETE:B.SIDEWALK);
      const end=Math.abs(z)===hz,side=Math.abs(x)===hx;
      if(hall){
        put(9,x%5===0&&z%4===0?B.SEA_LANTERN:B.STEEL);
        if(x>=-11&&x<=-7&&z>=-8&&z<=2)put(5,B.STEEL);
        if(x>=-11&&x<=-9&&z>=2&&z<=6)put(7-z,B.OAK_PLANK);
        if((x>=3&&x<=5&&Math.abs(z)===3)||(x===-2&&Math.abs(z)<=1))put(1,B.OAK_PLANK);
      }else{
        put(5,B.CONCRETE);put(10,B.CONCRETE);
        if(x>=-7&&x<=-5){
          if(z>=1&&z<=5){put(5,0);put(6-z,B.OAK_PLANK);}
          if(z>=-5&&z<=-1){put(10,0);put(11+z,B.STEEL);}
        }
        if(x===1&&[2,3].includes(Math.abs(z)))for(let y=1;y<=4;y++)put(y,B.CONCRETE);
      }
      if(side||end)for(let y=1;y<=(hall?8:11);y++){
        if(!hall&&(y===5||y===10))continue;
        if(y<=(hall?5:4)&&((end&&Math.abs(x)<=2)||(side&&Math.abs(z)<=1)))continue;
        const glass=hall?y===7:(y%5===2||y%5===3)&&Math.abs(end?x:z)>=4;
        put(y,glass?B.GLASS:y===11?B.MARBLE_TRIM:hall?B.BRICK:B.LIMESTONE);
      }
    }
    function inside(x,z){
      const u=hx-Math.abs(x),v=hz-Math.abs(z);
      if(u<0||v<0)return false;
      // Retain the west stair landing and cut deeper terraces on the east.
      if(x<0)return u+v>=(hall?2:3);
      if(hall)return u+v>=(z<0?6:5);
      return u+v>=4&&!(x>=6&&z<=-4);
    }
    for(let x=-hx;x<=hx;x++)for(let z=-hz;z<=hz;z++){
      const keep=inside(x,z);
      if(keep&&(Math.abs(x)===hx||Math.abs(z)===hz||
        inside(x+1,z)&&inside(x-1,z)&&inside(x,z-1)&&inside(x,z+1)))continue;
      const wx=cx+x,wz=cz+z;
      const chunk=decoded.get(Math.floor(wx/16)+','+Math.floor(wz/16));
      if(!chunk)continue;
      const col=(wx&15)+(wz&15)*16;
      for(let y=1;y<=(hall?9:11);y++){
        const index=(floor+y)*256+col;
        if(index>=chunk.data.length)break;
        if(!keep)chunk.data[index]=B.AIR;
        else if(hall)chunk.data[index]=y===9||y===1?B.STEEL:y===7?B.GLASS:B.BRICK;
        else chunk.data[index]=y===11?B.MARBLE_TRIM:y%5===0?B.CONCRETE:
          y%5===2||y%5===3?B.GLASS:B.LIMESTONE;
      }
    }
    // A raised skylight spine breaks up the long roof. Keep the flanks
    // walkable and the centre clear for a drop straight onto the roof.
    const warm=map.id==='oldvale';
    const facing=warm?B.BRICK:B.STEEL,cap=warm?B.LIMESTONE:B.VENT_GRATE;
    const roof=hall?9:10;
    function set(x,z,y,id){
      const wx=cx+x,wz=cz+z,c=decoded.get((wx>>4)+','+(wz>>4));
      if(c)c.data[(wx&15)+(wz&15)*16+(floor+y)*256]=id;
    }
    if(hall){
      for(const z of [-5,5])for(let x=-7;x<=7;x++){
        set(x,z,roof+1,Math.abs(x)%4===3?facing:B.GLASS);
        set(x,z,roof+2,cap);
      }
      // Low staggered positions on the warehouse floor, outside loot lanes.
      for(const s of [-1,1])for(let i=0;i<3;i++){
        set(-5+i,s*4,1,facing);
        if(i===0)set(-5,s*4,2,cap);
      }
    }else{
      // Staggered rooftop firing positions leave the west stairs unobstructed.
      for(const sign of [-1,1]){
        const u=index%2===0?2:3;
        for(let k=0;k<3;k++)set(sign*u,sign*(3+k),roof+1,facing);
        set(sign*u,sign*5,roof+2,cap);
        set(sign*u+1,sign*5,roof+1,facing);
      }
      for(const s of [-1,1])for(const k of [-4,4]){
        set(k,s*hz,roof+2,cap);
        set(k,s*hz,roof+3,warm?B.NEON_GOLD:B.NEON_CYAN);
      }
    }
    // Side approaches get shoulder-high cover just inside the corners.
    for(const s of [-1,1]){
      const u=hall?8:4;
      for(let k=0;k<3;k++)set(-u+k,s*(hz-2),1,facing);
    }
    // The imported approaches contain remnants of rails over removed decks.
    for(let x=-hx-12;x<=hx+12;x++)for(let z=-hz-12;z<=hz+12;z++){
      if(Math.abs(x)<=hx&&Math.abs(z)<=hz)continue;
      const wx=cx+x,wz=cz+z;
      const c=decoded.get((wx>>4)+','+(wz>>4));
      if(!c)continue;
      const col=(wx&15)+(wz&15)*16;
      for(let y=Math.max(3,floor-1);y<Math.min(floor+15,c.height);y++){
        const k=col+y*256;
        if(c.data[k]===B.IRON_BARS&&!c.data[k-256]&&!c.data[k-512]&&!c.data[k-768]&&!c.data[k+256])c.data[k]=B.AIR;
      }
    }
    changed++;
  }
  return changed;
}
