// World coordinates, independent of chunk residency and negative map origins.
export function fieldReachDistance(item,x,y,z){
  if(!item||item.taken||!(Math.abs(item.y-y)<=1.65))return Infinity;
  const distance=(item.x-x)**2+(item.z-z)**2;
  return distance<=9.5?distance:Infinity;
}
export class FieldGrid {
  cells=new Map();
  add(item){
    const key=Math.floor(item.x/12)+','+Math.floor(item.z/12);
    if(!this.cells.has(key))this.cells.set(key,[]);
    this.cells.get(key).push(item);
  }
  nearby(x,y,z,clear){
    const out=[];
    for(let i=Math.floor((x-3.1)/12);i<=Math.floor((x+3.1)/12);i++)
      for(let j=Math.floor((z-3.1)/12);j<=Math.floor((z+3.1)/12);j++){
        const entries=this.cells.get(i+','+j);
        if(!entries)continue;
        for(const it of entries){
          const distance=fieldReachDistance(it,x,y,z);
          if(distance===Infinity||!clear(it))continue;
          it.distance=distance;
          out.push(it);
        }
      }
    return out.sort((a,b)=>a.distance-b.distance||a.id-b.id);
  }
}
