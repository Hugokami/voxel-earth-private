// Exact surveyed BR-only housing parcels; the stock Creative allowlist and
// packed bytes never change. Preparation is atomic, with the shipped Rowhouse
// retained separately if a remaining parcel no longer matches its survey.
import {B} from './world.js';
import {QUAY_CURB} from './br-meridian-east.js';
import {MERIDIAN_HOUSE_KITS,orientMeridianHouse} from './meridian-house-kit.js';
import {createMeridianHousePlacementAdapter,MERIDIAN_HOUSE_SURVEY_REVISION} from './meridian-house-placement.js';

const FLOOR=20;
const rowSupport=new Set([B.GRASS,B.DIRT,B.STONE,B.SIDEWALK,QUAY_CURB]);
const safeSupport=new Set([B.GRASS,B.DIRT,B.STONE,B.COBBLE,B.CONCRETE,B.SIDEWALK,B.LIMESTONE,
  B.ASPHALT,B.ROAD_WHITE,B.ROAD_YELLOW,B.CROSSWALK,B.BIKE_LANE,QUAY_CURB]);

function route(...waypoints){
  const [first,...rest]=waypoints,steps=[Object.freeze(first)];
  let [x,z]=first;
  for(const [nx,nz] of rest){
    const dx=Math.sign(nx-x),dz=Math.sign(nz-z);
    if(dx&&dz)throw Error('BR house approach must match surveyed orthogonal cells');
    while(x!==nx||z!==nz){x+=dx;z+=dz;steps.push(Object.freeze([x,z]));}
  }
  return Object.freeze(steps);
}
function site(id,kit,x,z,turn,roadPath,...secondaryRoadPaths){
  return Object.freeze({id,kit,x,y:FLOOR-1,z,turn,roadPath,
    secondaryRoadPaths:Object.freeze(secondaryRoadPaths),revision:MERIDIAN_HOUSE_SURVEY_REVISION});
}
export const BR_MERIDIAN_ROWHOUSE_SURVEY=site('br-glass-verge-rowhouse','rowhouse',183,66,2,
  route([187,79],[180,79],[180,101]));
export const BR_MERIDIAN_HOUSE_SURVEYS=Object.freeze([
  BR_MERIDIAN_ROWHOUSE_SURVEY,
  site('br-glass-verge-shop','shop',181,83,2,
    route([187,98],[187,101]),route([187,82],[180,82],[180,101])),
  site('br-glass-verge-court','courtyard',164,69,2,route([171,84],[171,101])),
  site('br-glass-verge-corner','corner',198,83,3,
    route([197,89],[194,89],[194,102],[192,102]),route([204,96],[204,102],[192,102]))
]);
const plans=new Map(BR_MERIDIAN_HOUSE_SURVEYS.map(s=>[
  s.id,orientMeridianHouse(MERIDIAN_HOUSE_KITS.find(k=>k.id===s.kit),s.x,s.y,s.z,s.turn)
]));
const prepare=createMeridianHousePlacementAdapter(BR_MERIDIAN_HOUSE_SURVEYS,{battleRoyale:true});

