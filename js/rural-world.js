import {destination,regionBlock,regionTerrain} from './realms.js';
import {siteAt,siteLoot,layoutSite} from './sites.js';
import {settlement,civicBlock} from './settlements.js';
import {B, WATER_Y, GENERATED_HEIGHT, fbm, hash2, computeUnderground} from './world.js';

const villageSpacing = 272;
const houses = [
  [-11,-10,4,3,0], [10,-10,4,4,0], [-12,10,4,4,1], [12,11,4,3,0], [0,-20,3,3,1]
];
export let survivalSpawn = {x:.5,y:34.05,z:50.5,yaw:0,pitch:-.08};
// Null selects the original terrain for saves created before seeded worlds.
let seed=null,offsetX=0,offsetZ=0,ridge=50;
let villages=false,sites=false;
const layouts=new Map();
export function localSite(x,z){
  return !realm&&sites?siteAt(seed,x,z)??null:null;
}
export function localSpoils(x,y,z){
  const site=localSite(x,z);
  if(site&&x===site.x&&z===site.z-8&&y===site.y+(site.kind==='mine'?-7:1))return siteLoot(site);
}
const districts=new Map();
let realm=null;
export function selectRealm(id){
  if(id!==realm?.id||realm?.seed!==seed){
    const target=destination(id,seed);
    realm=target?{...target,seed}:null;
  }
  return realm;
}
export function townAt(x,z){
  const i=Math.round(x/villageSpacing),j=Math.round(z/villageSpacing);
  const id=i+','+j;
  if(!districts.has(id)){
    if(districts.size>=100)districts.delete(districts.keys().next().value);
    districts.set(id,settlement(seed,i,j));
  }
  return districts.get(id);
}
export function configureRural(value,generation=1){
  const expanded=value!==null&&[2,3].includes(generation),nextSites=expanded&&generation===3;
  if(value===seed&&expanded===villages&&nextSites===sites)return survivalSpawn;
  if(value!==null&&(!Number.isSafeInteger(value)||value<0||value>4294967295))throw Error('Invalid terrain seed');
  seed=value;villages=expanded;sites=nextSites;districts.clear();
  offsetX=seed===null?0:Math.floor(hash2(seed,13)*24000);
  offsetZ=seed===null?0:Math.floor(hash2(seed,19)*24000);
  ridge=seed===null?50:82+Math.floor(hash2(seed,21)*19);
  survivalSpawn={x:.5,y:34.05,z:ridge+.5,yaw:0,pitch:seed===null?-.08:-.055};
  return survivalSpawn;
}
export const starterVillage = {x:0,z:0,name:'Willowbrook'};

export function ruralBiome(x,z){
  if(realm)return realm.name.toUpperCase();
  if(Math.hypot(x,z)<115)return 'PLAINS';
  if(villages){
    const town=townAt(x,z);
    if(Math.hypot(x-town.x,z-town.z)<92)return town.biome;
  }
  const climate=fbm((x+offsetX)/190-7,(z+offsetZ)/190+16,3);
  return climate<.34?'SNOWY TAIGA':climate>.49?'BIRCH & OAK FOREST':'PLAINS';
}

function villageAt(x,z){
  const cx=Math.round(x/villageSpacing),cz=Math.round(z/villageSpacing);
  if(!villages&&(cx||cz)&&hash2(cx+115,cz-125)<.43)return null;
  const vx=cx*villageSpacing,vz=cz*villageSpacing;
  const dx=x-vx,dz=z-vz,d=Math.max(Math.abs(dx),Math.abs(dz));
  if(villages&&d<35){const town=townAt(x,z);return {dx,dz,d,y:town.h,town};}
  return d<35?{dx,dz,d,y:cx||cz?22+Math.floor(hash2(cx,cz)*5):25}:null;
}

