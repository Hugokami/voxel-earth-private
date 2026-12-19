export const reactor=[0,12];
export const gates=[
  {name:'West',color:0x69d7ff,path:[[-14,-19.5],[-14,-11],[-9,-6],[-9,1],[-4,6],reactor]},
  {name:'Center',color:0xffca7a,path:[[0,-19.5],[0,-9],[-3,-5],[0,0],[0,6],reactor]},
  {name:'East',color:0xdaa2ff,path:[[14,-19.5],[14,-13],[8,-7],[8,1],[4,6],reactor]}
];

export const pads=[[-11,-15],[-7,-10],[-3,-13],[3,-12],[10,-15],[-13,-4],[-6,-2],[4,-4],[12,-4],[-10,5],[-3,3],[3,3],[10,5],[-5,9],[5,9]];
export const towers=[
  {name:'Arc',cost:45,color:0x49e7ff,role:'Fast fire',range:8,delay:.66,damage:25,air:true},
  {name:'Frost',cost:55,color:0x91b3ff,role:'Slows ground groups',range:7,delay:1.15,damage:8,splash:2.7},
  {name:'Pulse',cost:70,color:0xff9242,role:'Area damage',range:8,delay:1.35,damage:24,splash:2.8,air:true},
  {name:'Gravity',cost:65,color:0xf374ff,role:'Pushes back ground units',range:7,delay:1.7,damage:7,splash:2.1},
  {name:'Repair',cost:80,color:0x62f9a3,role:'Heals core · Tier 2 boosts towers',range:6,delay:4,support:'repair'},
  {name:'Rail',cost:90,color:0xffc263,role:'Pierces armor',range:11,delay:1.95,damage:81,pierce:true},
  {name:'Flak',cost:55,color:0xff7ab6,role:'Air-only burst',range:11,delay:.82,damage:42,splash:3.1,air:true,airOnly:true},
  {name:'Barrier',cost:70,color:0x8df9db,role:'Charges reactor shields',range:0,delay:4.6,support:'barrier'},
  {name:'Tesla',cost:78,color:0xb29aff,role:'Chains across nearby enemies',range:8,delay:1.02,damage:32,air:true,chain:3}
];

export const specializations=[
  [['Long arc',{reach:4}],['Chain arc',{chain:3}]],
  [['Deep freeze',{slow:2.7}],['Ice field',{splash:4.4}]],
  [['Shock front',{splash:4.5}],['Rapid pulse',{tempo:.7}]],
  [['Repulsor',{push:1.7}],['Wide field',{splash:3.9}]],
  [['Restoration',{heal:2}],['Relay',{reach:5}]],
  [['Long rail',{reach:6}],['Accelerator',{tempo:.7}]],
  [['High altitude',{reach:5}],['Cluster',{splash:5}]],
  [['Capacitor',{shield:8}],['Quick charge',{tempo:.66}]],
  [['Forked coil',{chain:5}],['Faraday coil',{reach:4}]]
];
export const priorities=['First','Strongest','Weakest','Nearest'];
export function towerStats(t,perk=''){
  const base=towers[t.kind];
  const branch=t.level===3?specializations[t.kind][t.branch]:null;
  const spec=branch?.[1]??{};
  const range=base.range?base.range+(base.support?0:t.level-1)+(spec.reach??0)+(perk==='sky'&&base.air?2:0):0;
  return {...base,...spec,range,delay:base.delay*(spec.tempo??1)*(perk==='service'&&base.support?.8:1),
    damage:(base.damage??0)*(1+.6*(t.level-1)),slow:(spec.slow??1.55)+(perk==='winter'?.6:0),
    title:branch?.[0]??base.name};
}
export function priorityTarget(targets,priority,x,z){
  const rank=m=>priority==='Strongest'?m.hp:priority==='Weakest'?-m.hp:
    priority==='Nearest'?-((m.pos.x-x)**2+(m.pos.z-z)**2):m.progress;
  return targets.reduce((best,m)=>rank(m)>rank(best)?m:best);
}
export const enemyTypes={
  zombie:{hp:52,speed:2.4,impact:10},
  runner:{hp:33,speed:5.7,impact:9},
  charger:{hp:116,speed:3.1,impact:24},
  splitter:{hp:84,speed:2.9,impact:14},
  shard:{hp:22,speed:5.5,impact:6},
  flier:{hp:53,speed:4.4,impact:12,height:2.4,scale:.47},
  moth:{hp:86,speed:5.1,impact:18,height:2.8,scale:.55},
  bulwark:{hp:177,speed:1.95,impact:30,scale:1.24},
  conduit:{hp:60,speed:2.7,impact:12,scale:.94},
  jammer:{hp:80,speed:3.25,impact:17,scale:.9},
  boss:{hp:590,speed:1.7,impact:75,scale:2.1}
};
const roster={Z:'zombie',R:'runner',C:'charger',S:'splitter',A:'flier',M:'moth',B:'bulwark',H:'conduit',J:'jammer',X:'boss'};
function wave(name,forecast,supply,groups){
  return {name,forecast,supply,spawns:groups.flatMap(([lane,rosterString,interval])=>
    Array.from(rosterString,(symbol,i)=>({lane:(Array.isArray(lane)?lane[i%lane.length]:lane),type:roster[symbol],interval})))};
}

