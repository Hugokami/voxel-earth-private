const rect=(x,z,minX,maxX,minZ,maxZ)=>x>=minX&&x<maxX&&z>=minZ&&z<maxZ;

export const VOLCANIC_TUNNEL=Object.freeze({
  minX:-48,maxX:48,centerZ:82,halfOpening:14,deckY:55.3,roofY:74,chaseMargin:30
});
export const VOLCANIC_LAVA=Object.freeze({
  id:'lava-runoff',minX:161,maxX:166,minZ:-19,maxZ:22,escapeX:153,heading:Math.PI
});

export function volcanicHazardAt(x,z){
  const {minX,maxX,minZ,maxZ}=VOLCANIC_LAVA;
  return rect(x,z,minX,maxX,minZ,maxZ)?VOLCANIC_LAVA:null;
}

export function volcanicRecovery(z){
  if(!Number.isFinite(z))return null;
  const {minZ,maxZ,escapeX,heading}=VOLCANIC_LAVA;
  return {x:escapeX,z:Math.max(minZ,Math.min(maxZ-.1,z)),yaw:heading};
}

// The collision probe should activate before a chase camera reaches an aperture.
export function volcanicTunnelAt(x,z){
  const {minX,maxX,centerZ,halfOpening,chaseMargin}=VOLCANIC_TUNNEL;
  return rect(x,z,minX-chaseMargin,maxX+chaseMargin,centerZ-halfOpening-11,centerZ+halfOpening+11)?VOLCANIC_TUNNEL:null;
}

export const VOLCANIC_RACING_WORLD=Object.freeze({
  id:'volcanic_atoll',name:'CINDER ISLE',subtitle:'Surf cliffs, caldera jungle and an old lava tube',
  packUrl:'assets/race_cinder_isle.bin.gz',halfX:224,halfZ:208,maxY:105,waterY:16,borderY:12,borderBlock:5,
  raceBed:'prefit-v1',
  pois:[
    {name:'TIDELINE',x:-37,z:-155,c:'#72d4cf'},
    {name:'CINDER RUNOFF',x:172,z:1,c:'#f6a260'},
    {name:'BASALT TUBE',x:0,z:82,c:'#dfbf8b'},
    {name:'PALM RIDGE',x:-145,z:51,c:'#91c284'}
  ]
});

// [x, z, elevation]. Densely authored control points keep the runoff straight
// and the lava tube level; all corners use the existing racing spline.
export const VOLCANIC_TRACK=Object.freeze({
  id:'caldera_coast',worldId:VOLCANIC_RACING_WORLD.id,name:'CINDER COAST CIRCUIT',
  desc:'Race along the surf, leave room for the lava runoff, and take the old basalt tunnel.',
  laps:2,night:false,width:20,railColor:0xf2a55c,mechanicsRevision:'lava-1',
  points:[
    [-121,-104,28.8],[-76,-138,27.2],[-10,-148,26.8],[58,-138,28.0],
    [112,-111,32.3],[147,-74,37.0],[156,-40,41.5],[156,-27,43.06],[156,-15,44.5],
    [156,16,48.0],[156,30,49.74],[156,45,51.6],[131,73,54.6],[87,82,55.3],
    [51,82,55.3],[16,82,55.3],[-23,82,55.3],[-59,82,55.3],
    [-95,69,53.1],[-131,43,48.6],[-153,13,43.3],[-162,-27,37.0],[-156,-66,31.5]
  ]
});

export function volcanicRaceUsesPrefab(world,track){
  return world?.id===VOLCANIC_RACING_WORLD.id&&world.packUrl===VOLCANIC_RACING_WORLD.packUrl&&
    world.raceBed===VOLCANIC_RACING_WORLD.raceBed&&track?.id===VOLCANIC_TRACK.id&&
    track.worldId===VOLCANIC_TRACK.worldId&&track.mechanicsRevision===VOLCANIC_TRACK.mechanicsRevision&&
    track.width===VOLCANIC_TRACK.width&&track.points?.length===VOLCANIC_TRACK.points.length&&
    track.points.every((point,i)=>point?.length===3&&point.every((value,j)=>value===VOLCANIC_TRACK.points[i][j]));
}
