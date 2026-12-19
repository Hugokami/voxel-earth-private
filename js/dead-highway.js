export const roadLength=1080;
export const carUpgradeDetails=[
  '+12 max car HP per level',
  '+15 shield capacity per level',
  'Stronger repair and shield pickups',
  '+8% steering response per level',
  '+9% ram damage per level',
  '+0.85 shield energy per second per level',
  '−6% collision and barricade damage per level'
];

const symbols={Z:'zombie',R:'runner',G:'creeper',C:'charger',S:'splitter',B:'bulwark',E:'elite',J:'jammer'};
const pack=(at,formation,side=0)=>({at,enemies:[...formation].map(key=>symbols[key]),side});
const branch=(name,reward,wave)=>({name,reward,wave});
export const highways=[
  {
    name:'Neon Market',hint:'Wide boulevards · watch the alleys',trim:0xffcd72,
    bends:[[0,0],[160,0],[340,20],[570,20],[780,-19],[950,-19],[1080,0]],
    narrows:[[300,392,9.4]],
    forks:[
      {at:448,left:branch('Clinic ramp','repair','ZR'),right:branch('Market cut-through','cache','GRR')},
      {at:858,left:branch('Supply court','shield','ZR'),right:branch('Express lane','cache','CG')}
    ],
    gates:[[267,0],[747,-1]],pickups:[[90,-1,'shield'],[187,1,'repair'],[352,0,'shield'],[591,-1,'repair'],[659,1,'shield'],[991,0,'repair']],
    waves:[
      pack(50,'ZZR'),pack(122,'RZR',-1),pack(204,'GZR',1),pack(306,'RRG'),pack(377,'CZZ',-1),
      pack(532,'RZZ',1),pack(628,'GRGR'),pack(709,'CZG',-1),pack(812,'RZR',1),pack(943,'CCZR'),pack(1021,'GZR')
    ]
  },
  {
    name:'Blacksteel Foundry',hint:'Pipe tunnels · armor and cross-lane ambushes',trim:0xff9156,
    bends:[[0,0],[120,0],[307,-25],[499,-25],[680,17],[870,17],[1080,-11]],
    narrows:[[211,421,8.1],[719,805,8.7]],
    forks:[
      {at:474,left:branch('Service duct','shield','SZ'),right:branch('Loading ramp','cache','BBR')},
      {at:892,left:branch('Workshop bay','repair','RZ'),right:branch('Smelter lane','cache','JSG')}
    ],
    gates:[[190,1],[559,-1],[810,0]],pickups:[[100,0,'shield'],[278,1,'repair'],[365,-1,'shield'],[679,1,'shield'],[768,0,'repair'],[983,-1,'repair']],
    waves:[
      pack(58,'SGR',1),pack(135,'EBZ',-1),pack(226,'JRRG'),pack(306,'BZB'),pack(397,'SSRE',1),
      pack(530,'CRS'),pack(605,'BGJ',-1),pack(704,'BEGR'),pack(793,'CRJ',1),pack(970,'BCCG'),pack(1042,'SBR')
    ]
  },
  {
    name:'Stormbreak Causeway',hint:'Open water · fast packs and a road juggernaut',trim:0x65e0fc,
    bends:[[0,0],[158,-19],[353,-19],[535,27],[714,27],[898,-24],[1080,-24]],
    narrows:[[320,412,9.1],[635,732,8.7]],
    forks:[
      {at:277,left:branch('Breakwater bay','repair','RZ'),right:branch('Seaward lane','cache','RCG')},
      {at:817,left:branch('Beacon lane','shield','JS'),right:branch('Express span','cache','BBR')}
    ],
    gates:[[134,-1],[594,1],[914,0]],pickups:[[65,1,'shield'],[206,-1,'repair'],[386,0,'shield'],[550,1,'repair'],[713,-1,'shield'],[1003,1,'repair']],
    waves:[
      pack(36,'RRGR'),pack(102,'CZR',1),pack(170,'JGR',-1),pack(237,'CRBR'),pack(362,'RRS'),pack(451,'JGBR',1),
      pack(515,'CGG'),pack(652,'RRJG',-1),pack(745,'BSRC',1),pack(936,'RRSC'),pack(972,'BJS'),pack(1032,'CZG')
    ]
  }
];

export function highwayCenter(stage,distance){
  const knots=highways[stage].bends;
  if(distance<=knots[0][0])return knots[0][1];
  const i=knots.findIndex(([at])=>distance<=at);
  if(i<0)return knots.at(-1)[1];
  const [a,x]=knots[i-1],[b,y]=knots[i];
  const t=(distance-a)/(b-a);
  return x+(y-x)*t*t*(3-2*t);
}
export function highwayWidth(stage,distance){
  let width=10.3;
  for(const [start,end,narrow] of highways[stage].narrows){
    const blend=Math.max(0,Math.min(1,(distance-start+22)/22,(end+22-distance)/22));
    width=Math.min(width,10.3+(narrow-10.3)*blend);
  }
  return width;
}
export function branchPack(fork,side){
  const choice=side<0?fork.left:fork.right;
  return pack(fork.at+48,choice.wave,side);
}
export function carTuning(levels){
  return {
    steering:1+.08*(levels[3]||0),
    ram:1+.09*(levels[4]||0),
    recharge:3+.85*(levels[5]||0),
    collision:1-.06*(levels[6]||0)
  };
}

export const roadHazards={creeper:35,charger:29,bulwark:24,juggernaut:48,jammer:32};

// Keep fork signs and scenery fixed. The same run always replays its lane plan.
export function roadPlan(stage,seed){
  const base=highways[stage],variant=(seed+stage)%3;
  let state=(seed^Math.imul(stage+1,0x85ebca6b))>>>0;
  const next=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state;};
  let last=-2;
  const gates=base.gates.map(([at,lane])=>{
    const gap=(lane+1+variant)%3-1;
    return [at,gap];
  });
  const waves=base.waves.map((wave,i)=>{
    const side=stage===0&&!i?0:[-1,0,1].filter(n=>n!==last)[next()>>>31];
    last=side;
    const enemies=[...wave.enemies];
    if(next()>>>31)enemies.reverse();
    return {...wave,side,enemies};
  });
  const pickups=base.pickups.map(([at,lane,type])=>[at,(lane+1+variant)%3-1,type]);
  return {...base,variant,gates,waves,pickups};
}

export function dodge(m,playerZ,impact){
  if(impact||m.touchingCar)m.collided=true;
  if(m.collided||m.passed||m.pos.z-playerZ<3)return 0;
  m.passed=true;
  return m.closest<=2.15?60:m.closest<=3.1?25:0;
}
