// East Quay extends Meridian's real packed floor, not its flat fallback terrain.
export const MERIDIAN_EAST=Object.freeze({
  minX:208,maxX:304,minZ:96,maxZ:152,floor:20,join:184,bend:266.5,middle:114.5,radius:10,width:9
});
export const QUAY_CURB=40; // Deepslate: quiet charcoal edge, not red/white paint.
const quayLoot=[[221,138,2,3],[267,136,2,4],[292,135,2,3]];

export function withMeridianEast(map){
  if(map.id!=='cheminecraft'||map.eastDistrict)return map;
  return {...map,eastDistrict:MERIDIAN_EAST,zoneStartR:332,
    pois:[...map.pois,{name:'MERIDIAN EAST QUAY',x:263,z:139,c:'#69dfdc'}],
    lootZones:[...map.lootZones,...quayLoot]};
}

const within=(x,z,minX,maxX,minZ,maxZ,m=0)=>
  x>=minX+m&&x<maxX-m&&z>=minZ+m&&z<maxZ-m;

export function brMapContains(map,x,z,margin=0){
  if(within(x,z,-map.halfX,map.halfX,-map.halfZ,map.halfZ,margin))return true;
  const east=map.eastDistrict;
  return !!east&&within(x,z,east.minX,east.maxX,east.minZ,east.maxZ,margin);
}

export function clampBrArea(map,x,z,margin=0){
  const clamp=(value,lo,hi)=>Math.max(lo+margin,Math.min(hi-margin-.001,value));
  const core=[clamp(x,-map.halfX,map.halfX),clamp(z,-map.halfZ,map.halfZ)];
  const east=map.eastDistrict;
  if(!east)return core;
  const quay=[clamp(x,east.minX,east.maxX),clamp(z,east.minZ,east.maxZ)];
  return (quay[0]-x)**2+(quay[1]-z)**2<(core[0]-x)**2+(core[1]-z)**2?quay:core;
}

export function meridianHeavyFloor(map,x,z,y,sample){
  const width=1.25;
  if(!brMapContains(map,x,z,width))return null;
  const h=sample(x,z,y);
  const safe=n=>Number.isFinite(n)&&n>(map.waterY??0)&&n-y<=1.15&&y-n<=1.6;
  if(!safe(h))return null;
  for(const dx of [-width,width])for(const dz of [-width,width])if(!safe(sample(x+dx,z+dz,y)))return null;
  return h;
}

export function meridianZone(map,floor){
  if(!map?.eastDistrict||!floor)return null;
  const accept=(x,z)=>{
    if(!brMapContains(map,x,z,4))return false;
    // Use packed support instead of the imported-world fallback height.
    return [[0,0],[2,0],[-2,0],[0,2],[0,-2]].every(([u,v])=>{
      const y=floor(x+u,z+v,22);
      return y>=18&&y<=22;
    });
  };
  const origin=[[24,-19],[20,-19],[-50,0],[267,136]].find(([x,z])=>accept(x,z));
  return origin?{x:origin[0],z:origin[1],accept}:null;
}

export function meridianEastRoad(x,z){
  const {join,bend,middle,radius,width}=MERIDIAN_EAST;
  if(x<join)return null;
  const near=z<middle;
  const offset=x<=bend?Math.abs(z-(middle+(near?-radius:radius))):Math.abs(Math.hypot(x-bend,z-middle)-radius);
  if(offset>width/2)return null;
  const along=x<=bend?(near?x-join:bend-join+Math.PI*radius+bend-x):bend-join+radius*Math.atan2(x-bend,middle-z);
  return {offset,along};
}

