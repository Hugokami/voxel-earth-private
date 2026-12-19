import {B,hash2} from './world.js';

const locations=[
  ['ruin','Whisper Court',98,80,26],
  ['mine','Lantern Drift',-90,93,27],
  ['wreck','The Marigold',88,-98,17]
];
export function siteAt(seed,x,z){
  const cx=Math.round(x/272),cz=Math.round(z/272);
  const dx=x-cx*272,dz=z-cz*272;
  if(Math.abs(dx)<62||Math.abs(dz)<44)return;
  const index=dx<0?1:dz<0?2:0;
  const [kind,name,a,b,y]=locations[index];
  if(Math.abs(dx-a)>32||Math.abs(dz-b)>32)return;
  const variant=Math.floor(hash2(cx*31+seed+index,cz*33+19)%1*3);
  return {id:[cx,cz,index].join(','),name,kind,x:cx*272+a,y,z:cz*272+b,variant};
}
export function siteLoot(s){
  const rare={ruin:'lapis',mine:'diamond',wreck:'emerald'}[s.kind];
  return [{res:rare,qty:s.kind==='mine'?1:2},{res:'iron',qty:3},{res:'gold',qty:2},{res:'coal',qty:4}];
}
export function layoutSite(s){
  const cells=new Map(),v=s.variant;
  function put(x,y,z,id){
    const key=x+','+z;
    if(!cells.has(key))cells.set(key,new Map());
    cells.get(key).set(y,id);
  }
  function column(x,z,start,end,id){
    for(let y=start;y<=end;y++)put(x,y,z,id);
  }
  if(s.kind==='ruin'){
    for(let x=-8;x<=8;x++)for(let z=-10;z<=10;z++){
      const edge=Math.abs(x)===8||Math.abs(z)===10;
      put(x,0,z,(x+z+20)%4?B.COBBLE:B.MARBLE_TRIM);
      if(edge&&(z!==10||Math.abs(x)>1))column(x,z,1,2+Math.floor(hash2(x+v,z)*3),B.BRICK);
      if(Math.abs(x)===6&&(z+8)%4===0){
        const h=(x+z+v)%3?6:3;
        column(x,z,1,h,B.LIMESTONE);put(x,h,z,B.MARBLE_TRIM);put(x,h+1,z,B.GLOWSTONE);
      }
      if(Math.abs(x)<8&&[5,0,-5].includes(z)){
        const gate=[-4,0,4][((z+5)/5+v)%3];
        if(Math.abs(x-gate)>1)column(x,z,1,3,B.COBBLE);
        put(x,4,z,x===gate?B.SEA_LANTERN:B.MARBLE_TRIM);
      }
    }
    for(const x of [-2,2])column(x,10,1,6,B.LIMESTONE);
    for(let x=-3;x<=3;x++)put(x,6,10,x===0?B.GOLD_BLK:B.MARBLE_TRIM);
  }
  if(s.kind==='mine'){
    for(let z=10;z>=-10;z--){
      const h=-Math.min(8,10-z);
      const center=z>=2?0:[-3,0,3][v]*Math.min(1,(2-z)/3,Math.max(0,(z+8)/3));
      for(let x=-6;x<=6;x++){
        const d=Math.abs(x-Math.round(center));
        if(d>3)continue;
        const brace=(z+12)%3===1;
        put(x,h,z,h===-8&&d===0?B.COBBLE:B.OAK_PLANK);
        if(d===3||z===-10)column(x,z,h+1,h+4,brace?B.OAK_LOG:(x+z)%3?B.STONE:B.COPPER_ORE);
        else column(x,z,h+1,h+4,B.AIR);
        if(brace)put(x,h+4,z,d===0?B.GLOWSTONE:B.OAK_LOG);
        if(z<7)put(x,h+5,z,B.STONE);
      }
    }
    for(const x of [-3,3])column(x,10,1,5,B.OAK_LOG);
    for(let x=-4;x<=4;x++)put(x,5,10,x===0?B.GLOWSTONE:B.OAK_PLANK);
  }
  if(s.kind==='wreck'){
    for(let z=-11;z<=10;z++){
      const w=Math.min(5,2+Math.floor((z+11)/2),2+Math.floor((10-z)/2));
      for(let x=-w;x<=w;x++){
        put(x,0,z,B.OAK_PLANK);
        if(Math.abs(x)===w||z===-11)column(x,z,1,(x+z+v)%4?2:1,B.OAK_LOG);
        if(z===-5&&Math.abs(x)>1)column(x,z,1,3,B.OAK_PLANK);
        if(z<=-5&&z>-10&&x>=-3&&x<=3)put(x,4,z,B.OAK_PLANK);
      }
    }
    const mast=[-2,2,-1][v];
    column(mast,0,1,10,B.OAK_LOG);
    for(let x=-4;x<=4;x++)put(x,9,0,B.OAK_LOG);
    for(let x=-3;x<=3;x++)column(x,0,5+Math.abs(x+v)%3,8,B.BIRCH_LOG);
    for(let z=11;z<=18;z++)for(let x=-1;x<=1;x++)put(x,0,z,B.OAK_PLANK);
    for(const x of [-2,2])put(x,1,-6,B.SEA_LANTERN);
    for(const z of [3,6])column(v===1?-3:3,z,1,2,B.HAY_BALE);
  }
  const bottom=s.kind==='mine'?-8:0;
  put(0,bottom+1,-8,B.CHEST);
  return cells;
}

