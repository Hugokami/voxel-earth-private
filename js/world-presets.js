import {interior} from './city-interiors.js';
import {B,fbm,hash2,WATER_Y} from './world.js';

export const templates=['Voxel Earth','Superflat','Wilderness','Metropolis','Archipelago','Skylands','Alien Planet','Custom'];
export const landOptions={
  scale:['Island size',32,160,72],relief:['Mountain height',0,36,20],
  elevation:['Base height',17,30,21],frequency:['Mountain frequency',1,8,3],
  oceans:['Ocean coverage',0,100,35],cities:['City coverage',0,100,20],
  floors:['Building floors',2,38,12],forests:['Forest density',0,100,38],
  caves:['Cave density',0,100,30],structures:['Ruin frequency',0,100,25],
  day:['Day length in minutes',2,60,12],density:['Creature density',0,100,100],
  spawnX:['Spawn X',-10000,10000,0],spawnZ:['Spawn Z',-10000,10000,0]
};
export function validateLand(options){
  for(const [key,[label,min,max]] of Object.entries(landOptions)){
    if(!Number.isInteger(options[key])||options[key]<min||options[key]>max)throw Error('Invalid '+label);
  }
  if(!['Clear','Rain','Natural'].includes(options.weather))throw Error('Invalid weather');
}
export function terrainFor(name,seed,options={}){
  if(!templates.includes(name)||name===templates[0])throw Error('Invalid landscape');
  const flat=name==='Superflat',city=name==='Metropolis',floating=name==='Skylands';
  const alien=name==='Alien Planet',islands=name==='Archipelago'||floating;
  const scale=options.scale??72,relief=options.relief??20;
  if(!Number.isInteger(scale)||scale<32||scale>160||!Number.isInteger(relief)||relief<0||relief>36)
    throw Error('Invalid terrain settings');
  const custom=name==='Custom'&&options.version===2;
  if(custom)validateLand(options);
  const furnished=custom||city&&options.interiors===1;
  const sx=custom?options.spawnX:0,sz=custom?options.spawnZ:0;
  const ox=hash2(seed,311)*8192,oz=hash2(seed,623)*8192;
  function terrain(x,z){
    const dist=Math.hypot(x-sx,z-sz);
    if(flat)return {h:20,inCity:false};
    const town=custom&&hash2(Math.floor(x/104)+seed,Math.floor(z/104))<options.cities/100;
    if(city||town){
      const i=Math.floor(x/26),j=Math.floor(z/26),dx=x-i*26,dz=z-j*26;
      const road=dx<7||dz<7;
      const reserved=custom&&Math.abs(sx-i*26-16)<=9&&Math.abs(sz-j*26-16)<=9;
      const rise=reserved||road||dx<10||dz<10||dx>22||dz>22?0:custom?4*(2+Math.floor(hash2(i+seed,j)*(options.floors-1))):8+4*Math.floor(hash2(i+seed,j)*12);
      return {h:20,inCity:true,road,rise,dx,dz,lot:furnished?Math.floor(hash2(i+seed,j+301)*6):null};
    }
    const v=fbm((x+ox)/scale,(z+oz)/scale,4);
    const blend=Math.min(1,Math.max(0,(dist-8)/22));
    if(custom){
      const high=fbm((x+ox)*options.frequency/225,(z+oz)*options.frequency/225,3);
      const land=options.elevation+relief*Math.max(0,high-.36)-options.oceans*.46*Math.max(0,.77-v);
      const h=Math.round(23*(1-blend)+blend*Math.max(options.oceans===0?18:4,Math.min(55,land)));
      const dx=x-Math.floor(x/32)*32,dz=z-Math.floor(z/32)*32;
      const ruin=dist>12&&h>17&&dx<6&&dz<6&&hash2(Math.floor(x/32),Math.floor(z/32)+seed)<options.structures/100;
      const tree=!ruin&&dist>9&&h>17&&hash2(x+seed,z)<options.forests*.0006;
      const cave=options.caves&&dist>9&&h>23&&fbm((x+oz)/21,(z+ox)/21,3)<options.caves*.007;
      return {h,inCity:false,tree,ruin,dx,dz,cave:cave?Math.round(10+v*13):0};
    }
    const natural=islands?7+Math.max(0,v-.28)*51:16+relief*(v-.19);
    const h=Math.round((floating?40:23)*(1-blend)+blend*(natural+(floating?17:0)));
    const bottom=floating?Math.max(2,h-Math.round(4+v*16)):0;
    const gap=floating&&dist>18&&v<.47;
    const tree=!gap&&!alien&&dist>9&&h>WATER_Y+1&&hash2(x+seed,z)<.014;
    return {h,inCity:false,bottom,gap,tree};
  }
  function block(x,y,z,c,column=terrain){
    if(y<0||c.gap||y<c.bottom)return B.AIR;
    if(c.cave&&y>=c.cave&&y<c.cave+4&&y<c.h-1)return B.AIR;
    if(y<c.h)return y<c.h-3?B.STONE:B.DIRT;
    if(c.inCity){
      if(furnished&&c.rise&&c.dx===16&&c.dz===20&&y===20)return B.NEON_CYAN;
      if(y===20)return c.road?(c.dx===3||c.dz===3?B.ROAD_YELLOW:B.ASPHALT):B.SIDEWALK;
      const level=y-20;
      if(furnished&&c.rise)return interior(c,level);
      if(level>c.rise)return B.AIR;
      if(level===c.rise)return B.STEEL;
      if(c.dx===16&&c.dz===10&&level<4)return B.AIR;
      if(c.dx===10||c.dz===10||c.dx===22||c.dz===22)return level%4&&c.dx%6&&c.dz%6?B.CURTAIN_GLASS:B.STEEL;
      return level%4===0?B.CONCRETE:B.AIR;
    }
    if(y===c.h)return alien?B.PRISMARINE:c.h<=WATER_Y+1?B.SAND:B.GRASS;
    if(!floating&&y<=WATER_Y)return B.WATER;
    if(flat||alien||y>c.h+9)return B.AIR;
    if(c.ruin){
      const edge=c.dx===0||c.dz===0||c.dx===5||c.dz===5;
      const corner=(c.dx===0||c.dx===5)&&(c.dz===0||c.dz===5);
      if(corner&&y<=c.h+4)return y===c.h+4?B.SEA_LANTERN:B.STONE;
      if(edge&&c.dx!==2&&y<=c.h+1)return B.COBBLE;
      return B.AIR;
    }
    if(c.tree&&y<=c.h+4)return B.OAK_LOG;
    if(y>=c.h+2){
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const nearby=column(x+i,z+j);
        if(nearby.tree&&y>=nearby.h+3&&y<=nearby.h+5)return B.OAK_LEAVES;
      }
    }
    return B.AIR;
  }
  return {terrain,block,biome:(x,z)=>custom&&terrain(x,z).inCity?'CITY':name.toUpperCase(),spawn:[sx+.5,terrain(sx,sz).h+1.05,sz+.5]};
}
