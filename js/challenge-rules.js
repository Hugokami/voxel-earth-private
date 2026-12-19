import {waves,pads,towers} from './tower-defense.js';
import {trainWeapons} from './train-carriages.js';
import {highways} from './dead-highway.js';
import {skyfall} from './skyfall-rescue.js';

export const missions = {
  car: {title:'Dead Highway', stages:highways.map(route=>route.name), tracks:['Chassis','Shield capacity','Pickup power','Steering rack','Ram plating','Shield dynamo','Impact armor'], goal:'Ram zombies to build a combo. Red-marked enemies damage the car and end the combo. Keep moving through roadblocks and pick your lane at each fork.'},
  train: {title:'Last Express', stages:['First-class lounge','Passenger cabin','Dining carriage','Cargo hold','Command cabin'], tracks:['Vitality','Recovery','Movement'], goal:'Start with a short sword. Clear every enemy to open the next carriage. Walk over the marked weapon racks to pick up stronger gear.'},
  plane: {title:'Skyfall Rescue', stages:skyfall.map(sector=>sector.name), tracks:['Airframe','Energy reserve','Convoy shields','Control surfaces','Pulse focus','Pulse reactor','Gravity loader'], goal:'Rescue stranded pilots, bomb ground relays and open the Rift. Follow the navigation hints while defending the convoy.'},
  tower: {title:'Tower Defense', stages:waves.map(wave=>wave.name), tracks:['Reactor shield','Starting energy','Builder discount'], goal:'Build on the pads and defend the reactor through ten assaults. The forecast names the active gates and enemy types. Sell towers between waves to recover 65% of their cost.'}
};
export const perks = {
  car: [['bumper','Reinforced bumper','First hit per district: absorb a normal hit or reduce red impact damage by 30%. Red impacts still break your combo.'],['quick','Quick shield','Spend 20 energy for 1.35 seconds of protection.'],['salvage','Energy scavenger','Each kill recovers 6 shield energy.'],['ram','Kinetic bumper','Deal 35% more damage when ramming.']],
  train: [['scanner','Steady grip','Reduce gun spread by 30%.'],['rescue','Recovery kit','Pick up 18 extra HP from each medkit.']],
  plane: [['repair','Convoy repair','Recover 15 convoy HP per nest disabled.'],['gravity','Wide gravity field','Increase gravity field radius from 24 to 32.'],['bulkhead','Emergency bulkhead','Absorb the first hull hit in each sector.'],['relief','Recovery drones','Defeat specialist enemies to restore 8 convoy HP.']],
  tower: [['chain','Chain arc','Arc towers also hit two nearby enemies for half damage.'],['focus','Focused arc','Arc towers deal 25% more damage to chargers and bosses.'],
    ['service','Service crew','Repair and Barrier cooldowns drop by 20%.'],
    ['winter','Permafrost','Frost slows last 0.6 seconds longer.'],
    ['sky','Sky watch','Air-capable towers gain 2 range.'],
    ['economy','Recycling','Earn 1 extra energy per defeat.'],
    ['resilience','Resilience','Start every wave with 15 extra shield.']]
};
export const objectiveBonus = 35;
export const medalNames=['','Bronze','Silver','Gold'];
const medalCredits=[0,0,35,85];
export function missionMedal(integrity,objectives){
  if(integrity>=.8&&objectives>=2)return 3;
  return integrity>=.5&&objectives>=1?2:1;
}
export const perkPrice = 150;
export const costs=[100,200,350,550,800];
const safe=n=>Number.isSafeInteger(n)&&n>=0?n:0;
export function objectiveHint(id,stage){
  return {
    car:'Chain five rams within five seconds of each other, collect three consecutive supplies, take a cache or clear every roadblock.',
    plane:'Reach every signal gate'+(stage===2?' or defeat the Rift Drake':'')+'.',
    train:'Clear the carriage without taking damage.',
    tower:'Finish without reactor damage or defeat a charger.'
  }[id];
}
export function validCheckpoint(id,c){
  if(!c||c.version!==1||typeof c.runId!=='string'||!Number.isInteger(c.stage)||
    c.stage<1||c.stage>=missions[id].stages.length||!Number.isSafeInteger(c.seed)||
    !Array.isArray(c.levels)||c.levels.length!==missions[id].tracks.length||
    !c.levels.every(n=>Number.isInteger(n)&&n>=0&&n<=5)||
    ![c.score,c.hp,c.energy,c.earned,c.perk,c.objectives,c.overdrive].every(n=>Number.isFinite(n)&&n>=0)||
    c.hp<=0||c.objectives>c.stage||!Array.isArray(c.towers))return false;
  if(id==='train'&&!Object.hasOwn(trainWeapons,c.weapon))return false;
  if(id==='plane'&&!(Number.isFinite(c.convoy)&&c.convoy>0))return false;
  if((id==='plane'||id==='car')&&typeof c.vehicle!=='string')return false;
  return c.towers.length<=pads.length&&c.towers.every(t=>t&&Number.isInteger(t.index)&&pads[t.index]&&
    Number.isInteger(t.kind)&&towers[t.kind]&&[1,2,3].includes(t.level)&&Number.isFinite(t.invested));
}
export function workshop(storage){
  const key='ve_challenges_v1';
  let saved,baseline;
  try { baseline=storage.getItem(key);saved=JSON.parse(baseline??'null'); } catch {}
  const data={career:saved?.career,credits:safe(saved?.credits),levels:{},best:{},wins:{},unlocked:{},equipped:{},objectives:{},medals:{}};
  data.checkpoints={};
  data.tracks={};
  for(const id of Object.keys(missions)){
    if(validCheckpoint(id,saved?.checkpoints?.[id]))data.checkpoints[id]=saved.checkpoints[id];
    data.tracks[id]=missions[id].tracks;
    data.levels[id]=missions[id].tracks.map((name,i)=>{
      const tracks=saved?.tracks?.[id];
      return Math.min(5,safe(saved?.levels?.[id]?.[Array.isArray(tracks)?tracks.indexOf(name):i]));
    });
    data.medals[id]=Math.min(3,safe(saved?.medals?.[id]));
    data.best[id]=safe(saved?.best?.[id]);
    data.wins[id]=safe(saved?.wins?.[id]);
    data.unlocked[id]=perks[id].map(([key])=>key).filter(key=>saved?.unlocked?.[id]?.includes?.(key));
    data.equipped[id]=data.unlocked[id].includes(saved?.equipped?.[id])?saved.equipped[id]:'';
    data.objectives[id]=saved?.objectives?.[id]===true;
  }
  let volatile=false;
  function save(){
    try {
      if(storage.getItem(key)!==baseline)throw Error('Progress changed in another tab');
      const payload=JSON.stringify(data);
      storage.setItem(key,payload);baseline=payload;volatile=false;
    } catch {volatile=true;}
  }
  return {data,get volatile(){return volatile;},
    checkpoint(id){return structuredClone(data.checkpoints[id]);},
    updateChoice(id,next){
      const current=data.checkpoints[id];
      if(!current||current.runId!==next.runId||current.stage!==next.stage||!validCheckpoint(id,next))return false;
      data.checkpoints[id]=structuredClone(next);save();return true;
    },
    buy(id,i){
      const price=costs[data.levels[id]?.[i]];
      if(!price||price>data.credits)return false;
      data.credits-=price; data.levels[id][i]++; save();return true;
    },
    equipPerk(id,key){
      if(!perks[id]?.some(([name])=>name===key))return false;
      if(!data.unlocked[id].includes(key)){
        if(data.credits<perkPrice)return false;
        data.credits-=perkPrice;
        data.unlocked[id].push(key);
      }
      data.equipped[id]=data.equipped[id]===key?'':key;
      save();return true;
    },
    recordMedal(id,rank){
      if(!Object.hasOwn(missions,id)||!Number.isInteger(rank)||rank<=data.medals[id]||rank>3)return 0;
      const bonus=medalCredits[rank]-medalCredits[data.medals[id]];
      data.medals[id]=rank;data.credits+=bonus;save();
      return bonus;
    },
    start(id,resume=null){
      let paid=resume?resume.stage-1:-1;
      return (stage,score,objective=false,next=null,rank=0)=>{
        if(stage!==paid+1 || stage>=missions[id].stages.length)return 0;
        const current=data.checkpoints[id];
        if(resume&&(!current||current.runId!==resume.runId||current.stage!==stage))return 0;
        if(next&&(!validCheckpoint(id,next)||next.stage!==stage+1))throw Error('Invalid campaign checkpoint');
        paid=stage;
        const final=stage===missions[id].stages.length-1;
        let reward=final?200:50;
        if(objective&&!data.objectives[id]){
          reward+=objectiveBonus;
          data.objectives[id]=true;
        }
        data.credits+=reward;
        if(final)data.wins[id]++;
        if(final){
          delete data.checkpoints[id];
          if(rank>data.medals[id]&&rank<=3&&Number.isInteger(rank)){
            data.credits+=medalCredits[rank]-medalCredits[data.medals[id]];
            data.medals[id]=rank;
          }
        }else if(next){
          data.checkpoints[id]=structuredClone({...next,earned:next.earned+reward});
        }
        data.best[id]=Math.max(data.best[id],safe(score));
        save();
        return reward;
      };
    }
  };
}

