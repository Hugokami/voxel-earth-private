import {B} from './world.js';

const building=new Set([B.COBBLE,B.MERIDIAN_LINTEL,B.SANDSTONE,B.OAK_LOG,B.OAK_PLANK,B.BRICK,B.GLASS,B.GLOWSTONE,B.CONCRETE,B.ROOF,B.STEEL,B.COPPER,B.CURTAIN_GLASS,B.DARK_GLASS,B.MERIDIAN_FROST,B.LIMESTONE,B.MARBLE_TRIM,B.SIDEWALK,B.VENT_GRATE,B.SEA_LANTERN,B.NEON_CYAN,B.BIRCH_LOG,B.PRISMARINE,B.PINK,...Array.from({length:23},(_,i)=>39+i),107,108,109,110,111]);
const glazing=new Set([B.GLASS,B.DARK_GLASS,B.CURTAIN_GLASS,B.MERIDIAN_FROST,107,108,109,110,111]);
const directions=[[0,1],[1,0],[0,-1],[-1,0]];

// Coordinates refer to the air cell above the floor. Only use existing
// enclosed bays. Never fill a doorway, stair opening or loot marker.
const depots=new WeakMap();
function warehouse(map,x,y,z){
  if(!map?.interiorLootSpots)return false;
  if(!depots.has(map))depots.set(map,map.interiorLootSpots.filter(a=>a[4]==='m416'));
  return depots.get(map).some(([u,v,f])=>Math.abs(x-u+1)<=12&&Math.abs(z-v+1)<=9&&y>=Math.floor(f)&&y<Math.floor(f)+9);
}

export function roomTile(x0,y,z0,read,map){
  const cells=[];
  for(let x=x0;x<x0+8;x++)for(let z=z0;z<z0+8;z++){
    const base=read(x,y-1,z);
    if(!building.has(base)||read(x,y,z)||read(x,y+1,z))continue;
    let h=2;
    while(h<=10&&!read(x,y+h,z))h++;
    if(h>10||!building.has(read(x,y+h,z)))continue;
    const walls=[];
    for(const [dx,dz] of directions){
      const a=x-dx,b=z-dz,low=read(a,y,b),mid=read(a,y+1,b);
      if(!building.has(low)||(!building.has(mid)&&!building.has(read(a,y+h-1,b))))continue;
      if(base===B.OAK_PLANK&&low===B.OAK_PLANK&&!mid)continue;
      const glass=!mid||glazing.has(mid)||glazing.has(low);
      const clear=h>=3&&building.has(read(x+dx,y-1,z+dz))&&!read(x+dx,y,z+dz)&&!read(x+dx,y+1,z+dz)
        &&!map?.interiorLootSpots?.some(([u,v,f])=>Math.abs(x-u)<=1&&Math.abs(z-v)<=1&&Math.floor(f)===y);
      walls.push({dx,dz,glass,clear});
    }
    const style=h>=8||warehouse(map,x,y,z)?'depot':base===B.COBBLE||base===B.MERIDIAN_LINTEL||base===B.OAK_PLANK||map?.id==='oldvale'?'house':h>=6?'lobby':(y%2?'studio':'library');
    cells.push({x,z,y,h,walls,style});
  }
  return cells;
}

// Clear rectangular wall openings, with continuous headroom and two solid jambs.
export function doorway(x,y,z,ax,az,read){
  const at=(u,v,d=0)=>read(x+ax*u-az*d,y+v,z+az*u+ax*d);
  const jamb=u=>building.has(at(u,0))&&building.has(at(u,1));
  if(!jamb(-1))return null;
  let width=0,h=7;
  while(width<6&&!at(width,0)&&!at(width,1)&&building.has(at(width,-1))){
    let top=2;
    while(top<8&&!at(width,top))top++;
    if(top===8||!building.has(at(width,top)))return null;
    for(const d of [-1,1])if(at(width,0,d)||at(width,1,d))return null;
    h=Math.min(h,top);width++;
  }
  if(!width||!jamb(width))return null;
  // Require a wall, not just a line between isolated posts.
  if(!jamb(-2)&&!jamb(width+1))return null;
  return {x:x+.5+ax*(width-1)/2,y,z:z+.5+az*(width-1)/2,ax,az,width,h,id:[x,y,z,ax].join(),autoOpen:true};
}

// Keep placed furniture out of the real aperture and its two adjoining floor
// cells on either side. Coordinates come from the native door scan or an
// already-applied passive opening; this does not create, move or unlock doors.
export function brDoorFurnitureLanes(doors,openings=[]){
  const key=(x,y,z)=>x*4194304+y*2048+z;
  const reserved=new Set();
  function mark(x,y,z,ax,az,width,span){
    const startX=Math.floor(x-ax*(width-1)/2-az*(span-1)/2);
    const startZ=Math.floor(z-az*(width-1)/2-ax*(span-1)/2);
    for(let n=-2;n<span+2;n++)for(let t=0;t<width;t++)
      reserved.add(key(startX+az*n+ax*t,y,startZ+ax*n+az*t));
  }
  for(const d of doors)mark(d.x,d.y,d.z,d.ax,d.az,d.width,d.span??1);
  for(const e of openings)mark(e.x+.5,e.y,e.z+.5,Math.abs(e.nz),Math.abs(e.nx),e.width,1);
  return (x,y,z)=>reserved.has(key(x,y,z));
}
