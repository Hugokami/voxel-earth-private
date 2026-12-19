export const dispatch = { id:'dispatch', x:12.5, y:21, z:12.5, label:'City Dispatch', model:'depot', art:[-1.85,-.55] };
export const spawn = { x:12.5, y:21.18, z:17.5, yaw:0 };
const stop=(id,x,z,label,model,art=[1.85,-.55])=>({id,x,y:21,z,label,model,art});
const directory={
  downtown:{
    id:'downtown',name:'Downtown Loop',description:'Three familiar blocks around the dispatch kiosk.',
    courier:{seconds:75,stops:[
      stop('north',38.5,12.5,'Station Locker','locker'),
      stop('east',38.5,38.5,'Market Cart','cart'),
      stop('west',12.5,38.5,'Workshop Drop','shelf',[-1.85,-.55]),
    ]},
    hunt:{stops:[
      stop('north',38.5,12.5,'Weather Tower','tower'),
      stop('east',38.5,38.5,'Glasshouse','glasshouse'),
      stop('west',12.5,38.5,'Clock Shelter','clock',[-1.85,-.55]),
    ]},
  },
  avenue:{
    id:'avenue',name:'Avenue Circuit',description:'Longer avenues and a run past the eastern market.',
    courier:{seconds:75,stops:[
      stop('signal',64.5,12.5,'East Signal Locker','locker',[0,-2.1]),
      stop('market',64.5,38.5,'Avenue Parcel Cart','cart'),
      stop('fabric',38.5,38.5,'Fabric Row Workshop','shelf',[0,-2.1]),
    ]},
    hunt:{stops:[
      stop('shelter',12.5,38.5,'Brick Clock Shelter','clock',[-1.85,-.55]),
      stop('garden',38.5,38.5,'Market Glasshouse','glasshouse',[0,-2.1]),
      stop('lookout',64.5,38.5,'East Avenue Lookout','tower',[0,-2.1]),
    ]},
  },
  northlink:{
    id:'northlink',name:'North Link',description:'Cross the north boulevard and swing back into town.',
    courier:{seconds:75,stops:[
      stop('boulevard',12.5,-6.5,'Boulevard Locker','locker',[-1.85,-.55]),
      stop('overpass',38.5,-6.5,'North Link Cart','cart',[0,-2.1]),
      stop('station',38.5,12.5,'Station Workshop','shelf'),
    ]},
    hunt:{stops:[
      stop('north',12.5,-6.5,'North Clock Shelter','clock',[-1.85,-.55]),
      stop('road',38.5,-6.5,'Boulevard Glasshouse','glasshouse',[0,-2.1]),
      stop('east',64.5,-6.5,'North Link Weather Tower','tower',[0,-2.1]),
    ]},
  },
};
export const courierJobs={
  classic:{name:'Classic',description:'Deliver three parcels in order on the standard clock.'},
  fragile:{name:'Fragile',description:'Deliver gently. Hard collisions and rough landings lower cargo condition.'},
  express:{name:'Express',description:'Race a shorter clock. Faster deliveries earn a better medal.'},
  multidrop:{name:'Multi-drop',description:'Choose the order of the three stops. The marker points to the closest open stop.'},
};
const titles={courier:'Courier Run',hunt:'Landmark Hunt'};
export const routes=Object.values(directory);
export const modes=Object.fromEntries(Object.entries(titles).map(([key,title])=>[key,{title,...directory.downtown[key]}]));
export function routeSettings(mode,id='downtown',desiredJob='classic'){
  if(!Object.hasOwn(titles,mode)||!Object.hasOwn(directory,id))throw new RangeError('Unknown neighborhood route');
  const job=mode==='courier'?desiredJob:'classic';
  if(!Object.hasOwn(courierJobs,job))throw new RangeError('Unknown Courier job');
  const cfg=directory[id][mode];
  const settings={...cfg, id, job, name:directory[id].name, title:titles[mode]};
  if(job==='express'){
    const legs=[dispatch,...cfg.stops];
    const length=cfg.stops.reduce((sum,stop,index)=>sum+distance(legs[index],stop),0);
    settings.seconds=Math.max(32,Math.ceil(length/3.6)+9);
    settings.gold=Math.ceil(length/5.8)+4;
    settings.silver=settings.gold+8;
  }
  return settings;
}
export function dailyRoute(mode,now=Date.now()){
  if(!Object.hasOwn(titles,mode))throw new RangeError('Unknown neighborhood mode');
  const day=Math.floor(now/86400000),offset=mode==='hunt'?1:0;
  return routes[((day+offset)%routes.length+routes.length)%routes.length]?.id??'downtown';
}

