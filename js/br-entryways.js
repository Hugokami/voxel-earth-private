const entry=(id,x,y,z,nx,nz)=>Object.freeze({id,x,y,z,nx,nz,width:3,height:3});
export const BR_ENTRYWAYS=Object.freeze({
  oldvale:Object.freeze([
    entry('bellworks-north',-3,28,-187,0,-1),
    entry('sunset-keep-south',146,23,150,0,1)
  ]),
  cheminecraft:Object.freeze([
    entry('turbine-hall-west',-158,21,-121,-1,0),
    entry('eastern-freight-south',-140,21,123,0,1)
  ])
});
const source={oldvale:'assets/br_oldvale.bin.gz',cheminecraft:'assets/br_cheminecraft.bin.gz'};
const REVISION=1;

export function withBrEntryways(map){
  return map&&Object.hasOwn(BR_ENTRYWAYS,map.id)&&map.packUrl===source[map.id]
    ?{...map,brEntrywaysRevision:REVISION}:map;
}

export function brEntrywayCell(entry,depth=0,tangent=0){
  return [entry.x+entry.nx*depth-entry.nz*tangent,entry.z+entry.nz*depth+entry.nx*tangent];
}

export function prepareBrEntryways(chunks,map,B){
  if(map?.brEntrywaysRevision!==REVISION||!Object.hasOwn(BR_ENTRYWAYS,map.id)||map.packUrl!==source[map.id])return [];
  const floor=new Set([B.ASPHALT,B.COBBLE,B.CONCRETE,B.DIRT,B.GRASS,B.LIMESTONE,B.SIDEWALK,B.STONE]);
  const masonry=new Set([B.BRICK,B.CONCRETE,B.GLASS,B.LIMESTONE,B.STEEL]);
  function at(x,y,z){
    const chunk=chunks.get((x>>4)+','+(z>>4));
    return chunk&&y>=0&&y<chunk.height?[chunk.data,(x&15)+16*(z&15)+y*256]:null;
  }
  function read(x,y,z){
    const chunk=chunks.get((x>>4)+','+(z>>4));
    if(!chunk||y<0)return null;
    // VCMX trims empty sky; a known dry column can end below head height.
    return y>=chunk.height?B.AIR:chunk.data[(x&15)+16*(z&15)+y*256];
  }
  function plan(door){
    if(door.y<=(map.waterY??0))return null;
    const keep=[];
    for(let depth=-4;depth<=5;depth++)for(let tangent=-1;tangent<=1;tangent++){
      const [x,z]=brEntrywayCell(door,depth,tangent);
      if(!floor.has(read(x,door.y-1,z)))return null;
      if(depth!==0){
        for(let dy=0;dy<door.height;dy++)if(read(x,door.y+dy,z)!==B.AIR)return null;
        continue;
      }
      if(!masonry.has(read(x,door.y+door.height,z)))return null;
      if(map.interiorLootSpots?.some(([lx,lz,ly])=>
        Math.floor(lx)===x&&Math.floor(lz)===z&&ly>=door.y&&ly<door.y+door.height))return null;
      for(let dy=0;dy<door.height;dy++){
        const cell=at(x,door.y+dy,z);
        if(!cell)return null;
        const id=cell[0][cell[1]];
        if(id!==B.AIR&&!masonry.has(id))return null;
        keep.push(cell);
      }
    }
    return keep;
  }
  const open=[];
  for(const door of BR_ENTRYWAYS[map.id]){
    const cells=plan(door);
    if(!cells)continue; // A changed pack should keep its original wall rather than lose scenery or support.
    for(const [voxels,index] of cells)voxels[index]=B.AIR;
    open.push(door);
  }
  return open;
}

// Match only a sliding-leaf candidate spanning our authored opening. This
// does not make any neighboring doorway passive and only sees applied cuts.
export function isBrEntrywayDoor(map,d){
  return (map?.brOpenEntries??[]).some(e=>{
    const expectedAxisX=e.nz!==0;
    if((d.ax!==0)!==expectedAxisX||d.y!==e.y)return false;
    const dx=d.x-e.x-.5,dz=d.z-e.z-.5;
    // Grouped Meridian leaves sit at the center of their original planes.
    // The whole thick passage remains passive if any plane is an authored cut.
    return Math.abs(dx*e.nx+dz*e.nz)<.1+((d.span??1)-1)*.5&&
      Math.abs(dx*e.nz-dz*e.nx)<(d.width+e.width)*.5;
  });
}
