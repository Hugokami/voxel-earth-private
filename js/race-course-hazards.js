// Bump this whenever a regular obstacle's physical extent, position, or
// control rule changes. Practice cone records have their own historic version.
import {COURSE_HAZARD_REVISION} from './race-course-hazard-sites.js';
export {COURSE_HAZARD_REVISION};
export const COURSE_HAZARD_CUP_KEY='ve_cup_'+COURSE_HAZARD_REVISION;
const SIDE_PAD=1.30,NOSE_PAD=2.20,DEFAULT_HEIGHT=1.35,EPS=1e-7,BUFFER=.035;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);

export const hazardRecordCourse=(base,sections)=>sections?.length?base+'@'+COURSE_HAZARD_REVISION:base;
export const hazardCareerRevision=(base,sections)=>sections?.length?
  [base,COURSE_HAZARD_REVISION].filter(Boolean).join(' / '):base;
export const hazardPositionsAt=(sections,last)=>last?sections.filter(s=>s.sample.distance<last.distance-7):sections;

export function compileCourseHazards(sections){
  return Object.freeze(sections.map(s=>{
    const norm=Math.hypot(s.sample.tan.x,s.sample.tan.z)||1;
    return Object.freeze({...s,tx:s.sample.tan.x/norm,tz:s.sample.tan.z/norm,
      rx:s.sample.right.x,rz:s.sample.right.z,slope:s.sample.tan.y/norm,
      height:Number.isFinite(s.height)&&s.height>0?s.height:DEFAULT_HEIGHT});
  }));
}
function local(s,x,z){
  const dx=x-s.x,dz=z-s.z;
  return {side:dx*s.rx+dz*s.rz,along:dx*s.tx+dz*s.tz};
}
function localY(s,along,y){return y-s.sample.pos.y-along*s.slope;}
function heightAt(s,y){return y>=-1.3&&y<=s.height+.06;}

export function courseHazardClose(section,p,extra=1.3){
  if(!section||!finite(p))return false;
  const {side,along}=local(section,p.x,p.z);
  return Math.abs(side)<=section.halfAcross+SIDE_PAD+extra&&Math.abs(along)<=section.halfDepth+NOSE_PAD+extra&&
    heightAt(section,localY(section,along,p.y));
}