export function ruralTerrain(x,z){
  if(realm)return regionTerrain(realm,x,z);
  const n=fbm((x+offsetX)/85+21,(z+offsetZ)/85-39),detail=fbm((x+offsetX)/31-3,(z+offsetZ)/31+8,3),biome=ruralBiome(x,z);
  let h=Math.round(17+n*12+detail*5);
  if(villages&&biome!=='PLAINS'){
    const town=townAt(x,z),d=Math.hypot(x-town.x,z-town.z);
    const mix=Math.max(0,Math.min(1,(92-d)/35));
    const relief=biome==='ALPINE'||biome==='CLIFFS'?18:biome==='COAST'||biome==='SWAMP'?8:4;
    h=Math.round(h+(town.h+(n-.55)*relief-h)*mix);
  }
  if(biome==='SNOWY TAIGA')h+=Math.round(Math.max(0,n-.34)*23);
  const village=villageAt(x,z);
  if(village){
    const blend=Math.min(1,(35-village.d)/9);
    h=Math.round(h+(village.y-h)*blend);
  }
  const overlook=Math.max(0,1-Math.max(Math.abs(x)/24,Math.abs(z-ridge)/27));
  if(overlook>0)h=Math.max(h,Math.round(23+10*Math.min(1,overlook*1.5)));
  if(seed!==null&&Math.abs(x)<14&&z>=27&&z<=ridge+5){
    const slope=25+Math.round(8*Math.max(0,Math.min(1,(z-29)/(ridge-35))));
    h=Math.round(slope+(h-slope)*Math.max(0,(Math.abs(x)-5)/9));
  }
  const site=localSite(x,z);
  if(site){
    const a=x-site.x,b=z-site.z,r=Math.max(Math.abs(a),Math.abs(b));
    const target=site.kind==='wreck'?Math.min(17,13+Math.max(0,r-14)):site.y;
    const mix=Math.min(1,(32-r)/12);
    h=Math.round(h+(target-h)*mix);
    if(r<=20){
      const key=site.kind+site.variant;
      if(!layouts.has(key))layouts.set(key,layoutSite(site));
      return {h,village,biome,inCity:false,trees:null,site,parts:layouts.get(key).get(a+','+b)};
    }
  }
  return {h,village,biome,inCity:false,trees:null};
}

function villageBlock(x,y,z,v){
  const {dx,dz}=v,level=y-v.y;
  if(v.town){
    const civic=civicBlock(dx,level,dz,v.town);
    if(civic!==null)return civic;
  }
  if(level<0||level>10)return null;
  for(const [hx,hz,w,d,workshop] of v.town?.lots??houses){
    const a=Math.abs(dx-hx),b=dz-hz,depth=Math.abs(b);
    if(v.town){
      if(dx===hx+2&&b===-1&&level>=5&&level<=10)return level===10?B.COBBLE:B.BRICK;
      if(b===d+1&&a===2&&level===1)return B.OAK_LEAVES;
      if(b===d+1&&a===1&&level===3)return B.GLOWSTONE;
      if(b===d+1&&a<=1&&level===4)return v.town.timber;
      if(level===4&&(a===w||depth===d)&&a<=w&&depth<=d)return v.town.timber;
      if(!workshop&&b===-d+1&&dx===hx&&level===1)return B.BED;
    }
    if(level>=5&&level<=w+5&&a<=w+5-level&&depth<=d+1){
      if(a===w+5-level||depth===d+1||level===w+5)return v.town?.roof??B.ROOF;
      return B.AIR;
    }
    if(a>w||depth>d||level>4)continue;
    if(level===0)return B.COBBLE;
    if(a===w&&depth===d)return v.town?.timber??B.OAK_LOG;
    if(a===w||depth===d){
      if(a===0&&b===d&&level<3)return B.AIR;
      if(level===2&&(a===2&&depth===d||a===w&&depth===1))return B.GLASS;
      return level===1?B.COBBLE:B.OAK_PLANK;
    }
    if(workshop&&a===w-1&&b===-d+1&&level===1)return B.CRAFT_TABLE;
    if(workshop&&a===w-1&&b===0&&level===1)return B.CHEST;
    if(!workshop&&a===w-1&&b===-d+1&&level===1)return B.BOOKSHELF;
    return B.AIR;
  }
  if(Math.abs(dx+18)<=5&&Math.abs(dz-2)<=3){
    if(dx===-18&&level===0)return B.WATER;
    if(level===0)return B.DIRT;
    if(level===1&&dx!==-18&&(dx+z)%2===0)return B.HAY_BALE;
  }
  if(Math.abs(dx)<=2&&Math.abs(dz)<=2){
    if(level===1&&(Math.abs(dx)===2||Math.abs(dz)===2))return B.COBBLE;
    if(level===0)return B.WATER;
  }
  if(level===0&&(Math.abs(dx)<=1&&dz>=-16&&dz<=31||Math.abs(dz)<=1&&Math.abs(dx)<=22)){
    return hash2(x,z)<.23?B.COBBLE:B.DIRT;
  }
  return null;
}

