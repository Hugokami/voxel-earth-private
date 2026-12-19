// Unplaced reusable Meridian voxel shells. The caller must prove a dry fit,
// safe public access and protected-cell exclusions before layering any house.
import {B} from './world.js';

const byName=Object.freeze({
  rowhouse:{name:'Canal Rowhouse',width:9,depth:13,stories:2,wall:B.LIMESTONE,trim:B.COPPER,
    roof:B.ROOF,window:B.MERIDIAN_FROST,profile:'shed',items:[
      [7,8,0,B.BOOKSHELF],[7,8,0,B.BOOKSHELF,2],[7,9,0,B.OAK_PLANK],[6,10,0,B.OAK_PLANK],
      [6,9,1,B.BED],[7,9,1,B.BIRCH_LOG],[7,10,1,B.BOOKSHELF]]},
  courtyard:{name:'Courtyard House',width:15,depth:15,stories:2,wall:B.SANDSTONE,trim:B.OAK_LOG,
    roof:B.ROOF,window:B.MERIDIAN_FROST,profile:'courtyard',items:[
      [11,8,0,B.OAK_PLANK],[12,8,0,B.OAK_PLANK],[12,9,0,B.BIRCH_LOG],[11,11,0,B.OAK_PLANK],
      [11,10,1,B.BED],[12,10,1,B.BIRCH_LOG],[12,11,1,B.BOOKSHELF],[3,11,1,B.BOOKSHELF]]},
  corner:{name:'Corner Townhouse',width:13,depth:13,stories:3,wall:B.BRICK,trim:B.LIMESTONE,
    roof:B.ROOF,window:B.MERIDIAN_FROST,profile:'corner',items:[
      [9,8,0,B.OAK_PLANK],[10,8,0,B.OAK_PLANK],[10,9,0,B.OAK_PLANK],[9,10,0,B.BIRCH_LOG],
      [3,8,1,B.BOOKSHELF],[3,8,1,B.BOOKSHELF,2],[4,9,1,B.BIRCH_LOG],[9,10,1,B.OAK_PLANK],
      [8,10,2,B.BED],[9,10,2,B.BIRCH_LOG],[9,11,2,B.BOOKSHELF]]},
  shop:{name:'High Street Shop & Lofts',width:13,depth:15,stories:3,wall:B.COBBLE,trim:B.COPPER,
    roof:B.STEEL,window:B.MERIDIAN_FROST,profile:'shop',items:[
      [3,4,0,B.BOOKSHELF],[3,5,0,B.BOOKSHELF],[4,5,0,B.BIRCH_LOG],
      [9,4,0,B.OAK_PLANK],[10,4,0,B.OAK_PLANK],[10,5,0,B.BOOKSHELF],
      [8,10,1,B.BED],[9,10,1,B.BIRCH_LOG],[9,11,1,B.BOOKSHELF],
      [3,10,2,B.BOOKSHELF],[3,10,2,B.BOOKSHELF,2],[4,10,2,B.BIRCH_LOG],[8,11,2,B.BED]]}
});
function entry(x,z,dx,dz){
  return Object.freeze({x,z,dx,dz,width:2,clearHeight:3});
}
const catalog=[];
for(const [id,data] of Object.entries(byName)){
  const {width,depth,stories}=data,middle=(width-1)>>1;
  const entries=[entry(middle,0,0,-1)];
  if(id==='corner')entries.push(entry(0,6,-1,0));
  if(id==='shop')entries.push(entry(middle,depth-1,0,1));
  const stairs=Array.from({length:stories-1},(_,i)=>Object.freeze({
    laneX:i%2?width-3:1,z0:i%2?8:4,dz:i%2?-1:1,from:1+5*i,to:6+5*i,width:2
  }));
  const feet=Array.from({length:stories},(_,i)=>1+5*i);
  const furnishings=Object.fromEntries(data.items.map(([x,z,floor,voxel,dy=1])=>
    [x+z*width+(floor*5+dy)*width*depth,voxel]));
  catalog.push(Object.freeze({...data,id,entries:Object.freeze(entries),stairs:Object.freeze(stairs),feet:Object.freeze(feet),
    items:Object.freeze(data.items.map(p=>Object.freeze(p))),furnishings:Object.freeze(furnishings)}));
}
export const MERIDIAN_HOUSE_KITS=Object.freeze(catalog);