export const waves=[
  wave('First Contact','Center gate · walkers, then fast runners',0,[[1,'ZZZRZZR',1.15]]),
  wave('West Breakout','West gate rush · the center follows',26,[[0,'RRZZR',.64],[1,'ZZRZ',.94]]),
  wave('Crossfire','West and east · fast runners plus chargers',31,[[[0,2],'ZRZRCZZRZC',.92]]),
  wave('Splinter Column','Center Splitters split into fast shards',32,[[1,'ZSZSRZS',1.05],[[0,2],'RZRC',.85]]),
  wave('Air Raid','Fliers sweep both flanks · Flak counters them',48,[[[2,0],'AAZAZAARAAZ',.92]]),
  wave('Siege Line','Bulwarks resist most fire · Rail pierces armor',40,[[[1,2],'BZBZCBBR',1.17],[[0,2],'RRZR',.65]]),
  wave('Relay Escort','Conduits heal escorts · focus the green rigs',38,[[[0,0,2,2],'BHCZCHBZ',.98],[[1,2],'MZRMA',.85]]),
  wave('Blackout','Jammers disable nearby towers · spread your defenses',41,[[0,'JRCJ',1],[[2,1],'JMZBJMRRRC',.94]]),
  wave('All Gates','Three gates · fast packs, armor and air support',49,[[[0,1,2],'RMRBSHRAJCRSAJC',.82]]),
  wave('Reactor Siege','Three gates, then the siege titan at center',55,[[[0,2,1],'BMJCHSBRMHRZ',1],[[0,2],'RCMR',.67],[1,'X',1.1]])
];

const buildRoutes=entries=>entries.map(({path})=>{
  let length=0;
  const segments=path.slice(1).map(([x,z],i)=>{
    const [sx,sz]=path[i],dx=x-sx,dz=z-sz,size=Math.hypot(dx,dz);
    const segment={x:sx,z:sz,dx,dz,size,start:length};
    length+=size;return segment;
  });
  return {segments,length};
});

export const routes=buildRoutes(gates);
const iceGates=gates.map((gate,i)=>({...gate,path:[gate.path[0],...[
  [[-14,-8],[-5,-8],[-5,1],[-11,1],[-11,6],[0,6]],
  [[0,-13],[5,-8],[5,-3],[-5,1],[0,6]],
  [[14,-8],[5,-8],[5,1],[11,1],[11,6],[0,6]]
][i],reactor]}));
export const defenseMaps=[
  {name:'Citadel',gates,pads,routes},
  {name:'Frozen Reactor',gates:iceGates,routes:buildRoutes(iceGates),
   pads:[[-10,-12],[-8,-5],[-3,-11],[6,-13],[10,-11],[-12,-2],[-2,-4],[2,1],[9,-3],[-8.6,3.5],[-6,3.5],[4,3.5],[8,3.5],[-4,9],[4,9]]}
];
export function placeOnRoute(target,lane,progress,height=0,routesForMap=routes){
  if(progress>=1){target.set(reactor[0],height,reactor[1]);return;}
  const route=routesForMap[lane];
  const distance=Math.max(0,progress)*route.length;
  const segment=route.segments.find(part=>distance<=part.start+part.size)??route.segments.at(-1);
  const t=(distance-segment.start)/segment.size;
  target.set(segment.x+segment.dx*t,height,segment.z+segment.dz*t);
}

export function shieldHit(hp,shield,impact){
  const blocked=Math.min(shield,impact);
  return {hp:Math.max(0,hp-impact+blocked),shield:shield-blocked};
}

