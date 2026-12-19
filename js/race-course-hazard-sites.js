import {MARKET_TRACK,marketLine} from './market-racing.js';
import {VOLCANIC_TRACK,volcanicHazardAt,volcanicTunnelAt} from './volcanic-racing-world.js';

export const COURSE_HAZARD_REVISION='road-hazards-1';
const SAMPLE_COUNT=360,RAIL_MARGIN=2,ACTOR_MARGIN=1.3,OPEN_MARGIN=.55;
const INNER_EDGE=1.20,OUTER_MARGIN=2.10;

const authored=(kind,label,width,height,halfDepth,rows)=>Object.freeze({
  kind,label,width,height,halfDepth,rows:Object.freeze(rows.map(Object.freeze))
});

// [occupied, first advance sign, reminder, obstructed side, rounded X, rounded Z].
// Sites are on the base road's long approaches. Two fixed sections per course
// keep each lap learnable without modifying any deck, checkpoint, or lava strip.
const COURSES=Object.freeze({
  apex_gp:authored('timber','Fallen timber',24,1.24,1.55,[
    [61,45,56,1,194,-198],[210,194,205,-1,-61,234]
  ]),
  neon_tokyo:authored('service','Wind station barrier',22,1.49,1.40,[
    [167,153,162,-1,91,164],[308,294,303,1,-254,-106]
  ]),
  harbor_drift:authored('dredge','Quarry spill',26,1.04,1.67,[
    [91,76,86,1,320,59],[248,233,243,-1,-177,80]
  ]),
  skyline_hyper:authored('snow','Snow berm',24,1.24,1.72,[
    [92,80,88,-1,359,15],[187,175,183,1,-40,345]
  ]),
  ridge:authored('sandstone','Sandstone fall',22,1.42,1.60,[
    [44,35,41,1,39,-257],[186,177,183,-1,-92,86]
  ]),
  aurora:authored('frost','Frost shards',26,1.36,1.43,[
    [106,93,102,1,330,63],[189,176,185,-1,-35,293]
  ]),
  lantern_market:authored('freight','Tipped market crates',33,1.47,1.50,[
    [58,35,51,-1,44,-152],[319,296,312,1,-227,-31]
  ]),
  caldera_coast:authored('basalt','Cool basalt rubble',20,1.29,1.45,[
    [62,33,53,1,23,-145],[316,287,310,-1,-159,-8]
  ])
});

const vxz=s=>s?.pos&&Number.isFinite(s.pos.x)&&Number.isFinite(s.pos.z);
const rounded=(n)=>Math.round(n*1e3)/1e3;
const inCinderActiveArea=(x,z)=>volcanicTunnelAt(x,z)||
  (x>140&&z>-32&&z<35)||volcanicHazardAt(x,z);

function nearestGateIndices(points,samples){
  return points.map(([x,z])=>samples.reduce((best,s)=>{
    const d=(s.pos.x-x)**2+(s.pos.z-z)**2;
    return d<best.d?{idx:s.idx,d}:best;
  },{idx:0,d:Infinity}).idx);
}

// Same world-aligned rectangle schema as the existing Obstacle Run (independent
// gameplay). SafeWidth is conservative center-position band, after body/rail pad.
export function planCourseHazards(track,samples){
  const cfg=Object.hasOwn(COURSES,track?.id)?COURSES[track.id]:null;
  if(!cfg||track.width!==cfg.width||samples?.length!==SAMPLE_COUNT||
    !Array.isArray(track.points)||track.points.length<4)return [];
  const points=track.points;
  if(!points.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))||
      !samples.every((s,i)=>vxz(s)&&s.idx===i))return [];
  const half=cfg.width/2,outer=half-OUTER_MARGIN;
  const safeLimit=INNER_EDGE-ACTOR_MARGIN-OPEN_MARGIN;
  const safeOuter=half-RAIL_MARGIN,halfAcross=(outer-INNER_EDGE)/2;
  const gateIndices=nearestGateIndices(points,samples);
  const market=track.id===MARKET_TRACK.id&&gateIndices.length===MARKET_TRACK.points.length
    ? marketLine(gateIndices.map(idx=>({idx}))):null;
  const cinder=track.id===VOLCANIC_TRACK.id;
  const sections=[];
  for(const [index,warning,reminder,side,x,z] of cfg.rows){
    const sample=samples[index],stripe=samples[warning],post=samples[reminder];
    if(Math.hypot(sample.pos.x-x,sample.pos.z-z)>.95||
      !Number.isFinite(sample.pos.y)||!Number.isFinite(sample.right?.x)||!Number.isFinite(sample.right?.z))return [];
    if(market&&index>=market.brake-3&&warning<=market.last+3)return [];
    if(cinder&&samples.slice(warning,index+3).some(s=>[-1,0,1].some(dir=>
      inCinderActiveArea(s.pos.x+s.right.x*half*dir,s.pos.z+s.right.z*half*dir))))return [];
    let noticeDistance=0,reminderDistance=0;
    for(let i=warning;i<index;i++){
      const a=samples[i].pos,b=samples[i+1].pos;
      const leg=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
      noticeDistance+=leg;if(i>=reminder)reminderDistance+=leg;
    }
    if(!Number.isFinite(noticeDistance)||noticeDistance<71||reminderDistance<14||
      points.some(([x,z])=>Math.hypot(x-sample.pos.x,z-sample.pos.z)<16))return [];
    const middle=side*(outer+INNER_EDGE)/2;
    sections.push(Object.freeze({id:sections.length,courseId:track.id,kind:cfg.kind,label:cfg.label,
      width:cfg.width,index,warning,reminder,sample,stripe,post,side,middle,halfAcross,
      halfDepth:cfg.halfDepth,height:cfg.height,x:sample.pos.x+sample.right.x*middle,z:sample.pos.z+sample.right.z*middle,
      safeLane:rounded(side*(safeLimit-safeOuter)/2),safeWidth:rounded(safeOuter+safeLimit),
      signAcross:side*(half+.48),noticeDistance:rounded(noticeDistance),reminderDistance:rounded(reminderDistance)
    }));
  }
  return sections;
}
