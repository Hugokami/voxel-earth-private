import {B,H,PISTON_DIRS} from './world.js';

// The caller supplies the already line-of-sight-checked voxel and live world reads.
export function planWorldEdit(action,target,{read,protectedAt=()=>false,resident=()=>true,occupied=()=>false,supported,selected,owned,survival=false,player}={}){
  const point=action==='mine'?target?.hit:action==='place'?target?.place:null;
  if(!point||point.length!==3||!point.every(Number.isSafeInteger))return {error:'Aim at a block first.'};
  const [x,y,z]=point;
  if(y<1||y>=H-1||!resident(x,z)||protectedAt(point))return {error:'This part of the world cannot be edited.'};
  const block=read(x,y,z);
  if(action==='mine'){
    if(block===B.AIR||block===B.WATER||block===B.CHEST||block===B.HEAD||block===B.STICKY_HEAD||block===B.TRANSIT)return {error:'That block cannot be mined.'};
    return {point,block,row:[point.join(','),B.AIR,null,null]};
  }
  if(!Number.isInteger(selected)||selected<=B.AIR||selected===B.WATER||selected===B.TRANSIT||survival&&!(owned>0))return {error:'Equip a placeable block first.'};
  const anchor=target.hit;
  if(!Array.isArray(anchor)||anchor.length!==3||!anchor.every(Number.isSafeInteger)||
    anchor.reduce((d,n,i)=>d+Math.abs(n-point[i]),0)!==1)return {error:'Aim at the side of a block.'};
  if(block!==B.AIR||occupied(point))return {error:'That space is occupied.'};
  if(player&&x+1>player.x-.28&&x<player.x+.28&&z+1>player.z-.28&&z<player.z+.28&&y+1>player.y&&y<player.y+1.72)return {error:'Step back to place that block.'};
  if((selected===B.BED||selected===B.BEDROLL)&&!(supported?supported(x,y-1,z):![B.AIR,B.WATER].includes(read(x,y-1,z))))return {error:'Put your bedding on solid ground.'};
  const face=selected===B.PISTON||selected===B.STICKY_PISTON?PISTON_DIRS.findIndex((v,i)=>v.every((n,j)=>point[j]-target.hit[j]===n)):-1;
  return {point,block:selected,row:[point.join(','),selected,face<0?null:face,null]};
}

export function protectsRealmLandmark(realm,[x,y,z]){
  return Boolean(realm&&y>=realm.y-1&&y<=realm.y+18&&
    (Math.hypot(x-realm.x,z-realm.z)<=8||Math.hypot(x-realm.x,z-realm.z+72)<=9));
}
