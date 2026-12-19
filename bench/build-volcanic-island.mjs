import {gzipSync} from 'node:zlib';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from 'three';
import {B,districtBlocks} from '../js/world.js';
import {circuitPoints} from '../js/circuit-bed.js';
import {
  VOLCANIC_RACING_WORLD as WORLD,VOLCANIC_TRACK as TRACK,
  VOLCANIC_TUNNEL as TUBE,VOLCANIC_LAVA as LAVA,volcanicHazardAt
} from '../js/volcanic-racing-world.js';

const {halfX,halfZ}=WORLD;
const width=halfX*2,depth=halfZ*2;
const chunkWidth=width>>4,chunkDepth=depth>>4;
const named=name=>39+districtBlocks.indexOf(name);
const basalt=named('BASALT'),blackstone=named('BLACKSTONE'),obsidian=named('OBSIDIAN'),
  deepslate=named('DEEPSLATE'),moss=named('MOSS'),tuff=named('TUFF');
const seenRoad=TRACK.width/2+18;
const colourSeed=(x,z)=>{
  const n=Math.imul(x+7483,0xa511e9b3)^Math.imul(z-5621,0x6c8e9cf5);
  return ((n^(n>>>15))>>>0)/2**32;
};
const index=(x,z)=>x+halfX+(z+halfZ)*width;
const inPack=(x,z)=>x>=-halfX&&x<halfX&&z>=-halfZ&&z<halfZ;
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const gaussian=(x,z,cx,cz,rx,rz)=>Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));

function roadGrid(){
  const curve=circuitPoints(TRACK,T);
  const dist=new Float32Array(width*depth);dist.fill(Infinity);
  const y=new Float32Array(dist.length);
  const start=curve[0],dir=curve[1].clone().sub(curve.at(-2));dir.y=0;dir.normalize();
  for(let i=1;i<curve.length;i++){
    const a=curve[i-1],b=curve[i],dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
    for(let z=Math.max(-halfZ,Math.floor(Math.min(a.z,b.z)-seenRoad));z<Math.min(halfZ,Math.ceil(Math.max(a.z,b.z)+seenRoad));z++){
      for(let x=Math.max(-halfX,Math.floor(Math.min(a.x,b.x)-seenRoad));x<Math.min(halfX,Math.ceil(Math.max(a.x,b.x)+seenRoad));x++){
        const u=x+.5-a.x,v=z+.5-a.z,t=clamp((u*dx+v*dz)/len,0,1);
        const ds=(u-dx*t)**2+(v-dz*t)**2,k=index(x,z);
        if(ds<dist[k]){dist[k]=ds;y[k]=a.y+(b.y-a.y)*t;}
      }
    }
  }
  const apron=(x,z)=>{
    const ux=x+.5-start.x,uz=z+.5-start.z;
    return Math.abs(ux*dir.x+uz*dir.z)<=19&&Math.abs(uz*dir.x-ux*dir.z)<=21;
  };
  return {dist,y,apron};
}

function groundHeight(x,z){
  const swell=Math.sin(x*.067+z*.031)*.037+Math.cos(z*.062-x*.025)*.057+
    Math.sin((x+z)*.14)*.015;
  const coast=Math.hypot((x+4)/199,(z+4)/179)-swell;
  const island=12+clamp((1.035-coast)*48,0,39);
  const vent=51*gaussian(x,z,2,-29,56,49)-17*gaussian(x,z,3,-32,19,17);
  const oldFlow=33*gaussian(x,z,-11,82,61,28);
  const coastalShelves=8*gaussian(x,z,-126,-55,42,38)+7*gaussian(x,z,150,20,38,54);
  const stacks=15*gaussian(x,z,-188,-141,11,17)+12*gaussian(x,z,184,-136,10,11)+
    16*gaussian(x,z,175,140,10,16);
  const relief=2.1*Math.sin(x*.12+z*.08)+1.5*Math.cos(z*.13-x*.07);
  return clamp(Math.floor(island+vent+oldFlow+coastalShelves+stacks+relief),8,94);
}

function lavaBasin(x,z){
  const trueRibbon=!!volcanicHazardAt(x+.5,z+.5);
  const outer=x+.5>=165&&((x+.5-173)/16)**2+((z+.5-1)/31)**2<=1;
  return {inside:trueRibbon||outer,main:trueRibbon};
}
const runoffHeight=z=>z<-15?44.5+(z+15)*.12:
  z<16?44.5+(z+15)*(3.5/31):48+(z-16)*(3.6/29);

