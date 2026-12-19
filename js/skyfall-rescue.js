export const planeUpgradeDetails=[
  '+12 hull HP per level',
  '+15 pulse energy per level',
  '+15 convoy HP per level',
  '+9% lateral and vertical response per level',
  '+9% pulse damage per level',
  '+2.6 pulse energy per second per level',
  '−0.22s gravity reload per level'
];

const symbols={D:'drone',F:'flier',M:'moth',I:'interceptor',S:'siphon',A:'sentinel'};
const pack=(at,formation,side=0)=>({at,enemies:[...formation].map(key=>symbols[key]),side});
const gate=(at,x,y,required=true)=>({at,x,y,required});
const relay=(at,x)=>({at,x});
export const skyfall=[
  {
    name:'Cloud Gardens',goal:'Recover two pilots in the cyan rings. Rescue the third for a bonus.',
    tint:0x8ae9ff,length:750,kind:'rescue',
    path:[[0,0,13],[144,-12,14],[290,14,19],[459,-17,13],[602,12,20],[750,0,15]],
    gates:[gate(162,-5,17),gate(386,7,21),gate(603,-6,26,false)],
    relays:[],waves:[pack(85,'DF'),pack(143,'I',1),pack(260,'DFD',-1),pack(350,'IF'),pack(457,'SFD',1),pack(548,'IDS',-1),pack(666,'IFI')]
  },
  {
    name:'Storm Foundry',goal:'Drop gravity orbs over three marked ground relays to disable the foundry.',
    tint:0xffb377,length:825,kind:'strike',
    path:[[0,0,16],[177,20,19],[342,-23,14],[535,-9,19],[663,23,13],[825,-14,17]],
    gates:[gate(319,5,26,false),gate(720,-6,25,false)],
    relays:[relay(211,15),relay(472,-16),relay(698,12)],
    waves:[pack(91,'DI'),pack(165,'AA',-1),pack(273,'IMF'),pack(393,'SIA',1),pack(505,'MDI'),pack(599,'ASA',-1),pack(759,'IMD')]
  },
  {
    name:'The Rift',goal:'Fly through two anchor rings, then destroy the Rift Drake when its core glows.',
    tint:0xfcb0ff,length:890,kind:'rift',bossAt:770,
    path:[[0,0,16],[154,-18,22],[310,20,16],[477,14,23],[629,-20,15],[770,0,18],[890,0,17]],
    gates:[gate(238,-9,27),gate(526,8,17)],
    relays:[],waves:[pack(81,'MF'),pack(163,'SI',-1),pack(274,'AIM',1),pack(352,'SSA'),pack(447,'IMI',-1),pack(564,'MAS',1),pack(662,'AMI')]
  }
];

export const skyEnemies={
  drone:{hp:43,hull:5,convoy:4,speed:2.1},
  flier:{hp:61,hull:6,convoy:8,speed:9},
  moth:{hp:79,hull:7,convoy:10,speed:11},
  interceptor:{hp:61,hull:12,convoy:0,speed:13},
  siphon:{hp:87,hull:0,convoy:15,speed:3},
  sentinel:{hp:105,hull:17,convoy:6,speed:4}
};
export function flightPath(stage,distance){
  const path=skyfall[stage].path;
  const i=path.findIndex(([at])=>distance<=at);
  if(i===0)return {x:path[0][1],y:path[0][2]};
  if(i<0)return {x:path.at(-1)[1],y:path.at(-1)[2]};
  const [a,x,y]=path[i-1],[b,tx,ty]=path[i];
  const u=(distance-a)/(b-a), t=u*u*(3-2*u);
  return {x:x+(tx-x)*t,y:y+(ty-y)*t};
}
export function planeTuning(levels){
  return {
    response:1+.09*(levels[3]||0),
    pulse:1+.09*(levels[4]||0),
    recharge:22+2.6*(levels[5]||0),
    reload:2.8-.22*(levels[6]||0)
  };
}
export function nextObjective(route,gates,relays,drakeDefeated){
  const nextGate=gates.find(g=>g.required&&!g.done);
  const nextRelay=relays.find(relay=>relay.hp>0);
  return Math.min(route.length,nextGate?.at??Infinity,nextRelay?.at??Infinity,
    route.bossAt&&!drakeDefeated?route.bossAt:Infinity);
}

// Two half circles linked by a return leg. Course distance may decrease on
// the return leg, while flown distance and encounter progress never rewind.
export function advanceFlight(state,sector,next,step){
  state.flown=(state.flown||0)+step;
  const boss=sector.bossAt===next;
  const turnAt=boss?sector.length-22:next+(sector.kind==='strike'?28:5);
  if(!state.loop&&next<sector.length&&state.dist+step>=turnAt){
    state.loop={start:turnAt,end:Math.max(0,next-115),travel:state.dist-turnAt};
  }
  const loop=state.loop;
  if(!loop){
    state.dist=Math.min(sector.length,state.dist+step);
    state.progress=Math.max(state.progress||0,state.dist);
    return {offset:0,angle:0,bank:0};
  }
  const radius=19,arc=radius*Math.PI,back=loop.start-loop.end;
  const s=loop.travel+=step;
  if(s>=arc*2+back){
    state.dist=loop.end+s-(arc*2+back);
    state.loop=null;
    return {offset:0,angle:0,bank:0};
  }
  if(s<arc){
    const angle=s/radius;
    state.dist=loop.start+radius*Math.sin(angle);
    return {offset:radius*(1-Math.cos(angle)),angle,bank:Math.sin(angle)};
  }
  if(s<arc+back){
    state.dist=loop.start-(s-arc);
    return {offset:2*radius,angle:Math.PI,bank:0};
  }
  const angle=Math.PI+(s-arc-back)/radius;
  state.dist=loop.end+radius*Math.sin(angle);
  return {offset:radius*(1-Math.cos(angle)),angle,bank:-Math.sin(angle)};
}

