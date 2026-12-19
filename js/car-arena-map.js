const freeze=Object.freeze;
export const CAR_ARENA_FLOOR_Y=24;
export const CAR_ARENA_BOUNDS=freeze({minX:-96,maxX:96,minZ:-80,maxZ:80});
export const CAR_ARENA_WORLD=freeze({
  id:'afterglow_foundry',name:'AFTERGLOW FOUNDRY',
  subtitle:'A warm freight loop and teal gantry lanes through a pocket industrial yard',
  packUrl:'assets/car_arena_afterglow.bin.gz',halfX:96,halfZ:80,maxY:63,waterY:0,borderY:19,borderBlock:40,
  pois:[
    {name:'FREIGHT LOOP',x:-48,z:-58,c:'#e9b275'},
    {name:'TEAL GANTRY',x:0,z:0,c:'#76dad5'},
    {name:'PAINT SHEDS',x:0,z:27,c:'#9dabab'}
  ]
});

const driveY=CAR_ARENA_FLOOR_Y;
const outerX=70,outerZ=58,r=20,ax=outerX-r,az=outerZ-r;
const curve=Math.PI*r/2;
export const CAR_ARENA_OUTER_LENGTH=4*ax+4*az+4*curve;
const halfWarm=8,halfTeal=7.2,halfCross=8,innerX=24;

const freightParts=[
  [ax,0,-outerZ,1,0],[curve,ax,-az,-Math.PI/2],
  [2*az,outerX,-az,0,1],[curve,ax,az,0],
  [2*ax,ax,outerZ,-1,0],[curve,-ax,az,Math.PI/2],
  [2*az,-outerX,az,0,-1],[curve,-ax,-az,Math.PI],[ax,-ax,-outerZ,1,0]
];

export function carArenaOuterPose(distance){
  if(!Number.isFinite(distance))return null;
  let n=(distance%CAR_ARENA_OUTER_LENGTH+CAR_ARENA_OUTER_LENGTH)%CAR_ARENA_OUTER_LENGTH;
  for(const [span,u,v,p,q] of freightParts){
    if(n<=span+1e-6){
      const a=q===undefined?p+n/r:null;
      const dx=a===null?p:-Math.sin(a),dz=a===null?q:Math.cos(a);
      const x=a===null?u+n*dx:u+r*Math.cos(a),z=a===null?v+n*dz:v+r*Math.sin(a);
      return {x,y:driveY,z,yaw:Math.atan2(-dx,-dz),dx,dz};
    }
    n-=span;
  }
  return {x:0,y:driveY,z:-outerZ,yaw:-Math.PI/2,dx:1,dz:0};
}

export const CAR_ARENA_SPAWNS=freeze(Array.from({length:6},(_,id)=>{
  const arc=CAR_ARENA_OUTER_LENGTH*id/6;
  return freeze({id,arc,...carArenaOuterPose(arc)});
}));

const segments=freeze([
  freeze({id:'west-teal',x0:-innerX,z0:-outerZ,x1:-innerX,z1:outerZ,half:halfTeal}),
  freeze({id:'east-teal',x0:innerX,z0:-outerZ,x1:innerX,z1:outerZ,half:halfTeal}),
  freeze({id:'gantry',x0:-outerX,z0:0,x1:outerX,z1:0,half:halfCross})
]);
export const CAR_ARENA_LANES=segments;

function segDistance(x,z,s){
  const dx=s.x1-s.x0,dz=s.z1-s.z0;
  const t=Math.max(0,Math.min(1,((x-s.x0)*dx+(z-s.z0)*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-s.x0-dx*t,z-s.z0-dz*t);
}
export function carArenaPavementAt(x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z))return null;
  const {minX,maxX,minZ,maxZ}=CAR_ARENA_BOUNDS;
  if(x<minX||x>=maxX||z<minZ||z>=maxZ)return null;
  const qx=Math.abs(x)-ax,qz=Math.abs(z)-az;
  const round=Math.hypot(Math.max(0,qx),Math.max(0,qz))+Math.min(Math.max(qx,qz),0)-r;
  const warm=Math.abs(round)-halfWarm;
  let teal=Infinity;
  for(const lane of segments)teal=Math.min(teal,segDistance(x,z,lane)-lane.half);
  return {warm,teal,edge:Math.min(warm,teal)};
}

export function carArenaSurfaceAt(x,z){
  const p=carArenaPavementAt(x,z);
  if(!p||p.edge>0)return null;
  return p.teal<=0?'teal':'freight';
}
export function carArenaCanDrive(x,z,radius=1.35){
  const p=carArenaPavementAt(x,z);
  return !!p&&Number.isFinite(radius)&&p.edge<=-Math.max(0,radius)+1e-8;
}
export function carArenaFloorAt(x,z,radius=1.35){
  return carArenaCanDrive(x,z,radius)?driveY:null;
}

const block=(id,minX,maxX,minZ,maxZ,maxY,style,minY=driveY)=>freeze({id,minX,maxX,minZ,maxZ,minY,maxY,style});
export const CAR_ARENA_OCCLUDERS=freeze([
  block('north-furnace',-12,12,-43,-18,38,'furnace'),
  block('south-paint-shed',-12,12,18,43,33,'paint'),
  block('northwest-freight',-54,-39,-40,-24,32,'freight-warm'),
  block('northeast-freight',39,54,-40,-24,31,'freight-cool'),
  block('southwest-freight',-54,-39,24,40,30,'freight-cool'),
  block('southeast-freight',39,54,24,40,32,'freight-warm'),
  block('gantry-north-leg',-5,5,-15,-11,54,'gantry'),
  block('gantry-south-leg',-5,5,11,15,54,'gantry'),
  block('gantry-bridge',-5,5,-15,15,58,'gantry-beam',53)
]);

