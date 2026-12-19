const valid=p=>p&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=80&&
  [p.x,p.z].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6);
const plain=p=>({name:p.name,x:p.x,z:p.z});
const same=(a,b)=>a?.x===b?.x&&a?.z===b?.z;
export function atlas(raw){
  const read=(list,n)=>Array.isArray(list)?list.filter(valid).slice(0,n).map(plain):[];
  const pins=read(raw?.pins,64),recent=read(raw?.recent,8);
  const visited=new Set(Array.isArray(raw?.visited)?raw.visited.filter(s=>typeof s==='string'&&/^-?\d+,-?\d+$/.test(s)).slice(-4096):[]);
  const sector=(x,z)=>Math.floor(x/96)+','+Math.floor(z/96);
  let fog=raw?.fog===true;
  return {
    get visitedCount(){return visited.size;},
    pins,recent,pin:valid(raw?.pin)?plain(raw.pin):null,
    get fog(){return fog;},toggle(){fog=!fog;},
    serialize(){return {pins:pins.map(plain),recent:recent.map(plain),visited:[...visited],fog};},
    visible(x,z){return !fog||visited.has(sector(x,z));},
    visit(x,z){
      const id=sector(x,z);
      if(visited.has(id))return false;
      if(visited.size>=4096)visited.delete(visited.values().next().value);
      visited.add(id);return true;
    },
    arrive(p){
      if(!valid(p)||same(recent[0],p))return false;
      const i=recent.findIndex(r=>same(p,r));
      if(i>=0)recent.splice(i,1);
      recent.unshift(plain(p));recent.length=Math.min(8,recent.length);return true;
    },
    add(p,name){
      if(!p||!name.trim())throw Error('Choose a point and give it a name.');
      if(pins.length>=64)throw Error('Remove a saved pin before adding another.');
      const record={...plain(p),name:name.trim()};
      if(!valid(record))throw Error('Invalid location');
      if(pins.some(r=>r.name.toLowerCase()===record.name.toLowerCase()))throw Error('That name is already in use.');
      pins.push(record);return record;
    },
    remove(p){
      const i=pins.findIndex(r=>same(r,p)&&r.name===p.name);
      if(i>=0)pins.splice(i,1);
      return i>=0;
    }
  };
}
export function paintTerrain(canvas,bounds,terrain,atlas){
  const ctx=canvas.getContext('2d');
  for(let i=0;i<canvas.width;i++)for(let j=0;j<canvas.height;j++){
    const x=Math.floor(bounds.x+(i+.5)*bounds.w/canvas.width);
    const z=Math.floor(bounds.z+(j+.5)*bounds.h/canvas.height);
    const c=atlas.visible(x,z)&&terrain(x,z);
    ctx.fillStyle=!c?'#101c29':c.gap?'#18253b':c.road?'#859195':c.inCity?'#475669':
      c.h<=16?'#174364':c.h>37?'#8b9993':c.tree?'#1e5848':c.h>26?'#46674f':'#315650';
    ctx.fillRect(i,j,1,1);
  }
}
