// A tiny optional ground graph around the actually installed Meridian lots.
// It supplies waypoints, never position/velocity, and never changes combat AI.
const MARGIN=.31,LOCAL=12,MAX_CELLS=4096,REACHED=.22,GOAL_DRIFT=3.5;
const contains=(s,x,z,m=0)=>x>=s.x0-m&&x<s.x1+m&&z>=s.z0-m&&z<s.z1+m;
const gap=(s,x,z)=>Math.max(s.x0-x,x-s.x1,s.z0-z,z-s.z1,0);
const validSite=(s)=>s&&[s.x0,s.x1,s.z0,s.z1,s.floor].every(Number.isInteger)&&s.x0<s.x1&&s.z0<s.z1;
const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value));

function intersects(a,b,s){
  let enter=0,leave=1;
  for(const [start,finish,lo,hi] of [[a.x,b.x,s.x0-MARGIN,s.x1+MARGIN],[a.z,b.z,s.z0-MARGIN,s.z1+MARGIN]]){
    const delta=finish-start;
    if(Math.abs(delta)<1e-8){if(start<lo||start>hi)return false;continue;}
    const l=(lo-start)/delta,r=(hi-start)/delta;
    enter=Math.max(enter,Math.min(l,r));leave=Math.min(leave,Math.max(l,r));
    if(enter>leave)return false;
  }
  return true;
}

