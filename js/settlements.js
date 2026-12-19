// The second village generation is opt-in per save. All coordinates are local
// to a 272-block district so layouts remain continuous across chunk borders.
import {B,hash2} from './world.js';

export const towns=[
  ['Willowbrook','PLAINS',B.ROOF,B.OAK_LOG],
  ['Pinehaven','BIRCH & OAK FOREST',B.PRISMARINE,B.OAK_LOG],
  ['Stonecrest','ALPINE',B.STONE,B.BRICK],
  ['Sunspire','DESERT',B.GOLD_BLK,B.SANDSTONE],
  ['Frostvale','SNOWY TAIGA',B.SNOW,B.BIRCH_LOG],
  ['Coral Bay','COAST',B.PRISMARINE,B.CORAL],
  ['Blossom Hollow','CHERRY FOREST',B.PINK,B.BIRCH_LOG],
  ['Mosswater','SWAMP',B.SPRUCE_LEAVES,B.OAK_LOG],
  ['Emberfall','VOLCANIC',B.BRICK,B.STONE],
  ['Highwind','CLIFFS',B.COPPER,B.LIMESTONE]
];
export function settlement(seed,cx,cz){
  const style=cx||cz?1+Math.floor(hash2(seed+cx*37,cz*51)%1*9):0;
  const [name,biome,roof,timber]=towns[style];
  const h=[25,25,35,22,30,18,26,19,31,36][style];
  const roll=hash2(cx*187+seed,cz*173+1);
  const wide=roll<.5?4:3;
  const lots=[
    [-11,-10,wide,3,0],[11,-10,4,4,0],[-12,10,4,4,1],[12,11,wide,3,0],
    [roll<.5?21:-21,-13,3,4,1]
  ];
  return {id:cx+','+cz,x:cx*272,z:cz*272,name,style,biome,roof,timber,h,lots};
}
function mill(x,y,z,roof){
  // Windmill and sails face the starter ridge.
  const a=Math.abs(x),b=Math.abs(z);
  if(z===6){
    const v=y-13;
    if(a<=1&&Math.abs(v)<=1)return B.COPPER;
    if(Math.max(a,Math.abs(v))<=8){
      if(a===Math.abs(v))return B.OAK_LOG;
      if(a>1&&Math.abs(v)>1&&(x*v>0?a-Math.abs(v)===1:Math.abs(v)-a===1))return B.LIMESTONE;
    }
  }
  if(a===0&&y===13&&z>0&&z<6)return B.OAK_LOG;
  if(y>=15&&y<=19&&Math.max(a,b)<=19-y)return roof;
  const r=y>=9?3:4;
  if(a>r||b>r||y>14)return null;
  if(y===0)return B.COBBLE;
  if(z===4&&!a&&y<4)return B.AIR;
  if(a===r||b===r){
    if(y===5||y===9||y===14||a===b)return B.OAK_LOG;
    if((y===3||y===7||y===11)&&(a===1||b===1))return B.GLOWSTONE;
    return y<3?B.COBBLE:B.LIMESTONE;
  }
  if(y===1&&a===2&&z===-2)return B.HAY_BALE;
  return B.AIR;
}
export function civicBlock(x,y,z,town){
  if(y<0||y>21)return null;
  if(z<=-13&&Math.abs(x)<=8){
    const id=mill(x,y,z+19,town.roof);
    if(id!==null)return id;
  }
  // Twin market stalls either side of the green.
  if(Math.abs(Math.abs(x)-6)<=2&&Math.abs(z-2)<=2){
    const a=Math.abs(Math.abs(x)-6),b=Math.abs(z-2);
    if(y===4)return x%2===0?B.LIMESTONE:x>0?B.ROOF:B.PRISMARINE;
    if(a===2&&b===2&&y>0&&y<4)return B.FENCE;
    if(y===1&&b===0)return a===2?B.HAY_BALE:B.OAK_PLANK;
    if(y===0)return B.COBBLE;
  }
  if(Math.abs(x)===3&&[-8,8,18].includes(z)){
    if(y===4)return B.SEA_LANTERN;
    if(y>=1&&y<4)return B.FENCE;
  }
  if(Math.abs(x)<=2&&Math.abs(z)<=2){
    if(y===5)return town.roof;
    if(y>=1&&y<=4&&Math.abs(x)===2&&Math.abs(z)===2)return town.timber;
    if(y===4)return B.OAK_PLANK;
  }
  if(y===0&&((Math.abs(z-17)<=1&&Math.abs(x)<=14)||(Math.abs(z+4)<=1&&Math.abs(x)<=22)))return B.DIRT;
  return null;
}