// Sweep between frames to catch fast movement. Re-arm only after separation.
export function roadContact(m,a,b,speed,oldX=m.pos.x,oldZ=m.pos.z){
  const startX=a.x+m.pos.x-oldX,startZ=a.z+m.pos.z-oldZ;
  const x=b.x-startX,z=b.z-startZ;
  const u=Math.min(1,Math.max(0,((m.pos.x-startX)*x+(m.pos.z-startZ)*z)/(x*x+z*z||1)));
  const d=Math.hypot(m.pos.x-startX-x*u,m.pos.z-startZ-z*u);
  if(Math.abs(m.pos.y-b.y)<=2)m.closest=Math.min(m.closest??Infinity,d);
  if(d>2.4||Math.abs(m.pos.y-b.y)>2){m.touchingCar=false;return 0;}
  if(d>1.72||m.touchingCar)return 0;
  if(m.type==='creeper'){m.touchingCar=true;return -35;}
  if(Math.abs(speed)<2)return 0;
  m.touchingCar=true;
  return Math.min(160,Math.round(Math.abs(speed)*3.2));
}

export function setCarHealth(row,hp,max){
  const meter=row.querySelector('meter'),value=Math.max(0,Math.ceil(hp));
  if(meter.max!==max)meter.max=max;
  if(meter.value!==value)meter.value=value;
  row.style.setProperty('--condition',hp/max<=.25?'#ff6057':hp/max<=.5?'#ffbe41':'#63efae');
  row.lastElementChild.textContent=value+' / '+max;
}

export function stick(node,apply,deadZone=()=>.09){
  let pointer=null;
  function move(e){
    if(e.pointerId!==pointer)return;
    const r=node.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
    const radius=r.width*.29,dist=Math.hypot(x,y);
    const dead=deadZone(),amount=Math.min(1,Math.max(0,(dist/radius-dead)/(1-dead)));
    const ax=x*amount/(dist||1),ay=y*amount/(dist||1);
    node.firstElementChild.style.transform='translate3d('+ax*radius+'px,'+ay*radius+'px,0)';
    apply(ax,ay);
  }
  function reset(){
    pointer=null;node.classList.remove('held');node.firstElementChild.style.transform='';apply(0,0);
  }
  node.onpointerdown=e=>{
    if(pointer!==null)return;
    pointer=e.pointerId;node.classList.add('held');node.setPointerCapture(pointer);move(e);
  };
  node.onpointermove=move;
  node.onpointerup=node.onpointercancel=node.onlostpointercapture=e=>{if(e.pointerId===pointer)reset();};
  return reset;
}
