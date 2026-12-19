import {gzipSync} from 'node:zlib';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {B,districtBlocks} from '../js/world.js';
import {
  CAR_ARENA_WORLD as WORLD,CAR_ARENA_BOUNDS as BOUNDS,CAR_ARENA_FLOOR_Y as FLOOR,
  CAR_ARENA_OCCLUDERS,carArenaPavementAt
} from '../js/car-arena-map.js';

const {halfX,halfZ}=WORLD,cw=halfX>>3,cd=halfZ>>3,stride=256;
const named=name=>39+districtBlocks.indexOf(name);
const basalt=named('BASALT'),deepslate=named('DEEPSLATE'),blackstone=named('BLACKSTONE'),
  tuff=named('TUFF'),darkPrism=named('DARK PRISMARINE'),warped=named('WARPED PLANK'),obsidian=named('OBSIDIAN');
const modulo=(n,k)=>(n%k+k)%k;

export function buildAfterglowPack(){
  const chunks=Array.from({length:cw*cd},()=>({height:0,cells:new Uint8Array(stride*(WORLD.maxY+1))}));
  function put(x,y,z,id){
    if(x<BOUNDS.minX||x>=BOUNDS.maxX||z<BOUNDS.minZ||z>=BOUNDS.maxZ||y<0||y>WORLD.maxY)return;
    const c=chunks[((x+halfX)>>4)+((z+halfZ)>>4)*cw];
    c.cells[(x&15)+((z&15)<<4)+y*stride]=id;
    if(id&&y>=c.height)c.height=y+1;
  }
  for(let z=-halfZ;z<halfZ;z++)for(let x=-halfX;x<halfX;x++){
    const {warm,teal,edge}=carArenaPavementAt(x+.5,z+.5);
    const onTeal=teal<=0;
    const floor=edge<=1.35?FLOOR:FLOOR-1;
    for(let y=0;y<floor-2;y++)put(x,y,z,y<floor-5?B.STONE:basalt);
    put(x,floor-2,z,deepslate);
    let top=tuff;
    if(edge<=0){
      top=B.ASPHALT;
      if(edge>-.88){
        const signal=modulo(Math.abs(x)>Math.abs(z)?z:x,onTeal?8:11);
        top=signal===0?(onTeal?B.NEON_CYAN:B.NEON_GOLD):onTeal?darkPrism:blackstone;
      }else if(onTeal&&teal> -2.0&&warm>.4){
        top=modulo(x+2*z,16)<3?warped:deepslate;
      }
    }else if(edge<1.35){
      top=blackstone; // Charcoal lip outside legal tire centers, never red/white.
    }else if(Math.abs(x)>85||Math.abs(z)>71){
      top=modulo(x*7+z*13,19)<4?basalt:blackstone;
    }else{
      top=modulo(x*13+z*7,31)<6?deepslate:tuff;
    }
    put(x,floor-1,z,top);
    if(edge>0&&edge<1.35)put(x,FLOOR,z,blackstone);
  }

  function shedCell(v,x,y,z){
    const localX=x-v.minX,localZ=z-v.minZ,cy=y-v.minY;
    const roof=y===v.maxY-1;
    const perimeter=x===v.minX||x===v.maxX-1||z===v.minZ||z===v.maxZ-1;
    if(roof)return modulo(x-z,6)<2?deepslate:basalt;
    if(!perimeter)return basalt;
    if(cy===1||y===v.maxY-2)return deepslate;
    if(v.style==='furnace'){
      if(cy>=4&&cy<=7&&localX%6<4&&(z===v.minZ||z===v.maxZ-1))return cy===6?B.NEON_GOLD:B.DARK_GLASS;
      return (localX+localZ)%6===0?obsidian:basalt;
    }
    if(v.style==='paint'){
      if(cy>=2&&cy<=5&&localX%6<4&&(z===v.minZ||z===v.maxZ-1))return cy===5?B.NEON_CYAN:B.DARK_GLASS;
      return (localX+localZ)%6===0?deepslate:darkPrism;
    }
    if(v.style==='freight-warm')return modulo(localX+localZ,3)===0?B.COPPER:obsidian;
    if(v.style==='freight-cool')return modulo(localX+localZ,3)===0?darkPrism:deepslate;
    return basalt;
  }

  for(const v of CAR_ARENA_OCCLUDERS){
    // Foundations extend under yards even where the road center stays higher.
    for(let z=v.minZ;z<v.maxZ;z++)for(let x=v.minX;x<v.maxX;x++){
      if(v.minY===FLOOR)put(x,FLOOR-1,z,blackstone);
      for(let y=v.minY;y<v.maxY;y++){
        let material;
        if(v.style==='gantry'||v.style==='gantry-beam'){
          const face=x===v.minX||x===v.maxX-1;
          if(v.style==='gantry-beam'&&face&&(y===v.minY+1||y===v.maxY-2)){
            material=modulo(z,7)<5?B.NEON_CYAN:darkPrism;
          }else if(v.style==='gantry'&&face&&modulo(y,8)===0){
            material=B.NEON_CYAN;
          }else if(y===v.maxY-1){
            material=blackstone;
          }else material=(y%5<2?darkPrism:deepslate);
        }else material=shedCell(v,x,y,z);
        put(x,y,z,material);
      }
    }
  }

  // Six low exterior rail panels and a few amber yard pockets are background
  // color, not another gameplay wall or fast steering obstacle.
  for(let z=-halfZ+3;z<halfZ-3;z++)for(let x=-halfX+3;x<halfX-3;x++){
    if(Math.abs(x)===86||Math.abs(z)===73){
      const line=Math.abs(x)===86?z:x;
      put(x,FLOOR-1,z,modulo(line,17)<9?blackstone:deepslate);
      if(modulo(line,18)===0)put(x,FLOOR,z,B.NEON_GOLD);
    }
  }

  const header=Buffer.alloc(24);
  header.writeUInt32LE(0x5856434d,0);
  header.writeInt32LE(-(halfX>>4),4);header.writeInt32LE(-(halfZ>>4),8);
  header.writeUInt32LE(cw,12);header.writeUInt32LE(cd,16);
  const parts=[header];
  for(const c of chunks){
    const word=Buffer.alloc(2);word.writeUInt16LE(c.height);
    parts.push(word,Buffer.from(c.cells.buffer,0,c.height*stride));
  }
  return Buffer.concat(parts);
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const raw=buildAfterglowPack(),compressed=gzipSync(raw,{level:9});
  const file=new URL('../assets/car_arena_afterglow.bin.gz',import.meta.url);
  writeFileSync(file,compressed);
  console.log({pack:file.pathname,raw:raw.length,compressed:compressed.length});
}