export function prepareMeridianEast(chunks,map,B){
  if(!map.eastDistrict)return null;
  const {minX,maxX,minZ,maxZ,floor,join}=MERIDIAN_EAST;
  const key=(x,z)=>(x>>4)+','+(z>>4);
  const slot=(x,z)=>(x&15)+(z&15)*16;
  const read=(x,y,z)=>chunks.get(key(x,z))?.data[slot(x,z)+y*256]??B.AIR;
  const allowed=new Set([B.AIR,B.GRASS,B.DIRT,B.STONE,B.COBBLE,B.CONCRETE,B.LIMESTONE,B.SIDEWALK,B.ASPHALT,B.ROAD_WHITE,B.ROAD_YELLOW,QUAY_CURB]);
  function hasProp(x,z,clearing){
    const chunk=chunks.get(key(x,z));
    if(!chunk)return false;
    for(let y=floor;y<chunk.height;y++){
      const id=chunk.data[slot(x,z)+y*256];
      if(id===B.AIR)continue;
      if(clearing&&x===203&&[100,109,118,127].includes(z)&&
        ((y===floor&&id===B.STEEL)||(y===floor+1&&id===B.ROAD_YELLOW)))continue;
      return true;
    }
    return false;
  }
  const links=[];
  for(let x=join;x<minX;x++)for(let z=100;z<=128;z++){
    const road=meridianEastRoad(x+.5,z+.5);
    if(!road)continue;
    if(read(x,floor-1,z)===B.AIR||!allowed.has(read(x,floor-1,z))||read(x,floor-2,z)===B.AIR||hasProp(x,z,true))return null;
    links.push([x,z,road]);
  }
  for(let x=minX;x<maxX;x++)for(let z=minZ;z<maxZ;z++){
    if(hasProp(x,z,false)||!allowed.has(read(x,floor-1,z)))return null;
  }

  let added=0;
  function write(x,y,z,id){
    const k=key(x,z);
    let c=chunks.get(k);
    if(!c){
      c={height:32,data:new Uint8Array(32*256)};
      chunks.set(k,c);added++;
    }else if(c.height<=y){
      const data=new Uint8Array(Math.max(y+1,32)*256);
      data.set(c.data);c.data=data;c.height=data.length/256;
    }
    c.data[slot(x,z)+y*256]=id;
  }
  const paint=road=>road.offset>=3.5?(Math.floor(road.along)%17===0?B.ROAD_YELLOW:QUAY_CURB):
    road.offset<=.54&&road.along%9<4?B.ROAD_YELLOW:B.ASPHALT;
  for(const [x,z,road] of links){
    write(x,floor-1,z,paint(road));
    if(x===203)for(const y of [floor,floor+1])write(x,y,z,B.AIR);
  }

  for(let z=minZ;z<maxZ;z++)for(let x=minX;x<maxX;x++){
    if(read(x,floor-2,z)===B.AIR)for(let y=0;y<floor-1;y++)write(x,y,z,B.STONE);
    const road=meridianEastRoad(x+.5,z+.5);
    const quay=x>=291||z>=145||z===minZ||z===maxZ-1;
    const planters=!quay&&((x>=214&&x<=224&&z>=132&&z<=145)||(x>=253&&x<=268&&z>=110&&z<=118));
    // Continuous pedestrian slabs keep the pale pavement without spawning street trees at random.
    const block=road?paint(road):quay?B.LIMESTONE:planters?B.GRASS:B.CONCRETE;
    write(x,floor-1,z,block);
  }

  const box=(x0,x1,y0,y1,z0,z1,id)=>{
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)write(x,y,z,id);
  };
  // Low, open-sided authored buildings keep the district legible from a car.
  function hall(x0,x1,z0,z1,height,frame,window,roof){
    box(x0,x1,floor-1,floor-1,z0,z1,B.OAK_PLANK);
    const door=Math.floor((x0+x1)/2);
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const end=x===x0||x===x1,wall=z===z0||z===z1;
      if(!end&&!wall)continue;
      if(wall&&!end&&Math.abs(x-door)<=1)continue;
      for(let y=floor;y<height;y++)write(x,y,z,(end&&wall)||y===floor||y===height-1||(x+z)%4===0?frame:window);
    }
    box(x0-1,x1+1,height,height,z0-1,z1+1,roof);
    for(let x=x0;x<=x1;x+=4)write(x,height-1,z0,B.GLOWSTONE);
  }
  hall(229,243,110,118,26,B.STEEL,B.CURTAIN_GLASS,B.NEON_CYAN);
  hall(246,261,133,143,27,B.BRICK,B.GLASS,B.ROOF);
  hall(286,296,110,124,28,B.LIMESTONE,B.CURTAIN_GLASS,B.NEON_CYAN);
  for(const [x,z] of [[218,133],[219,145],[258,114],[269,143],[290,140]]){
    box(x-1,x+1,floor-1,floor-1,z-1,z+1,B.GRASS);
    box(x,x,floor,floor+2,z,z,B.BIRCH_LOG);
    box(x-1,x+1,floor+3,floor+3,z-1,z+1,B.OAK_LEAVES);
    write(x,floor+4,z,B.OAK_LEAVES);
  }
  for(const [x,z] of [[244,138],[244,140],[264,139],[286,132],[288,135]]){
    box(x,x+1,floor,floor,z,z,B.OAK_PLANK);
    if((x+z)%2===0)write(x,floor+1,z,B.COPPER);
  }

  // The double-lane harbor gantry has three piers outside both traffic bands.
  // The open span is nine blocks high, comfortably clear of the chase camera.
  const gantryX=250;
  for(const z of [98,114,131]){
    box(gantryX-1,gantryX+2,floor,floor+1,z-1,z+1,QUAY_CURB);
    box(gantryX,gantryX+1,floor+2,33,z,z+1,B.STEEL);
    box(gantryX-1,gantryX-1,25,28,z,z,B.NEON_GOLD);
  }
  box(gantryX-1,gantryX+3,29,30,97,132,B.STEEL);
  box(gantryX,gantryX+2,31,36,98,131,QUAY_CURB);
  box(gantryX,gantryX+2,37,37,98,131,B.STEEL);
  for(let z=98;z<=131;z+=3)write(gantryX-1,31,z,B.NEON_CYAN);
  const glyphs={E:[7,4,6,4,7],A:[2,5,7,5,5],S:[3,4,2,1,6],T:[7,2,2,2,2],
    Q:[6,5,5,7,3],U:[5,5,5,5,7],Y:[5,5,2,2,2]};
  for(const [i,ch] of [...'EASTQUAY'].entries()){
    const first=99+i*4+(i>=4?1:0);
    for(let y=0;y<5;y++)for(let z=0;z<3;z++)if(glyphs[ch][y]&(1<<(2-z)))
      write(gantryX-1,36-y,first+z,i<4?B.NEON_GOLD:B.NEON_CYAN);
  }

  // Stepped lamp tower and dockside arm silhouette sit beyond the bend.
  box(291,297,floor,22,99,105,QUAY_CURB);
  box(292,296,23,29,100,104,B.STEEL);
  box(293,295,30,40,101,103,B.STEEL);
  box(292,296,36,37,98,109,B.COPPER);
  box(294,295,35,35,100,109,B.NEON_GOLD);
  box(292,296,39,39,100,104,B.NEON_CYAN);
  box(292,296,40,40,100,104,B.STEEL);
  write(294,41,102,B.NEON_GOLD);
  for(let y=26;y<=34;y+=2)write(291,y,102,B.NEON_CYAN);
  for(let x=226;x<=302;x+=7)box(x,x+1,15,18,minZ,minZ,B.PRISMARINE);
  for(let z=101;z<=147;z+=6)box(maxX-1,maxX-1,15,18,z,z+1,B.PRISMARINE);

  // Continuous two-block high quay rail with spaced amber/cyan end beacons.
  for(let x=minX;x<maxX;x++)for(const z of [minZ,maxZ-1]){
    write(x,floor,z,B.STEEL);write(x,floor+1,z,x%8===0?B.ROAD_YELLOW:B.DARK_GLASS);
    if(x%16===0)write(x,floor+2,z,B.NEON_CYAN);
  }
  for(let z=minZ;z<maxZ;z++){
    write(maxX-1,floor,z,B.STEEL);write(maxX-1,floor+1,z,z%8===0?B.ROAD_YELLOW:B.DARK_GLASS);
    if(z%16===0)write(maxX-1,floor+2,z,B.NEON_CYAN);
  }

  // A lightweight empty outer ring stops the flat fallback terrain from
  // visually bridging the quay edges; never replace existing pack chunks.
  for(let cz=5;cz<=10;cz++)for(let cx=15;cx<=19;cx++){
    if(cx!==19&&cz!==5&&cz!==10)continue;
    const k=cx+','+cz;
    if(!chunks.has(k)){chunks.set(k,{height:1,data:new Uint8Array(256)});added++;}
  }
  return {links:links.length,columns:(maxX-minX)*(maxZ-minZ),added};
}
