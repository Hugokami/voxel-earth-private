import {QUAY_CURB} from './br-meridian-east.js';

// A supported turnaround linking both arms of the existing east lot.
// Coordinates refer to the floors of the actual Meridian City pack.
export const MERIDIAN_LOOP={
  join:154, bend:184.5, middle:114.5, radius:10, width:9, floor:20, cliff:208
};
const roadFloor=new Set([1,2,3,4,19,20,21,22,65,66,67,68]);
export function meridianRoadLine(x,z){
  const {join,bend,middle,radius,width}=MERIDIAN_LOOP;
  if(x<join)return null;
  const lower=z<middle;
  const offset=x<=bend?Math.abs(z-(middle+(lower?-radius:radius))):Math.abs(Math.hypot(x-bend,z-middle)-radius);
  const half=x>=162?width/2:1.45+(width/2-1.45)*(x-join)/(162-join);
  if(offset>half)return null;
  const along=x<=bend?(lower?x-join:bend-join+Math.PI*radius+bend-x):bend-join+radius*Math.atan2(x-bend,middle-z);
  return {offset,half,along};
}

export function prepareBrServiceRoad(chunks,map,B){
  if(map.id!=='cheminecraft')return null;
  const {floor,cliff}=MERIDIAN_LOOP;
  const column=(x,z)=>{
    const chunk=chunks.get((x>>4)+','+(z>>4));
    if(!chunk)return null;
    const i=(x&15)+(z&15)*16;
    let h=chunk.height;
    while(h&&!chunk.data[i+(h-1)*256])h--;
    return {chunk,i,h,id:h?chunk.data[i+(h-1)*256]:B.AIR};
  };
  const paved=[],warning=[],posts=[];
  function dry(x,z){
    const c=column(x,z);
    if(c?.h!==floor||!roadFloor.has(c.id)||!c.chunk.data[c.i+(floor-2)*256])return null;
    return c;
  }
  for(let z=99;z<=129;z++)for(let x=154;x<cliff-8;x++){
    const road=meridianRoadLine(x+.5,z+.5);
    if(!road)continue;
    const col=dry(x,z);
    // Never fill a void, remove a structure, or partially pave a failed route.
    if(!col)return null;
    const paint=x<157?B.ASPHALT:road.offset>road.half-.82?(map.eastDistrict?QUAY_CURB:B.ROAD_WHITE):road.offset<=.57&&road.along%9<4?B.ROAD_YELLOW:B.ASPHALT;
    paved.push([col,paint]);
  }
  for(let z=99;z<=130;z++){
    if(z%4>=3)continue;
    const col=dry(cliff-3,z);
    if(!col)return null;
    warning.push(col);
  }
  for(const z of [100,109,118,127]){
    const col=dry(cliff-5,z);
    if(!col)return null;
    posts.push(col);
  }
  const edit=(col,y,id)=>{
    if(y>=col.chunk.height){
      const data=new Uint8Array((y+1)*256);data.set(col.chunk.data);
      col.chunk.data=data;col.chunk.height=y+1;
    }
    col.chunk.data[col.i+y*256]=id;
  };
  for(const [col,paint] of paved)edit(col,floor-1,paint);
  for(const col of warning)edit(col,floor-1,B.ROAD_YELLOW);
  for(const col of posts){edit(col,floor,B.STEEL);edit(col,floor+1,B.ROAD_YELLOW);}
  return {road:paved.length,stripes:warning.length,posts:posts.length};
}

// These connectors follow existing supported street beds. Meridian's
// shallow dirt ruts are filled up to the existing concrete crown.
export const BR_DRIVE_ROADS={
  oldvale:[
    {name:'Sunset west link',x0:95,x1:124,z0:125,z1:131,floor:23,maxFill:0},
    {name:'Sunset east link',x0:145,x1:182,z0:125,z1:131,floor:23,maxFill:0}
  ],
  cheminecraft:[
    {name:'Quartz Avenue',x0:-46,x1:95,z0:-23,z1:-15,floor:20,maxFill:2}
  ]
};

export function prepareBrDrivingRoads(chunks,map,B){
  const allowed=new Set([B.DIRT,B.STONE,B.COBBLE,B.CONCRETE,B.ASPHALT,B.ROAD_WHITE,B.ROAD_YELLOW]);
  const finished=[];
  for(const road of BR_DRIVE_ROADS[map.id]??[]){
    const {x0,x1,z0,z1,floor,maxFill}=road, cells=[];
    const center=(z0+z1)/2;
    const read=(x,z)=>{
      const chunk=chunks.get((x>>4)+','+(z>>4));
      if(!chunk)return null;
      const i=(x&15)+(z&15)*16;
      let h=chunk.height;
      while(h&&!chunk.data[i+(h-1)*256])h--;
      if(h<floor-maxFill||h>floor||h<=(map.waterY??0)||!allowed.has(chunk.data[i+(h-1)*256])||
          [B.AIR,B.WATER].includes(chunk.data[i+(h-2)*256]))return null;
      return {chunk,i,h};
    };
    let clear=true;
    for(let z=z0;z<=z1&&clear;z++)for(let x=x0;x<=x1;x++){
      const cell=read(x,z);
      if(!cell){clear=false;break;}
      const atJoin=x-x0<3||x1-x<3;
      const paint=!atJoin&&z===center&&(x-x0)%9<4?B.ROAD_YELLOW:
        !atJoin&&(z===z0||z===z1)?B.ROAD_WHITE:B.ASPHALT;
      cells.push({cell,paint});
    }
    if(!clear)continue;
    for(const {cell:{chunk,i,h},paint} of cells){
      if(chunk.height<floor){
        const data=new Uint8Array(floor*256);
        data.set(chunk.data);chunk.data=data;chunk.height=floor;
      }
      for(let y=h;y<floor-1;y++)chunk.data[i+y*256]=B.STONE;
      chunk.data[i+(floor-1)*256]=paint;
    }
    finished.push({name:road.name,cells:cells.length,length:x1-x0+1,width:z1-z0+1});
  }
  return finished;
}
