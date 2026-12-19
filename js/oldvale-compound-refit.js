import {B} from './world.js';
import {compounds} from './footprints.js';
import {doorway} from './room-layout.js';

const stock='assets/br_oldvale.bin.gz';
const refit={
  // [centre X,Z,floor, width/depth half extents], solid frame, solid threshold, existing furniture colors.
  'COPPER FOUNDRY':[[142,-148,27,12,9],B.COPPER,B.LIMESTONE,[0x81614d,0x453633,0xae6d42,0xfce0ae],[[0,-1,-3,6,7,1]]],
  'SUNSET KEEP':[[142,142,22,9,8],B.MARBLE_TRIM,B.LIMESTONE,[0xa38970,0x705040,0xa77651,0xffe0ae],[[0,-1,-5,2,2,2],[0,-1,4,2,2,2]]],
  'BELLWORKS':[[-8,-178,27,12,9],B.STEEL,B.MARBLE_TRIM,[0x626e6b,0x33474b,0xa28257,0xe3eee1],[[1,-1,-7,6,7,1]]],
  'THE CLOISTER':[[32,-98,27,9,8],B.OAK_LOG,B.MARBLE_TRIM,[0x9b8562,0x5e6449,0x6f815e,0xffe7c2],[[0,-1,-5,2,2,2],[0,-1,4,2,2,2]]],
  'CROWN WATCH':[[142,2,27,12,9],B.STEEL,B.LIMESTONE,[0x666e7c,0x394754,0x8b7384,0xe7eafa],[[0,-1,-6,6,7,1]]]
};
const wall=new Set([B.BRICK,B.LIMESTONE,B.CONCRETE,B.STEEL,B.MARBLE_TRIM]);
const floorTile=new Set([B.SIDEWALK,B.CONCRETE,B.LIMESTONE,B.MARBLE_TRIM]);
const scope=map=>map?.id==='oldvale'&&map.packUrl===stock&&map.brFacade===true&&
  (map.brEntrywaysRevision??0)>0&&!map.circuit&&!map.creativeApron;
function plans(map){
  if(!scope(map))return [];
  return compounds(map).flatMap(site=>{
    const recipe=refit[site.name];
    if(!recipe||![site.cx,site.cz,site.floor,site.hx,site.hz].every((v,i)=>v===recipe[0][i]))return [];
    return [{...site,frame:recipe[1],threshold:recipe[2],finish:recipe[3],windows:recipe[4]}];
  });
}

export function oldvaleRoomFinishes(map){
  const sites=plans(map);
  if(!sites.length)return null;
  return ({x,y,z})=>{
    const site=sites.find(s=>x>s.cx-s.hx&&x<s.cx+s.hx&&z>s.cz-s.hz&&z<s.cz+s.hz&&
      y>s.floor&&y<s.floor+(s.hall?9:11));
    return site?.finish;
  };
}

export function applyOldvaleCompoundRefit(source,map){
  const sites=plans(map);
  if(!sites.length)return source;
  let chunks=source;
  const edited=new Set(), claimed=new Set();
  const key=(x,z)=>(x>>4)+','+(z>>4);
  const index=(x,y,z)=>(x&15)+16*(z&15)+256*y;
  const read=(x,y,z)=>source.get(key(x,z))?.data[index(x,y,z)]??0;
  function write(x,y,z,material,allowed){
    const k=key(x,z), slot=index(x,y,z), cell=k+','+slot;
    // Entrance styling has priority over overlapping window bands, even if it already matches.
    if(claimed.has(cell))return;
    claimed.add(cell);
    const prev=read(x,y,z);
    if(prev===material||!allowed.has(prev))return;
    if(map.interiorLootSpots?.some(([lx,lz,ly])=>Math.abs(lx-x)<=1&&Math.abs(lz-z)<=1&&Math.abs(Math.floor(ly)-y)<=2))return;
    if(map.brOpenEntries?.some(e=>{
      const dx=x-e.x,dz=z-e.z;
      return Math.abs(dx*e.nx+dz*e.nz)<=5&&Math.abs(dx*e.nz-dz*e.nx)<=e.width*.5+.55&&
        y>=e.y-1&&y<=e.y+e.height;
    }))return;
    if(!edited.has(k)){
      if(chunks===source)chunks=new Map(source);
      const chunk=source.get(k);
      chunks.set(k,{...chunk,data:Uint8Array.from(chunk.data)});
      edited.add(k);
    }
    chunks.get(k).data[slot]=material;
  }
  for(const {cx,cz,hx,hz,floor,frame,threshold,windows} of sites){
    for(const sign of [-1,1])for(const axis of [0,1]){
      const x=cx+(axis?-2:sign*hx),z=cz+(axis?sign*hz:-1),y=floor+1;
      const d=doorway(x,y,z,axis,1-axis,read);
      if(!d)continue;
      // Veneer on the existing header and jamb faces; the same open cells, sill heights and hit surfaces.
      for(let u=-1;u<=d.width;u++)write(x+axis*u,y+d.h,z+(1-axis)*u,frame,wall);
      for(const u of [-1,d.width])for(let v=1;v<d.h;v++)write(x+axis*u,y+v,z+(1-axis)*u,frame,wall);
      for(let u=0;u<d.width;u++)for(let depth=0;depth<3;depth++){
        const px=x+axis*u-(1-axis)*sign*depth,pz=z+(1-axis)*u-axis*sign*depth;
        if(read(px,y,pz)===B.AIR&&read(px,y+1,pz)===B.AIR)write(px,floor,pz,threshold,floorTile);
      }
    }
    // Frame only verified, already-real stock windows. Neither fictional façade
    // bands nor masonry between windows become transparent.
    for(const [axis,side,start,width,base,height] of windows){
      const span=axis?hz:hx,dx=(1-axis)*side,dz=axis*side;
      const at=(u,v,n=0)=>[cx+axis*u+dx*(span+n),floor+v,cz+(1-axis)*u+dz*(span+n)];
      let intact=true;
      for(let u=start;u<start+width;u++)for(let v=base;v<base+height;v++)
        if(read(...at(u,v))!==B.GLASS||read(...at(u,v,-1))!==B.AIR||read(...at(u,v,1))!==B.AIR)intact=false;
      if(!intact)continue;
      for(let u=start;u<start+width;u++){
        write(...at(u,base-1),threshold,wall);
        write(...at(u,base+height),frame,wall);
      }
      for(let v=base;v<base+height;v++){
        write(...at(start-1,v),frame,wall);
        write(...at(start+width,v),frame,wall);
      }
    }
  }
  return chunks;
}