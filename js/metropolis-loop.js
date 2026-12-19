// Metropolis E–W service: two existing parallel lines joined by continuous
// coastal balloon curves. No shared terrain or world-save changes are needed.
const TAU=2*Math.PI;
const eastX=425,westX=-499,nearLane=81.5,farLane=88.5;
// The stock grade crossings and East campus both have full floor voxels
// through y=20. Place the physical Coastal rail on top rather than running
// its coaches through the paved or grassy upper part of those cells.
export const METRO_COASTAL_BED_Y=21;
const railY=METRO_COASTAL_BED_Y+.12,turnR=18,halfWidth=1.82;
export const LOOP_COACH_PITCH=5.8;
const TRACK_LIMIT=42,TURN_LIMIT=10,IMMEDIATE_HEADWAY=43;
const wrap=(v,d)=>((v%d)+d)%d;
const parts=[];
let length=0;
function add(kind,size,pose,terminal=null){
  parts.push({kind,from:length,size,pose,terminal});length+=size;
}
function straight(from,to,z){
  const dx=Math.sign(to-from);
  add('line',Math.abs(to-from),s=>({x:from+dx*s,y:railY,z,dx,dz:0,yaw:dx>0?0:Math.PI}));
}
function balloon(boundary,sign,terminal){
  // Three common tangents. The first and last turn away from the two facing
  // tracks; the wide center arc loops over the water instead of a 3.5m U-turn.
  const midZ=(nearLane+farLane)/2;
  const along=(farLane-nearLane)/2+turnR;
  const outward=Math.sqrt(4*turnR*turnR-along*along);
  const angle=Math.atan2(along,outward);
  const curves=[
    [0,nearLane-turnR,Math.PI/2,angle-Math.PI/2],
    [outward,midZ,Math.PI+angle,TAU-2*angle],
    [0,farLane+turnR,TAU-angle,angle-Math.PI/2],
  ];
  for(const [cx,cz,theta,turn] of curves){
    const direction=Math.sign(turn);
    add('curve',Math.abs(turn)*turnR,s=>{
      const a=theta+direction*s/turnR;
      const x=boundary+sign*(cx+turnR*Math.cos(a)),z=midZ+sign*(cz-midZ+turnR*Math.sin(a));
      const dx=-direction*sign*Math.sin(a),dz=direction*sign*Math.cos(a);
      return {x,y:railY,z,dx,dz,yaw:-Math.atan2(dz,dx)};
    },terminal);
  }
}
straight(westX,eastX,nearLane);
balloon(eastX,1,'East Coast');
const returnFrom=length;
straight(eastX,westX,farLane);
balloon(westX,-1,'West Coast');

export const METRO_LOOP_LENGTH=length;
export const METRO_LOOP_HALF_WIDTH=halfWidth;
export function metroCoastalStraightTrack(x,z){
  if(x<westX||x>=eastX)return null;
  if(z===Math.floor(nearLane)||z===Math.floor(farLane))return 'bed';
  if(z===Math.floor(nearLane)-1||z===Math.floor(nearLane)+1||
    z===Math.floor(farLane)-1||z===Math.floor(farLane)+1)return 'rail';
  return null;
}
export function metroLoopDistance(from,to){return wrap(to-from,length);}
export function metroLoopDistanceForX(x,dir){
  const limit=Math.min(eastX,Math.max(westX,x));
  return dir>0?limit-westX:returnFrom+eastX-limit;
}
export function metroLoopPose(distance){
  const p=wrap(distance,length);
  const part=parts.find(s=>p<s.from+s.size)??parts[0];
  return part.pose(p-part.from);
}
export function metroLoopArticulates(distance){
  return parts.some(p=>p.kind==='curve'&&metroLoopDistance(p.from-7.2,distance)<=p.size+32.2);
}
export function metroLoopCurves(step=1.15){
  const byTerminal=new Map();
  for(const p of parts){
    if(!p.terminal)continue;
    if(!byTerminal.has(p.terminal))byTerminal.set(p.terminal,[]);
    const count=Math.ceil(p.size/step),strip=byTerminal.get(p.terminal);
    for(let j=0;j<count;j++){
      const from=p.from+j*p.size/count,to=p.from+(j+1)*p.size/count;
      strip.push({from,to,a:metroLoopPose(from),b:metroLoopPose(to),mid:metroLoopPose((from+to)/2)});
    }
  }
  return byTerminal;
}
export function metroLoopStops(stations){
  const east=stations.filter(p=>p.axis==='x').sort((a,b)=>a.along-b.along);
  if(east.length===0)return [];
  // Every district gets one stop per lap. The westbound coast leg is express,
  // avoiding the old duplicated terminal stop immediately after a reversal.
  const [harbor,...outbound]=east;
  return [...outbound.map(s=>({...s,dir:1,distance:metroLoopDistanceForX(s.along,1)})),
    {...harbor,dir:-1,distance:metroLoopDistanceForX(harbor.along,-1)}];
}
export function metroLoopState(x,dir,stops,{dwell=0,speed=0}={}){
  const distance=metroLoopDistanceForX(x,dir);
  let next=0,best=Infinity;
  for(let i=0;i<stops.length;i++){
    const gap=metroLoopDistance(distance,stops[i].distance);
    if(gap>.15&&gap<best){next=i;best=gap;}
  }
  return {distance,speed,wait:dwell,next};
}
function limitAt(distance){
  let limit=TRACK_LIMIT;
  for(const part of parts){
    if(part.kind!=='curve')continue;
    const start=metroLoopDistance(distance,part.from);
    // Brake before this curve, and keep the entire consist under the curve
    // speed until its last coach has cleared the end.
    if(metroLoopDistance(part.from,distance)<=part.size+28) return TURN_LIMIT;
    limit=Math.min(limit,Math.sqrt(TURN_LIMIT*TURN_LIMIT+2*9*start));
  }
  return limit;
}
export function stepMetroLoop(state,stops,dt,others=[]){
  if(!Number.isFinite(dt)||dt<=0)return;
  const step=Math.min(.075,dt);
  if(state.wait>0){state.wait=Math.max(0,state.wait-step);return;}
  const stop=stops[state.next];
  const remaining=metroLoopDistance(state.distance,stop.distance);
  let room=Infinity;
  for(const other of others){
    if(other===state)continue;
    room=Math.min(room,Math.max(0,metroLoopDistance(state.distance,other.distance)-IMMEDIATE_HEADWAY));
  }
  const max=Math.min(limitAt(state.distance),Math.sqrt(2*9*remaining)+.8,
    Number.isFinite(room)?Math.sqrt(2*9*room):TRACK_LIMIT);
  const speed=Math.min(max,state.speed+4.8*step);
  const advance=Math.min(remaining,room,speed*step);
  state.distance=wrap(state.distance+advance,length);state.speed=advance/step;
  if(advance>=remaining-1e-8){
    state.distance=stop.distance;state.speed=0;state.wait=6;
    state.next=(state.next+1)%stops.length;
  }
}
