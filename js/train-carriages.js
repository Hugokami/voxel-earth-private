export const trainLayout = {
  widthScale: 1.55,
  walkLimit: 2.68,
  start: 1.25,
  exit: -24.9,
  door: -25.58,
  doorHalf: .82,
  doorTravel: 1.66
};

export const carriages = [
  {
    goal: 'Clear the lounge. Keep moving when an attacker flashes amber.',
    enemies: [[0,-7],[-2.3,-14],[2.1,-19]],
    cover: [[-2,-11,1.2,1.8,.92],[2,-16,1.2,1.8,.92]]
  },
  {
    goal: 'Take the shotgun near the entry and clear both seating bays.',
    enemies: [[-2,-6],[2,-10],[-1.8,-15],[-2,-21,'crawler']],
    weapon:'shotgun_tac',
    cover: [[0,-12,1.35,2.25,1.46],[0,-19,1.35,2.25,1.46]]
  },
  {
    goal: 'Take the carbine and clear the dining carriage.',
    enemies: [[.4,-6],[2.2,-12,'crawler'],[-2.1,-16],[.45,-21],[-1.9,-22,'armored']],
    weapon:'rifle_m4',
    cover: [[-.8,-13,1.45,1.5,.96],[.9,-17,1.45,1.5,.96]]
  },
  {
    goal: 'Take the marksman rifle and clear the cargo hold.',
    enemies: [[.2,-6,'crawler'],[-2.2,-12],[-1.8,-15,'crawler'],[1,-21,'armored'],[-2,-23]],
    weapon:'sniper_awp',
    cover: [[.25,-12,1.65,2.1,1.42],[-1.1,-17,1.45,1.7,1.33]]
  },
  {
    goal: 'Take the launcher and clear the command cabin.',
    enemies: [[.2,-7,'crawler'],[2.15,-9],[-2,-16],[2.1,-20,'armored'],[-2.1,-22,'armored'],[.15,-23]],
    weapon:'rpg_launcher',
    cover: [[0,-11,1.6,1.9,1.28],[0,-19,1.45,1.65,1.28]]
  }
];

export function carriagePlan(stage,seed){
  const template=carriages[stage];
  if(!stage)return template;
  const mirror=(seed>>stage)&1?-1:1;
  const cover=template.cover.map(([x,z,...size])=>[mirror*x,z,...size]);
  const enemies=template.enemies.map(([x,z,type],i)=>{
    const offset=((seed>>>(i*3+stage))%5-2)*.16;
    const sx=mirror*x;
    return [sx,blocked(sx,z+offset,cover,.35)?z:z+offset,type];
  });
  return {...template,cover,enemies};
}
export const trainWeapons={
  sword_short:{name:'Worn short sword',damage:14,range:2.7,delay:.38},
  shotgun_tac:{name:'Tactical shotgun',damage:18,range:15,delay:.65,sound:'shotgun',pellets:5,spread:.095},
  rifle_m4:{name:'Carbine',damage:26,range:33,delay:.15,sound:'rifle',spread:.018},
  sniper_awp:{name:'Marksman rifle',damage:110,range:44,delay:.69,sound:'sniper',pierce:true},
  rpg_launcher:{name:'Breach launcher',damage:135,range:30,delay:1.03,sound:'rpg',splash:2.4,pierce:true}
};

function blocked(x,z,cover,radius){
  return cover.some(([cx,cz,width,depth])=>
    Math.abs(x-cx)<width/2+radius&&Math.abs(z-cz)<depth/2+radius);
}

export function moveInCarriage(pos,dx,dz,cover,radius){
  const x=Math.max(-trainLayout.walkLimit,Math.min(trainLayout.walkLimit,pos.x+dx));
  const z=Math.max(trainLayout.exit,Math.min(trainLayout.start,pos.z+dz));
  if(!blocked(x,pos.z,cover,radius))pos.x=x;
  if(!blocked(pos.x,z,cover,radius))pos.z=z;
}