function treeAt(cx,cz){
  const x=cx*7+2+Math.floor(hash2(cx+90,cz)*3),z=cz*7+2+Math.floor(hash2(cx,cz+75)*3);
  const starterGrove=Math.abs(x)>=7&&Math.abs(x)<=24&&Math.abs(z-ridge)<=13;
  if(!starterGrove&&(villageAt(x,z)||Math.abs(x)<7&&z>=-30&&z<=ridge+19||hash2(cx-40,cz-90)<.55))return null;
  return [x,z,4+Math.floor(hash2(cx+6,cz+8)*3)];
}

export function ruralBlock(x,y,z,info,columnAt=ruralTerrain){
  if(y<0||y>=GENERATED_HEIGHT)return B.AIR;
  if(y===0)return B.STONE;
  if(info.r)return regionBlock(y,info);
  const {h,village}=info;
  if(info.site){
    const local=y-info.site.y;
    const part=info.parts?.get(local);
    if(part!==undefined)return part;
    if(y>h)return y<=WATER_Y?B.WATER:B.AIR;
    if(y===h)return info.site.kind==='wreck'?B.SAND:B.GRASS;
    if(local>=-10)return B.STONE;
  }
  if(village&&y>=h-1){
    const structure=villageBlock(x,y,z,village);
    if(structure!==null)return structure;
  }
  if(seed!==null&&z===ridge-4&&y===h){
    if(x===4)return B.STONE;
    if(x===-4)return B.WATER;
  }
  if(seed!==null&&x===4&&z===ridge-3&&y===h+1)return B.HAY_BALE;
  if(y<h-3)return y<=17?computeUnderground(x+1831+offsetX,y,z-2213+offsetZ,info):B.STONE;
  if(y<h)return B.DIRT;
  if(villages&&y===h&&!village&&h>WATER_Y){
    if(info.biome==='DESERT'||info.biome==='COAST')return B.SAND;
    if(info.biome==='VOLCANIC')return B.STONE;
  }
  if(y===h)return h<=WATER_Y?B.SAND:info.biome==='SNOWY TAIGA'&&!village?B.SNOW:B.GRASS;
  if(y<=WATER_Y)return B.WATER;
  if(y>h+11||village?.d<26)return B.AIR;
  if(info.trees===null){
    info.trees=[];
    const cx=Math.floor(x/7),cz=Math.floor(z/7);
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
      const tree=treeAt(cx+dx,cz+dz);
      if(!tree)continue;
      const [tx,tz,height]=tree,dist=Math.max(Math.abs(x-tx),Math.abs(z-tz));
      if(dist<=2)info.trees.push({dist,height,ground:columnAt(tx,tz).h});
    }
  }
  for(const {dist,height,ground} of info.trees){
    const level=y-ground;
    if(ground<=WATER_Y||level<1)continue;
    if(dist===0&&level<=height)return B.OAK_LOG;
    if(level>=height-2&&level<=height+1&&dist<=(level===height+1?1:2)){
      return info.biome==='SNOWY TAIGA'?B.SPRUCE_LEAVES:info.biome==='CHERRY FOREST'?B.PINK:B.OAK_LEAVES;
    }
  }
  return B.AIR;
}