const arenas=[
  ['Sky Citadel',0x8fc8ef,0xb5eeff,'Air raids use the centre shortcut.',[
    [[-14,-10],[-7,-4],[-12,3],[-4,8]],[[0,-10],[0,4]],[[14,-10],[7,-4],[12,3],[4,8]]]],
  ['Volcanic Foundry',0x933e39,0xff792c,'One gate closes between waves.',[
    [[-14,-14],[-6,-14],[-6,-4],[-13,-4],[-13,6],[-5,6]],
    [[0,-8],[3,-5],[3,2],[0,5]],[[14,-5],[7,2],[7,7]]]],
  ['Neon Crossing',0x392968,0x41fbcb,'Side gates swap incoming squads on alternating waves.',[
    [[-14,-12],[9,-1],[9,5]],[[0,-7],[-5,-1],[0,4]],[[14,-12],[-9,-1],[-9,5]]]],
  ['Ancient Temple',0x4d735a,0xffc761,'Outer gates open as the siege grows.',[
    [[-14,2],[-10,6],[-4,6]],[[0,-13],[-6,-7],[0,-1],[6,-7],[6,2],[0,8]],[[14,2],[10,6],[4,6]]]],
  ['Ocean Platform',0x126b9d,0x4bffff,'Reinforcements land at the marked docks.',[
    [[-14,-8],[-5,-8],[-5,0],[-12,7],[0,7]],[[0,-13],[5,-8],[0,-3],[5,2],[0,7]],[[14,-6],[10,-2],[10,7],[0,7]]]]
];
const arenaPads=[
[[-10.5,-15],[-4.5,-15],[3,-15],[10.5,-12],[-3,-10.5],[4.5,-6],[-13.5,-4.5],[-3,-1.5],[13.5,-1.5],[-4.5,4.5],[4.5,4.5],[-13.5,9],[-7.5,9],[7.5,9],[13.5,9]],
[[-3,-15],[3,-15],[9,-15],[3,-9],[-13.5,-7.5],[-3,-7.5],[10.5,-7.5],[6,-1.5],[-1.5,0],[13.5,0],[-9,1.5],[3,6],[-13.5,9],[-6,9],[12,9]],
[[-10.5,-15],[-4.5,-15],[3,-15],[10.5,-13.5],[-3,-10.5],[4.5,-10.5],[-9,-6],[-13.5,-3],[12,-3],[0,-1.5],[-13.5,3],[6,3],[-3,6],[13.5,7.5],[-12,9]],
[[-10.5,-15],[-3,-15],[4.5,-15],[10.5,-12],[-9,-9],[0,-9],[-10.5,-3],[-4.5,-1.5],[10.5,-1.5],[-9,3],[0,3],[-13.5,9],[-6,9],[6,9],[13.5,9]],
[[-10.5,-15],[-4.5,-15],[3,-15],[-7.5,-12],[10.5,-12],[-1.5,-9],[10.5,-7.5],[-10.5,-4.5],[6,-4.5],[13.5,-1.5],[-12,0],[0,1.5],[13.5,3],[-13.5,4.5],[13.5,9]]
];
for(const [name,sky,accent,hint,paths] of arenas){
  const entrances=paths.map((path,i)=>({...gates[i],path:[gates[i].path[0],...path,reactor]}));
  const routes=buildRoutes(entrances);
  defenseMaps.push({name,sky,accent,hint,gates:entrances,routes,pads:arenaPads[defenseMaps.length-2]});
}
defenseMaps[1].hint='Every 12 seconds the reactor freezes attackers for 2 seconds.';
export function wavePlan(map,stage,seed){
  const wave=waves[stage];
  if(!map)return wave;
  const closed=map===3?(stage===waves.length-1?2*(seed%2):(stage+seed)%3):-1;
  const spawns=wave.spawns.map((entry,i)=>{
    let {lane,type}=entry;
    if(map===2&&enemyTypes[type].height)lane=1;
    if(map===3&&lane===closed)lane=(lane+1+i%2)%3;
    if(map===4&&stage%2===1)lane=2-lane;
    if(map===5&&stage<3)lane=stage===0?1:Math.min(stage,lane);
    if(type==='boss')lane=1;
    const dock=map===6&&i%3===2&&type!=='boss';
    return {...entry,lane,dock};
  });
  // Keep unit cost and the first introduction of each type intact.
  for(let i=3;i<spawns.length-1;i+=3){
    const a=spawns[i],b=spawns[i+1];
    if((seed>>>(i%24))&1&&a.type!=='boss'&&b.type!=='boss'&&map!==2){
      [a.type,b.type]=[b.type,a.type];
    }
  }
  const lanes=[...new Set(spawns.map(s=>gates[s.lane].name))].join(' / ');
  const info=closed>=0?gates[closed].name+' closed':defenseMaps[map].hint;
  return {...wave,spawns,forecast:lanes+' · '+info+' · '+[...new Set(spawns.map(s=>s.type))].join(', ')};
}