function within(kit,x,z){
  if(x<0||z<0||x>=kit.width||z>=kit.depth)return false;
  // Footprint-only chamfer, not geometry protruding into the adjacent lot.
  return kit.profile!=='corner'||x+2>=z-kit.depth+5&&!(x>=kit.width-2&&z<2)&&!(x===kit.width-3&&z===0);
}
function court(kit,x,z){return kit.profile==='courtyard'&&x>=5&&x<=9&&z>=5&&z<=9;}
function onWall(kit,x,z){
  return !within(kit,x+1,z)||!within(kit,x-1,z)||!within(kit,x,z+1)||!within(kit,x,z-1);
}
function onDoor(kit,x,z,y){
  return kit.entries.some(p=>y>=1&&y<=p.clearHeight&&
    (p.dx?x===p.x&&z>=p.z&&z<p.z+p.width:z===p.z&&x>=p.x&&x<p.x+p.width));
}
function inStair(f,x,z){
  return x>=f.laneX&&x<f.laneX+f.width&&(z-f.z0)*f.dz>=0&&(z-f.z0)*f.dz<f.to-f.from;
}
function roofAt(k,x,z){
  switch(k.profile){
    case 'shed':return k.stories*5+Math.floor((k.width-1-x)/3);
    case 'corner':return k.stories*5+Math.max(0,3-Math.floor(Math.abs(x-k.width/2)/2)-Math.floor(Math.abs(z-k.depth/2)/4));
    case 'shop':return k.stories*5+(onWall(k,x,z)?1:0);
    default:return k.stories*5+(onWall(k,x,z)?1:0);
  }
}

function roomFloor(k,x,y,z){
  // Embedded pale bands define seating/shop zones without raised colliders.
  if(k.profile==='shop'&&y===0&&x>=5&&x<=8&&z>=3&&z<=9)return B.SAND;
  if(y===0)return B.STONE;
  if(k.profile==='shed'&&x>=5&&x<=7&&z>=8&&z<=10||
    k.profile==='courtyard'&&x>=10&&x<=12&&z>=10&&z<=12||
    k.profile==='corner'&&x>=7&&x<=9&&z>=8&&z<=10||
    k.profile==='shop'&&x>=8&&x<=9&&z>=10&&z<=12)return B.SAND;
  return B.STONE;
}

function shopFront(k,x,y,z){
  if(k.profile!=='shop'||z>1||y>5)return null;
  const bay=x>=2&&x<=4||x>=9&&x<=11;
  if(z===1){
    if(bay&&(y===2||y===3))return k.window;
    if(bay&&y===1)return B.BOOKSHELF;
    return y===4&&x>=2&&x<=11?B.OAK_LOG:null;
  }
  if(y===4&&x>=1&&x<=11)return B.ROOF; // real canopy over a recessed one-metre bay
  if(y===5&&x>=4&&x<=9)return x===4||x===9?B.BIRCH_LOG:B.SAND;
  if(y>=1&&y<=3){
    if(bay)return y===1?B.SANDSTONE:B.AIR; // sill stays solid; this is not a door
    if(x===1||x===5||x===8)return B.BIRCH_LOG;
  }
  return null;
}

// null outside the template: never erase or claim voxels beyond its footprint.
// AIR inside the template is a real, deliberate opening, not transparent paint.
export function meridianHouseVoxel(k,x,y,z){
  if(!Number.isInteger(x)||!Number.isInteger(y)||!Number.isInteger(z)||!within(k,x,z)||y<0)return null;
  const cap=roofAt(k,x,z);
  if(y>cap)return null;
  if(y===0)return court(k,x,z)?B.GRASS:roomFloor(k,x,y,z);
  if(court(k,x,z)){
    // Same collision height as the iron rail, with a continuous greedy
    // masonry coping instead of hundreds of detailed bar sub-meshes.
    if(y===6&&(x===5||x===9||z===5||z===9))return B.COBBLE;
    return B.AIR;
  }
  for(const f of k.stairs){
    if(!inStair(f,x,z))continue;
    if(y===f.from+(z-f.z0)*f.dz)return B.COBBLE;
    if(y===f.to-1)return B.AIR; // only the incoming flight's excess slab
  }
  if(onDoor(k,x,z,y))return B.AIR;
  // The existing rear lintel needs an integer contour so the room face and
  // underside meet. Keep the same six solid cobble cells and open aperture.
  if(k.profile==='shop'&&z===k.depth-1&&y===4&&x>=4&&x<=9)return B.MERIDIAN_LINTEL;
  const front=shopFront(k,x,y,z);
  if(front!==null)return front;
  if(y>=k.stories*5)return y===cap?k.roof:B.STONE;
  if(y%5===0)return onWall(k,x,z)?k.trim:roomFloor(k,x,y,z);
  if(onWall(k,x,z)){
    const h=y%5;
    const f=(z===0||z===k.depth-1)?x:z;
    if(h===1&&f>=2&&f%4!==0&&
      (k.profile==='shed'||k.profile==='courtyard'||k.profile==='shop'&&z===0))return B.BIRCH_LOG;
    if(h>=2&&h<=3){
      if(f>=2&&f%4!==0)return k.window;
    }
    return (x===0||x===k.width-1)&&(z===0||z===k.depth-1)?k.trim:k.wall;
  }
  return k.furnishings[x+z*k.width+y*k.width*k.depth]??B.AIR;
}