function sweep(s,from,to,strict){
  const a=local(s,from.x,from.z),b=local(s,to.x,to.z);
  const side=b.side-a.side,along=b.along-a.along;
  const halfS=s.halfAcross+SIDE_PAD,halfL=s.halfDepth+NOSE_PAD;
  let enter=0,exit=1,nx=0,nz=0;
  const nudge=(axis,v)=>{
    if(axis===0){nx=s.rx*v;nz=s.rz*v;}
    else{nx=s.tx*v;nz=s.tz*v;}
  };
  const fromHeight=localY(s,a.along,from.y),toHeight=localY(s,b.along,to.y);
  // Include descent into the obstacle and exclude a different road deck.
  const change=toHeight-fromHeight;
  let yIn=0,yOut=1;
  if(Math.abs(change)<=EPS){
    if(!heightAt(s,fromHeight))return null;
  }else{
    const lo=(-1.3-fromHeight)/change,hi=(s.height+.06-fromHeight)/change;
    yIn=Math.max(0,Math.min(lo,hi));yOut=Math.min(1,Math.max(lo,hi));
    if(yIn>yOut)return null;
  }
  const insideS=halfS-Math.abs(a.side),insideL=halfL-Math.abs(a.along);
  if(insideS>=0&&insideL>=0){
    const entryFace=Math.sign(a.along)||-Math.sign(along)||1;
    const idealSide=-s.side;
    // Recover an overlap by reversing clear of the face or sliding toward
    // the open lane. Keep the inward longitudinal component blocked until
    // that slide actually clears; this is not a pass through the obstacle.
    if(!strict){
      if(along*entryFace>EPS)return null;
      if(side*idealSide>EPS&&Math.abs(along)<=EPS)return null;
    }
    nudge(1,entryFace);
    return {section:s,t:yIn,nx,nz};
  }
  function cut(start,delta,half,axis){
    if(Math.abs(delta)<=EPS)return Math.abs(start)<=half;
    const m=(-half-start)/delta,n=(half-start)/delta;
    const near=Math.min(m,n),far=Math.max(m,n);
    if(near>=enter){enter=near;nudge(axis,delta>0?-1:1);}
    exit=Math.min(exit,far);
    return enter<=exit;
  }
  if(!cut(a.side,side,halfS,0)||!cut(a.along,along,halfL,1)||Math.max(enter,yIn)>Math.min(exit,yOut))return null;
  return {section:s,t:Math.max(enter,yIn),nx,nz};
}
export function firstCourseHazard(sections,from,to,{strict=false}={}){
  if(!sections?.length||!finite(from)||!finite(to)||
    Math.abs(to.x-from.x)+Math.abs(to.z-from.z)<EPS)return null;
  let hit=null;
  for(const section of sections){
    // Most samples are far from these two local obstacles. Skip the wider
    // rectangle math before projecting a road-level segment.
    const reach=Math.max(section.halfAcross+SIDE_PAD,section.halfDepth+NOSE_PAD)*1.42;
    if(Math.min(from.x,to.x)>section.x+reach||Math.max(from.x,to.x)<section.x-reach||
       Math.min(from.z,to.z)>section.z+reach||Math.max(from.z,to.z)<section.z-reach)continue;
    const current=sweep(section,from,to,strict);
    if(current&&(!hit||current.t<hit.t))hit=current;
  }
  return hit;
}
export function resolveCourseHazardMotion(sections,from,to){
  const hit=firstCourseHazard(sections,from,to);
  if(!hit)return null;
  const dx=to.x-from.x,dz=to.z-from.z,dy=to.y-from.y;
  const safe=Math.max(0,hit.t-BUFFER/(Math.hypot(dx,dz)||1));
  const start={x:from.x+dx*safe,y:from.y+dy*safe,z:from.z+dz*safe};
  // Remove only the movement into the barrier; the remaining lateral motion
  // slides along the face, so steering away works without Reset.
  const into=Math.min(0,dx*hit.nx+dz*hit.nz),remain=1-safe;
  const slide={x:start.x+(dx-into*hit.nx)*remain,y:to.y,z:start.z+(dz-into*hit.nz)*remain};
  const next=firstCourseHazard(sections,start,slide);
  const span=Math.hypot(slide.x-start.x,slide.z-start.z)||1;
  const f=next?Math.max(0,next.t-BUFFER/span):1;
  return {x:start.x+(slide.x-start.x)*f,y:start.y+(slide.y-start.y)*f,z:start.z+(slide.z-start.z)*f,section:hit.section};
}

// Approach at a visible braking distance and spread rivals across any room
// available in the bypass, but keep the same lateral-speed and collision limits.
export function courseHazardGuidance(course,rival,width){
  if(!course.hazards?.length)return null;
  const d=course.samples[rival.splineIdx].distance+rival.segment;
  let nearest=null,remaining=Infinity,ideal=0;
  for(const s of course.hazards){
    let distance=(s.sample.distance-d+course.length)%course.length;
    if(distance>course.length-9)distance-=course.length;
    const limit=width/2-2,clear=s.halfAcross+SIDE_PAD+.7;
    const min=s.side>0?-limit:Math.max(-limit,s.middle+clear);
    const max=s.side>0?Math.min(limit,s.middle-clear):limit;
    if(min>=max)continue;
    const spread=((Number(rival.id)||0)%3-1)*1.12;
    const lane=clamp(s.safeLane+spread,min,max);
    const need=Math.abs(lane-rival.lane);
    const warning=(s.sample.distance-s.stripe.distance+course.length)%course.length;
    const lead=Math.min(122,Math.max(warning,60,need*Math.max(rival.speed,22)/5.3+16));
    if(distance<=lead&&distance<remaining){nearest=s;remaining=distance;ideal=lane;}
  }
  if(!nearest)return null;
  const need=Math.abs(ideal-rival.lane);
  return {lane:ideal,cap:need>.7?Math.max(9,Math.max(0,remaining-4.2)*5.2/need):Infinity};
}

export function courseHazardSpeed(speed,first){
  return Math.sign(speed)*(first?Math.min(Math.abs(speed)*.48,15):Math.min(Math.abs(speed),10));
}

export function noteCourseHazard(driver,hit,position){
  if(!hit){
    if(driver.last&&!courseHazardClose(driver.last,position))driver.last=null;
    return false;
  }
  if(driver.last===hit.section)return false;
  driver.last=hit.section;driver.hits=(driver.hits??0)+1;
  return true;
}
