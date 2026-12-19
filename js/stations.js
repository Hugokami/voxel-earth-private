export const stations = [
  {id:'kiln',name:'Furnace',cost:{cobble:8},recipes:[
    {input:{wood:3},fuel:{wood:1},out:{coal:2},seconds:16},
    {input:{sand:3},fuel:{coal:1},out:{glass:3},seconds:12},
    {input:{scrap:2},fuel:{coal:1},out:{iron:2},seconds:20}
  ]},
  {id:'blast',name:'Advanced furnace',requires:'kiln',cost:{iron:4,copper:2,cobble:3},recipes:[
    {input:{scrap:3},fuel:{coal:1},out:{iron:4},seconds:8},
    {input:{sand:6},fuel:{coal:1},out:{glass:6},seconds:6},
    {input:{iron:2},fuel:{coal:2},out:{steel:1},seconds:14}
  ]},
  {id:'stove',name:'Camp stove',cost:{cobble:3,wood:2},recipes:[
    {input:{apples:2},fuel:{wood:1},out:{meals:2},seconds:10},
    {input:{grain:3},fuel:{wood:1},out:{meals:2},seconds:12}
  ]}
];

export function restoreStations(raw){
  const result={};
  for(const {id,recipes,requires} of stations){
    const saved=raw?.[id];
    if(!saved||typeof saved!=='object'||requires&&!result[requires])continue;
    const slot=result[id]={};
    const job=saved.job;
    if(job&&Number.isInteger(job.index)&&recipes[job.index]&&Number.isFinite(job.end)&&job.end>=0)
      slot.job={index:job.index,end:job.end};
  }
  return result;
}
export function price(recipe){
  const cost={...recipe.input};
  for(const [key,count] of Object.entries(recipe.fuel))cost[key]=(cost[key]||0)+count;
  return cost;
}
export const duration=(p,r)=>Math.ceil(r.seconds*(1-.1*p.skills.engineering));
export function stationAction(p,bag,station,index,now,bench){
  const {id,requires,recipes}=station;
  const slot=p.stations[id];
  if(!Number.isFinite(now)||now<0)return false;
  if(index==='collect'){
    const job=slot?.job;
    if(!job||job.end>now)return false;
    const out=recipes[job.index].out;
    for(const [k,n] of Object.entries(out)){
      if((bag[k]||0)+n>(k==='meals'?99:999))return false;
    }
    delete slot.job;
    for(const [k,n] of Object.entries(out))bag[k]=(bag[k]||0)+n;
    return true;
  }
  const build=index==='build';
  if(build?slot||!bench||requires&&!p.stations[requires]:!slot||slot.job||!Number.isInteger(index)||!recipes[index])return false;
  const cost=build?station.cost:price(recipes[index]);
  const store=k=>k==='apples'?p:bag;
  if(Object.entries(cost).some(([k,n])=>!(store(k)[k]>=n)))return false;
  for(const [k,n] of Object.entries(cost))store(k)[k]-=n;
  if(build)p.stations[id]={};
  else slot.job={index,end:now+duration(p,recipes[index])};
  return true;
}