const jobs=['Farmer','Blacksmith','Merchant','Fisher','Miner','Librarian','Builder','Healer','Baker','Guard','Shepherd','Cartographer','Alchemist','Traveling trader'];
const names=['Ira','Sol','Rin','Paz','Asha','Noor','Lumi','Bo','Kit','Zuri','Pip','Finn','Mae','Ren','Emi','Tala'];
export function roster(town,seed){
  const first=Math.floor(hash2(seed+town.x,town.z+14)*names.length)%names.length;
  const roles=town.id==='0,0'?0:Math.floor(hash2(seed+town.z,town.x-43)*jobs.length);
  return town.lots.slice(0,4).map(([x,z,,d],index)=>({
    id:town.id+'/'+index,name:names[(first+index*3)%names.length],job:jobs[(roles+index)%jobs.length],
    home:[x,z+d+2],work:[[-18,6],[-9,16],[6,5],[3,-4]][index],
    square:[[-4,-2],[4,-2],[4,5],[-4,5]][index]
  }));
}
export function schedule(time){
  return time<.25||time>=.78?'home':time<.60?'work':'square';
}
export function walkRoute(start,goal,open){
  const encode=(x,z)=>(z+25)*51+x+25;
  const first=encode(...start),last=encode(...goal);
  if(first===last||start.some(v=>Math.abs(v)>25))return [];
  const queue=[first],parent=new Int16Array(2601).fill(-1);
  parent[first]=first;
  for(let i=0;i<queue.length;i++){
    const n=queue[i],x=n%51-25,z=Math.floor(n/51)-25;
    for(const [a,b] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){
      if(Math.abs(a)>25||Math.abs(b)>25)continue;
      const k=encode(a,b);
      if(parent[k]!==-1)continue;
      parent[k]=n;
      if(!open(a,b))continue;
      if(k===last){
        const path=[];
        for(let at=k;at!==first;at=parent[at])path.push([at%51-25,Math.floor(at/51)-25]);
        return path.reverse();
      }
      queue.push(k);
    }
  }
  return [];
}

export const projects=[
  {title:'Mill footpath',cost:{wood:4},need:0,benefit:'Rebuild the path to the mill and open the produce market.'},
  {title:'Orchard irrigation',cost:{cobble:6,wood:4},need:2,benefit:'Water the orchard and collect food as it ripens.'},
  {title:'Glasshouse',cost:{iron:2,wood:8},need:5,benefit:'Grow food throughout winter and double the yield.'}
];
export function projectCells(town,index){
  const rows=[];
  const put=(x,y,z,id)=>rows.push([[x+town.x,town.h+y,z+town.z].join(','),id]);
  if(index===0){
    for(let z=-14;z<=-3;z++)for(let x=-1;x<=1;x++)put(x,0,z,x===0?B.OAK_PLANK:B.COBBLE);
  }else if(index===1){
    for(let z=9;z<=15;z++)for(let x=18;x<=22;x++)put(x,0,z,x===20?B.WATER:B.DIRT);
    for(const x of [18,22])for(const z of [10,14]){
      put(x,1,z,B.OAK_LOG);put(x,2,z,B.OAK_LEAVES);put(x,3,z,B.OAK_LEAVES);
      put(x===18?19:21,2,z,B.OAK_LEAVES);
    }
  }else if(index===2){
    for(let z=8;z<=16;z++)for(let x=17;x<=23;x++){
      put(x,5,z,B.GLASS);
      if(x!==17&&x!==23&&z!==8&&z!==16)continue;
      if((x===17&&z===12)||(z===16&&x===19))continue;
      for(let y=1;y<=4;y++)put(x,y,z,(x===17||x===23)&&(z===8||z===16)?B.OAK_LOG:B.GLASS);
    }
  }
  return rows;
}
export function villageRecords(raw){
  const result={};
  for(const [id,v] of Object.entries(raw??{})){
    if(!/^-?\d{1,6},-?\d{1,6}$/.test(id)||!v||typeof v!=='object')continue;
    const number=(n,max)=>Number.isFinite(n)&&n>=0?Math.min(n,max):0;
    result[id]={level:Math.floor(number(v.level,projects.length)),rep:Math.floor(number(v.rep,100)),
      tradeAt:number(v.tradeAt,1e12),harvestAt:number(v.harvestAt,1e12)};
  }
  return result;
}
export function season(seconds,days=3){
  return ['Spring','Summer','Autumn','Winter'][Math.floor(seconds/(days*500))%4];
}
export function orchardYield(record,seconds,days,penalties){
  if(record.level<2||record.harvestAt>seconds)return 0;
  const current=season(seconds,days);
  if(current==='Winter'&&penalties&&record.level<3)return 0;
  return (record.level===3?2:1)*(current==='Autumn'?2:1);
}