function packed(chunks,x,y,z){
  const c=chunks.get((x>>4)+','+(z>>4));
  if(!c||y<0)return null;
  return y>=c.height?B.AIR:c.data[(x&15)+16*(z&15)+y*256]??null;
}
function perimeter(plan){
  const minX=plan.x-1.5,maxX=plan.x+plan.width+1.5,minZ=plan.z-1.5,maxZ=plan.z+plan.depth+1.5;
  const closed=plan.kit.id!=='corner';
  // Native East Quay guard crosses z=96 from x=208 on; do not carve it,
  // certify through it, or close the Corner's southeast path on paper.
  const cells=closed?[[maxX,maxZ],[minX,maxZ],[minX,minZ],[maxX,minZ]]:
    [[207.5,maxZ],[minX,maxZ],[minX,minZ],[maxX,minZ],[maxX,95.5]];
  return Object.freeze({minX,maxX,minZ,maxZ,closed,
    nodes:Object.freeze(cells.map(([x,z])=>Object.freeze({x,z})))});
}
function certifiedPerimeter(chunks,plan,others){
  const {nodes,closed}=perimeter(plan),supports=plan.kit.id==='rowhouse'?rowSupport:safeSupport;
  for(let i=0;i<nodes.length-(closed?0:1);i++){
    const a=nodes[i],b=nodes[(i+1)%nodes.length];
    let x=Math.floor(a.x),z=Math.floor(a.z);
    const lastX=Math.floor(b.x),lastZ=Math.floor(b.z);
    const dx=Math.sign(lastX-x),dz=Math.sign(lastZ-z);
    if(dx&&dz)return false;
    while(true){
      if(others.some(p=>p!==plan&&x>=p.x&&x<p.x+p.width&&z>=p.z&&z<p.z+p.depth))return false;
      if(!supports.has(packed(chunks,x,FLOOR-1,z))||!supports.has(packed(chunks,x,FLOOR-2,z)))return false;
      for(let y=FLOOR;y<=FLOOR+2;y++)if(packed(chunks,x,y,z)!==B.AIR)return false;
      if(x===lastX&&z===lastZ)break;
      x+=dx;z+=dz;
    }
  }
  return true;
}
function authoredRoofAt(plan,x,z){
  const ix=Math.floor(x),iz=Math.floor(z);
  if(ix<plan.x||ix>=plan.x+plan.width||iz<plan.z||iz>=plan.z+plan.depth)return null;
  for(let y=plan.y+plan.kit.stories*5+3;y>=plan.y+plan.kit.stories*5;y--){
    const block=plan.voxel(ix,y,iz);
    if(block!=null&&block!==B.AIR)return y+1;
  }
  return null; // Open-sky courtyard and chamfer voids are not a roof.
}
function describe(p,s,portals){
  const openings=portals.filter(o=>o.id.startsWith('meridian-kit/'+s.id+'/')).map(o=>{
    const cells=Object.freeze(o.cells.map(q=>Object.freeze(q.slice())));
    const width=cells.length,x=cells.reduce((sum,c)=>sum+c[0],0)/width+.5,
      z=cells.reduce((sum,c)=>sum+c[2],0)/width+.5;
    return Object.freeze({id:o.id,cells,x,y:cells[0][1],z,nx:o.dx,nz:o.dz,height:o.clearHeight,width});
  });
  return Object.freeze({id:s.id,kit:s.kit,x0:p.x,x1:p.x+p.width,z0:p.z,z1:p.z+p.depth,floor:FLOOR,
    perimeter:perimeter(p),openings:Object.freeze(openings),roofAt:(x,z)=>authoredRoofAt(p,x,z)});
}
export function prepareBrMeridianHousing(chunks,map,remaining){
  if(!(chunks instanceof Map))return null;
  const selections=remaining?[BR_MERIDIAN_HOUSE_SURVEYS,[BR_MERIDIAN_ROWHOUSE_SURVEY]]:
    [[BR_MERIDIAN_ROWHOUSE_SURVEY]];
  for(const sites of selections){
    const shapes=sites.map(s=>plans.get(s.id));
    if(!shapes.every(p=>certifiedPerimeter(chunks,p,shapes)))continue;
    let result;
    try{result=prepare(chunks,map,{mode:'br',enabled:true,siteIds:sites.map(s=>s.id)});}
    catch{continue;}
    if(result?.reason||result?.placed.length!==sites.length)continue;
    return {chunks:result.chunks,plots:Object.freeze(sites.map((s,i)=>describe(shapes[i],s,result.portals))),
      full:sites.length===BR_MERIDIAN_HOUSE_SURVEYS.length};
  }
  return null;
}