export function buildVolcanicPack(){
  const {dist,y,apron}=roadGrid(),soil=new Uint8Array(width*depth);
  const stride=256,roomHeight=WORLD.maxY+2;
  const chunks=Array.from({length:chunkWidth*chunkDepth},()=>({height:0,data:new Uint8Array(stride*roomHeight)}));
  const at=(x,z)=>chunks[((x+halfX)>>4)+((z+halfZ)>>4)*chunkWidth];
  const cell=(x,z)=>(x&15)+((z&15)<<4);
  function put(x,y,z,id){
    if(!inPack(x,z)||y<0||y>=roomHeight)return;
    const c=at(x,z);c.data[cell(x,z)+y*stride]=id;
    if(id&&y>=c.height)c.height=y+1;
  }
  function column(x,z,height,side,top,water=false){
    const c=at(x,z),i=cell(x,z);
    const dirtDepth=side===B.DIRT?3:4;
    for(let h=0;h<height;h++)c.data[i+h*stride]=h===height-1?top:h>=height-dirtDepth?side:
      (h<height-12?B.STONE:basalt);
    const end=water?Math.max(height,WORLD.waterY+1):height;
    for(let h=height;h<end;h++)c.data[i+h*stride]=B.WATER;
    c.height=Math.max(c.height,end);
    soil[index(x,z)]=height;
  }

  for(let z=-halfZ;z<halfZ;z++)for(let x=-halfX;x<halfX;x++){
    const atIndex=index(x,z),d=Math.sqrt(dist[atIndex]),deck=y[atIndex];
    const terrain=groundHeight(x+.5,z+.5),salt=colourSeed(x,z),lava=lavaBasin(x,z);
    if(lava.inside&&(lava.main||d>TRACK.width/2+.1)){
      // The visible basin continues outside the deck. The contact ribbon carries
      // the same real magma beneath the continuous spline mesh.
      const h=Math.floor((d<=seenRoad?deck:runoffHeight(z+.5))-.12)-(lava.main?0:1);
      const hot=lava.main?B.MAGMA:salt<.81?B.MAGMA:salt<.93?B.NETHERRACK:B.NEON_GOLD;
      column(x,z,h,obsidian,hot);
    }else if(d<=TRACK.width/2+3||apron(x,z)){
      const h=Math.floor((d<TRACK.width/2+3?deck:TRACK.points[0][2])-.12);
      column(x,z,h,basalt,d<=TRACK.width/2+.20?B.ASPHALT:deepslate);
    }else if(d<TRACK.width/2+8&&terrain>deck+2){
      const h=Math.floor(Math.min(terrain,deck+1+(d-TRACK.width/2-3)*.85));
      column(x,z,h,tuff,(salt<.12?blackstone:basalt));
    }else if(terrain<=WORLD.waterY+3){
      column(x,z,terrain,B.SAND,terrain<=WORLD.waterY-2&&salt>.89?B.PRISMARINE:B.SAND,true);
    }else{
      const hot=terrain>=72&&Math.hypot((x-1)*.84,z+25)<54;
      const ridge=z>62&&z<105&&Math.abs(x)<72;
      const deep=hot||ridge||salt>.964||terrain>69;
      column(x,z,terrain,deep?basalt:B.DIRT,
        hot?(salt<.22?blackstone:basalt):ridge?(salt<.22?moss:basalt):
          deep?(salt<.21?blackstone:tuff):salt<.18?moss:B.GRASS);
    }
  }

  function vegetation(x,z,h,salt,palm=false){
    const trunk=palm?7+Math.floor(salt*3):5+Math.floor(salt*4);
    const side=salt<.4?-1:1;
    for(let a=0;a<trunk;a++)put(x+(palm&&a>4?side:0),h+a,z,palm?B.BIRCH_LOG:B.OAK_LOG);
    const stem=x+(palm?side:0),crown=h+trunk;
    if(palm){
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]){
        for(let n=0;n<5;n++){
          put(stem+dx*n,crown+(n<2?1:n>3?-1:0),z+dz*n,n%3===0?moss:B.OAK_LEAVES);
          if(n>1)put(stem+dx*n+dz,crown+(n>3?-1:0),z+dz*n+dx,B.OAK_LEAVES);
        }
      }
    }else{
      for(let y=0;y<5;y++)for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){
        if(Math.abs(dx)+Math.abs(dz)<=5-(y===4?2:0)&&colourSeed(x+dx+y*7,z+dz)>.12)
          put(x+dx,crown+y-2,z+dz,(y===4&&salt>.66)?moss:B.OAK_LEAVES);
      }
    }
  }

  for(let z=-halfZ+10;z<halfZ-10;z+=9)for(let x=-halfX+10;x<halfX-10;x+=9){
    const salt=colourSeed(x,z);
    const vx=x+Math.floor(salt*5)-2,vz=z+Math.floor(colourSeed(z,x)*5)-2;
    const i=index(vx,vz),h=soil[i],d=dist[i];
    if(d<23**2||apron(vx,vz)||lavaBasin(vx,vz).inside||h<20||h>70)continue;
    if(Math.abs(vx)<70&&Math.abs(vz-TUBE.centerZ)<26)continue;
    const coastal=h<34||Math.hypot(vx/210,vz/190)>.82;
    if(coastal?salt<.32:(salt<.39&&Math.sin(vx*.031+vz*.04)>-.8)){
      vegetation(vx,vz,h,salt,coastal);
    }else if(salt>.92){
      for(let lz=-2;lz<=2;lz++)for(let lx=-2;lx<=2;lx++){
        const n=Math.abs(lx)+Math.abs(lz),top=3+Math.round(3*salt)-n;
        if(n>3)continue;
        for(let b=0;b<top;b++)put(vx+lx,h+b,vz+lz,b===top-1?moss:basalt);
      }
    }
  }

  // On the dry shoulder, stepped dark rim and discrete amber warnings contrast
  // with the orange lava. No solid markers rise above the actual asphalt.
  for(let z=LAVA.minZ-9;z<LAVA.maxZ+9;z++){
    for(let x=177;x<186;x++){
      if(!lavaBasin(x-1,z).inside||lavaBasin(x+1,z).inside)continue;
      const h=Math.floor(runoffHeight(z+.5));
      for(let b=-2;b<2;b++)put(x,h+b,z,b===1&&z%5===0?B.NEON_GOLD:obsidian);
    }
    if((z+LAVA.minZ)%7===0){
      const h=Math.floor(runoffHeight(z+.5));
      put(168,h-1,z,B.NEON_GOLD);
    }
  }

  // Construct the enclosed tube after the road bed has been stamped. All pieces
  // are ordinary packed voxels and are hit by the world collision/raycast sampler.
  const floor=Math.floor(TUBE.deckY),z0=TUBE.centerZ-TUBE.halfOpening,z1=TUBE.centerZ+TUBE.halfOpening;
  for(let x=TUBE.minX;x<TUBE.maxX;x++)for(let z=z0-3;z<z1+3;z++){
    const portal=x<TUBE.minX+3||x>=TUBE.maxX-3;
    const top=TUBE.roofY+3+Math.floor((1-Math.abs(z-TUBE.centerZ)/18)*7)+(portal?0:2);
    const inside=z>=z0&&z<z1;
    const seam=portal?obsidian:((x+48)%12<2?deepslate:basalt);
    if(inside){
      for(let y=floor;y<TUBE.roofY;y++)put(x,y,z,B.AIR);
      put(x,floor-1,z,Math.abs(z+.5-TUBE.centerZ)<=10.3?B.ASPHALT:deepslate);
    }else{
      for(let y=floor-4;y<TUBE.roofY;y++)put(x,y,z,seam);
    }
    for(let y=TUBE.roofY;y<top;y++)put(x,y,z,seam);
    if(inside&&((x%10===0&&[z0+1,z1-2].includes(z))||(portal&&[z0+3,z1-4].includes(z)))){
      put(x,TUBE.roofY,z,B.NEON_GOLD);
    }
  }
  // Paired basalt portal pylons stay outside the
  // driveable width. Cyan marks the portals, amber marks the interior bays.
  for(const x of [TUBE.minX-2,TUBE.maxX+1])for(const z of [z0-1,z1]){
    for(let y=floor;y<floor+8;y++)put(x,y,z,y===floor+6?B.NEON_CYAN:deepslate);
  }

  const header=Buffer.alloc(24);
  header.writeUInt32LE(0x5856434d,0);
  header.writeInt32LE(-(halfX>>4),4);header.writeInt32LE(-(halfZ>>4),8);
  header.writeUInt32LE(chunkWidth,12);header.writeUInt32LE(chunkDepth,16);
  const parts=[header];
  for(const chunk of chunks){
    // Compress only the real height; exterior water spends no bytes on empty sky.
    const length=Buffer.alloc(2);
    length.writeUInt16LE(chunk.height);
    parts.push(length,Buffer.from(chunk.data.buffer,0,chunk.height*stride));
  }
  return Buffer.concat(parts);
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const raw=buildVolcanicPack(),compressed=gzipSync(raw,{level:9});
  const out=new URL('../assets/race_cinder_isle.bin.gz',import.meta.url);
  writeFileSync(out,compressed);
  console.log({pack:out.pathname,raw:raw.length,compressed:compressed.length});
}