export function createMeridianHouseNav(sites,groundAt){
  if(!Array.isArray(sites)||sites.length<2||sites.length>4||sites.some(s=>!validSite(s)||s.floor!==sites[0].floor))return null;
  const floor=sites[0].floor;
  const loX=Math.min(...sites.map(s=>s.x0))-LOCAL,hiX=Math.max(...sites.map(s=>s.x1))+LOCAL;
  const loZ=Math.min(...sites.map(s=>s.z0))-LOCAL,hiZ=Math.max(...sites.map(s=>s.z1))+LOCAL;
  const width=hiX-loX,depth=hiZ-loZ,n=width*depth;
  if(!Number.isSafeInteger(n)||n>MAX_CELLS)return null;
  const knownFloor=new Int8Array(n),lots=new Uint8Array(n),queue=new Uint16Array(n),prevCell=new Int16Array(n),visit=new Uint32Array(n);
  for(let i=0;i<sites.length;i++){
    const s=sites[i];
    for(let z=s.z0;z<s.z1;z++)for(let x=s.x0;x<s.x1;x++)lots[x-loX+(z-loZ)*width]=i+1;
  }
  let era=0,groundSamples=0,maxVisited=0,maxSamples=0;
  function index(x,z){
    if(x<loX||x>=hiX||z<loZ||z>=hiZ)return -1;
    return Math.floor(x)-loX+(Math.floor(z)-loZ)*width;
  }
  function pose(i){return {x:loX+i%width+.5,z:loZ+Math.floor(i/width)+.5};}
  function dry(i){
    if(!knownFloor[i]){
      groundSamples++;
      knownFloor[i]=groundAt(loX+i%width+.5,loZ+Math.floor(i/width)+.5,floor)===floor?1:-1;
    }
    return knownFloor[i]===1;
  }
  const blocked=(a,b)=>sites.some(s=>intersects(a,b,s));
  function route(start,goal,avoid=[]){
    const from=index(start.x,start.z);
    if(from<0||!dry(from))return null;
    const clamped={x:clamp(goal.x,loX+.5,hiX-.5),z:clamp(goal.z,loZ+.5,hiZ-.5)};
    const chosen=index(clamped.x,clamped.z);
    const sourceLot=lots[from];
    const eligible=(i,p)=>{
      // Honor a real path to an existing opening from inside. Once outside,
      // even the originating lot is treated as an obstacle for this search.
      const tile=lots[i];
      return !avoid.includes(i)&&(!tile||tile===sourceLot&&lots[p]===sourceLot)&&dry(i);
    };
    const stamp=++era;
    const sampledBefore=groundSamples;
    let head=0,tail=1,best=from,bestGap=Infinity,exitLot=false;
    queue[0]=from;visit[from]=stamp;prevCell[from]=-1;
    function push(i,p){
      if(visit[i]===stamp||!eligible(i,p))return;
      visit[i]=stamp;prevCell[i]=p;queue[tail++]=i;
    }
    while(head<tail){
      const i=queue[head++];
      if(!lots[i]){
        exitLot=true;
        const remain=(loX+i%width+.5-clamped.x)**2+(loZ+Math.floor(i/width)+.5-clamped.z)**2;
        if(remain<bestGap){best=i;bestGap=remain;}
        if(i===chosen)break;
      }
      const col=i%width;
      if(col+1<width)push(i+1,i);
      if(i+width<n)push(i+width,i);
      if(col>0)push(i-1,i);
      if(i>=width)push(i-width,i);
    }
    maxVisited=Math.max(maxVisited,head);maxSamples=Math.max(maxSamples,groundSamples-sampledBefore);
    if(!exitLot)return null;
    const indices=[];
    for(let i=best;i!==-1;i=prevCell[i])indices.push(i);
    indices.reverse();
    const path=[];
    // Preserve every turn and both ends while dropping collinear grid steps.
    for(let step=0;step<indices.length;step++)if(step===0||step===indices.length-1||
        indices[step]-indices[step-1]!==indices[step+1]-indices[step])path.push(pose(indices[step]));
    return {path,cursor:0,gx:goal.x,gz:goal.z,avoid,blockedFor:0,retry:0};
  }

  function step(x,y,z,gx,gz,plan,dt=0,blockedLastFrame=false){
    if(![x,y,z,gx,gz].every(Number.isFinite)||Math.abs(y-floor)>1.05||!sites.some(s=>gap(s,x,z)<=LOCAL))return null;
    const start={x,z},goal={x:gx,z:gz};
    if(!plan||Math.hypot(plan.gx-gx,plan.gz-gz)>GOAL_DRIFT){
      if(!blocked(start,goal))return null;
      plan=route(start,goal)??{path:[],cursor:0,gx,gz,avoid:[],blockedFor:0,retry:0};
    }
    while(plan.cursor<plan.path.length&&Math.hypot(x-plan.path[plan.cursor].x,z-plan.path[plan.cursor].z)<=REACHED)plan.cursor++;
    const elapsed=Number.isFinite(dt)?clamp(dt,0,.08):0;
    plan.retry=Math.max(0,plan.retry-elapsed);
    plan.blockedFor=blockedLastFrame?plan.blockedFor+elapsed:0;
    const current=plan.path[plan.cursor];
    if(current&&plan.retry===0&&plan.blockedFor>.45&&plan.avoid.length<2){
      const dx=current.x-x,dz=current.z-z,d=Math.hypot(dx,dz)||1;
      const cell=index(x+dx*.85/d,z+dz*.85/d);
      if(cell>=0&&cell!==index(x,z)&&!plan.avoid.includes(cell)){
        const avoid=[...plan.avoid,cell];
        plan=route(start,goal,avoid)??{...plan,avoid};
      }
      plan.retry=1.4;plan.blockedFor=0;
    }
    if(plan.cursor<plan.path.length)return {waypoint:plan.path[plan.cursor],plan};
    if(!blocked(start,goal))return null;
    // Don't revisit an old corner if the safe center is inside a building or
    // native terrain leaves no route. Native movement still owns everything
    // outside the neighborhood; here the candidate can wait for the zone.
    return {waypoint:start,plan};
  }

  function roofLanding(x,z,y){
    const lot=sites.find(s=>contains(s,x,z)&&s.roofAt?.(x,z)===y);
    if(!lot||y<floor+3)return null;
    const edges=[
      {x:clamp(x,lot.x0-.5,lot.x1+.5),z:lot.z0-.65,dx:1,dz:0},
      {x:lot.x1+.65,z:clamp(z,lot.z0-.5,lot.z1+.5),dx:0,dz:1},
      {x:clamp(x,lot.x0-.5,lot.x1+.5),z:lot.z1+.65,dx:1,dz:0},
      {x:lot.x0-.65,z:clamp(z,lot.z0-.5,lot.z1+.5),dx:0,dz:1}
    ].flatMap(v=>[0,-1,1,-2,2].map(k=>({x:v.x+k*v.dx,z:v.z+k*v.dz})));
    edges.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
    for(const p of edges){
      if(sites.some(s=>contains(s,p.x,p.z,.3)))continue;
      if([[-.24,0],[.24,0],[0,-.24],[0,.24],[0,0]].every(([dx,dz])=>groundAt(p.x+dx,p.z+dz,floor)===floor)&&
          groundAt(p.x,p.z)===floor)return {...p,y:floor};
    }
    return null;
  }
  return {step,roofLanding,stats:()=>({plans:era,groundSamples,maxVisited,maxSamples,cells:n})};
}