export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export const inRange = (pos,site) => distance(pos,site) <= 2.8 && Math.abs(pos.y-site.y) <= 1.45;
export const bearing = (pos,site,yaw) => Math.atan2(site.x-pos.x,pos.z-site.z) + yaw;
export const grade = seconds => seconds<=24?'Gold':seconds<=37?'Silver':'Bronze';
const compassPoints=['N','NE','E','SE','S','SW','W','NW'];
export const compassDirection=(from,to)=>{
  const eighthTurns=Math.round(Math.atan2(to.x-from.x,from.z-to.z)/(Math.PI/4));
  return compassPoints[(eighthTurns+8)%8];
};

export function createRun(mode,routeId='downtown',{tutorial=false,job='classic'}={}) {
  const settings=routeSettings(mode,routeId,job);
  let phase=mode==='courier'?'pickup':'active', elapsed=0, integrity=100, wallContact=false, wallCharged=false, wallClear=0, grace=0;
  const visited=new Set();
  function targets(){
    if(phase==='pickup')return [dispatch];
    if(phase!=='active'&&phase!=='briefing')return [];
    const rest=settings.stops.filter(site=>!visited.has(site.id));
    return mode==='courier'&&settings.job!=='multidrop'?rest.slice(0,1):rest;
  }
  function actionable(pos){
    return (phase==='briefing'?[dispatch]:targets()).find(target=>inRange(pos,target))??null;
  }
  function tick(seconds){
    if(phase!=='active'||mode!=='courier'||seconds<0||!Number.isFinite(seconds))return;
    grace=Math.max(0,grace-seconds);
    if(!wallContact){wallClear+=seconds;if(wallClear>=.12)wallCharged=false;}
    elapsed=Math.min(settings.seconds, elapsed+seconds);
    if(elapsed>=settings.seconds)phase='timeout';
  }
  function interact(pos){
    const site=actionable(pos);
    if(!site)return null;
    if(phase==='pickup')phase=tutorial?'briefing':'active';
    else if(phase==='briefing')phase='active';
    else{
      visited.add(site.id);
      if(visited.size===settings.stops.length)phase='complete';
    }
    return site;
  }
  function impact(wall,landing){
    if(phase!=='active'||settings.job!=='fragile')return 0;
    // A scrape or a standard jump is safe. Charge at most one hit per wall contact.
    wallContact=wall>0;
    if(wallContact)wallClear=0;
    const fromWall=!wallCharged&&wall>4.5?Math.min(16,Math.ceil((wall-4.5)*4.25)):0;
    const fromLanding=landing>10?Math.min(22,Math.ceil((landing-10)*2.2)):0;
    if(fromWall)wallCharged=true;
    const loss=grace===0?Math.min(integrity,Math.max(fromWall,fromLanding)):0;
    integrity-=loss;
    if(loss)grace=.32;
    return loss;
  }
  function medal(){
    if(settings.job==='fragile')return integrity>=95?'Gold':integrity>=80?'Silver':'Bronze';
    if(settings.job==='express')return elapsed<=settings.gold?'Gold':elapsed<=settings.silver?'Silver':'Bronze';
    return grade(elapsed);
  }
  const score=()=>mode==='hunt'?visited.size:settings.job==='fragile'?integrity:elapsed;
  // Wallet caps are medal based and shared across jobs and courses.
  const walletScore=()=>mode==='hunt'||settings.job==='classic'?score():({Gold:24,Silver:37,Bronze:75})[medal()];
  return {settings,tutorial,tick,targets,actionable,interact,impact,medal,score,walletScore,get phase(){return phase;},get elapsed(){return elapsed;},
    get integrity(){return integrity;},get visited(){return [...visited];}};
}

const recordKey=(mode,assisted,id,job)=>'ve_neighborhood_'+mode+(id==='downtown'?'':'_'+id)+(mode==='courier'&&job!=='classic'?'_'+job:'')+(mode==='courier'&&assisted?'_assisted':'');
export function readRecord(storage,mode,assisted=false,id='downtown',job='classic') {
  try{
    const raw=storage.getItem(recordKey(mode,assisted,id,job));
    if(raw===null)return null;
    const value=Number(raw);
    return Number.isFinite(value)&&value>=0?value:null;
  }catch{return null;}
}
export function saveRecord(storage,mode,score,assisted=false,id='downtown',job='classic'){
  if(!Number.isFinite(score)||score<0)return false;
  const past=readRecord(storage,mode,assisted,id,job);
  const higher=mode==='hunt'||job==='fragile';
  if(past!==null&&(higher?past>=score:past<=score))return false;
  try{storage.setItem(recordKey(mode,assisted,id,job),String(score));return true;}catch{return false;}
}
const introKey='ve_courier_dispatch_intro_v1';
export function hasLearnedCourier(storage){
  try{return storage.getItem(introKey)==='1';}catch{return false;}
}
export function completeCourierIntro(storage){
  try{storage.setItem(introKey,'1');}catch{}
}