function rayHitsBox(from,to,v){
  let a=0,b=1;
  for(const [axis,min,max] of [['x',v.minX,v.maxX],['y',v.minY,v.maxY],['z',v.minZ,v.maxZ]]){
    const p=from[axis],d=to[axis]-p;
    if(Math.abs(d)<1e-8){if(p<min||p>max)return false;continue;}
    const first=(min-p)/d,last=(max-p)/d;
    a=Math.max(a,Math.min(first,last));b=Math.min(b,Math.max(first,last));
    if(a>b)return false;
  }
  return true;
}

export function carArenaPowerBlocked(from,to){
  if(![from?.x,from?.z,to?.x,to?.z].every(Number.isFinite))return true;
  const along=(p)=>({x:p.x,y:Number.isFinite(p.y)?p.y:driveY+1.5,z:p.z});
  const a=along(from),b=along(to);
  return CAR_ARENA_OCCLUDERS.some(v=>rayHitsBox(a,b,v));
}

function buildAiNodes(){
  const nodes=[];
  const add=(x,z,dx,dz,lane)=>{
    const id=nodes.length;
    nodes.push({id,x,y:driveY,z,yaw:Math.atan2(-dx,-dz),lane,neighbors:[]});
    return id;
  };
  const join=(a,b)=>{
    if(a===b)return;
    if(!nodes[a].neighbors.includes(b))nodes[a].neighbors.push(b);
    if(!nodes[b].neighbors.includes(a))nodes[b].neighbors.push(a);
  };
  const outer=Array.from({length:60},(_,i)=>{
    const p=carArenaOuterPose(i*CAR_ARENA_OUTER_LENGTH/60);
    return add(p.x,p.z,p.dx,p.dz,'freight');
  });
  outer.forEach((at,i)=>join(at,outer[(i+1)%outer.length]));
  const nearest=(at,ids)=>ids.reduce((best,i)=>
    (nodes[i].x-nodes[at].x)**2+(nodes[i].z-nodes[at].z)**2<
    (nodes[best].x-nodes[at].x)**2+(nodes[best].z-nodes[at].z)**2?i:best);
  const inner=[-innerX,innerX].map((x,n)=>{
    const path=Array.from({length:21},(_,i)=>add(x,-outerZ+2*outerZ*i/20,0,1,n?'east-teal':'west-teal'));
    path.forEach((at,i)=>{if(i)join(at,path[i-1]);});
    join(path[0],nearest(path[0],outer));join(path.at(-1),nearest(path.at(-1),outer));
    return path;
  });
  const cross=[];
  for(const [i,a,b] of [[0,-outerX,-innerX],[1,-innerX,innerX],[2,innerX,outerX]]){
    const count=Math.ceil((b-a)/6.5);
    for(let j=i===0?0:1;j<=count;j++)cross.push(add(a+(b-a)*j/count,0,1,0,'gantry'));
  }
  cross.forEach((at,i)=>{if(i)join(at,cross[i-1]);});
  join(cross[0],nearest(cross[0],outer));join(cross.at(-1),nearest(cross.at(-1),outer));
  for(const path of inner)join(path[10],nearest(path[10],cross));
  return freeze(nodes.map(p=>freeze({...p,neighbors:freeze(p.neighbors)})));
}
export const CAR_ARENA_AI_NODES=buildAiNodes();

export function carArenaResolveDrive(from,to,radius=1.35){
  let x=from?.x,z=from?.z;
  const valid=(x,z)=>carArenaCanDrive(x,z,radius);
  if(!(Number.isFinite(radius)&&radius>=0&&radius<=4))return {x,z,blocked:true};
  if(!valid(x,z)){
    const nearest=CAR_ARENA_AI_NODES.reduce((a,b)=>Math.hypot(b.x-x,b.z-z)<Math.hypot(a.x-x,a.z-z)?b:a);
    return {x:nearest.x,z:nearest.z,blocked:true};
  }
  if(!Number.isFinite(to?.x)||!Number.isFinite(to?.z))return {x,z,blocked:true};
  let dx=to.x-x,dz=to.z-z;
  const distance=Math.hypot(dx,dz);
  if(!Number.isFinite(distance))return {x,z,blocked:true};
  const limit=Math.min(1,80/(distance||1));
  const steps=Math.max(1,Math.ceil(distance*limit/.66));
  dx*=limit/steps;dz*=limit/steps;
  let blocked=limit<1;
  for(let i=0;i<steps;i++){
    if(valid(x+dx,z+dz)){x+=dx;z+=dz;continue;}
    blocked=true;
    // Allow the existing steering to slide a short distance along an edge,
    // but never jump a non-driveable island on a long frame.
    if(Math.abs(dx)>=Math.abs(dz)&&valid(x+dx,z)){x+=dx;}
    else if(valid(x,z+dz)){z+=dz;}
    else if(valid(x+dx,z)){x+=dx;}
    else break;
  }
  return blocked?{x,z,blocked:true}:{x:to.x,z:to.z,blocked:false};
}

export function createCarArenaMap(){
  return {
    world:CAR_ARENA_WORLD,bounds:CAR_ARENA_BOUNDS,driveY,
    spawnSlots:CAR_ARENA_SPAWNS,aiNodes:CAR_ARENA_AI_NODES,
    resolveDrive:carArenaResolveDrive,powerBlocked:carArenaPowerBlocked
  };
}
