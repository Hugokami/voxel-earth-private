import {B} from './world.js';

const types=['Lobby','Reading room','Apartment','Office','Cafe','Laboratory','Sky garden'];
export function floorName(floor,top,lot){
  if(floor===top)return 'Roof terrace';
  return types[floor===0?0:1+(floor+lot)%6];
}
// The centre aisle stays clear from the entrance to the elevator at (16,20).
export function interior(c,level){
  const {dx:x,dz:z,rise,lot}=c;
  const h=level%4,floor=Math.floor(level/4);
  if(!h&&x===16&&z===20)return B.NEON_CYAN;
  if(level===rise){
    if(x===12||x===20)return z>=13&&z<=19?B.GRASS:B.STEEL;
    return B.STEEL;
  }
  if(level>rise){
    if(level!==rise+1)return B.AIR;
    if(x===10||x===22||z===10||z===22)return B.IRON_BARS;
    if((x===12||x===20)&&(z===13||z===19))return B.OAK_LEAVES;
    return B.AIR;
  }
  if(x===16&&z===10&&level<4)return B.AIR;
  if(x===10||z===10||x===22||z===22)return h&&x%6&&z%6?B.CURTAIN_GLASS:B.STEEL;
  if(!h)return (x===13||x===19)&&(z===13||z===18)?B.SEA_LANTERN:B.CONCRETE;
  if(z===21&&x>=15&&x<=17)return x===16&&h===2?B.NEON_CYAN:B.DARK_GLASS;
  if(z===20&&(x===15||x===17))return B.STEEL;
  if(x>=15&&x<=17)return B.AIR;
  const name=floorName(floor,rise/4,lot);
  const outer=x===11||x===21,desk=x===13||x===19;
  if(z===11||z===20){
    if(outer)return h===1?B.OAK_PLANK:h===2?B.OAK_LEAVES:B.AIR;
    return B.AIR;
  }
  if(name==='Reading room'&&outer&&z!==15)return B.BOOKSHELF;
  if(name==='Apartment'){
    if(x===14&&z>15)return B.BIRCH_LOG;
    if(x===12&&z===18&&h===1)return B.BED;
    if(x===11&&z===17)return B.BOOKSHELF;
  }
  if(name==='Sky garden'&&desk&&z%3===0)return h===1?B.OAK_LOG:B.OAK_LEAVES;
  if(h===1&&desk&&z>=13&&z<=17&&z!==15){
    if(name==='Laboratory')return z===14?B.SEA_LANTERN:B.MARBLE_TRIM;
    if(name==='Lobby')return B.MARBLE_TRIM;
    return name==='Cafe'?B.BRICK:B.OAK_PLANK;
  }
  if(h===2&&desk&&z===14&&name==='Office')return B.DARK_GLASS;
  if(h===1&&outer&&(z===14||z===17))return B.PINK;
  return B.AIR;
}
export function liftAt(terrain,read,x,y,z){
  const i=Math.floor(x/26)*26+16,k=Math.floor(z/26)*26+20;
  if(Math.hypot(x-i-.5,z-k-.5)>2.2)return null;
  const c=terrain(i,k),floor=Math.round((y-21)/4);
  if(!c?.rise||c.lot==null||floor<0||floor>c.rise/4||Math.abs(y-21-4*floor)>1.35)return null;
  if(read(i,20+4*floor,k)!==B.NEON_CYAN)return null;
  return {x:i,z:k,floor,top:c.rise/4,lot:c.lot};
}
export function landing(lift,floor,read){
  const {x,z,top}=lift,y=20+4*floor;
  if(!Number.isInteger(floor)||floor<0||floor>top||read(x,y,z)!==B.NEON_CYAN)return null;
  for(let k=z;k>=z-2;k--){
    const base=read(x,y,k);
    if(base===B.AIR||base===B.WATER||read(x,y+1,k)!==B.AIR||read(x,y+2,k)!==B.AIR)return null;
  }
  return [x+.5,y+1.02,z+.5];
}