// Axis-aligned quarter-turn placements, not arbitrary floating geometry.
export function orientMeridianHouse(k,x,y,z,turn=0){
  if(![x,y,z,turn].every(Number.isInteger)||turn<0||turn>3)throw Error('Use an integer lot and quarter-turn 0..3');
  const {width:w,depth:d}=k;
  function toWorld(u,v,q){
    if(turn===1)return [x+d-1-q,y+v,z+u];
    if(turn===2)return [x+w-1-u,y+v,z+d-1-q];
    if(turn===3)return [x+q,y+v,z+w-1-u];
    return [x+u,y+v,z+q];
  }
  function fromWorld(wx,wy,wz){
    const a=wx-x,b=wz-z,v=wy-y;
    if(turn===1)return [b,v,d-1-a];
    if(turn===2)return [w-1-a,v,d-1-b];
    if(turn===3)return [w-1-b,v,a];
    return [a,v,b];
  }
  const openings=k.entries.map(p=>{
    const cells=Array.from({length:p.width},(_,i)=>toWorld(p.x+(p.dz?i:0),1,p.z+(p.dx?i:0)));
    const [dx,dz]=[[p.dx,p.dz],[-p.dz,p.dx],[-p.dx,-p.dz],[p.dz,-p.dx]][turn];
    return {cells,dx,dz,clearHeight:p.clearHeight};
  });
  return {kit:k,x,y,z,width:turn%2?d:w,depth:turn%2?w:d,
    openings,toWorld,fromWorld,voxel:(wx,wy,wz)=>meridianHouseVoxel(k,...fromWorld(wx,wy,wz))};
}

// Exact conservative fitter for later review. It does not read packs or apply
// edits. The caller provides authoritative collision/support/protection probes,
// including authored landmarks, player builds, loot and prior door markers.
export function auditMeridianHouseLot(plan,{groundAt,blockAt,protectedAt,waterY,replaceAt}={}){
  if(![groundAt,blockAt,protectedAt].every(f=>typeof f==='function')||!Number.isFinite(waterY))
    return {ok:false,reason:'unverified probes'};
  if(plan.y<=waterY)return {ok:false,reason:'wet foundation'};
  const k=plan.kit;
  for(let z=0;z<k.depth;z++)for(let x=0;x<k.width;x++){
    if(!within(k,x,z))continue;
    const [wx,wy,wz]=plan.toWorld(x,0,z);
    if(groundAt(wx,wz)!==wy)return {ok:false,reason:'uneven or unsupported lot',x:wx,z:wz};
    for(let y=0;y<=roofAt(k,x,z);y++){
      if(protectedAt(wx,wy+y,wz))return {ok:false,reason:'protected cell',x:wx,y:wy+y,z:wz};
      if(y>0&&blockAt(wx,wy+y,wz)!==B.AIR&&replaceAt?.(wx,wy+y,wz)!==true)
        return {ok:false,reason:'occupied lot',x:wx,y:wy+y,z:wz};
    }
  }
  for(const e of plan.openings)for(const [x,y,z] of e.cells){
    if(groundAt(x+e.dx,z+e.dz)!==y-1)return {ok:false,reason:'entry ground mismatch'};
    for(let dy=0;dy<e.clearHeight;dy++)if(blockAt(x+e.dx,y+dy,z+e.dz)!==B.AIR)
      return {ok:false,reason:'blocked public entry'};
  }
  return {ok:true};
}
