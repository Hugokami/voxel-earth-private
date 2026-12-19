import {doorway} from './room-layout.js';
import {isBrEntrywayDoor} from './br-entryways.js';
import {meridianDoorFix,meridianSharedDoor} from './meridian-doors.js';

// Verified native ground/visible balcony apertures in the live Meridian pack.
// Entries that were deliberately carved open are not in this optical-only list.
export const MERIDIAN_EXTERIOR_DOORS=Object.freeze([
  [-158,21,-117,0,3,5,1], // TURBINE HALL
  [-148,21,-125,1,5,5,1], // TURBINE HALL
  [-148,21,105,1,5,5,1], // EASTERN FREIGHT
  [-148,21,123,1,5,5,1], // EASTERN FREIGHT
  [-134,21,-117,0,3,5,1], // TURBINE HALL
  [-134,21,113,0,3,5,1], // EASTERN FREIGHT
  [-133,21,-74,1,1,4,1], // TURBINE HALL
  [-119,21,28,1,3,4,1], // WEST BOULEVARD
  [-116,26,-62,0,2,4,1], // TURBINE HALL
  [-106,21,25,0,2,3,1], // WEST BOULEVARD
  [-54,22,8,0,2,2,2], // MERIDIAN PLAZA
  [-18,22,8,0,2,2,2], // MERIDIAN PLAZA
  [-8,21,-117,0,3,5,1], // RELAY STATION
  [2,21,-125,1,5,5,1], // RELAY STATION
  [2,21,-107,1,5,5,1], // RELAY STATION
  [16,21,-117,0,3,5,1], // RELAY STATION
  [17,22,8,0,2,2,2], // QUARTZ TOWERS
  [53,22,8,0,2,2,2], // QUARTZ TOWERS
  [89,22,8,0,2,2,2], // EAST CAMPUS
  [135,20,-117,0,3,4,1], // SIGNAL HOUSE
  [135,20,113,0,3,4,1], // GLASS QUARTER
  [142,20,-124,1,5,4,1], // SIGNAL HOUSE
  [142,20,-108,1,5,4,1], // SIGNAL HOUSE
  [142,20,106,1,5,4,1], // GLASS QUARTER
  [142,20,122,1,5,4,1], // GLASS QUARTER
  [153,20,-117,0,3,4,1], // SIGNAL HOUSE
  [153,20,113,0,3,4,1], // GLASS QUARTER
  [235,20,110,1,3,5,1], // MERIDIAN EAST QUAY
  [235,20,118,1,3,6,1], // MERIDIAN EAST QUAY
  // Repeated central Meridian front/return vestibules, including Quartz and East Campus.
  // Their shutter faces are readable through the outer clerestory openings.
  [-51,21,16,0,2,2,1],[-50,22,19,1,2,4,1],
  [-15,21,16,0,2,2,1],[-14,22,19,1,2,4,1],
  [20,21,16,0,2,2,1],[21,22,19,1,2,4,1],
  [56,21,16,0,2,2,1],[57,22,19,1,2,4,1],
  [92,21,16,0,2,2,1],[93,22,19,1,2,4,1],
].map(Object.freeze));

export const exteriorDoorScope=map=>meridianDoorFix(map)&&map.brFacade===true&&
  map.brEntrywaysRevision>0&&!map.creativeApron;

export function surveyMeridianExteriorDoor(seed,map,read){
  if(!exteriorDoorScope(map))return null;
  const [x,y,z,axis,width,height,span]=seed;
  const door=doorway(x,y,z,axis,1-axis,read);
  if(!door)return null;
  const d=meridianSharedDoor(door,read);
  return d.width===width&&d.h===height&&(d.span??1)===span&&!isBrEntrywayDoor(map,d)?d:null;
}

const enterSq=64*64,retainedSq=72*72,maximum=8,empty=Object.freeze([]);
export function meridianExteriorDoors(read,ready=()=>true){
  let map,prior=empty,cache=new Map(),delay=0;
  return {
    reset(){map=null;prior=empty;cache.clear();delay=0;},
    changed(){if(!map)return;cache.clear();delay=0;},
    update(p,next,enabled,dt,near){
      if(!enabled||!exteriorDoorScope(next)){
        if(map)this.reset();
        return empty;
      }
      if(map!==next){this.reset();map=next;}
      if((delay-=dt)>0)return prior;
      delay=.16;
      const candidates=[];
      for(const seed of MERIDIAN_EXTERIOR_DOORS){
        const [x,y,z,axis,width,,span]=seed;
        if(Math.abs(p.y-y)>27)continue;
        // Measure the same middle of the authored opening as the near leaf.
        const dx=x+.5+axis*(width-1)/2+(1-axis)*(span-1)/2-p.x;
        const dz=z+.5+(1-axis)*(width-1)/2+axis*(span-1)/2-p.z;
        const dist=dx*dx+dz*dz,id=seed.slice(0,4).join();
        if(dist>(prior.some(d=>d.id===id)?retainedSq:enterSq))continue;
        if(!ready(x,z,width,span,axis))continue;
        if(!cache.has(seed))cache.set(seed,surveyMeridianExteriorDoor(seed,map,read));
        const door=cache.get(seed);
        // Never leave a visually closed but non-interactive panel directly in the player's path.
        // The repeated Meridian court is a step below its threshold. Keep the
        // façade from this lower approach; suppress unattached leaves only on its
        // own landing and only at body-contact distance.
        if(door&&(dist>=9||Math.abs(p.y-y)>.69||near(door.id)))candidates.push({door,dist});
      }
      candidates.sort((a,b)=>a.dist-b.dist);
      const list=candidates.slice(0,maximum).map(c=>c.door).sort((a,b)=>a.id.localeCompare(b.id));
      if(list.length!==prior.length||list.some((d,i)=>d!==prior[i]))prior=list.length?list:empty;
      return prior;
    }
  };
}